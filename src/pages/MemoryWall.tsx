import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Camera,
  Heart,
  Lock,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  WALL_PHASE_LABELS,
  WALL_POST_TYPE_LABELS,
} from '../../amplify/functions/shared/memoryWallEngine';
import type {
  MemoryAlbumStory,
  MemoryReactionType,
  MemoryTimelinePhase,
  MemoryWallPost,
  MemoryWallPostType,
  MemoryWallResponse,
} from '../../amplify/functions/shared/types';
import { ChristmasStoryAlbumModal } from '../components/memory-wall/ChristmasStoryAlbumModal';
import { MemoryWallCard } from '../components/memory-wall/MemoryWallCard';
import { MemoryWallForm } from '../components/memory-wall/MemoryWallForm';
import { MemoryWallLightbox } from '../components/memory-wall/MemoryWallLightbox';
import { SceneCanvas } from '../components/three/SceneCanvas';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Skeleton } from '../components/ui/skeleton';
import { api } from '../lib/api';
import type { MemoryWallPostInput } from '../lib/mockEngine';
import { formatDateShort } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

type ViewMode = 'WALL' | 'TIMELINE' | 'SECRET_BEHIND';
type FilterType = 'ALL' | MemoryWallPostType;
type SortOrder = 'NEWEST' | 'OLDEST';

const PHASE_ORDER: MemoryTimelinePhase[] = [
  'CHRISTMAS_EVE',
  'CHRISTMAS_CELEBRATION',
  'SPECIAL_MOMENTS',
  'AFTER_CELEBRATION',
];

