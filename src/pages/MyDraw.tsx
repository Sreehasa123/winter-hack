import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  Gift,
  Heart,
  Lock,
  MapPin,
  Search,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type {
  GiftQuestionRecord,
  MysteryParticipantState,
  RecipientMemoryGiftSummary,
} from '../../amplify/functions/shared/types';
import { AnonymousQaPanel } from '../components/forms/AnonymousQaPanel';
import { MemoryGiftCard } from '../components/memories/MemoryGiftCard';
import { SceneCanvas } from '../components/three/SceneCanvas';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Skeleton } from '../components/ui/skeleton';
import { useCountdown } from '../hooks/useCountdown';
import { api } from '../lib/api';
import type { MyAssignmentResponse, WishlistPayload } from '../lib/mockEngine';
import { formatBudget, formatDateShort } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

export default function MyDraw() {
  const { exchangeId = '' } = useParams();
  const user = useAppStore((s) => s.user);
  const addToast = useAppStore((s) => s.addToast);

  const [loading, setLoading] = useState(true);
  const [assignment, setAssignment] = useState<MyAssignmentResponse | null>(null);
  const [mysteryState, setMysteryState] = useState<MysteryParticipantState | null>(null);
  const [memorySummary, setMemorySummary] = useState<RecipientMemoryGiftSummary | null>(null);
  const [wishlist, setWishlist] = useState<WishlistPayload | null>(null);
  const [forMyGiftee, setForMyGiftee] = useState<GiftQuestionRecord[]>([]);
  const [askedToMe, setAskedToMe] = useState<GiftQuestionRecord[]>([]);

  const load = async () => {
    setLoading(true);
    try {
      const [assign, wl, qa, ms, memSum] = await Promise.all([
        api.getMyAssignment(exchangeId),
        api.getRecipientWishlist(exchangeId),
        api.getQa(exchangeId),
        api.getMysteryState(exchangeId).catch(() => null),
        api.getRecipientMemoryGiftSummary(exchangeId).catch(() => null),
      ]);
      setAssignment(assign);
      setWishlist(wl);
      setForMyGiftee(qa.forMyGiftee);
      setAskedToMe(qa.askedToMe);
      setMysteryState(ms);
      setMemorySummary(memSum);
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
    if (exchangeId) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exchangeId, user?.userId]);

  const countdown = useCountdown(assignment?.exchangeDate ?? '');
  const gifteeIdentityUnlocked = Boolean(
    mysteryState ? !mysteryState.enabled || mysteryState.revealAuthorized : false,
  );

  return (
    <div className="relative min-h-[calc(100vh-65px)] py-8">
      <SceneCanvas />

      <main className="mx-auto max-w-4xl space-y-6 px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link to={`/exchange/${exchangeId}/admin`}>
            <Button variant="ghost">
              <ArrowLeft className="h-4 w-4" /> Back to Exchange
            </Button>
          </Link>
          <div className="flex flex-wrap gap-2">
            <Link to={`/exchange/${exchangeId}/memory-wall`}>
              <Button size="sm" variant="outline">
                Memory Wall
              </Button>
            </Link>
            <Link to={`/exchange/${exchangeId}/mystery`}>
              <Button size="sm" variant="outline">
                <Sparkles className="h-3.5 w-3.5" /> Mystery Detective
              </Button>
            </Link>
          </div>
        </div>

        {loading ? (
          <Skeleton className="h-96" />
        ) : !assignment ? (
          <Card className="text-center">
            <CardTitle>Draw Not Ready Yet</CardTitle>
            <CardDescription className="mt-2">
              Once the organizer runs the draw, you can view who you are buying a gift for here.
            </CardDescription>
          </Card>
        ) : (
          <div className="space-y-6">
                <Card className="border-amber-300/40">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <Badge variant={gifteeIdentityUnlocked ? 'gold' : 'muted'} className="mb-2">
                        {gifteeIdentityUnlocked ? (
                          <>
                            <Sparkles className="h-3.5 w-3.5" /> Draw v{assignment.drawVersion} •
                            Your Giftee (You Buy a Gift For)
                          </>
                        ) : (
                          <>
                            <Lock className="h-3.5 w-3.5" /> Draw v{assignment.drawVersion} • Name
                            Locked Until Mystery Solved
                          </>
                        )}
                      </Badge>
                      <h1 className="font-display text-3xl font-bold text-white">
                        {gifteeIdentityUnlocked ? (
                          <>
                            You are Secret Santa for{' '}
                            <span className="text-[#F5C542]">
                              {assignment.recipient.displayName}
                            </span>
                          </>
                        ) : (
                          'Secret Giftee (Name Hidden)'
                        )}
                      </h1>
                      <p className="mt-1 text-xs text-slate-300">
                        {gifteeIdentityUnlocked
                          ? 'Mystery solved! You can now see both your Secret Santa and your giftee details.'
                          : 'Giftee and Secret Santa names stay hidden until you guess your Secret Santa in Mystery Detective. You can still browse their wishlist and ask anonymous questions below.'}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-300">
                        <span className="flex items-center gap-1">
                          <MapPin className="h-4 w-4 text-rose-300" />
                          {gifteeIdentityUnlocked
                            ? `Ship to: ${assignment.recipient.city}`
                            : 'City hidden until Mystery Detective reveal'}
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
                      {!gifteeIdentityUnlocked && (
                        <div className="mt-4">
                          <Link to={`/exchange/${exchangeId}/mystery`}>
                            <Button size="sm" variant="gold">
                              <Search className="h-3.5 w-3.5" /> Guess Secret Santa in Mystery
                              Detective
                            </Button>
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>
                      {gifteeIdentityUnlocked
                        ? `${assignment.recipient.displayName}'s Private Wishlist`
                        : "Your Secret Giftee's Private Wishlist"}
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

                {memorySummary?.available && memorySummary.suggestions.length > 0 && (
                  <Card className="border-rose-300/30">
                    <CardHeader>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <CardTitle className="flex items-center gap-2">
                          <Heart className="h-5 w-5 text-rose-300" />
                          Memory-Inspired Gift Suggestions
                        </CardTitle>
                        {memorySummary.modelLabel && (
                          <Badge variant={memorySummary.source === 'gemini_ai' ? 'green' : 'gold'}>
                            {memorySummary.modelLabel}
                          </Badge>
                        )}
                      </div>
                      <CardDescription>
                        Approved personalized gift ideas generated from your giftee&apos;s shared
                        themes ({memorySummary.extractedThemes.join(', ')}). Private stories stay
                        hidden.
                      </CardDescription>
                    </CardHeader>
                    <div className="grid gap-4 md:grid-cols-3">
                      {memorySummary.suggestions.map((s, idx) => (
                        <MemoryGiftCard key={s.id} suggestion={s} index={idx} />
                      ))}
                    </div>
                  </Card>
                )}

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
      </main>
    </div>
  );
}
