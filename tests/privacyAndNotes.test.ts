import fc from 'fast-check';
import { beforeEach, describe, expect, it } from 'vitest';
import { mockEngine } from '../src/lib/mockEngine';

describe('Privacy, Authorization & Santa Letter Lifecycle', () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockEngine.reset();
  });

  it('host sees member statuses and emails, but participants see limited roster without emails', () => {
    mockEngine.switchDemoUser('user-alex'); // Host
    const hostMembers = mockEngine.listMembers('demo-global-2026');
    expect(hostMembers.isOrganizer).toBe(true);
    expect(hostMembers.joinedCount).toBe(5);
    expect(hostMembers.privacyNotice).toContain('not who drew whom');
    expect(hostMembers.members.every((m) => Boolean(m.email))).toBe(true);

    mockEngine.switchDemoUser('user-priya'); // Participant
    const guestRoster = mockEngine.listMembers('demo-global-2026');
    expect(guestRoster.isOrganizer).toBe(false);
    expect(guestRoster.members.every((m) => m.email === undefined)).toBe(true);
    expect(guestRoster.members.every((m) => m.letterWritten === false)).toBe(true);
  });

  it('prevents reading Santa letter before REVEAL_OPEN and prevents editing after REVEAL_OPEN', () => {
    mockEngine.switchDemoUser('user-alex');
    mockEngine.runDraw('demo-global-2026');
    const cfg = mockEngine.getMysteryAdminStats('demo-global-2026').config;
    mockEngine.updateMysteryConfig('demo-global-2026', { ...cfg, enabled: false });

    const alexMatch = mockEngine.getMyAssignment('demo-global-2026').recipient.userId;

    mockEngine.saveMyLetter('demo-global-2026', {
      body: 'Enjoy your cozy gift!',
      signatureMode: 'ANONYMOUS',
      giftDescription: 'Warm mug',
      status: 'READY',
    });

    // Host sees letterWritten boolean ONLY, never note text
    const hostMembers = mockEngine.listMembers('demo-global-2026');
    const alexMember = hostMembers.members.find((m) => m.userId === 'user-alex');
    expect(alexMember?.letterWritten).toBe(true);
    expect(JSON.stringify(hostMembers)).not.toContain('Enjoy your cozy gift!');

    // Recipient cannot read letter before REVEAL_OPEN
    mockEngine.switchDemoUser(alexMatch);
    expect(() => mockEngine.getMyGiftNote('demo-global-2026')).toThrow(/not been opened yet/i);

    // Host opens gifts
    mockEngine.switchDemoUser('user-alex');
    mockEngine.openGifts('demo-global-2026');

    // Giver cannot edit letter after REVEAL_OPEN
    expect(() =>
      mockEngine.saveMyLetter('demo-global-2026', {
        body: 'Edited too late',
        signatureMode: 'ANONYMOUS',
        status: 'READY',
      }),
    ).toThrow(/no longer be edited/i);

    // Recipient opens letter: signatureMode=ANONYMOUS hides giver identity completely
    mockEngine.switchDemoUser(alexMatch);
    const opened = mockEngine.getMyGiftNote('demo-global-2026');
    expect(opened.body).toBe('Enjoy your cozy gift!');
    expect(opened.signatureLabel).toBe('Your Secret Santa');
    expect('giverId' in opened).toBe(false);
    expect(JSON.stringify(opened)).not.toContain('Alex');
  });

  it('clears only the affected giver note on dropout repair and keeps others intact', () => {
    mockEngine.switchDemoUser('user-alex');
    mockEngine.runDraw('demo-global-2026');
    const cfg = mockEngine.getMysteryAdminStats('demo-global-2026').config;
    mockEngine.updateMysteryConfig('demo-global-2026', { ...cfg, enabled: false });

    // Every user writes a letter before anyone drops out
    const users = ['user-alex', 'user-priya', 'user-liam', 'user-maya', 'user-sam'];
    const matchBefore: Record<string, string> = {};
    for (const u of users) {
      mockEngine.switchDemoUser(u);
      matchBefore[u] = mockEngine.getMyAssignment('demo-global-2026').recipient.userId;
      mockEngine.saveMyLetter('demo-global-2026', {
        body: `Secret note from ${u}`,
        signatureMode: 'ANONYMOUS',
        status: 'READY',
      });
    }

    // Drop user-sam; find who was giving to user-sam
    const affectedGiver = Object.entries(matchBefore).find(([, r]) => r === 'user-sam')![0];

    mockEngine.switchDemoUser('user-alex');
    const repair = mockEngine.handleDropout('demo-global-2026', 'user-sam');
    expect(repair.affectedCount).toBeGreaterThanOrEqual(1);

    // Affected giver's note is cleared and marked needsReaddressing
    mockEngine.switchDemoUser(affectedGiver);
    const clearedLetter = mockEngine.getMyLetter('demo-global-2026');
    expect(clearedLetter.note?.body).toBe('');
    expect(clearedLetter.note?.needsReaddressing).toBe(true);

    // An unaffected giver keeps their exact original letter
    const unaffectedGiver = users.find(
      (u) => u !== 'user-sam' && u !== affectedGiver && matchBefore[u] !== 'user-sam',
    )!;
    mockEngine.switchDemoUser(unaffectedGiver);
    const keptLetter = mockEngine.getMyLetter('demo-global-2026');
    if (
      mockEngine.getMyAssignment('demo-global-2026').recipient.userId ===
      matchBefore[unaffectedGiver]
    ) {
      expect(keptLetter.note?.body).toBe(`Secret note from ${unaffectedGiver}`);
      expect(keptLetter.note?.needsReaddressing).toBe(false);
    }
  });

  it('property: across random draws and dropouts, organizer API responses never contain pairings', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 4 }), (dropIndex) => {
        window.localStorage.clear();
        mockEngine.reset();
        mockEngine.switchDemoUser('user-alex');

        const drawRes = mockEngine.runDraw('demo-global-2026');
        const detailAfterDraw = mockEngine.getExchangeDetail('demo-global-2026');
        const membersAfterDraw = mockEngine.listMembers('demo-global-2026');

        const combinedDrawJson = JSON.stringify({ drawRes, detailAfterDraw, membersAfterDraw });
        expect(combinedDrawJson).not.toContain('"receiverId"');
        expect(combinedDrawJson).not.toContain('"giverId"');
        expect(combinedDrawJson).not.toContain('"assignments"');

        // Also drop a non-organizer member and re-check
        const nonHosts = ['user-priya', 'user-liam', 'user-maya', 'user-sam'];
        const dropped = nonHosts[dropIndex % nonHosts.length]!;
        const dropRes = mockEngine.handleDropout('demo-global-2026', dropped);
        const detailAfterDrop = mockEngine.getExchangeDetail('demo-global-2026');
        const membersAfterDrop = mockEngine.listMembers('demo-global-2026');

        const combinedDropJson = JSON.stringify({ dropRes, detailAfterDrop, membersAfterDrop });
        expect(combinedDropJson).not.toContain('"receiverId"');
        expect(combinedDropJson).not.toContain('"giverId"');
        expect(combinedDropJson).not.toContain('"assignments"');

        return true;
      }),
      { numRuns: 15 },
    );
  });
});
