import { AlertTriangle, Lock, Save, ScrollText, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { LetterSignaturePolicy, SignatureMode } from '../../../amplify/functions/shared/types';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';

const TEMPLATES = [
  'Merry Christmas! I hope this makes you smile across the miles.',
  'A little something from your Secret Santa — wishing you warmth and joy!',
  'Ho ho ho! I spotted this on your wishlist and knew it had your name on it.',
];

const EMOJIS = ['🎄', '🎁', '❄️', '✨', '🎅', '☕', '🧣', '🌟'];

interface SantaLetterEditorProps {
  recipientName: string;
  senderDisplayName: string;
  initialBody: string;
  initialDescription: string;
  initialSignature: SignatureMode;
  signaturePolicy: LetterSignaturePolicy;
  locked: boolean;
  needsReaddressing?: boolean;
  thankYouText?: string;
  onSave: (payload: {
    body: string;
    signatureMode: SignatureMode;
    giftDescription: string;
    status: 'DRAFT' | 'READY';
  }) => Promise<void>;
}

export function SantaLetterEditor({
  recipientName,
  senderDisplayName,
  initialBody,
  initialDescription,
  initialSignature,
  signaturePolicy,
  locked,
  needsReaddressing = false,
  thankYouText,
  onSave,
}: SantaLetterEditorProps) {
  const effectiveInitialSig: SignatureMode =
    signaturePolicy === 'ALWAYS_ANONYMOUS'
      ? 'ANONYMOUS'
      : signaturePolicy === 'ALWAYS_REVEAL'
        ? 'REVEAL'
        : initialSignature;

  const [body, setBody] = useState(initialBody);
  const [giftDescription, setGiftDescription] = useState(initialDescription);
  const [signatureMode, setSignatureMode] = useState<SignatureMode>(effectiveInitialSig);
  const [saving, setSaving] = useState(false);
  const [lastSavedMsg, setLastSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setBody(initialBody);
    setGiftDescription(initialDescription);
    setSignatureMode(effectiveInitialSig);
  }, [initialBody, initialDescription, effectiveInitialSig]);

  // Auto-save draft 1.2s after typing stops (if unlocked and non-empty)
  useEffect(() => {
    if (locked || body === initialBody) return;
    const timer = window.setTimeout(() => {
      void onSave({
        body,
        signatureMode,
        giftDescription,
        status: 'DRAFT',
      })
        .then(() => setLastSavedMsg('Draft auto-saved'))
        .catch(() => undefined);
    }, 1200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [body, giftDescription, signatureMode, locked]);

  const handleManualSave = async (status: 'DRAFT' | 'READY') => {
    setSaving(true);
    try {
      await onSave({ body, signatureMode, giftDescription, status });
      setLastSavedMsg(status === 'READY' ? 'Santa letter sealed & ready!' : 'Draft saved');
    } finally {
      setSaving(false);
    }
  };

  const signaturePreview =
    signatureMode === 'REVEAL' ? senderDisplayName || 'Your Friend' : 'Your Secret Santa';

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <ScrollText className="h-5 w-5 text-[#F5C542]" />
              Write your Santa letter
            </CardTitle>
            {locked ? (
              <Badge variant="muted">
                <Lock className="h-3 w-3" /> Locked (Gifts Opened)
              </Badge>
            ) : (
              <Badge variant="gold">Delivered when gifts open</Badge>
            )}
          </div>
          <CardDescription>
            Write a festive note for {recipientName}. It stays sealed until the host opens the
            gifts.
          </CardDescription>
        </CardHeader>

        {needsReaddressing && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 p-3 text-xs text-amber-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>
              Your recipient changed after a late dropout repair. Please write a fresh note for{' '}
              <strong>{recipientName}</strong>!
            </span>
          </div>
        )}

        <div className="space-y-4">
          {/* Quick-start Templates */}
          {!locked && (
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-300">Quick-start templates</div>
              <div className="flex flex-wrap gap-1.5">
                {TEMPLATES.map((tpl, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setBody(tpl)}
                    className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-left text-[11px] text-slate-200 hover:border-[#F5C542]"
                  >
                    {tpl.slice(0, 36)}...
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label htmlFor="santa-letter-body" className="font-medium text-slate-200">
                Your Message
              </label>
              <span
                data-testid="letter-char-count"
                className={body.length > 560 ? 'text-amber-300' : 'text-slate-400'}
              >
                {body.length} / 600
              </span>
            </div>
            <textarea
              id="santa-letter-body"
              rows={5}
              maxLength={600}
              disabled={locked}
              placeholder="Write something warm for your giftee..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-xl border border-white/20 bg-slate-950/60 p-3 text-sm text-slate-100 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C542] disabled:opacity-60"
            />
            {!locked && (
              <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Emoji picker">
                {EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setBody((prev) => `${prev}${emoji}`.slice(0, 600))}
                    className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-sm hover:bg-white/15"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="gift-desc" className="mb-1 block text-xs font-medium text-slate-200">
              Gift Hint / Description (optional)
            </label>
            <Input
              id="gift-desc"
              maxLength={160}
              disabled={locked}
              placeholder="e.g. A cozy ceramic dripper for winter mornings"
              value={giftDescription}
              onChange={(e) => setGiftDescription(e.target.value)}
            />
          </div>

          {/* Signature Mode */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-200">
              Signature Choice{' '}
              {signaturePolicy !== 'GIVER_CHOICE' && (
                <span className="text-amber-300">(Set by host policy)</span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={locked || signaturePolicy === 'ALWAYS_REVEAL'}
                aria-pressed={signatureMode === 'ANONYMOUS'}
                onClick={() => setSignatureMode('ANONYMOUS')}
                className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  signatureMode === 'ANONYMOUS'
                    ? 'border-[#F5C542] bg-amber-400/20 text-amber-200'
                    : 'border-white/15 bg-white/5 text-slate-300'
                } disabled:opacity-50`}
              >
                Stay anonymous
              </button>
              <button
                type="button"
                disabled={locked || signaturePolicy === 'ALWAYS_ANONYMOUS'}
                aria-pressed={signatureMode === 'REVEAL'}
                onClick={() => setSignatureMode('REVEAL')}
                className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  signatureMode === 'REVEAL'
                    ? 'border-[#F5C542] bg-amber-400/20 text-amber-200'
                    : 'border-white/15 bg-white/5 text-slate-300'
                } disabled:opacity-50`}
              >
                Reveal my name when opened
              </button>
            </div>
          </div>

          {!locked && (
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => handleManualSave('DRAFT')}
              >
                <Save className="h-4 w-4" /> Save draft
              </Button>
              <Button
                type="button"
                variant="gold"
                disabled={saving}
                onClick={() => handleManualSave('READY')}
              >
                <Sparkles className="h-4 w-4" /> Seal & Save Letter
              </Button>
              {lastSavedMsg && <span className="text-xs text-emerald-300">{lastSavedMsg}</span>}
            </div>
          )}

          {thankYouText && (
            <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 p-3 text-sm text-emerald-100">
              <div className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                Thank-You Note From {recipientName}
              </div>
              <p className="mt-1">{thankYouText}</p>
            </div>
          )}
        </div>
      </Card>

      {/* Live Parchment Stationery Preview */}
      <div className="flex flex-col justify-center">
        <div
          aria-label="Live parchment letter preview"
          className="relative overflow-hidden rounded-3xl border-4 border-amber-700/40 bg-[#fdf6e3] p-8 text-[#2c1810] shadow-2xl"
        >
          {/* Snowflake Border Accents */}
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-[#B3202A]">
            <span>❄️ North Pole Post ❄️</span>
            <span>Special Delivery</span>
          </div>

          <div className="my-5 border-y border-amber-900/15 py-6">
            <p className="text-sm font-medium text-amber-900/80">Dear {recipientName},</p>
            <p
              className="mt-3 min-h-[110px] whitespace-pre-wrap text-2xl leading-relaxed text-[#1f120c]"
              style={{ fontFamily: '"Caveat", cursive' }}
            >
              {body.trim() || 'Merry Christmas! Your Secret Santa picked this with love.'}
            </p>
            {giftDescription.trim() && (
              <p className="mt-4 rounded-xl bg-amber-900/10 px-3 py-2 text-xs text-amber-950">
                🎁 Inside: {giftDescription}
              </p>
            )}
          </div>

          <div className="flex items-end justify-between">
            <div>
              <div className="text-xs text-amber-900/70">Warmly,</div>
              <div
                data-testid="letter-signature-preview"
                className="text-2xl font-bold text-[#B3202A]"
                style={{ fontFamily: '"Caveat", cursive' }}
              >
                {signaturePreview}
              </div>
            </div>

            {/* Wax Seal */}
            <div
              aria-hidden="true"
              className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-amber-300 bg-[#B3202A] text-xl text-[#F5C542] shadow-inner"
            >
              🎅
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
