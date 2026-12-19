import { Gift, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAppStore } from '../../store/useAppStore';
import { Button } from '../ui/button';
import { Switch } from '../ui/switch';

interface StickyNavProps {
  scrolledPastHero: boolean;
  liteMode: boolean;
  onToggleLite: () => void;
  showReplay: boolean;
  onReplayIntro: () => void;
}

export function StickyNav({
  scrolledPastHero,
  liteMode,
  onToggleLite,
  showReplay,
  onReplayIntro,
}: StickyNavProps) {
  const user = useAppStore((s) => s.user);
  const muted = useAppStore((s) => s.muted);
  const toggleMuted = useAppStore((s) => s.toggleMuted);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${
        scrolledPastHero
          ? 'border-b border-amber-300/20 bg-[#0B1B3A]/85 shadow-xl backdrop-blur-md'
          : 'bg-gradient-to-b from-[#0B1B3A]/75 to-transparent'
      }`}
    >
      <nav
        aria-label="Primary landing navigation"
        className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3"
      >
        <a href="#hero" className="flex items-center gap-2.5 text-white hover:text-amber-300">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#B3202A] shadow-md">
            <Gift className="h-5 w-5 text-[#F5C542]" aria-hidden="true" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight">
            Secret Santa, Sorted
          </span>
        </a>

        <div className="hidden items-center gap-5 text-sm font-medium text-slate-200 md:flex">
          <a href="#how-it-works" className="hover:text-[#F5C542]">
            How it works
          </a>
          <a href="#features" className="hover:text-[#F5C542]">
            Features
          </a>
          <a href="#faq" className="hover:text-[#F5C542]">
            FAQ
          </a>
        </div>

        <div className="flex items-center gap-2">
          {showReplay && !liteMode && (
            <Button
              size="sm"
              variant="ghost"
              onClick={onReplayIntro}
              aria-label="Replay intro animation"
              title="Replay intro"
            >
              <RotateCcw className="h-4 w-4 text-amber-300" />
              <span className="hidden sm:inline">Replay</span>
            </Button>
          )}

          <Button
            size="sm"
            variant="ghost"
            onClick={toggleMuted}
            aria-label={muted ? 'Unmute sleigh bells' : 'Mute sleigh bells'}
            title={muted ? 'Unmute sound' : 'Mute sound'}
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-slate-300" />
            ) : (
              <Volume2 className="h-4 w-4 text-emerald-300" />
            )}
          </Button>

          <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-slate-100">
            <Sparkles className="h-3.5 w-3.5 text-[#F5C542]" aria-hidden="true" />
            <span>Lite</span>
            <Switch
              checked={liteMode}
              onCheckedChange={onToggleLite}
              ariaLabel="Toggle Lite mode"
            />
          </div>

          <Link to={user ? '/dashboard' : '/auth'}>
            <Button size="sm" variant="outline">
              {user ? 'Dashboard' : 'Sign in'}
            </Button>
          </Link>

          <Link to={user ? '/create' : '/auth'}>
            <Button size="sm" variant="gold">
              Start
            </Button>
          </Link>
        </div>
      </nav>
    </header>
  );
}
