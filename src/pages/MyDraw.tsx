import {
  ArrowLeft,
  Calendar,
  CheckSquare,
  ExternalLink,
  Gift,
  Heart,
  Lock,
  MapPin,
  MessageCircleQuestion,
  ScrollText,
  Search,
  Sparkles,
  Square,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type {
  ExchangeRecord,
  GiftQuestionRecord,
  MysteryParticipantState,
  RecipientMemoryGiftSummary,
} from '../../amplify/functions/shared/types';
import { MyGiftRevealPanel } from '../components/exchange/MyGiftRevealPanel';
import { SantaLetterEditor } from '../components/exchange/SantaLetterEditor';
import { AnonymousQaPanel } from '../components/forms/AnonymousQaPanel';
import { MemoryGiftCard } from '../components/memories/MemoryGiftCard';
import { SceneCanvas } from '../components/three/SceneCanvas';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Skeleton } from '../components/ui/skeleton';
import { useCountdown } from '../hooks/useCountdown';
import { api } from '../lib/api';
import type {
  IncomingGiftNoteResponse,
  MyAssignmentResponse,
  MyLetterResponse,
  WishlistPayload,
} from '../lib/mockEngine';
import { formatBudget, formatDateShort } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

type MyDrawTab = 'wishlist' | 'letter' | 'qa' | 'gift';

