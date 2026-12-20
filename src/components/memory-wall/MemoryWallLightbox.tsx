import { Sparkles, Users, X } from 'lucide-react';
import { WALL_POST_TYPE_LABELS } from '../../../amplify/functions/shared/memoryWallEngine';
import type { MemoryWallPost } from '../../../amplify/functions/shared/types';
import { formatDateShort } from '../../lib/utils';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

interface MemoryWallLightboxProps {
  post: MemoryWallPost | null;
  onClose: () => void;
}

export function MemoryWallLightbox({ post, onClose }: MemoryWallLightboxProps) {
  if (!post) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={post.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-amber-300/40 bg-[#0B132B] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="gold">{WALL_POST_TYPE_LABELS[post.type]}</Badge>
            <span className="text-xs text-slate-300">{formatDateShort(post.eventDate)}</span>
          </div>
          <Button type="button" size="sm" variant="ghost" onClick={onClose} aria-label="Close lightbox">
            <X className="h-4 w-4" /> Close
          </Button>
        </div>

        {post.imageUrl ? (
          <img
            src={post.imageUrl}
            alt={post.title}
            className="mx-auto max-h-[55vh] w-full rounded-xl border border-white/15 bg-slate-950 object-contain"
          />
        ) : (
          <div className="rounded-xl border border-amber-300/30 bg-gradient-to-br from-[#B3202A]/30 via-slate-950 to-[#0F5132]/35 p-8 text-center">
            <Sparkles className="mx-auto h-8 w-8 text-[#F5C542]" />
            <p className="mt-3 text-lg italic text-amber-100">&ldquo;{post.caption}&rdquo;</p>
          </div>
        )}

        <div className="mt-4 space-y-2">
          <h2 className="font-display text-2xl font-bold text-white">{post.title}</h2>
          <p className="text-sm text-slate-200">{post.caption}</p>
          {post.reactionNote && (
            <p className="text-xs text-amber-200">Reaction: {post.reactionNote}</p>
          )}
          {post.connectedSantaName && (
            <p className="text-xs text-emerald-300">
              🎅 Secret Santa: <strong>{post.connectedSantaName}</strong>
            </p>
          )}
          {post.taggedNames.length > 0 && (
            <p className="flex items-center gap-1.5 text-xs text-slate-300">
              <Users className="h-3.5 w-3.5 text-sky-300" />
              Tagged: {post.taggedNames.join(', ')}
            </p>
          )}
          <p className="text-xs text-slate-400">Uploaded by {post.authorName}</p>
        </div>
      </div>
    </div>
  );
}
