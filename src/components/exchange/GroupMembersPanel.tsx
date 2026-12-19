import {
  CheckCircle2,
  Copy,
  Crown,
  Lock,
  Mail,
  RefreshCw,
  ScrollText,
  UserMinus,
  Users,
} from 'lucide-react';
import type { ExchangeStatus, MemberRosterView } from '../../../amplify/functions/shared/types';
import { formatDateShort } from '../../lib/utils';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Skeleton } from '../ui/skeleton';

interface GroupMembersPanelProps {
  members: MemberRosterView[];
  joinedCount: number;
  isOrganizer: boolean;
  organizerId: string;
  exchangeStatus: ExchangeStatus;
  inviteCode?: string;
  loading?: boolean;
  busy?: boolean;
  onHoverMember?: (userId: string | null) => void;
  onCopyInviteLink?: () => void;
  onCopyInviteCode?: () => void;
  onRotateInvite?: () => void;
  onResendInvites?: () => void;
  onRemoveMember?: (userId: string, displayName: string) => void;
  onTransferOrganizer?: (userId: string, displayName: string) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]?.slice(0, 2).toUpperCase() ?? '?';
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
}

export function GroupMembersPanel({
  members,
  joinedCount,
  isOrganizer,
  organizerId,
  exchangeStatus,
  inviteCode,
  loading = false,
  busy = false,
  onHoverMember,
  onCopyInviteLink,
  onCopyInviteCode,
  onRotateInvite,
  onResendInvites,
  onRemoveMember,
  onTransferOrganizer,
}: GroupMembersPanelProps) {
  const activeCount = members.filter((m) => m.status === 'ACTIVE').length;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#F5C542]" />
            {isOrganizer ? 'Group Members' : 'Group Roster'}
          </CardTitle>
          <Badge variant="gold">{joinedCount} joined</Badge>
        </div>
        <CardDescription>
          {isOrganizer
            ? 'Live view as friends join via your shared invite link or code.'
            : 'See who is participating in this gift exchange across cities.'}
        </CardDescription>

        {/* Visible privacy guarantee */}
        <div
          role="note"
          className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-100"
        >
          <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
          <span>You can see who&apos;s in the group, not who drew whom.</span>
        </div>
      </CardHeader>

      {isOrganizer && inviteCode && inviteCode !== 'HIDDEN' && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/15 bg-slate-950/50 px-4 py-3">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Invite Code</div>
            <code className="font-display text-lg font-bold text-[#F5C542]">{inviteCode}</code>
          </div>
          <div className="flex flex-wrap gap-2">
            {onCopyInviteLink && (
              <Button size="sm" variant="gold" onClick={onCopyInviteLink}>
                <Copy className="h-3.5 w-3.5" /> Copy Invite Link
              </Button>
            )}
            {onCopyInviteCode && (
              <Button size="sm" variant="outline" onClick={onCopyInviteCode}>
                Copy Code
              </Button>
            )}
            {onRotateInvite && (
              <Button size="sm" variant="ghost" disabled={busy} onClick={onRotateInvite}>
                <RefreshCw className="h-3.5 w-3.5" /> Revoke & New Code
              </Button>
            )}
            {onResendInvites && (
              <Button size="sm" variant="secondary" disabled={busy} onClick={onResendInvites}>
                <Mail className="h-3.5 w-3.5" /> Resend Invite
              </Button>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-2.5" aria-label="Loading group members">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : members.length <= 1 && isOrganizer ? (
        <div className="space-y-3">
          <div className="rounded-xl border border-dashed border-amber-300/35 bg-amber-400/5 p-4 text-center text-sm text-amber-100">
            Share your invite link to bring your friends in
          </div>
          <ul className="space-y-2.5">
            {members.map((m) => (
              <li
                key={m.userId}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: m.ribbonColor }}
                  >
                    {getInitials(m.displayName)}
                  </span>
                  <div>
                    <div className="font-medium text-white">{m.displayName} (Host)</div>
                    <div className="text-xs text-slate-400">{m.city}</div>
                  </div>
                </div>
                <Badge variant="gold">{m.status}</Badge>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ul className="space-y-2.5" aria-label="Members list">
          {members.map((m) => (
            <li
              key={m.userId}
              onMouseEnter={() => onHoverMember?.(m.userId)}
              onMouseLeave={() => onHoverMember?.(null)}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 transition hover:border-[#F5C542]/45"
            >
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow"
                  style={{ backgroundColor: m.ribbonColor }}
                >
                  {getInitials(m.displayName)}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2 font-medium text-white">
                    <span>{m.displayName}</span>
                    {m.userId === organizerId && <Badge variant="muted">Host</Badge>}
                    <Badge
                      variant={
                        m.status === 'ACTIVE' ? 'green' : m.status === 'DROPPED' ? 'red' : 'gold'
                      }
                    >
                      {m.status}
                    </Badge>
                  </div>
                  <div className="mt-0.5 flex flex-wrap gap-2 text-xs text-slate-400">
                    <span>{m.city}</span>
                    {isOrganizer && m.email && <span>• {m.email}</span>}
                    {isOrganizer && m.joinedAt && (
                      <span>• Joined {formatDateShort(m.joinedAt)}</span>
                    )}
                  </div>
                </div>
              </div>

              {isOrganizer && (
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={m.wishlistReady ? 'green' : 'muted'}>
                    <CheckCircle2 className="h-3 w-3" />
                    {m.wishlistReady ? 'Wishlist done' : 'Wishlist pending'}
                  </Badge>
                  {exchangeStatus !== 'OPEN' && (
                    <Badge variant={m.letterWritten ? 'gold' : 'muted'}>
                      <ScrollText className="h-3 w-3" />
                      {m.letterWritten ? 'Letter written' : 'No letter yet'}
                    </Badge>
                  )}
                  {m.status === 'ACTIVE' && m.userId !== organizerId && onTransferOrganizer && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      title="Make host"
                      aria-label={`Transfer host role to ${m.displayName}`}
                      onClick={() => onTransferOrganizer(m.userId, m.displayName)}
                    >
                      <Crown className="h-4 w-4 text-amber-300" />
                    </Button>
                  )}
                  {m.status === 'ACTIVE' && activeCount > 3 && onRemoveMember && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      title="Remove member"
                      aria-label={`Remove ${m.displayName}`}
                      onClick={() => onRemoveMember(m.userId, m.displayName)}
                    >
                      <UserMinus className="h-4 w-4 text-rose-300" />
                    </Button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
