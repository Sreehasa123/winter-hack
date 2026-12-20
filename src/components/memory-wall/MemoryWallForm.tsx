import { Camera, CheckSquare, ImagePlus, Sparkles, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  WALL_PHASE_LABELS,
  WALL_POST_TYPE_LABELS,
} from '../../../amplify/functions/shared/memoryWallEngine';
import type {
  MemoryTimelinePhase,
  MemoryWallPost,
  MemoryWallPostType,
} from '../../../amplify/functions/shared/types';
import type { MemoryWallPostInput } from '../../lib/mockEngine';
import { Button } from '../ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Switch } from '../ui/switch';

interface MemoryWallFormProps {
  currentUserId: string;
  participants: Array<{ userId: string; displayName: string; city: string }>;
  editingPost: MemoryWallPost | null;
  busy: boolean;
  onSave: (input: MemoryWallPostInput, editingId?: string) => Promise<void>;
  onCancel?: () => void;
}

const POST_TYPES = Object.entries(WALL_POST_TYPE_LABELS) as Array<[MemoryWallPostType, string]>;
const PHASES = Object.entries(WALL_PHASE_LABELS) as Array<[MemoryTimelinePhase, string]>;
const EMOJI_SHORTCUTS = ['❤️', '🎄', '🎁', '✨', '😂', '🎅'];
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_UPLOAD_BYTES = 480 * 1024;

