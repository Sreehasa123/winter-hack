import { confirmSignUp, getCurrentUser, signIn, signUp } from 'aws-amplify/auth';
import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SceneCanvas } from '../components/three/SceneCanvas';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { api } from '../lib/api';
import { mockEngine } from '../lib/mockEngine';
import { useAppStore } from '../store/useAppStore';

export default function Auth() {
  const navigate = useNavigate();
  const setUser = useAppStore((s) => s.setUser);
  const addToast = useAppStore((s) => s.addToast);

  const [mode, setMode] = useState<'signin' | 'signup' | 'confirm'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isMock = api.isMockMode();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      if (isMock) {
        const mockUser = mockEngine.signInEmail(email || 'alex@northpole.dev', displayName);
        setUser({
          userId: mockUser.userId,
          email: mockUser.email,
          displayName: mockUser.displayName,
        });
        addToast({ title: `Welcome, ${mockUser.displayName}!`, variant: 'success' });
        navigate('/dashboard');
        return;
      }

      if (mode === 'signin') {
        await signIn({ username: email.trim(), password });
        const current = await getCurrentUser();
        setUser({
          userId: current.userId,
          email: email.trim(),
          displayName: email.trim().split('@')[0] ?? 'Elf',
        });
        navigate('/dashboard');
      } else if (mode === 'signup') {
        await signUp({
          username: email.trim(),
          password,
          options: {
            userAttributes: { email: email.trim(), preferred_username: displayName.trim() },
          },
        });
        setMode('confirm');
        addToast({ title: 'Verification code sent to your email', variant: 'success' });
      } else {
        await confirmSignUp({ username: email.trim(), confirmationCode: code.trim() });
        await signIn({ username: email.trim(), password });
        const current = await getCurrentUser();
        setUser({
          userId: current.userId,
          email: email.trim(),
          displayName: displayName.trim() || email.trim().split('@')[0] || 'Elf',
        });
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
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
            <div className="flex items-center justify-between">
              <CardTitle>
                {mode === 'signin'
                  ? 'Sign In'
                  : mode === 'signup'
                    ? 'Create Account'
                    : 'Verify Email'}
              </CardTitle>
              <Badge variant={isMock ? 'gold' : 'green'}>
                {isMock ? 'Local Demo Auth' : 'Amazon Cognito'}
              </Badge>
            </div>
            <CardDescription>
              {isMock
                ? 'Running in local demo mode — sign in instantly or pick a seeded cross-city friend below.'
                : 'Sign in with your Amazon Cognito email credentials.'}
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode !== 'confirm' ? (
              <>
                {mode === 'signup' && (
                  <div>
                    <label htmlFor="auth-name" className="mb-1 block text-xs text-slate-200">
                      Display Name
                    </label>
                    <Input
                      id="auth-name"
                      required
                      placeholder="Alex Rivera"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                    />
                  </div>
                )}
                <div>
                  <label htmlFor="auth-email" className="mb-1 block text-xs text-slate-200">
                    Email
                  </label>
                  <Input
                    id="auth-email"
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                {!isMock && (
                  <div>
                    <label htmlFor="auth-password" className="mb-1 block text-xs text-slate-200">
                      Password (10+ chars, upper/lower/number/symbol)
                    </label>
                    <Input
                      id="auth-password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                )}
              </>
            ) : (
              <div>
                <label htmlFor="auth-code" className="mb-1 block text-xs text-slate-200">
                  Email Verification Code
                </label>
                <Input
                  id="auth-code"
                  required
                  placeholder="123456"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </div>
            )}

            {error && <p className="text-xs text-rose-300">{error}</p>}

            <Button type="submit" variant="primary" className="w-full" disabled={busy}>
              {busy
                ? 'Please wait...'
                : mode === 'signin'
                  ? 'Sign In'
                  : mode === 'signup'
                    ? 'Sign Up'
                    : 'Confirm & Sign In'}
            </Button>
          </form>

          {!isMock && (
            <div className="mt-4 text-center text-xs text-slate-300">
              {mode === 'signin' ? (
                <button
                  type="button"
                  onClick={() => setMode('signup')}
                  className="underline hover:text-amber-300"
                >
                  Need an account? Sign up
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setMode('signin')}
                  className="underline hover:text-amber-300"
                >
                  Already verified? Sign in
                </button>
              )}
            </div>
          )}

          {isMock && (
            <div className="mt-6 border-t border-white/10 pt-4">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-amber-300">
                <Sparkles className="h-3.5 w-3.5" /> Quick Demo Accounts
              </div>
              <div className="grid grid-cols-1 gap-2">
                {mockEngine.demoUsers.map((u) => (
                  <Button
                    key={u.userId}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="justify-between"
                    onClick={() => {
                      mockEngine.switchDemoUser(u.userId);
                      setUser({
                        userId: u.userId,
                        email: u.email,
                        displayName: u.displayName,
                      });
                      navigate('/dashboard');
                    }}
                  >
                    <span>{u.displayName}</span>
                    <span className="text-slate-400">{u.city}</span>
                  </Button>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