export default function MyDraw() {
  const { exchangeId = '' } = useParams();
  const user = useAppStore((s) => s.user);
  const addToast = useAppStore((s) => s.addToast);

  const [activeTab, setActiveTab] = useState<MyDrawTab>('wishlist');
  const [loading, setLoading] = useState(true);
  const [exchange, setExchange] = useState<ExchangeRecord | null>(null);
  const [assignment, setAssignment] = useState<MyAssignmentResponse | null>(null);
  const [mysteryState, setMysteryState] = useState<MysteryParticipantState | null>(null);
  const [memorySummary, setMemorySummary] = useState<RecipientMemoryGiftSummary | null>(null);
  const [wishlist, setWishlist] = useState<WishlistPayload | null>(null);
  const [boughtItemIds, setBoughtItemIds] = useState<string[]>([]);
  const [wishlistUpdatedBadge, setWishlistUpdatedBadge] = useState(false);
  const [myLetter, setMyLetter] = useState<MyLetterResponse | null>(null);
  const [incomingNote, setIncomingNote] = useState<IncomingGiftNoteResponse | null>(null);
  const [forMyGiftee, setForMyGiftee] = useState<GiftQuestionRecord[]>([]);
  const [askedToMe, setAskedToMe] = useState<GiftQuestionRecord[]>([]);
  const knownDrawVersionRef = useRef<number | null>(null);
  const knownWishlistUpdatedRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [detail, assign, wl, qa, letter, ms, memSum] = await Promise.all([
        api.getExchangeDetail(exchangeId),
        api.getMyAssignment(exchangeId),
        api.getRecipientWishlist(exchangeId),
        api.getQa(exchangeId),
        api.getMyLetter(exchangeId),
        api.getMysteryState(exchangeId).catch(() => null),
        api.getRecipientMemoryGiftSummary(exchangeId).catch(() => null),
      ]);

      setExchange(detail.exchange);
      setAssignment(assign);
      setWishlist(wl);
      setBoughtItemIds(wl.boughtItemIds ?? []);
      setForMyGiftee(qa.forMyGiftee);
      setAskedToMe(qa.askedToMe);
      setMyLetter(letter);
      setMysteryState(ms);
      setMemorySummary(memSum);

      knownDrawVersionRef.current = assign.drawVersion;
      if (
        wl.updatedAt &&
        knownWishlistUpdatedRef.current &&
        wl.updatedAt !== knownWishlistUpdatedRef.current
      ) {
        setWishlistUpdatedBadge(true);
      }
      knownWishlistUpdatedRef.current = wl.updatedAt;
    } catch (err) {
      addToast({
        title: 'Match not ready',
        description: err instanceof Error ? err.message : 'Run the draw first',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [addToast, exchangeId]);

  useEffect(() => {
    setIncomingNote(null);
    setWishlistUpdatedBadge(false);
    if (exchangeId) void load();
  }, [exchangeId, user?.userId, load]);

  // Poll every 12s to catch repaired draws (drawVersion bumps) or recipient wishlist updates
  useEffect(() => {
    if (!exchangeId || !assignment) return;
    const timer = window.setInterval(() => {
      void Promise.all([api.getMyAssignment(exchangeId), api.getRecipientWishlist(exchangeId)])
        .then(([nextAssign, nextWl]) => {
          if (
            knownDrawVersionRef.current !== null &&
            nextAssign.drawVersion !== knownDrawVersionRef.current
          ) {
            addToast({
              title: 'Your match was updated after a group change!',
              variant: 'success',
            });
            void load();
          } else if (
            nextWl.updatedAt &&
            knownWishlistUpdatedRef.current &&
            nextWl.updatedAt !== knownWishlistUpdatedRef.current
          ) {
            setWishlist(nextWl);
            setWishlistUpdatedBadge(true);
            knownWishlistUpdatedRef.current = nextWl.updatedAt;
          }
        })
        .catch(() => undefined);
    }, 12_000);
    return () => window.clearInterval(timer);
  }, [addToast, assignment, exchangeId, load]);

  const countdown = useCountdown(assignment?.exchangeDate ?? '');
  const gifteeIdentityUnlocked = Boolean(
    mysteryState ? !mysteryState.enabled || mysteryState.revealAuthorized : false,
  );

  const toggleBought = async (itemId: string) => {
    const next = boughtItemIds.includes(itemId)
      ? boughtItemIds.filter((id) => id !== itemId)
      : [...boughtItemIds, itemId];
    setBoughtItemIds(next);
    await api.saveBoughtChecklist(exchangeId, next);
  };

  const revealOpen = Boolean(
    exchange &&
    (exchange.status === 'REVEAL_OPEN' ||
      exchange.status === 'CLOSED' ||
      (exchange.status === 'DRAWN' &&
        exchange.revealOpenAt &&
        Date.now() >= Date.parse(exchange.revealOpenAt))),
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
            <Link to={`/exchange/${exchangeId}/delivery`}>
              <Button size="sm" variant="outline">
                Delivery Tracker
              </Button>
            </Link>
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

                {/* 4 Accessible Tabs */}
                <div
                  role="tablist"
                  aria-label="My Draw sections"
                  className="flex flex-wrap gap-2 rounded-2xl border border-white/15 bg-[#0B1B3A]/75 p-2"
                >
                  {(
                    [
                      { id: 'wishlist', label: 'Giftee & Wishlist', icon: Gift },
                      { id: 'letter', label: 'Write Letter', icon: ScrollText },
                      { id: 'qa', label: 'Q&A', icon: MessageCircleQuestion },
                      {
                        id: 'gift',
                        label: revealOpen ? 'My Gift (Open!)' : 'My Gift (Locked)',
                        icon: Sparkles,
                      },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const selected = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        role="tab"
                        aria-selected={selected}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
                          selected
                            ? 'bg-[#B3202A] text-white shadow'
                            : 'text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        <Icon className="h-4 w-4 text-[#F5C542]" />
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {activeTab === 'wishlist' && (
                  <Card>
                    <CardHeader>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <CardTitle>
                          {gifteeIdentityUnlocked
                            ? `${assignment.recipient.displayName}'s Wishlist`
                            : "Your Secret Giftee's Private Wishlist"}
                        </CardTitle>
                        <div className="flex gap-2">
                          {wishlistUpdatedBadge && <Badge variant="gold">Wishlist updated</Badge>}
                          <Badge variant="muted">Private checklist (only you see marks)</Badge>
                        </div>
                      </div>
                      <CardDescription>
                        {wishlist?.sizesAndAllergies
                          ? `Sizes & Allergies: ${wishlist.sizesAndAllergies}`
                          : 'No sizing or allergy notes added.'}
                      </CardDescription>
                    </CardHeader>

                    {!wishlist || wishlist.items.length === 0 ? (
                      <p className="text-sm text-slate-300">
                        Your giftee hasn&apos;t added specific items yet — ask them an anonymous
                        question in the Q&A tab!
                      </p>
                    ) : (
                      <ul className="space-y-3">
                        {wishlist.items.map((item, idx) => {
                          const bought = boughtItemIds.includes(item.id);
                          return (
                            <li
                              key={item.id}
                              className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 transition ${
                                bought
                                  ? 'border-emerald-400/40 bg-emerald-500/10'
                                  : 'border-white/15 bg-white/5'
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                <button
                                  type="button"
                                  aria-label={`Mark ${item.title} as bought`}
                                  onClick={() => toggleBought(item.id)}
                                  className="mt-0.5 text-amber-300 hover:text-white"
                                >
                                  {bought ? (
                                    <CheckSquare className="h-5 w-5 text-emerald-300" />
                                  ) : (
                                    <Square className="h-5 w-5" />
                                  )}
                                </button>
                                <div>
                                  <div
                                    className={`font-medium ${bought ? 'text-emerald-200 line-through' : 'text-white'}`}
                                  >
                                    #{idx + 1} {item.title}
                                  </div>
                                  {item.note && (
                                    <div className="text-xs text-slate-300">{item.note}</div>
                                  )}
                                </div>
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
                          );
                        })}
                      </ul>
                    )}
                  </Card>
                )}

                {activeTab === 'wishlist' &&
                  memorySummary?.available &&
                  memorySummary.suggestions.length > 0 && (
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

                {activeTab === 'letter' && myLetter && (
                  <SantaLetterEditor
                    recipientName={
                      gifteeIdentityUnlocked ? assignment.recipient.displayName : 'Your Secret Giftee'
                    }
                    senderDisplayName={user?.displayName ?? 'Your Friend'}
                    initialBody={myLetter.note?.body ?? ''}
                    initialDescription={myLetter.note?.giftDescription ?? ''}
                    initialSignature={myLetter.note?.signatureMode ?? 'ANONYMOUS'}
                    signaturePolicy={myLetter.letterSignaturePolicy}
                    locked={myLetter.locked}
                    needsReaddressing={myLetter.note?.needsReaddressing}
                    thankYouText={myLetter.note?.thankYouText}
                    onSave={async (payload) => {
                      await api.saveMyLetter(exchangeId, payload);
                      const refreshed = await api.getMyLetter(exchangeId);
                      setMyLetter(refreshed);
                    }}
                  />
                )}

                {activeTab === 'qa' && (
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
                    onReportQuestion={async (qId) => {
                      await api.reportMessage(exchangeId, 'QUESTION', qId);
                      addToast({ title: 'Message reported to organizer', variant: 'success' });
                      await load();
                    }}
                  />
                )}

                {activeTab === 'gift' && (
                  <MyGiftRevealPanel
                    revealOpen={revealOpen}
                    exchangeDate={assignment.exchangeDate}
                    revealOpenAt={exchange?.revealOpenAt}
                    note={incomingNote}
                    onLoadNote={async () => {
                      const fetched = await api.getMyGiftNote(exchangeId);
                      setIncomingNote(fetched);
                    }}
                    onSendThankYou={async (text) => {
                      await api.sendThankYou(exchangeId, text);
                      const fetched = await api.getMyGiftNote(exchangeId);
                      setIncomingNote(fetched);
                      addToast({ title: 'Thank-you note delivered!', variant: 'success' });
                    }}
                    onReportNote={async (reason) => {
                      await api.reportMessage(exchangeId, 'GIFT_NOTE', exchangeId, reason);
                      addToast({ title: 'Letter reported to organizer', variant: 'success' });
                    }}
                  />
                )}
              </div>
        )}
      </main>
    </div>
  );
}
