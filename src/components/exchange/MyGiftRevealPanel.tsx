import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { CalendarClock, FastForward, Flag, Gift, Heart, Lock, Send, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useCountdown } from '../../hooks/useCountdown';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import type { IncomingGiftNoteResponse } from '../../lib/mockEngine';
import { playUnwrap } from '../../lib/sound';
import { formatDateShort } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';

interface MyGiftRevealPanelProps {
  revealOpen: boolean;
  exchangeDate: string;
  revealOpenAt?: string;
  note: IncomingGiftNoteResponse | null;
  onLoadNote: () => Promise<void>;
  onSendThankYou: (text: string) => Promise<void>;
  onReportNote: (reason: string) => Promise<void>;
}

export function MyGiftRevealPanel({
  revealOpen,
  exchangeDate,
  revealOpenAt,
  note,
  onLoadNote,
  onSendThankYou,
  onReportNote,
}: MyGiftRevealPanelProps) {
  const liteMode = useAppStore((s) => s.liteMode);
  const muted = useAppStore((s) => s.muted);
  const reducedMotion = useReducedMotion() || liteMode;
  const countdown = useCountdown(exchangeDate);

  const [unwrapped, setUnwrapped] = useState(Boolean(note?.openedAt));
  const [shaking, setShaking] = useState(false);
  const [thankYouText, setThankYouText] = useState('');
  const [busy, setBusy] = useState(false);
  const [reported, setReported] = useState(false);

  const triggerConfettiAndUnwrap = async (skipAnim = false) => {
    setBusy(true);
    if (!skipAnim && !reducedMotion) {
      setShaking(true);
      await new Promise((r) => window.setTimeout(r, 700));
      setShaking(false);
    }
    try {
      await onLoadNote();
      setUnwrapped(true);
      playUnwrap(muted);
      if (!reducedMotion) {
        void confetti({
          particleCount: 90,
          spread: 75,
          origin: { y: 0.55 },
          colors: ['#B3202A', '#0F5132', '#F5C542', '#F8FAFC'],
        });
      }
    } finally {
      setBusy(false);
    }
  };

  if (!revealOpen) {
    return (
      <Card className="mx-auto max-w-2xl text-center">
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-3xl border border-amber-300/40 bg-[#B3202A] shadow-glow">
          <Lock className="h-9 w-9 text-[#F5C542]" />
        </div>
        <Badge variant="gold" className="mb-3">
          Wrapped & Sealed
        </Badge>
        <h2 className="font-display text-2xl font-bold text-white">
          Your Secret Santa has a surprise for you
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-300">
          Your gift and Santa letter unlock once the organizer presses{' '}
          <strong>Open the Gifts</strong>
          {revealOpenAt ? ` (scheduled for ${formatDateShort(revealOpenAt)})` : ' on exchange day'}.
        </p>
        <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm text-amber-200">
          <CalendarClock className="h-4 w-4 text-[#F5C542]" />
          {countdown.isPast
            ? `Exchange day (${formatDateShort(exchangeDate)}) — waiting for host to open gifts`
            : `${countdown.days}d ${countdown.hours}h ${countdown.minutes}m until ${formatDateShort(exchangeDate)}`}
        </div>
      </Card>
    );
  }

  if (!unwrapped || !note) {
    return (
      <Card className="mx-auto max-w-2xl text-center">
        <CardHeader>
          <Badge variant="green" className="mx-auto mb-2">
            <Sparkles className="h-3.5 w-3.5" /> Gifts Are Open!
          </Badge>
          <CardTitle className="text-2xl">Tap your gift to open your Santa letter</CardTitle>
          <CardDescription>
            Unwrap your surprise and read the note written specially for you.
          </CardDescription>
        </CardHeader>

        <div className="my-6 flex flex-col items-center gap-4">
          <motion.button
            type="button"
            disabled={busy}
            aria-label="Open your Secret Santa gift"
            animate={shaking && !reducedMotion ? { rotate: [-6, 6, -6, 6, 0], scale: 1.08 } : {}}
            transition={{ duration: 0.55 }}
            onClick={() => triggerConfettiAndUnwrap(false)}
            className="group relative flex h-36 w-36 items-center justify-center rounded-3xl border-2 border-[#F5C542] bg-gradient-to-br from-[#B3202A] to-[#87161E] shadow-2xl transition-transform hover:scale-105"
          >
            <Gift className="h-16 w-16 text-[#F5C542] transition-transform group-hover:rotate-6" />
            <span className="absolute -bottom-3 rounded-full bg-[#F5C542] px-3 py-0.5 text-xs font-bold text-[#0B1B3A]">
              {busy ? 'Opening...' : 'Tap to Open'}
            </span>
          </motion.button>

          {!reducedMotion && (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => triggerConfettiAndUnwrap(true)}
            >
              <FastForward className="h-3.5 w-3.5" /> Skip animation
            </Button>
          )}
        </div>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <motion.div
        initial={{ opacity: 0, y: reducedMotion ? 0 : 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reducedMotion ? 0.15 : 0.55 }}
        aria-label="Your opened Santa letter"
        className="relative overflow-hidden rounded-3xl border-4 border-amber-700/40 bg-[#fdf6e3] p-8 text-[#2c1810] shadow-2xl"
      >
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-[#B3202A]">
          <span>❄️ My Gift Letter ❄️</span>
          <span>Opened {formatDateShort(note.openedAt)}</span>
        </div>

        <div className="my-5 border-y border-amber-900/15 py-6">
          <p
            className="whitespace-pre-wrap text-2xl leading-relaxed text-[#1f120c]"
            style={{ fontFamily: '"Caveat", cursive' }}
          >
            {note.body}
          </p>
          {note.giftDescription && (
            <p className="mt-4 rounded-xl bg-amber-900/10 px-3 py-2 text-xs text-amber-950">
              🎁 Gift note: {note.giftDescription}
            </p>
          )}
        </div>

        <div className="flex items-end justify-between">
          <div>
            <div className="text-xs text-amber-900/70">With holiday cheer,</div>
            <div
              data-testid="opened-letter-signature"
              className="text-2xl font-bold text-[#B3202A]"
              style={{ fontFamily: '"Caveat", cursive' }}
            >
              {note.signatureLabel}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!reported && !note.isDefaultNote && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="text-xs text-rose-700 hover:bg-rose-100"
                onClick={async () => {
                  await onReportNote('Inappropriate Santa letter content');
                  setReported(true);
                }}
              >
                <Flag className="h-3.5 w-3.5" /> Report this message
              </Button>
            )}
            <div
              aria-hidden="true"
              className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-amber-300 bg-[#B3202A] text-lg text-[#F5C542]"
            >
              🎅
            </div>
          </div>
        </div>
      </motion.div>

      {/* Thank-You Reply Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Heart className="h-5 w-5 text-rose-400" />
            Send a Thank-You Note
          </CardTitle>
          <CardDescription>
            Delivered straight to {note.signatureLabel} inside the app without exposing anonymous
            identities.
          </CardDescription>
        </CardHeader>

        {note.thankYouText ? (
          <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 p-3 text-sm text-emerald-100">
            Sent: &ldquo;{note.thankYouText}&rdquo;
          </div>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const clean = thankYouText.trim();
              if (!clean) return;
              setBusy(true);
              try {
                await onSendThankYou(clean);
                setThankYouText('');
              } finally {
                setBusy(false);
              }
            }}
            className="flex gap-2"
          >
            <Input
              aria-label="Write a thank-you note"
              placeholder="Thank you so much! I absolutely love it!"
              value={thankYouText}
              onChange={(e) => setThankYouText(e.target.value)}
            />
            <Button type="submit" variant="gold" disabled={busy}>
              <Send className="h-4 w-4" /> Send
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
