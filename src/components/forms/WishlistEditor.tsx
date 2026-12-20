import { ArrowDown, ArrowUp, ExternalLink, Lock, Plus, Save, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { WishlistItem } from '../../../amplify/functions/shared/types';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';

interface WishlistEditorProps {
  initialItems: WishlistItem[];
  initialSizesAndAllergies: string;
  drawCompleted?: boolean;
  onSave: (items: WishlistItem[], sizesAndAllergies: string) => Promise<void>;
}

export function WishlistEditor({
  initialItems,
  initialSizesAndAllergies,
  drawCompleted = false,
  onSave,
}: WishlistEditorProps) {
  const [items, setItems] = useState<WishlistItem[]>(initialItems);
  const [sizesAndAllergies, setSizesAndAllergies] = useState(initialSizesAndAllergies);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const addItem = () => {
    setFormError(null);
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError('Please enter an item title.');
      return;
    }
    const trimmedUrl = url.trim();
    if (trimmedUrl && !/^https?:\/\/.+/i.test(trimmedUrl)) {
      setFormError('Item URL must start with https:// or http://');
      return;
    }
    const next: WishlistItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title: trimmedTitle,
      url: trimmedUrl || undefined,
      note: note.trim() || undefined,
    };
    setItems([...items, next]);
    setTitle('');
    setUrl('');
    setNote('');
  };

  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    const copy = [...items];
    const [moved] = copy.splice(from, 1);
    if (moved) copy.splice(to, 0, moved);
    setItems(copy);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(items, sizesAndAllergies);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Your Private Wishlist</CardTitle>
          <Badge variant="green">
            <Lock className="h-3 w-3" />{' '}
            {drawCompleted ? 'Visible to your Secret Santa only' : 'Private until draw'}
          </Badge>
        </div>
        <CardDescription>
          Drag items to prioritize your top wishes, add optional store links, and include sizing or
          allergy notes.
        </CardDescription>
      </CardHeader>

      <div className="space-y-5">
        {/* Add Item Form */}
        <div className="grid gap-3 rounded-xl border border-white/10 bg-slate-950/50 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="wish-title" className="mb-1 block text-xs text-slate-300">
                Gift Idea *
              </label>
              <Input
                id="wish-title"
                placeholder="e.g. Ceramic pour-over coffee dripper"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="wish-url" className="mb-1 block text-xs text-slate-300">
                Link (optional)
              </label>
              <Input
                id="wish-url"
                placeholder="https://..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              aria-label="Gift note"
              placeholder="Color, edition, or hint (optional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <Button type="button" variant="secondary" onClick={addItem} className="shrink-0">
              <Plus className="h-4 w-4" /> Add Wish
            </Button>
          </div>

          {url.trim().startsWith('http') && (
            <div className="flex items-center gap-2 text-xs text-sky-300">
              <ExternalLink className="h-3.5 w-3.5" />
              Link preview ready:{' '}
              {(() => {
                try {
                  return new URL(url.trim()).hostname;
                } catch {
                  return url.trim();
                }
              })()}
            </div>
          )}

          {formError && <p className="text-xs text-rose-300">{formError}</p>}
        </div>

        {/* Wishlist Items List */}
        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/20 p-6 text-center text-sm text-slate-300">
            No wishlist items yet. Add 2–3 ideas so your Secret Santa knows what brings you joy!
          </div>
        ) : (
          <ul className="space-y-2" aria-label="Wishlist items">
            {items.map((item, idx) => (
              <li
                key={item.id}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null) moveItem(dragIndex, idx);
                  setDragIndex(null);
                }}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/15 bg-white/5 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#F5C542]">#{idx + 1}</span>
                    <span className="truncate font-medium text-white">{item.title}</span>
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-md bg-sky-500/20 px-2 py-0.5 text-[11px] text-sky-200 hover:bg-sky-500/30"
                      >
                        Link <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  {item.note && <p className="mt-0.5 text-xs text-slate-300">{item.note}</p>}
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={`Move ${item.title} up`}
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, idx - 1)}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={`Move ${item.title} down`}
                    disabled={idx === items.length - 1}
                    onClick={() => moveItem(idx, idx + 1)}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={`Remove ${item.title}`}
                    onClick={() => setItems(items.filter((i) => i.id !== item.id))}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-300" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div>
          <label
            htmlFor="sizes-allergies"
            className="mb-1 block text-xs font-medium text-slate-200"
          >
            Clothing Sizes, Allergies & Preferences
          </label>
          <Input
            id="sizes-allergies"
            placeholder="e.g. Unisex M, love dark roast coffee, allergic to tree nuts"
            value={sizesAndAllergies}
            onChange={(e) => setSizesAndAllergies(e.target.value)}
          />
        </div>

        <Button type="button" variant="gold" onClick={handleSave} disabled={saving}>
          <Save className="h-4 w-4" />
          {saving ? 'Saving Wishlist...' : 'Save Private Wishlist'}
        </Button>
      </div>
    </Card>
  );
}
