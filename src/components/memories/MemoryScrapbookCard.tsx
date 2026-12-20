import { motion } from 'framer-motion';
import {
  Award,
  Cake,
  Edit3,
  Gamepad2,
  Gift,
  GraduationCap,
  Heart,
  Lock,
  MapPin,
  Share2,
  Sparkles,
  Smile,
  Trash2,
} from 'lucide-react';
import { MEMORY_CATEGORY_LABELS } from '../../../amplify/functions/shared/memoryGiftEngine';
import type { MemoryCategory, MemoryRecord } from '../../../amplify/functions/shared/types';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

interface MemoryScrapbookCardProps {
  memory: MemoryRecord;
  currency: string;
  index: number;
  onEdit: (memory: MemoryRecord) => void;
  onDelete: (memoryId: string) => void;
}

const CATEGORY_ICONS: Record<MemoryCategory, typeof Heart> = {
  CHILDHOOD: Sparkles,
  CELEBRATION: Cake,
  SCHOOL_COLLEGE: GraduationCap,
  HOBBIES: Heart,
  MEDIA_GAMES: Gamepad2,
  ACHIEVEMENT: Award,
  FAVOURITE_PLACES: MapPin,
  HAPPY_THINGS: Smile,
  WISH_DREAM: Gift,
};

export function MemoryScrapbookCard({
  memory,
  currency,
  index,
  onEdit,
  onDelete,
}: MemoryScrapbookCardProps) {
  const Icon = CATEGORY_ICONS[memory.category] ?? Sparkles;
  const tilt = index % 2 === 0 ? '-rotate-1' : 'rotate-1';

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: index * 0.05 }}
      className={`group flex flex-col justify-between rounded-2xl border border-amber-200/25 bg-gradient-to-b from-slate-900/95 to-slate-950/95 p-4 shadow-xl transition hover:rotate-0 hover:border-[#F5C542]/60 ${tilt}`}
    >
      <div className="space-y-3">
        {/* Polaroid Frame Top */}
        <div className="relative overflow-hidden rounded-xl border border-white/15 bg-slate-950">
          {memory.imageDataUrl ? (
            <img
              src={memory.imageDataUrl}
              alt={memory.title}
              className="h-36 w-full object-cover transition duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-28 w-full flex-col items-center justify-center bg-gradient-to-br from-[#B3202A]/25 via-[#0B132B] to-[#0F5132]/30 p-3 text-center">
              <Icon className="h-8 w-8 text-[#F5C542]" />
              <span className="mt-1.5 text-[11px] font-medium text-amber-200/90">
                {MEMORY_CATEGORY_LABELS[memory.category]}
              </span>
            </div>
          )}
          <div className="absolute right-2 top-2">
            <Badge variant={memory.shareForRecommendations ? 'green' : 'muted'}>
              {memory.shareForRecommendations ? (
                <>
                  <Share2 className="h-3 w-3" /> Used for Gifts
                </>
              ) : (
                <>
                  <Lock className="h-3 w-3" /> Private Only
                </>
              )}
            </Badge>
          </div>
        </div>

        {/* Scrapbook Content */}
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
            <Icon className="h-3.5 w-3.5" />
            {MEMORY_CATEGORY_LABELS[memory.category]}
          </div>
          <h3 className="mt-1 font-display text-lg font-bold text-white">{memory.title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">{memory.description}</p>
        </div>

        {(memory.interests.length > 0 || memory.budgetPreference) && (
          <div className="flex flex-wrap gap-1.5">
            {memory.interests.map((tag) => (
              <Badge key={tag} variant="gold">
                {tag}
              </Badge>
            ))}
            {memory.budgetPreference && (
              <Badge variant="muted">
                Pref: {memory.budgetPreference} {currency}
              </Badge>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-end gap-2 border-t border-white/10 pt-3">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={`Edit memory ${memory.title}`}
          onClick={() => onEdit(memory)}
        >
          <Edit3 className="h-3.5 w-3.5 text-amber-300" /> Edit
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={`Delete memory ${memory.title}`}
          onClick={() => onDelete(memory.id)}
        >
          <Trash2 className="h-3.5 w-3.5 text-rose-300" /> Delete
        </Button>
      </div>
    </motion.article>
  );
}
