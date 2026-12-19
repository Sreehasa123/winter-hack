import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  FastForward,
  Gift,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { GiftQuestionRecord } from '../../amplify/functions/shared/types';
import { AnonymousQaPanel } from '../components/forms/AnonymousQaPanel';
import { SceneCanvas } from '../components/three/SceneCanvas';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Skeleton } from '../components/ui/skeleton';
import { useCountdown } from '../hooks/useCountdown';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { api } from '../lib/api';
import type { MyAssignmentResponse, WishlistPayload } from '../lib/mockEngine';
import { playUnwrap } from '../lib/sound';
import { formatBudget, formatDateShort } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';
import { RevealScene } from '../three/RevealScene';

export default function MyDraw() {
  const { exchangeId = '' } = useParams();
  const user = useAppStore((s) => s.user);
  const liteMode = useAppStore((s) => s.liteMode);
  const muted = useAppStore((s) => s.muted);
  const addToast = useAppStore((s) => s.addToast);
  const prefersReduced = useReducedMotion();

  const [loading, setLoading] = useState(true);
  const [assignment, setAssignment] = useState<MyAssignmentResponse | null>(null);
  const [wishlist, setWishlist] = useState<WishlistPayload | null>(null);
  const [forMyGiftee, setForMyGiftee] = useState<GiftQuestionRecord[]>([]);
  const [askedToMe, setAskedToMe] = useState<GiftQuestionRecord[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [skipReveal, setSkipReveal] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [assign, wl, qa] = await Promise.all([
        api.getMyAssignment(exchangeId),
        api.getRecipientWishlist(exchangeId),
        api.getQa(exchangeId),
      ]);
      setAssignment(assign);
      setWishlist(wl);
      setForMyGiftee(qa.forMyGiftee);
      setAskedToMe(qa.askedToMe);
    } catch (err) {
      addToast({
        title: 'Match not ready',
        description: err instanceof Error ? err.message : 'Run the draw first',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setRevealed(false);
    setSkipReveal(false);
    if (exchangeId) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exchangeId, user?.userId]);

  const countdown = useCountdown(assignment?.exchangeDate ?? '');

  const handleRevealComplete = useCallback(() => {
    setRevealed(true);
    playUnwrap(muted);
    if (!prefersReduced && !liteMode) {
      try {
        void confetti({
          particleCount: 85,
          spread: 75,
          origin: { y: 0.55 },
          colors: ['#B3202A', '#0F5132', '#F5C542', '#F8FAFC'],
        });
      } catch {
        // Ignore confetti errors in headless test runners
      }
    }
  }, [liteMode, muted, prefersReduced]);

  return (
    <div className="relative min-h-[calc(100vh-65px)] py-8">
      <SceneCanvas />

      <main className="mx-auto max-w-4xl space-y-6 px-4">
        <div className="flex items-center justify-between">
          <Link to={`/exchange/${exchangeId}/admin`}>
            <Button variant="ghost">
              <ArrowLeft className="h-4 w-4" /> Back to Exchange
            </Button>
          </Link>
          {!revealed && assignment && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setSkipReveal(true);
                handleRevealComplete();
              }}
            >
              <FastForward className="h-3.5 w-3.5" /> Skip Animation
            </Button>
          )}
        </div>

        {loading ? (
          <Skeleton className="h-96" />
        ) : !assignment ? (
          <Card className="text-center">
            <CardTitle>Draw Not Ready Yet</CardTitle>
            <CardDescription className="mt-2">
              Once the organizer runs the draw, you can unwrap your secret recipient here.
            </CardDescription>
          </Card>
        ) : (
          <>
            {!skipReveal && !liteMode && !prefersReduced && (
              <RevealScene
                recipientName={assignment.recipient.displayName}
                recipientCity={assignment.recipient.city}
                ribbonColor={assignment.recipient.ribbonColor}
                reducedMotion={prefersReduced || liteMode}
                onRevealComplete={handleRevealComplete}
              />
            )}

            {(revealed || skipReveal || liteMode || prefersReduced) && (
              <div className="space-y-6">
                <Card className="border-amber-300/40">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <Badge variant="gold" className="mb-2">
                        <Sparkles className="h-3.5 w-3.5" /> Draw v{assignment.drawVersion} • Only
                        Visible to You
                      </Badge>
                      <h1 className="font-display text-3xl font-bold text-white">
                        You are Secret Santa for{' '}
                        <span className="text-[#F5C542]">{assignment.recipient.displayName}</span>
                      </h1>
                      <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-300">
                        <span className="flex items-center gap-1">
                          <MapPin className="h-4 w-4 text-rose-300" />
                          Ship to: {assignment.recipient.city}
                        </span>
                        <span className="flex items-center gap-1">
                          <Gift className="h-4 w-4 text-amber-300" />
                          Budget: {formatBudget(assignment.budgetAmount, assignment.currency)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-4 w-4 text-sky-300" />
                          {formatDateShort(assignment.exchangeDate)} (
                          {countdown.isPast ? 'Today!' : `${countdown.days}d left`})
                        </span>
                      </div>
                    </div>
                  </div>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>
                      {assignment.recipient.displayName}&apos;s Private Wishlist
                    </CardTitle>
                    <CardDescription>
                      {wishlist?.sizesAndAllergies
                        ? `Sizes & Allergies: ${wishlist.sizesAndAllergies}`
                        : 'No sizing or allergy notes added.'}
                    </CardDescription>
                  </CardHeader>

                  {!wishlist || wishlist.items.length === 0 ? (
                    <p className="text-sm text-slate-300">
                      Your giftee hasn&apos;t added specific items yet — ask them an anonymous
                      question below!
                    </p>
                  ) : (
                    <ul className="space-y-3">
                      {wishlist.items.map((item, idx) => (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/15 bg-white/5 px-4 py-3"
                        >
                          <div>
                            <div className="font-medium text-white">
                              #{idx + 1} {item.title}
                            </div>
                            {item.note && <div className="text-xs text-slate-300">{item.note}</div>}
                          </div>
                          {item.url && (
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0F5132] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0c4228]"
                            >
                              View Idea <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>

                <AnonymousQaPanel
                  forMyGiftee={forMyGiftee}
                  askedToMe={askedToMe}
                  drawCompleted
                  onAskQuestion={async (text) => {
                    await api.askAnonymousQuestion(exchangeId, text);
                    addToast({ title: 'Anonymous question sent!', variant: 'success' });
                    await load();
                  }}
                  onAnswerQuestion={async (qId, ans) => {
                    await api.answerQuestion(exchangeId, qId, ans);
                    await load();
                  }}
                />
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
