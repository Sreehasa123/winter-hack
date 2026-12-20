import * as SliderPrimitive from '@radix-ui/react-slider';
import { signOut } from 'aws-amplify/auth';
import {
  Gift,
  HelpCircle,
  LogOut,
  Moon,
  Snowflake,
  Sparkles,
  Sun,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { mockEngine } from '../../lib/mockEngine';
import { useAppStore } from '../../store/useAppStore';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Switch } from '../ui/switch';
import { NotificationCenter } from './NotificationCenter';

export function Navbar() {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const setUser = useAppStore((s) => s.setUser);
  const liteMode = useAppStore((s) => s.liteMode);
  const setLiteMode = useAppStore((s) => s.setLiteMode);
  const snowIntensity = useAppStore((s) => s.snowIntensity);
  const setSnowIntensity = useAppStore((s) => s.setSnowIntensity);
  const timeOfDay = useAppStore((s) => s.timeOfDay);
  const toggleTimeOfDay = useAppStore((s) => s.toggleTimeOfDay);
  const muted = useAppStore((s) => s.muted);
  const toggleMuted = useAppStore((s) => s.toggleMuted);
  const setTourOpen = useAppStore((s) => s.setTourOpen);
  const addToast = useAppStore((s) => s.addToast);

  const handleSignOut = async () => {
    if (!api.isMockMode()) {
      await signOut().catch(() => undefined);
    }
    setUser(null);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B132B]/75 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link
          to={user ? '/dashboard' : '/'}
          className="flex items-center gap-2.5 text-white hover:text-amber-300"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#B3202A] shadow-md">
            <Gift className="h-5 w-5 text-[#F5C542]" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight">
            Secret Santa, Sorted
          </span>
          {api.isMockMode() && <Badge variant="gold">Demo Mode</Badge>}
        </Link>

        <div className="flex flex-wrap items-center gap-3">
          {/* Snow Intensity Slider */}
          <div className="hidden items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 sm:flex">
            <Snowflake className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
            <SliderPrimitive.Root
              aria-label="Snow intensity"
              min={0}
              max={1}
              step={0.1}
              value={[snowIntensity]}
              onValueChange={(vals) => setSnowIntensity(vals[0] ?? 0.7)}
              className="relative flex h-4 w-16 touch-none select-none items-center"
            >
              <SliderPrimitive.Track className="relative h-1.5 w-full grow rounded-full bg-white/20">
                <SliderPrimitive.Range className="absolute h-full rounded-full bg-[#F5C542]" />
              </SliderPrimitive.Track>
              <SliderPrimitive.Thumb className="block h-3.5 w-3.5 rounded-full bg-white shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C542]" />
            </SliderPrimitive.Root>
          </div>

          <Button
            size="sm"
            variant="ghost"
            onClick={toggleTimeOfDay}
            aria-label={`Switch to ${timeOfDay === 'dusk' ? 'day' : 'dusk'} lighting`}
            title="Toggle Day / Dusk"
          >
            {timeOfDay === 'dusk' ? (
              <Sun className="h-4 w-4 text-amber-300" />
            ) : (
              <Moon className="h-4 w-4 text-sky-300" />
            )}
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={toggleMuted}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={muted ? 'Unmute sounds' : 'Mute sounds'}
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-slate-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-emerald-300" />
            )}
          </Button>

          <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1 text-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            <span>Lite</span>
            <Switch
              checked={liteMode}
              onCheckedChange={setLiteMode}
              ariaLabel="Toggle Lite Mode (disable 3D)"
            />
          </div>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => setTourOpen(true)}
            aria-label="Open Elf helper tour"
            title="Elf helper tour"
          >
            <HelpCircle className="h-4 w-4" />
          </Button>

          {api.isMockMode() && user && mockEngine.isOrganizerOfAnyExchange(user.userId) && (
            <select
              aria-label="Switch demo participant account"
              value={user.userId}
              onChange={(e) => {
                const switched = mockEngine.switchDemoUser(e.target.value);
                setUser({
                  userId: switched.userId,
                  email: switched.email,
                  displayName: switched.displayName,
                });
                addToast({
                  title: `Switched demo view to ${switched.displayName}`,
                  description: `City: ${switched.city}`,
                  variant: 'success',
                });
              }}
              className="h-9 rounded-xl border border-amber-300/30 bg-slate-900/90 px-2.5 text-xs text-amber-200"
            >
              {mockEngine.demoUsers.map((u) => (
                <option key={u.userId} value={u.userId}>
                  View as: {u.displayName} ({u.city})
                </option>
              ))}
            </select>
          )}

          {user ? (
            <div className="flex items-center gap-2">
              <NotificationCenter />
              <Link to="/dashboard">
                <Button size="sm" variant="outline">
                  <UserCheck className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{user.displayName}</span>
                </Button>
              </Link>
              <Button size="sm" variant="ghost" onClick={handleSignOut} aria-label="Sign out">
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <Link to="/auth">
              <Button size="sm" variant="gold">
                Sign in
              </Button>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
