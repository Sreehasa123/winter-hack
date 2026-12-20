import { BookOpen, Sparkles, X } from 'lucide-react';
import type { MemoryAlbumStory, MemoryWallPost } from '../../../amplify/functions/shared/types';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

interface ChristmasStoryAlbumModalProps {
  story: MemoryAlbumStory | null;
  posts: MemoryWallPost[];
  onClose: () => void;
}

export function ChristmasStoryAlbumModal({
  story,
  posts,
  onClose,
}: ChristmasStoryAlbumModalProps) {
  if (!story) return null;

  const postById = new Map(posts.map((p) => [p.id, p]));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={story.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-amber-300/45 bg-gradient-to-b from-[#0B132B] via-[#131a38] to-[#0B132B] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="gold">
                <BookOpen className="h-3.5 w-3.5" /> Christmas Story Scrapbook
              </Badge>
              <Badge variant={story.source === 'gemini_ai' ? 'green' : 'muted'}>
                {story.modelLabel}
              </Badge>
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
              {story.title}
            </h2>
          </div>

          <Button type="button" size="sm" variant="ghost" onClick={onClose}>
            <X className="h-4 w-4" /> Close
          </Button>
        </div>

        <div className="mt-4 rounded-xl border border-amber-300/30 bg-amber-500/10 p-4">
          <p className="text-sm leading-relaxed text-amber-50">{story.summary}</p>
          <div className="mt-2 text-xs text-amber-300">
            Compiled from {story.totalMemoriesIncluded} shared celebration memor
            {story.totalMemoriesIncluded === 1 ? 'y' : 'ies'}.
          </div>
        </div>

        <div className="mt-6 space-y-5">
          {story.sections.map((section, idx) => (
            <section
              key={section.phaseTitle}
              className="rounded-2xl border border-white/15 bg-slate-950/60 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#F5C542]">
                  <Sparkles className="h-4 w-4" />
                  Chapter {idx + 1}: {section.phaseTitle}
                </h3>
                <Badge variant="muted">{section.dateRange}</Badge>
              </div>

              <p className="mt-2 text-sm leading-relaxed text-slate-200">{section.narrative}</p>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {section.highlightPostIds.map((pid) => {
                  const p = postById.get(pid);
                  if (!p) return null;
                  return (
                    <div
                      key={pid}
                      className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-2.5"
                    >
                      {p.imageUrl && (
                        <img
                          src={p.imageUrl}
                          alt={p.title}
                          className="h-14 w-14 shrink-0 rounded-lg object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-white">{p.title}</div>
                        <div className="truncate text-[11px] text-slate-300">by {p.authorName}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