export function MemoryWallForm({
  currentUserId,
  participants,
  editingPost,
  busy,
  onSave,
  onCancel,
}: MemoryWallFormProps) {
  const [type, setType] = useState<MemoryWallPostType>('GIFT_PHOTO');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [reactionNote, setReactionNote] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [timelinePhase, setTimelinePhase] = useState<MemoryTimelinePhase>('CHRISTMAS_CELEBRATION');
  const [taggedUserIds, setTaggedUserIds] = useState<string[]>([]);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [mentionSecretSanta, setMentionSecretSanta] = useState(false);
  const [includeInAlbum, setIncludeInAlbum] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (editingPost) {
      setType(editingPost.type);
      setTitle(editingPost.title);
      setCaption(editingPost.caption);
      setReactionNote(editingPost.reactionNote ?? '');
      setImageUrl(editingPost.imageUrl ?? '');
      setEventDate(editingPost.eventDate.slice(0, 10));
      setTimelinePhase(editingPost.timelinePhase);
      setTaggedUserIds(editingPost.taggedUserIds);
      setConsentConfirmed(editingPost.consentConfirmed);
      setMentionSecretSanta(editingPost.mentionSecretSanta);
      setIncludeInAlbum(editingPost.includeInAlbum);
      setError(null);
    } else {
      setType('GIFT_PHOTO');
      setTitle('');
      setCaption('');
      setReactionNote('');
      setImageUrl('');
      setEventDate(new Date().toISOString().slice(0, 10));
      setTimelinePhase('CHRISTMAS_CELEBRATION');
      setTaggedUserIds([]);
      setConsentConfirmed(false);
      setMentionSecretSanta(false);
      setIncludeInAlbum(true);
      setError(null);
    }
  }, [editingPost]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
      setError('Only JPG, JPEG, PNG, and WEBP image files are supported.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('Image size exceeds 480 KB limit. Please choose a smaller photo.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleTag = (uid: string) => {
    setTaggedUserIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 2) {
      setError('Please add a title (at least 2 characters).');
      return;
    }
    if (caption.trim().length < 2) {
      setError('Please write a caption or thank-you message.');
      return;
    }
    const needsConsent = type === 'GROUP_PICTURE' || taggedUserIds.length > 0;
    if (needsConsent && !consentConfirmed) {
      setError('Please confirm participant consent before publishing group or tagged photos.');
      return;
    }

    try {
      await onSave(
        {
          type,
          title: title.trim(),
          caption: caption.trim(),
          reactionNote: reactionNote.trim() || undefined,
          imageUrl: imageUrl || undefined,
          eventDate,
          timelinePhase,
          taggedUserIds,
          consentConfirmed: needsConsent ? consentConfirmed : true,
          mentionSecretSanta,
          includeInAlbum,
        },
        editingPost?.id,
      );
      if (!editingPost) {
        setTitle('');
        setCaption('');
        setReactionNote('');
        setImageUrl('');
        setTaggedUserIds([]);
        setConsentConfirmed(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save memory');
    }
  };

  const otherParticipants = participants.filter((p) => p.userId !== currentUserId);
  const needsConsent = type === 'GROUP_PICTURE' || taggedUserIds.length > 0;

  return (
    <Card className="border-amber-300/35">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-[#F5C542]" />
            {editingPost ? 'Edit Shared Memory' : 'Add a Memory to the Wall'}
          </CardTitle>
          {onCancel && (
            <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
              <X className="h-4 w-4" /> Close
            </Button>
          )}
        </div>
        <CardDescription>
          Upload gift photos, thank-you notes, celebration moments, or group pictures for your
          Secret Santa exchange album.
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="wall-type" className="mb-1 block text-xs font-medium text-slate-200">
              Memory Type
            </label>
            <select
              id="wall-type"
              value={type}
              onChange={(e) => {
                const next = e.target.value as MemoryWallPostType;
                setType(next);
                if (next === 'THANK_YOU_NOTE') setTimelinePhase('AFTER_CELEBRATION');
                if (next === 'GIFT_PHOTO') setTimelinePhase('CHRISTMAS_CELEBRATION');
                if (next === 'GROUP_PICTURE') setTimelinePhase('SPECIAL_MOMENTS');
              }}
              className="h-10 w-full rounded-xl border border-white/15 bg-slate-950/80 px-3 text-sm text-white focus:border-[#F5C542] focus:outline-none"
            >
              {POST_TYPES.map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="wall-title" className="mb-1 block text-xs font-medium text-slate-200">
              {type === 'GIFT_PHOTO' ? 'Gift Name' : 'Memory Title'}
            </label>
            <Input
              id="wall-title"
              placeholder={
                type === 'GIFT_PHOTO'
                  ? 'e.g. Handmade Ceramic Tea Set'
                  : type === 'THANK_YOU_NOTE'
                    ? 'e.g. Thank You, Secret Santa!'
                    : 'e.g. Holiday Gift Swap Evening'
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
        </div>

        <div>
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="wall-caption" className="text-xs font-medium text-slate-200">
              {type === 'THANK_YOU_NOTE' ? 'Thank-You Message' : 'Caption / Description'}
            </label>
            <div className="flex items-center gap-1">
              {EMOJI_SHORTCUTS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setCaption((prev) => `${prev}${prev ? ' ' : ''}${emoji}`)}
                  className="rounded-lg border border-white/10 bg-white/5 px-2 py-0.5 text-xs hover:border-[#F5C542]/50"
                  title={`Insert ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
          <textarea
            id="wall-caption"
            rows={3}
            placeholder="Share the reaction, story, or thank-you note..."
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-slate-950/80 px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:border-[#F5C542] focus:outline-none"
          />
        </div>

        {type === 'GIFT_PHOTO' && (
          <div>
            <label
              htmlFor="wall-reaction-note"
              className="mb-1 block text-xs font-medium text-slate-200"
            >
              Your Reaction to the Gift (Optional)
            </label>
            <Input
              id="wall-reaction-note"
              placeholder="e.g. Completely surprised and smiling ear to ear!"
              value={reactionNote}
              onChange={(e) => setReactionNote(e.target.value)}
            />
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="wall-date" className="mb-1 block text-xs font-medium text-slate-200">
              Moment Date
            </label>
            <Input
              id="wall-date"
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="wall-phase" className="mb-1 block text-xs font-medium text-slate-200">
              Timeline Milestone
            </label>
            <select
              id="wall-phase"
              value={timelinePhase}
              onChange={(e) => setTimelinePhase(e.target.value as MemoryTimelinePhase)}
              className="h-10 w-full rounded-xl border border-white/15 bg-slate-950/80 px-3 text-sm text-white focus:border-[#F5C542] focus:outline-none"
            >
              {PHASES.map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Image Upload (JPG, JPEG, PNG, WEBP) */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
          <div className="flex items-center gap-3">
            <label
              htmlFor="wall-image-upload"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300/35 bg-slate-900 px-3 py-1.5 text-xs font-medium text-amber-200 hover:border-[#F5C542]"
            >
              <ImagePlus className="h-4 w-4" />
              {imageUrl ? 'Change Photo' : 'Upload Photo (JPG/PNG/WEBP)'}
            </label>
            <input
              id="wall-image-upload"
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            {imageUrl && (
              <div className="flex items-center gap-2">
                <img
                  src={imageUrl}
                  alt="Preview"
                  className="h-10 w-10 rounded-lg border border-white/20 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="text-xs text-rose-300 underline"
                >
                  Remove
                </button>
              </div>
            )}
          </div>
          <span className="text-[11px] text-slate-400">Max 480 KB • Event participants only</span>
        </div>

        {/* Tag Friends + Mandatory Consent for Group/Tagged Photos */}
        {otherParticipants.length > 0 && (
          <div className="space-y-2 rounded-xl border border-white/10 bg-slate-950/50 p-3">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
              <Users className="h-4 w-4 text-amber-300" />
              Tag Participants (Optional — requires their consent)
            </div>
            <div className="flex flex-wrap gap-2">
              {otherParticipants.map((p) => {
                const active = taggedUserIds.includes(p.userId);
                return (
                  <button
                    key={p.userId}
                    type="button"
                    onClick={() => toggleTag(p.userId)}
                    className={`rounded-full border px-3 py-1 text-xs transition ${
                      active
                        ? 'border-[#F5C542] bg-[#F5C542]/20 text-amber-200'
                        : 'border-white/15 bg-white/5 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    {active ? '✓ ' : ''}
                    {p.displayName}
                  </button>
                );
              })}
            </div>

            {needsConsent && (
              <label className="mt-2 flex cursor-pointer items-start gap-2 rounded-lg border border-amber-300/30 bg-amber-500/10 p-2.5 text-xs text-amber-100">
                <input
                  type="checkbox"
                  checked={consentConfirmed}
                  onChange={(e) => setConsentConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#F5C542]"
                />
                <span>
                  I confirm that the participants in this group/tagged photo have consented to
                  sharing it on the exchange Memory Wall.
                </span>
              </label>
            )}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs">
            <span className="text-slate-200">
              Connect to my revealed Secret Santa (shown only after reveal)
            </span>
            <Switch
              checked={mentionSecretSanta}
              onCheckedChange={setMentionSecretSanta}
              ariaLabel="Connect memory to revealed Secret Santa"
            />
          </div>
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs">
            <span className="flex items-center gap-1.5 text-slate-200">
              <CheckSquare className="h-3.5 w-3.5 text-emerald-300" />
              Include in Christmas Story Album ✨
            </span>
            <Switch
              checked={includeInAlbum}
              onCheckedChange={setIncludeInAlbum}
              ariaLabel="Include memory in Christmas Story Album"
            />
          </div>
        </div>

        {error && <p className="text-xs text-rose-300">{error}</p>}

        <Button type="submit" variant="gold" disabled={busy} className="w-full sm:w-auto">
          <Sparkles className="h-4 w-4" />
          {busy ? 'Saving...' : editingPost ? 'Update Memory' : 'Post to Memory Wall'}
        </Button>
      </form>
    </Card>
  );
}