export default function MemoryWall() {
  const { exchangeId = '' } = useParams();
  const user = useAppStore((s) => s.user);
  const addToast = useAppStore((s) => s.addToast);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [wall, setWall] = useState<MemoryWallResponse | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingPost, setEditingPost] = useState<MemoryWallPost | null>(null);
  const [lightboxPost, setLightboxPost] = useState<MemoryWallPost | null>(null);
  const [albumStory, setAlbumStory] = useState<MemoryAlbumStory | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('WALL');
  const [filterType, setFilterType] = useState<FilterType>('ALL');
  const [sortOrder, setSortOrder] = useState<SortOrder>('NEWEST');
  const [searchQuery, setSearchQuery] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.getMemoryWall(exchangeId);
      setWall(data);
    } catch (err) {
      addToast({
        title: 'Could not load Memory Wall',
        description: err instanceof Error ? err.message : 'Access restricted to event participants',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setEditingPost(null);
    setShowForm(false);
    setAlbumStory(null);
    if (exchangeId) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exchangeId, user?.userId]);

  const handleSavePost = async (input: MemoryWallPostInput, editingId?: string) => {
    setBusy(true);
    try {
      if (editingId) {
        await api.updateMemoryWallPost(exchangeId, editingId, input);
        addToast({ title: 'Memory updated!', variant: 'success' });
      } else {
        await api.createMemoryWallPost(exchangeId, input);
        addToast({ title: 'Memory added to the Christmas Wall!', variant: 'success' });
      }
      setEditingPost(null);
      setShowForm(false);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleToggleReaction = async (postId: string, reaction: MemoryReactionType) => {
    try {
      const updated = await api.toggleMemoryWallReaction(exchangeId, postId, reaction);
      setWall((prev) =>
        prev
          ? { ...prev, posts: prev.posts.map((p) => (p.id === postId ? updated : p)) }
          : prev,
      );
    } catch (err) {
      addToast({
        title: 'Could not update reaction',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    }
  };

  const handleAddComment = async (postId: string, text: string) => {
    try {
      await api.addMemoryWallComment(exchangeId, postId, text);
      await load();
    } catch (err) {
      addToast({
        title: 'Could not post comment',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    }
  };

  const handleDeletePost = async (postId: string) => {
    setBusy(true);
    try {
      await api.deleteMemoryWallPost(exchangeId, postId);
      addToast({ title: 'Memory removed from wall', variant: 'success' });
      await load();
    } catch (err) {
      addToast({
        title: 'Could not delete memory',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleModerate = async (
    postId: string,
    action: 'HIDE_FOR_ME' | 'REPORT' | 'MODERATE_HIDE' | 'MODERATE_RESTORE',
  ) => {
    try {
      await api.moderateMemoryWallPost(exchangeId, postId, action);
      addToast({
        title:
          action === 'REPORT'
            ? 'Post reported to the organizer'
            : action === 'HIDE_FOR_ME'
              ? 'Hidden from your view'
              : 'Moderation status updated',
        variant: 'success',
      });
      await load();
    } catch (err) {
      addToast({
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    }
  };

  const handleCreateStory = async () => {
    setBusy(true);
    try {
      const story = await api.generateMemoryAlbumStory(exchangeId);
      setAlbumStory(story);
    } catch (err) {
      addToast({
        title: 'Could not generate Christmas Story',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const filteredPosts = useMemo(() => {
    const posts = wall?.posts ?? [];
    const q = searchQuery.trim().toLowerCase();
    return posts
      .filter((p) => filterType === 'ALL' || p.type === filterType)
      .filter(
        (p) =>
          !q ||
          p.title.toLowerCase().includes(q) ||
          p.caption.toLowerCase().includes(q) ||
          p.authorName.toLowerCase().includes(q),
      )
      .sort((a, b) => {
        const diff = Date.parse(a.eventDate) - Date.parse(b.eventDate);
        return sortOrder === 'NEWEST' ? -diff : diff;
      });
  }, [filterType, searchQuery, sortOrder, wall?.posts]);

  const secretBehindPosts = useMemo(() => {
    return (wall?.posts ?? []).filter(
      (p) =>
        p.connectedSantaName &&
        (p.type === 'GIFT_PHOTO' || p.type === 'THANK_YOU_NOTE'),
    );
  }, [wall?.posts]);

  return (
    <div className="relative min-h-[calc(100vh-65px)] py-8">
      <SceneCanvas />

      <main className="mx-auto max-w-6xl space-y-6 px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link to="/dashboard">
            <Button variant="ghost">
              <ArrowLeft className="h-4 w-4" /> Back to Dashboard
            </Button>
          </Link>
          <div className="flex flex-wrap gap-2">
            <Link to={`/exchange/${exchangeId}/mystery`}>
              <Button size="sm" variant="outline">
                Mystery Detective
              </Button>
            </Link>
            <Link to={`/exchange/${exchangeId}/admin`}>
              <Button size="sm" variant="ghost">
                Group Village
              </Button>
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-44" />
            <Skeleton className="h-80" />
          </div>
        ) : !wall ? (
          <Card className="text-center">
            <CardTitle>Memory Wall Unavailable</CardTitle>
            <CardDescription className="mt-2">
              Only active exchange participants can view this shared album.
            </CardDescription>
          </Card>
        ) : (
          <>
            {/* Scrapbook Hero Header */}
            <Card className="border-amber-300/40 bg-gradient-to-r from-[#0B132B]/90 via-[#2a1121]/85 to-[#0F5132]/85">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="gold">
                      <Camera className="h-3.5 w-3.5" /> {wall.exchangeName}
                    </Badge>
                    <Badge variant="green">
                      <Heart className="h-3 w-3 text-rose-300" /> {wall.posts.length} Total Memories
                    </Badge>
                  </div>
                  <h1 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
                    Our Christmas Memories ❤️
                  </h1>
                  <p className="mt-1 text-sm text-amber-100/90">
                    Every gift has a story. Every moment becomes a memory.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <Button
                    variant="primary"
                    onClick={() => {
                      setEditingPost(null);
                      setShowForm((prev) => !prev);
                    }}
                  >
                    <Plus className="h-4 w-4" /> Add New Memory
                  </Button>
                  <Button
                    variant="gold"
                    disabled={busy || wall.posts.length === 0}
                    onClick={handleCreateStory}
                  >
                    <Sparkles className="h-4 w-4" /> Create Our Christmas Story ✨
                  </Button>
                </div>
              </div>
            </Card>

            {(showForm || editingPost) && (
              <MemoryWallForm
                currentUserId={user?.userId ?? ''}
                participants={wall.participants}
                editingPost={editingPost}
                busy={busy}
                onSave={handleSavePost}
                onCancel={() => {
                  setEditingPost(null);
                  setShowForm(false);
                }}
              />
            )}

            {/* View Mode Switcher + Filter / Search / Sort Controls */}
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant={viewMode === 'WALL' ? 'gold' : 'outline'}
                    onClick={() => setViewMode('WALL')}
                  >
                    <Camera className="h-3.5 w-3.5" /> Polaroid Gallery
                  </Button>
                  <Button
                    size="sm"
                    variant={viewMode === 'TIMELINE' ? 'gold' : 'outline'}
                    onClick={() => setViewMode('TIMELINE')}
                  >
                    <Calendar className="h-3.5 w-3.5" /> Christmas Timeline
                  </Button>
                  <Button
                    size="sm"
                    variant={viewMode === 'SECRET_BEHIND' ? 'gold' : 'outline'}
                    onClick={() => setViewMode('SECRET_BEHIND')}
                  >
                    <BookOpen className="h-3.5 w-3.5" /> The Secret Behind the Gift 🎅
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <Input
                      aria-label="Search memories"
                      placeholder="Search captions or names..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="h-8 w-52 pl-8 text-xs"
                    />
                  </div>

                  <select
                    aria-label="Sort memories"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                    className="h-8 rounded-xl border border-white/15 bg-slate-950/80 px-2.5 text-xs text-white"
                  >
                    <option value="NEWEST">Newest First</option>
                    <option value="OLDEST">Oldest First</option>
                  </select>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/10 pt-3">
                <Button
                  size="sm"
                  variant={filterType === 'ALL' ? 'secondary' : 'ghost'}
                  onClick={() => setFilterType('ALL')}
                >
                  All ({wall.posts.length})
                </Button>
                {(Object.entries(WALL_POST_TYPE_LABELS) as Array<[MemoryWallPostType, string]>).map(
                  ([typeKey, label]) => (
                    <Button
                      key={typeKey}
                      size="sm"
                      variant={filterType === typeKey ? 'secondary' : 'ghost'}
                      onClick={() => setFilterType(typeKey)}
                    >
                      {label}
                    </Button>
                  ),
                )}
              </div>
            </Card>

            {/* VIEW 1: Masonry Polaroid Wall */}
            {viewMode === 'WALL' && (
              filteredPosts.length === 0 ? (
                <Card className="text-center">
                  <CardTitle>No Matching Memories Yet</CardTitle>
                  <CardDescription className="mt-2">
                    Upload a gift photo, thank-you note, or group snapshot to start filling your
                    Christmas album!
                  </CardDescription>
                </Card>
              ) : (
                <div className="columns-1 gap-5 md:columns-2 lg:columns-3">
                  {filteredPosts.map((post, idx) => (
                    <MemoryWallCard
                      key={post.id}
                      post={post}
                      currentUserId={user?.userId ?? ''}
                      isOrganizer={wall.isOrganizer}
                      index={idx}
                      onOpenLightbox={(p) => setLightboxPost(p)}
                      onToggleReaction={handleToggleReaction}
                      onAddComment={handleAddComment}
                      onEdit={(p) => {
                        setEditingPost(p);
                        setShowForm(true);
                      }}
                      onDelete={handleDeletePost}
                      onModerate={handleModerate}
                    />
                  ))}
                </div>
              )
            )}

            {/* VIEW 2: Chronological Christmas Memory Timeline */}
            {viewMode === 'TIMELINE' && (
              <div className="space-y-6">
                {PHASE_ORDER.map((phase) => {
                  const phasePosts = filteredPosts
                    .filter((p) => p.timelinePhase === phase)
                    .sort((a, b) => Date.parse(a.eventDate) - Date.parse(b.eventDate));

                  return (
                    <Card key={phase} className="border-amber-300/25">
                      <CardHeader>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <CardTitle className="flex items-center gap-2 text-lg text-[#F5C542]">
                            <Calendar className="h-5 w-5" />
                            {WALL_PHASE_LABELS[phase]}
                          </CardTitle>
                          <Badge variant="muted">{phasePosts.length} Memories</Badge>
                        </div>
                      </CardHeader>

                      {phasePosts.length === 0 ? (
                        <p className="text-xs text-slate-400">
                          No memories uploaded for this milestone yet.
                        </p>
                      ) : (
                        <div className="space-y-3 border-l-2 border-amber-300/40 pl-4">
                          {phasePosts.map((p) => (
                            <div
                              key={p.id}
                              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-slate-950/60 p-3.5"
                            >
                              <div className="flex min-w-0 flex-1 items-center gap-3">
                                {p.imageUrl && (
                                  <button
                                    type="button"
                                    onClick={() => setLightboxPost(p)}
                                    className="shrink-0 overflow-hidden rounded-lg border border-white/15"
                                  >
                                    <img
                                      src={p.imageUrl}
                                      alt={p.title}
                                      className="h-16 w-20 object-cover"
                                    />
                                  </button>
                                )}
                                <div className="min-w-0">
                                  <div className="text-xs text-amber-300">
                                    {formatDateShort(p.eventDate)} • {p.authorName}
                                  </div>
                                  <div className="font-display text-base font-bold text-white">
                                    {p.title}
                                  </div>
                                  <p className="text-xs text-slate-300">{p.caption}</p>
                                </div>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setLightboxPost(p)}
                              >
                                View
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}

            {/* VIEW 3: The Secret Behind the Gift 🎅 */}
            {viewMode === 'SECRET_BEHIND' && (
              <Card className="border-rose-300/35">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-xl">
                    <span>The Secret Behind the Gift 🎅</span>
                  </CardTitle>
                  <CardDescription>
                    Connects received gifts and thank-you notes with their Secret Santa{' '}
                    <strong>only after</strong> that recipient&apos;s Secret Santa reveal is
                    authorized.
                  </CardDescription>
                </CardHeader>

                {!wall.myRevealAuthorized && (
                  <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-300/35 bg-amber-500/10 p-3.5 text-xs text-amber-100">
                    <Lock className="h-4 w-4 shrink-0 text-[#F5C542]" />
                    <span>
                      Your own Secret Santa identity stays protected until you solve Mystery
                      Detective (or reach the Reveal Date).
                    </span>
                  </div>
                )}

                {secretBehindPosts.length === 0 ? (
                  <p className="text-sm text-slate-300">
                    No revealed gift stories are connected yet. Upload a Gift Photo or Thank-You
                    Note with &ldquo;Connect to my revealed Secret Santa&rdquo; enabled once your
                    reveal is authorized!
                  </p>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {secretBehindPosts.map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-400/35 bg-slate-950/75 p-4"
                      >
                        {p.imageUrl && (
                          <img
                            src={p.imageUrl}
                            alt={p.title}
                            className="h-44 w-full rounded-xl object-cover"
                          />
                        )}
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <Badge variant="green">
                              🎅 Gifted by {p.connectedSantaName}
                            </Badge>
                            <span className="text-xs text-slate-400">
                              To {p.authorName}
                            </span>
                          </div>
                          <h3 className="mt-2 font-display text-lg font-bold text-white">
                            {p.title}
                          </h3>
                          <p className="mt-1 text-xs text-slate-200">{p.caption}</p>
                          {p.reactionNote && (
                            <p className="mt-1.5 text-xs italic text-amber-200">
                              Reaction: &ldquo;{p.reactionNote}&rdquo;
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}
          </>
        )}
      </main>

      <MemoryWallLightbox post={lightboxPost} onClose={() => setLightboxPost(null)} />
      <ChristmasStoryAlbumModal
        story={albumStory}
        posts={wall?.posts ?? []}
        onClose={() => setAlbumStory(null)}
      />
    </div>
  );
}
