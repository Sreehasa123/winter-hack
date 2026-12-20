import { motion } from 'framer-motion';
import {
  Edit3,
  EyeOff,
  Flag,
  Gift,
  Maximize2,
  MessageCircle,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { WALL_POST_TYPE_LABELS } from '../../../amplify/functions/shared/memoryWallEngine';
import type {
  MemoryReactionType,
  MemoryWallPost,
} from '../../../amplify/functions/shared/types';
import { formatDateShort } from '../../lib/utils';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

interface MemoryWallCardProps {
  post: MemoryWallPost;
  currentUserId: string;
  isOrganizer: boolean;
  index: number;
  onOpenLightbox: (post: MemoryWallPost) => void;
  onToggleReaction: (postId: string, reaction: MemoryReactionType) => Promise<void>;
  onAddComment: (postId: string, text: string) => Promise<void>;
  onEdit: (post: MemoryWallPost) => void;
  onDelete: (postId: string) => Promise<void>;
  onModerate: (
    postId: string,
    action: 'HIDE_FOR_ME' | 'REPORT' | 'MODERATE_HIDE' | 'MODERATE_RESTORE',
  ) => Promise<void>;
}

const REACTIONS: Array<{ type: MemoryReactionType; emoji: string; label: string }> = [
  { type: 'LOVE', emoji: '❤️', label: 'Love' },
  { type: 'CHRISTMAS', emoji: '🎄', label: 'Christmas' },
  { type: 'FUNNY', emoji: '😂', label: 'Funny' },
  { type: 'MAGICAL', emoji: '✨', label: 'Magical' },
];

export function MemoryWallCard({
  post,
  currentUserId,
  isOrganizer,
  index,
  onOpenLightbox,
  onToggleReaction,
  onAddComment,
  onEdit,
  onDelete,
  onModerate,
}: MemoryWallCardProps) {
  const [commentText, setCommentText] = useState('');
  const [showComments, setShowComments] = useState(false);
  const [busy, setBusy] = useState(false);

  const isAuthor = post.authorUserId === currentUserId;
  const tilt = index % 3 === 0 ? '-rotate-1' : index % 3 === 1 ? 'rotate-1' : 'rotate-0';

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setBusy(true);
    try {
      await onAddComment(post.id, commentText.trim());
      setCommentText('');
      setShowComments(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: Math.min(0.3, index * 0.04) }}
      className={`mb-5 break-inside-avoid rounded-2xl border border-amber-200/25 bg-gradient-to-b from-slate-900/95 to-slate-950/95 p-4 shadow-2xl transition duration-300 hover:rotate-0 hover:border-[#F5C542]/60 ${tilt} ${
        post.moderatedHidden ? 'opacity-65 ring-2 ring-rose-500/40' : ''
      }`}
    >
      {/* Polaroid Photo / Decorative Thank-You Note Header */}
      {post.imageUrl ? (
        <button
          type="button"
          onClick={() => onOpenLightbox(post)}
          className="group relative mb-3 block w-full overflow-hidden rounded-xl border border-white/15 bg-slate-950 text-left"
          aria-label={`View full memory: ${post.title}`}
        >
          <img
            src={post.imageUrl}
            alt={post.title}
            className="max-h-72 w-full object-cover transition duration-300 group-hover:scale-105"
          />
          <span className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-full bg-slate-950/80 px-2.5 py-1 text-[11px] text-amber-200 opacity-90 backdrop-blur">
            <Maximize2 className="h-3 w-3" /> View
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onOpenLightbox(post)}
          className="mb-3 block w-full rounded-xl border border-amber-300/30 bg-gradient-to-br from-[#B3202A]/30 via-[#0B132B] to-[#0F5132]/35 p-5 text-center transition hover:border-[#F5C542]/60"
        >
          <Sparkles className="mx-auto h-6 w-6 text-[#F5C542]" />
          <div className="mt-2 font-display text-lg font-bold text-white">{post.title}</div>
          <p className="mt-1.5 text-sm italic leading-relaxed text-amber-100">
            &ldquo;{post.caption}&rdquo;
          </p>
        </button>
      )}

      {/* Meta & Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge
          variant={
            post.type === 'GIFT_PHOTO'
              ? 'gold'
              : post.type === 'THANK_YOU_NOTE'
                ? 'red'
                : post.type === 'GROUP_PICTURE'
                  ? 'green'
                  : 'muted'
          }
        >
          {WALL_POST_TYPE_LABELS[post.type]}
        </Badge>
        <span className="text-[11px] text-slate-400">{formatDateShort(post.eventDate)}</span>
      </div>

      {post.moderatedHidden && (
        <div className="mt-2 rounded-lg border border-rose-400/40 bg-rose-950/40 px-2.5 py-1 text-[11px] text-rose-200">
          Hidden by organizer moderation
        </div>
      )}

      {/* Title & Caption */}
      {post.imageUrl && (
        <div className="mt-2.5">
          <h3 className="font-display text-lg font-bold text-white">{post.title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-200">{post.caption}</p>
        </div>
      )}

      {post.reactionNote && (
        <div className="mt-2 rounded-xl border border-amber-300/25 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-100">
          <Gift className="mr-1 inline h-3.5 w-3.5 text-[#F5C542]" />
          Reaction: {post.reactionNote}
        </div>
      )}

      {post.connectedSantaName && (
        <div className="mt-2 rounded-xl border border-emerald-400/35 bg-emerald-950/40 px-3 py-1.5 text-xs text-emerald-200">
          🎅 Secret Santa Revealed: <strong>{post.connectedSantaName}</strong>
        </div>
      )}

      {post.taggedNames.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1 text-[11px] text-slate-300">
          <Users className="h-3.5 w-3.5 text-sky-300" />
          <span>With: {post.taggedNames.join(', ')}</span>
        </div>
      )}

      <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
        <span>
          Shared by <strong className="text-slate-200">{post.authorName}</strong>
        </span>
        {post.reports.length > 0 && isOrganizer && (
          <span className="text-rose-300">{post.reports.length} report(s)</span>
        )}
      </div>

      {/* Reactions Bar */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-3">
        {REACTIONS.map((r) => {
          const users = post.reactions[r.type] ?? [];
          const reacted = users.includes(currentUserId);
          return (
            <button
              key={r.type}
              type="button"
              onClick={() => void onToggleReaction(post.id, r.type)}
              aria-label={`${r.label} reaction (${users.length})`}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition ${
                reacted
                  ? 'border-[#F5C542] bg-[#F5C542]/20 text-amber-200'
                  : 'border-white/15 bg-white/5 text-slate-300 hover:border-white/30'
              }`}
            >
              <span>{r.emoji}</span>
              <span>{users.length}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setShowComments((prev) => !prev)}
          className="ml-auto inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-slate-300 hover:border-white/30"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          <span>{post.comments.length}</span>
        </button>
      </div>

      {/* Comments Section */}
      {showComments && (
        <div className="mt-3 space-y-2.5 border-t border-white/10 pt-3">
          {post.comments.length === 0 ? (
            <p className="text-xs text-slate-400">No comments yet — leave a festive note!</p>
          ) : (
            <ul className="space-y-1.5 text-xs">
              {post.comments.map((c) => (
                <li
                  key={c.id}
                  className="rounded-lg border border-white/10 bg-slate-950/60 px-2.5 py-1.5 text-slate-200"
                >
                  <span className="font-semibold text-amber-200">{c.authorName}: </span>
                  <span>{c.text}</span>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={handleCommentSubmit} className="flex gap-1.5">
            <Input
              aria-label={`Add comment to ${post.title}`}
              placeholder="Write a warm comment..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              className="h-8 text-xs"
            />
            <Button type="submit" size="sm" variant="secondary" disabled={busy || !commentText.trim()}>
              <Send className="h-3.5 w-3.5" />
            </Button>
          </form>
        </div>
      )}

      {/* Owner & Moderation Actions */}
      <div className="mt-3 flex flex-wrap items-center justify-end gap-1.5 border-t border-white/10 pt-2.5">
        {isAuthor && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onEdit(post)}
            aria-label={`Edit wall post ${post.title}`}
          >
            <Edit3 className="h-3.5 w-3.5 text-amber-300" />
          </Button>
        )}
        {(isAuthor || isOrganizer) && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => void onDelete(post.id)}
            aria-label={`Delete wall post ${post.title}`}
          >
            <Trash2 className="h-3.5 w-3.5 text-rose-300" />
          </Button>
        )}
        {!isAuthor && (
          <>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              title="Hide from my wall"
              onClick={() => void onModerate(post.id, 'HIDE_FOR_ME')}
            >
              <EyeOff className="h-3.5 w-3.5 text-slate-400" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              title="Report inappropriate content"
              onClick={() => void onModerate(post.id, 'REPORT')}
            >
              <Flag className="h-3.5 w-3.5 text-amber-300" />
            </Button>
          </>
        )}
        {isOrganizer && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            title={post.moderatedHidden ? 'Restore post' : 'Moderate hide'}
            onClick={() =>
              void onModerate(post.id, post.moderatedHidden ? 'MODERATE_RESTORE' : 'MODERATE_HIDE')
            }
          >
            <ShieldAlert className="h-3.5 w-3.5 text-emerald-300" />
          </Button>
        )}
      </div>
    </motion.article>
  );
}
