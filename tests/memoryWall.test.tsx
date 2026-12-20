import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { mockEngine } from '../src/lib/mockEngine';
import MemoryWall from '../src/pages/MemoryWall';
import { useAppStore } from '../src/store/useAppStore';

const EX_ID = 'demo-global-2026';

describe('Secret Santa Memory Wall', () => {
  beforeEach(() => {
    mockEngine.reset();
    useAppStore.setState({
      liteMode: true,
      user: {
        userId: 'user-alex',
        email: 'alex@northpole.dev',
        displayName: 'Alex Rivera',
      },
    });
  });

  it('allows participants to upload gift photos, thank-you notes, and group pictures with consent', () => {
    mockEngine.switchDemoUser('user-priya');

    const gift = mockEngine.createMemoryWallPost(EX_ID, {
      type: 'GIFT_PHOTO',
      title: 'Ceramic Pour-Over Set',
      caption: 'Love this warm ceramic dripper!',
      reactionNote: 'Best surprise morning coffee!',
      imageUrl: 'data:image/png;base64,iVBORw0KGgo=',
      eventDate: '2026-12-25',
      timelinePhase: 'CHRISTMAS_CELEBRATION',
      taggedUserIds: [],
      consentConfirmed: true,
      mentionSecretSanta: true,
      includeInAlbum: true,
    });
    expect(gift.type).toBe('GIFT_PHOTO');

    const note = mockEngine.createMemoryWallPost(EX_ID, {
      type: 'THANK_YOU_NOTE',
      title: 'Heartfelt Thanks!',
      caption: 'Thank you so much for the cozy gift ❤️🎄',
      eventDate: '2026-12-26',
      timelinePhase: 'AFTER_CELEBRATION',
      taggedUserIds: [],
      consentConfirmed: true,
      mentionSecretSanta: true,
      includeInAlbum: true,
    });
    expect(note.type).toBe('THANK_YOU_NOTE');

    // Group picture without consent must be rejected
    expect(() =>
      mockEngine.createMemoryWallPost(EX_ID, {
        type: 'GROUP_PICTURE',
        title: 'Holiday Dinner',
        caption: 'Everyone smiling together!',
        eventDate: '2026-12-26',
        timelinePhase: 'SPECIAL_MOMENTS',
        taggedUserIds: ['user-alex', 'user-liam'],
        consentConfirmed: false,
        mentionSecretSanta: false,
        includeInAlbum: true,
      }),
    ).toThrow(/consent/i);

    const group = mockEngine.createMemoryWallPost(EX_ID, {
      type: 'GROUP_PICTURE',
      title: 'Holiday Dinner',
      caption: 'Everyone smiling together!',
      eventDate: '2026-12-26',
      timelinePhase: 'SPECIAL_MOMENTS',
      taggedUserIds: ['user-alex', 'user-liam'],
      consentConfirmed: true,
      mentionSecretSanta: false,
      includeInAlbum: true,
    });
    expect(group.taggedNames).toEqual(['Alex Rivera', 'Liam Chen']);
  });

  it('prevents duplicate reactions per user and supports comments', () => {
    mockEngine.switchDemoUser('user-sam');
    const wall = mockEngine.getMemoryWall(EX_ID);
    const target = wall.posts[0]!;
    const initialLove = target.reactions.LOVE.length;

    const afterAdd = mockEngine.toggleMemoryWallReaction(EX_ID, target.id, 'LOVE');
    expect(afterAdd.reactions.LOVE.filter((id) => id === 'user-sam')).toHaveLength(1);
    expect(afterAdd.reactions.LOVE.length).toBe(initialLove + 1);

    // Clicking same reaction again toggles it off rather than duplicating
    const afterToggleOff = mockEngine.toggleMemoryWallReaction(EX_ID, target.id, 'LOVE');
    expect(afterToggleOff.reactions.LOVE.filter((id) => id === 'user-sam')).toHaveLength(0);
    expect(afterToggleOff.reactions.LOVE.length).toBe(initialLove);

    const comment = mockEngine.addMemoryWallComment(EX_ID, target.id, 'Such a warm holiday shot!');
    expect(comment.authorName).toBe('Sam Patel');
    expect(comment.text).toBe('Such a warm holiday shot!');

    expect(() => mockEngine.addMemoryWallComment(EX_ID, target.id, '   ')).toThrow(/empty/i);
  });

  it('blocks unauthorized non-participants and restricts edit/delete permissions', () => {
    mockEngine.switchDemoUser('user-priya');
    const post = mockEngine.createMemoryWallPost(EX_ID, {
      type: 'EVENT_MEMORY',
      title: 'Priya Wrapping Station',
      caption: 'Wrapping gifts with pine cones',
      eventDate: '2026-12-24',
      timelinePhase: 'CHRISTMAS_EVE',
      taggedUserIds: [],
      consentConfirmed: true,
      mentionSecretSanta: false,
      includeInAlbum: true,
    });

    // Non-author regular participant cannot edit or delete Priya's post
    mockEngine.switchDemoUser('user-liam');
    expect(() =>
      mockEngine.updateMemoryWallPost(EX_ID, post.id, {
        type: 'EVENT_MEMORY',
        title: 'Hacked Title',
        caption: 'Hacked',
        eventDate: '2026-12-24',
        timelinePhase: 'CHRISTMAS_EVE',
        taggedUserIds: [],
        consentConfirmed: true,
        mentionSecretSanta: false,
        includeInAlbum: true,
      }),
    ).toThrow(/Only the uploader/i);
    expect(() => mockEngine.deleteMemoryWallPost(EX_ID, post.id)).toThrow(
      /Only the uploader or organizer/i,
    );

    // Outsider cannot access event Memory Wall
    mockEngine.signInEmail('outsider@example.com', 'Outsider', 'Paris');
    expect(() => mockEngine.getMemoryWall(EX_ID)).toThrow(/Only event participants/i);

    // Author can delete own upload
    mockEngine.switchDemoUser('user-priya');
    mockEngine.deleteMemoryWallPost(EX_ID, post.id);
    const updatedWall = mockEngine.getMemoryWall(EX_ID);
    expect(updatedWall.posts.some((p) => p.id === post.id)).toBe(false);
  });

  it('keeps Secret Santa hidden before reveal and generates grounded Christmas Story album', () => {
    mockEngine.switchDemoUser('user-alex');
    mockEngine.runDraw(EX_ID, true);
    const actualPriyaSanta = mockEngine
      .getAllPairingsForAdmin(EX_ID)
      .find((p) => p.receiverId === 'user-priya')!;

    // Before Priya solves Mystery Detective, connectedSantaName must NOT be exposed
    mockEngine.switchDemoUser('user-priya');
    const beforeReveal = mockEngine.getMemoryWall(EX_ID);
    const priyaGiftPostBefore = beforeReveal.posts.find((p) => p.id === 'wall-seed-2')!;
    expect(priyaGiftPostBefore.connectedSantaName).toBeUndefined();

    // After Priya guesses correctly, "The Secret Behind the Gift" connects her Santa
    mockEngine.submitMysteryGuess(EX_ID, actualPriyaSanta.giverId);
    const afterReveal = mockEngine.getMemoryWall(EX_ID);
    const priyaGiftPostAfter = afterReveal.posts.find((p) => p.id === 'wall-seed-2')!;
    expect(priyaGiftPostAfter.connectedSantaName).toBe(actualPriyaSanta.giverName);

    // AI Memory Album Generator compiles strictly from actual uploaded posts chronologically
    const story = mockEngine.generateMemoryAlbumStory(EX_ID);
    expect(story.source).toBe('demo_rule_engine');
    expect(story.totalMemoriesIncluded).toBe(4);
    expect(story.title).toContain('Global Friends Christmas 2026');
    expect(story.sections.length).toBeGreaterThanOrEqual(3);
    expect(story.sections[0]!.phaseTitle).toContain('Christmas Eve');
  });

  it('renders MemoryWall page with filters, timeline, and Christmas Story album modal', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={[`/exchange/${EX_ID}/memory-wall`]}>
        <Routes>
          <Route path="/exchange/:exchangeId/memory-wall" element={<MemoryWall />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Our Christmas Memories ❤️/i)).toBeInTheDocument();
    });
    expect(
      screen.getByText(/Every gift has a story\. Every moment becomes a memory\./i),
    ).toBeInTheDocument();
    expect(screen.getByText(/4 Total Memories/i)).toBeInTheDocument();

    // Filter by Gift Photos
    await user.click(screen.getByRole('button', { name: 'Gift Photos' }));
    expect(screen.getByText('Artisanal Matcha Whisk & Ceramic Bowl')).toBeInTheDocument();
    expect(screen.queryByText('Five-City Holiday Video Toast')).not.toBeInTheDocument();

    // Reset filter and switch to Christmas Timeline
    await user.click(screen.getByRole('button', { name: /All \(4\)/i }));
    await user.click(screen.getByRole('button', { name: /Christmas Timeline/i }));
    expect(
      screen.getByText(/Christmas Eve – Gift Exchange Preparation/i),
    ).toBeInTheDocument();

    // Generate Christmas Story Album
    await user.click(screen.getByRole('button', { name: /Create Our Christmas Story/i }));
    await waitFor(() => {
      expect(screen.getByText(/Christmas Story Scrapbook/i)).toBeInTheDocument();
    });
  }, 15000);
});
