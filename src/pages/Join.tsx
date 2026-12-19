import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SceneCanvas } from '../components/three/SceneCanvas';
import { Button } from '../components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { api } from '../lib/api';
import { useAppStore } from '../store/useAppStore';

export default function Join() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const addToast = useAppStore((s) => s.addToast);

  const [inviteCode, setInviteCode] = useState(params.get('code') ?? '');
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [city, setCity] = useState('');
  const [busy, setBusy] = useState(false);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/auth');
      return;
    }
    setBusy(true);
    try {
      const ex = await api.joinExchange({
        inviteCode: inviteCode.trim().toUpperCase(),
        displayName: displayName.trim(),
        city: city.trim(),
      });
      addToast({ title: `Joined ${ex.name}!`, variant: 'success' });
      navigate(`/exchange/${ex.id}/wishlist`);
    } catch (err) {
      addToast({
        title: 'Could not join exchange',
        description: err instanceof Error ? err.message : 'Check your invite code',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-65px)] py-12">
      <SceneCanvas />
      <div className="mx-auto max-w-md px-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-[#F5C542]" /> Join a Secret Santa
            </CardTitle>
            <CardDescription>
              Enter the invite code shared by your organizer, plus your name and city for shipping.
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleJoin} className="space-y-4">
            <div>
              <label htmlFor="join-code" className="mb-1 block text-xs text-slate-200">
                Invite Code
              </label>
              <Input
                id="join-code"
                required
                placeholder="SNOW-2026-GIFT"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              />
            </div>

            <div>
              <label htmlFor="join-name" className="mb-1 block text-xs text-slate-200">
                Your Name
              </label>
              <Input
                id="join-name"
                required
                placeholder="Priya Nair"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="join-city" className="mb-1 block text-xs text-slate-200">
                Your City
              </label>
              <Input
                id="join-city"
                required
                placeholder="Mumbai"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>

            <Button type="submit" variant="primary" className="w-full" disabled={busy}>
              {busy ? 'Joining...' : user ? 'Join Exchange' : 'Sign In to Join'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
