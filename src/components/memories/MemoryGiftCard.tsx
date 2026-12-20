import { motion } from 'framer-motion';
import {
  Award,
  BookOpen,
  Compass,
  Gamepad2,
  Gift,
  Heart,
  Music,
  Palette,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { MemoryGiftCategory, MemoryGiftSuggestion } from '../../../amplify/functions/shared/types';
import { formatBudget } from '../../lib/utils';
import { Badge } from '../ui/badge';

interface MemoryGiftCardProps {
  suggestion: MemoryGiftSuggestion;
  index?: number;
}

const CATEGORY_STYLES: Record<
  MemoryGiftCategory,
  { badgeVariant: 'gold' | 'green' | 'red'; gradient: string; accent: string }
> = {
  NOSTALGIA: {
    badgeVariant: 'gold',
    gradient: 'from-amber-500/20 via-rose-500/10 to-slate-900/90',
    accent: 'text-amber-300',
  },
  PASSION: {
    badgeVariant: 'green',
    gradient: 'from-emerald-500/20 via-sky-500/10 to-slate-900/90',
    accent: 'text-emerald-300',
  },
  EMOTIONAL_SURPRISE: {
    badgeVariant: 'red',
    gradient: 'from-rose-500/20 via-amber-500/10 to-slate-900/90',
    accent: 'text-rose-300',
  },
};

function MotifIllustration({ motif, category }: { motif: string; category: MemoryGiftCategory }) {
  const style = CATEGORY_STYLES[category];
  const Icon =
    motif === 'retro-gaming'
      ? Gamepad2
      : motif === 'music-vinyl'
        ? Music
        : motif === 'travel-compass' || motif === 'passion-compass'
          ? Compass
          : motif === 'books-lantern'
            ? BookOpen
            : motif === 'art-palette'
              ? Palette
              : motif === 'star-trophy'
                ? Award
                : motif === 'emotional-heart'
                  ? Heart
                  : Gift;

  return (
    <div
      className={`relative flex h-28 w-full items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br ${style.gradient}`}
    >
      <div className="absolute -left-6 -top-6 h-20 w-20 rounded-full bg-amber-300/10 blur-xl" />
      <div className="absolute -bottom-6 -right-6 h-20 w-20 rounded-full bg-rose-400/10 blur-xl" />
      <div className="relative flex items-center gap-3">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-slate-950/70 shadow-lg">
          <Icon className={`h-7 w-7 ${style.accent}`} />
        </span>
        <Sparkles className="h-5 w-5 animate-pulse text-[#F5C542]" />
      </div>
    </div>
  );
}

export function MemoryGiftCard({ suggestion, index = 0 }: MemoryGiftCardProps) {
  const style = CATEGORY_STYLES[suggestion.category];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.07 }}
      className="flex flex-col justify-between gap-4 rounded-2xl border border-white/15 bg-slate-950/75 p-4 shadow-xl backdrop-blur transition hover:border-[#F5C542]/50"
    >
      <div className="space-y-3">
        <MotifIllustration motif={suggestion.visualMotif} category={suggestion.category} />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant={style.badgeVariant}>{suggestion.categoryLabel}</Badge>
          <span className="font-display text-sm font-bold text-[#F5C542]">
            ~{formatBudget(suggestion.estimatedPrice, suggestion.currency)}
          </span>
        </div>

        <div>
          <h4 className="font-display text-lg font-bold text-white">{suggestion.giftName}</h4>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">{suggestion.description}</p>
        </div>

        {/* AI Gift Story Generator Section */}
        <div className="rounded-xl border border-amber-300/30 bg-amber-500/10 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
            <Heart className="h-3.5 w-3.5 text-rose-300" />
            Why This Gift Is Special
          </div>
          <p className="mt-1 text-xs leading-relaxed text-amber-50">
            {suggestion.whyThisGiftIsSpecial}
          </p>
        </div>

        <div>
          <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
            <Wand2 className="h-3 w-3" /> Personalization Ideas
          </div>
          <ul className="mt-1.5 space-y-1 text-xs text-slate-300">
            {suggestion.personalizationIdeas.map((idea) => (
              <li key={idea} className="flex items-start gap-1.5">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F5C542]" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 border-t border-white/10 pt-2.5">
        {suggestion.matchedThemes.map((theme) => (
          <Badge key={theme} variant="muted">
            {theme}
          </Badge>
        ))}
      </div>
    </motion.div>
  );
}
