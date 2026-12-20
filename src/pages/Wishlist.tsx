import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { GiftQuestionRecord, WishlistItem } from '../../amplify/functions/shared/types';
import { AnonymousQaPanel } from '../components/forms/AnonymousQaPanel';
import { WishlistEditor } from '../components/forms/WishlistEditor';
import { SceneCanvas } from '../components/three/SceneCanvas';
import { Button } from '../components/ui/button';
import { Skeleton } from '../components/ui/skeleton';
import { api } from '../lib/api';
import { useAppStore } from '../store/useAppStore';

export default function Wishlist() {
  const { exchangeId = '' } = useParams();
  const user = useAppStore((s) => s.user);
  const addToast = useAppStore((s) => s.addToast);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [sizesAndAllergies, setSizesAndAllergies] = useState('');
  const [forMyGiftee, setForMyGiftee] = useState<GiftQuestionRecord[]>([]);
  const [askedToMe, setAskedToMe] = useState<GiftQuestionRecord[]>([]);
  const [drawCompleted, setDrawCompleted] = useState(false);

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [detail, wl, qa] = await Promise.all([
        api.getExchangeDetail(exchangeId),
        api.getMyWishlist(exchangeId),
        api.getQa(exchangeId),
      ]);
      setItems(wl.items);
      setSizesAndAllergies(wl.sizesAndAllergies);
      setForMyGiftee(qa.forMyGiftee);
      setAskedToMe(qa.askedToMe);
      setDrawCompleted(detail.exchange.status !== 'OPEN');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setLoadError(message);
      addToast({
        title: 'Could not load wishlist',
        description: message,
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

  return (
    <div className="relative min-h-[calc(100vh-65px)] py-8">
      <SceneCanvas />
      <main className="mx-auto max-w-4xl space-y-6 px-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/dashboard">
            <Button variant="ghost">
              <ArrowLeft className="h-4 w-4" /> Back to Dashboard
            </Button>
          </Link>
          {!loadError && (
            <Link to={`/exchange/${encodeURIComponent(exchangeId)}/admin`}>
              <Button variant="gold">
                Next: Group &amp; Draw <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          )}
        </div>

        {loading ? (
          <Skeleton className="h-80" />
        ) : loadError ? (
          <div className="glass-panel rounded-2xl border border-red-400/30 p-6 text-center">
            <h2 className="font-display text-xl font-bold text-white">Could not open wishlist</h2>
            <p className="mt-2 text-sm text-slate-300">{loadError}</p>
            <div className="mt-4 flex justify-center gap-3">
              <Button variant="outline" onClick={() => void load()}>
                Try Again
              </Button>
              <Link to="/dashboard">
                <Button variant="gold">Go to Dashboard</Button>
              </Link>
            </div>
          </div>
        ) : (
          <>
            <WishlistEditor
              initialItems={items}
              initialSizesAndAllergies={sizesAndAllergies}
              drawCompleted={drawCompleted}
              onSave={async (nextItems, nextSizes) => {
                await api.saveMyWishlist(exchangeId, nextItems, nextSizes);
                addToast({ title: 'Wishlist saved privately!', variant: 'success' });
              }}
            />

            <AnonymousQaPanel
              forMyGiftee={forMyGiftee}
              askedToMe={askedToMe}
              drawCompleted={drawCompleted}
              onAskQuestion={async (text) => {
                await api.askAnonymousQuestion(exchangeId, text);
                await load();
              }}
              onAnswerQuestion={async (qId, ans) => {
                await api.answerQuestion(exchangeId, qId, ans);
                addToast({ title: 'Reply sent anonymously!', variant: 'success' });
                await load();
              }}
              onReportQuestion={async (qId) => {
                await api.reportMessage(exchangeId, 'QUESTION', qId);
                addToast({ title: 'Message reported to organizer', variant: 'success' });
                await load();
              }}
            />
          </>
        )}
      </main>
    </div>
  );
}
