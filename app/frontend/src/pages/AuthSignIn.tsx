import { FormEvent, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FirebaseError } from 'firebase/app';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { BrandMark } from '@/components/zaki-ui';
import { signInWithEmail, signUpWithEmail } from '@/lib/firebase';

function friendlyMessage(error: unknown): string {
  if (!(error instanceof FirebaseError)) return 'Something went wrong. Please try again.';
  switch (error.code) {
    case 'auth/email-already-in-use':
      return 'That email already has an account. Sign in instead.';
    case 'auth/invalid-credential':
      return 'The email or password is incorrect.';
    case 'auth/weak-password':
      return 'Use a stronger password with at least 6 characters.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a moment and try again.';
    default:
      return error.message.replace(/^Firebase:\s*/i, '');
  }
}

function safeRedirect(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/auth/sign-in')) {
    return '/';
  }
  return value;
}

export default function AuthSignIn() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const initialMode = params.get('mode') === 'signup' ? 'signup' : 'signin';
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const isSignup = mode === 'signup';
  const title = useMemo(() => (isSignup ? 'Create your Zaki Learn account' : 'Sign in to Zaki Learn'), [isSignup]);
  const redirectTo = safeRedirect(params.get('redirect'));

  const switchMode = (next: 'signin' | 'signup') => {
    setMode(next);
    setMessage('');
    const nextParams: Record<string, string> = { mode: next };
    if (redirectTo !== '/') nextParams.redirect = redirectTo;
    setParams(nextParams, { replace: true });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage('');

    if (isSignup && password !== confirm) {
      setMessage('The passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      if (isSignup) {
        await signUpWithEmail(email.trim(), password);
        setMessage('Account created. Check your email to verify it, then you can continue.');
      } else {
        const credential = await signInWithEmail(email.trim(), password);
        // Ensure Firebase has a usable ID token before entering a protected console.
        await credential.user.getIdToken();
        navigate(redirectTo, { replace: true });
      }
    } catch (error) {
      setMessage(friendlyMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-md">
        <div className="mb-6 flex justify-center"><BrandMark /></div>
        <Card className="rounded-3xl border-2">
          <CardContent className="space-y-5 p-6 sm:p-8">
            <div>
              <h1 className="font-display text-2xl font-bold">{title}</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {isSignup
                  ? 'Use your own email. This account belongs to Zaki Learn, not Atoms.'
                  : 'Welcome back. Sign in with your Zaki Learn account.'}
              </p>
            </div>

            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="email" className="text-sm font-semibold">Email</label>
                <Input id="email" type="email" autoComplete="email" value={email}
                  onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="password" className="text-sm font-semibold">Password</label>
                <Input id="password" type="password"
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
              </div>
              {isSignup && (
                <div className="space-y-1.5">
                  <label htmlFor="confirm" className="text-sm font-semibold">Confirm password</label>
                  <Input id="confirm" type="password" autoComplete="new-password"
                    value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={6} />
                </div>
              )}
              {message && <p className="text-sm text-muted-foreground">{message}</p>}
              <Button className="w-full" size="lg" type="submit" disabled={busy}>
                {busy ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'}
              </Button>
            </form>

            <div className="text-center text-sm text-muted-foreground">
              {isSignup ? 'Already have an account?' : 'Need an account?'}{' '}
              <button type="button" className="font-semibold text-primary underline"
                onClick={() => switchMode(isSignup ? 'signin' : 'signup')}>
                {isSignup ? 'Sign in' : 'Create one'}
              </button>
            </div>

            <div className="text-center">
              <Link to="/" className="text-xs text-muted-foreground underline">Back to Zaki Learn</Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
