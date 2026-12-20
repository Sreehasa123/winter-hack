import { ImagePlus, Lock, Save, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MEMORY_CATEGORY_LABELS } from '../../../amplify/functions/shared/memoryGiftEngine';
import type { MemoryCategory, MemoryRecord } from '../../../amplify/functions/shared/types';
import type { MemoryInput } from '../../lib/mockEngine';
import { Button } from '../ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Switch } from '../ui/switch';

interface MemoryFormProps {
  currency: string;
  defaultBudget: number;
  editingMemory: MemoryRecord | null;
  busy: boolean;
  onSave: (input: MemoryInput, editingId?: string) => Promise<void>;
  onCancelEdit?: () => void;
}

const CATEGORIES = Object.entries(MEMORY_CATEGORY_LABELS) as Array<[MemoryCategory, string]>;

export function MemoryForm({
  currency,
  defaultBudget,
  editingMemory,
  busy,
  onSave,
  onCancelEdit,
}: MemoryFormProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<MemoryCategory>('CHILDHOOD');
  const [interestsText, setInterestsText] = useState('');
  const [budgetPref, setBudgetPref] = useState(String(defaultBudget));
  const [imageDataUrl, setImageDataUrl] = useState<string>('');
  const [shareForRecommendations, setShareForRecommendations] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (editingMemory) {
      setTitle(editingMemory.title);
      setDescription(editingMemory.description);
      setCategory(editingMemory.category);
      setInterestsText(editingMemory.interests.join(', '));
      setBudgetPref(
        editingMemory.budgetPreference ? String(editingMemory.budgetPreference) : String(defaultBudget),
      );
      setImageDataUrl(editingMemory.imageDataUrl ?? '');
      setShareForRecommendations(editingMemory.shareForRecommendations);
      setFormError(null);
    } else {
      setTitle('');
      setDescription('');
      setCategory('CHILDHOOD');
      setInterestsText('');
      setBudgetPref(String(defaultBudget));
      setImageDataUrl('');
      setShareForRecommendations(true);
      setFormError(null);
    }
  }, [defaultBudget, editingMemory]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('Please choose a valid image file (PNG, JPG, WebP).');
      return;
    }
    if (file.size > 280 * 1024) {
      setFormError('Please choose an image under 280 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setFormError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (title.trim().length < 2) {
      setFormError('Please enter a memory title (at least 2 characters).');
      return;
    }
    if (description.trim().length < 5) {
      setFormError('Please share a short memory description (at least 5 characters).');
      return;
    }

    const parsedBudget = budgetPref.trim() ? Number(budgetPref) : undefined;
    if (parsedBudget !== undefined && (Number.isNaN(parsedBudget) || parsedBudget <= 0)) {
      setFormError('Gift budget preference must be a positive number.');
      return;
    }

    const interests = interestsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      await onSave(
        {
          title: title.trim(),
          description: description.trim(),
          category,
          imageDataUrl: imageDataUrl || undefined,
          interests,
          budgetPreference: parsedBudget,
          shareForRecommendations,
        },
        editingMemory?.id,
      );
      if (!editingMemory) {
        setTitle('');
        setDescription('');
        setInterestsText('');
        setImageDataUrl('');
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save memory');
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>{editingMemory ? 'Edit Memory' : 'Add a Memory or Moment'}</CardTitle>
          {editingMemory && onCancelEdit && (
            <Button type="button" size="sm" variant="ghost" onClick={onCancelEdit}>
              <X className="h-4 w-4" /> Cancel Edit
            </Button>
          )}
        </div>
        <CardDescription>
          Optional scrapbook: share childhood moments, hobbies, favorite places, music, or dreams.
          You control which memories are used for gift recommendations.
        </CardDescription>
      </CardHeader>

      <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-400/30 bg-emerald-950/30 px-3.5 py-2.5 text-xs text-emerald-100">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
        <span>
          <strong>Your Privacy:</strong> Sharing memories is 100% optional. Other participants and
          even the organizer never see your private stories. Only gift suggestions you approve are
          shown to your assigned Secret Santa.
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="memory-title" className="mb-1 block text-xs font-medium text-slate-200">
              Memory Title
            </label>
            <Input
              id="memory-title"
              placeholder="e.g. Saturday Morning Co-Op Gaming"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label
              htmlFor="memory-category"
              className="mb-1 block text-xs font-medium text-slate-200"
            >
              Memory Category
            </label>
            <select
              id="memory-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as MemoryCategory)}
              className="h-10 w-full rounded-xl border border-white/15 bg-slate-950/80 px-3 text-sm text-white focus:border-[#F5C542] focus:outline-none"
            >
              {CATEGORIES.map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="memory-description"
            className="mb-1 block text-xs font-medium text-slate-200"
          >
            Memory Story / Details
          </label>
          <textarea
            id="memory-description"
            rows={3}
            placeholder="When I was a child, I loved playing video games with my brother..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-slate-950/80 px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:border-[#F5C542] focus:outline-none"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="memory-interests"
              className="mb-1 block text-xs font-medium text-slate-200"
            >
              Favourite Interests (comma separated)
            </label>
            <Input
              id="memory-interests"
              placeholder="e.g. retro gaming, music, coffee"
              value={interestsText}
              onChange={(e) => setInterestsText(e.target.value)}
            />
          </div>
          <div>
            <label
              htmlFor="memory-budget"
              className="mb-1 block text-xs font-medium text-slate-200"
            >
              Gift Budget Preference ({currency})
            </label>
            <Input
              id="memory-budget"
              type="number"
              min={1}
              step="any"
              value={budgetPref}
              onChange={(e) => setBudgetPref(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
          <div className="flex items-center gap-3">
            <label
              htmlFor="memory-image-upload"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-xs font-medium text-amber-200 hover:border-[#F5C542]/50"
            >
              <ImagePlus className="h-4 w-4" />
              {imageDataUrl ? 'Change Photo' : 'Optional Photo Upload'}
            </label>
            <input
              id="memory-image-upload"
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
            {imageDataUrl && (
              <div className="flex items-center gap-2">
                <img
                  src={imageDataUrl}
                  alt="Memory preview"
                  className="h-9 w-9 rounded-lg border border-white/20 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setImageDataUrl('')}
                  className="text-xs text-rose-300 underline"
                >
                  Remove
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-200">
            <span>Use for gift suggestions</span>
            <Switch
              checked={shareForRecommendations}
              onCheckedChange={setShareForRecommendations}
              ariaLabel="Use this memory for gift recommendations"
            />
          </div>
        </div>

        {formError && <p className="text-xs text-rose-300">{formError}</p>}

        <Button type="submit" variant="primary" disabled={busy}>
          <Save className="h-4 w-4" />
          {busy ? 'Saving...' : editingMemory ? 'Update Memory' : 'Save Memory to Scrapbook'}
        </Button>
      </form>
    </Card>
  );
}
