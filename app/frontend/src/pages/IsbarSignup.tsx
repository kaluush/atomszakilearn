/**
 * Isbar self-signup.
 *
 * An adult creates their own learning account here: no invite code, no teacher
 * and no parent. The page deliberately asks for the minimum that changes what
 * the product does — the name to use, the language to teach in, and an adult
 * confirmation — and nothing that only flatters a form.
 *
 * Children's accounts are unaffected: they are still created by a teacher or a
 * parent, and an existing child account can never be turned into a self-learner
 * from this screen.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowRight, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { errorText as baseErrorText } from '@/lib/zaki';
import { goToSignIn } from '@/lib/firebase';
import { useAuth } from '@/components/zaki-ui';
import { IsbarBusy, IsbarShell } from '@/components/isbar-ui';
import {
  ISBAR_CHANNELS,
  ISBAR_FALLBACK_CONFIG,
  IsbarAccountRow,
  IsbarConfig,
  findAccountProfile,
  loadIsbarConfig,
  registerSelfLearner,
} from '@/lib/isbar';

const errorText = (error: unknown) => baseErrorText(error, 'learner');

const ROLE_WORDING: Record<string, string> = {
  teacher: 'a teacher account',
  parent: 'a parent account',
  student: 'a learner account created by a teacher or parent',
  admin: 'an administrator account',
};

export default function IsbarSignup() {
  const { state, user } = useAuth();
  const navigate = useNavigate();

  const [config, setConfig] = useState<IsbarConfig>(ISBAR_FALLBACK_CONFIG);
  const [profile, setProfile] = useState<IsbarAccountRow | null>(null);
  const [checking, setChecking] = useState(true);
  const [name, setName] = useState('');
  const [language, setLanguage] = useState('en');
  const [channel, setChannel] = useState('organic');
  const [adult, setAdult] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (state === 'loading') return;
    if (state === 'anonymous') {
      setChecking(false);
      return;
    }
    (async () => {
      try {
        const [cfg, found] = await Promise.all([
          loadIsbarConfig(),
          findAccountProfile(user?.email),
        ]);
        setConfig(cfg);
        setLanguage(found?.interface_language || cfg.languages[0]?.code || 'en');
        setProfile(found);
        setName(
          found?.display_name || user?.name || (user?.email ?? '').split('@')[0] || '',
        );
      } catch (err) {
        setError(errorText(err));
      } finally {
        setChecking(false);
      }
    })();
  }, [state, user?.email, user?.name]);

  const existingRole = profile?.role ?? '';
  const alreadySelf = existingRole === 'self';
  const otherRole = Boolean(profile) && !alreadySelf;

  const languageOptions = useMemo(() => config.languages, [config.languages]);

  const submit = async () => {
    if (!name.trim()) {
      toast.error('Enter the name you would like to be called.');
      return;
    }
    if (!adult) {
      toast.error('Please confirm you are an adult signing yourself up.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const result = await registerSelfLearner({
        user: { id: user?.id, name: user?.name, email: user?.email },
        displayName: name.trim(),
        language,
        channel,
      });
      toast.success(result.created ? 'Your Isbar account is ready.' : 'Welcome back.');
      navigate('/isbar', { replace: true });
    } catch (err) {
      setError(errorText(err));
      toast.error(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  /* ------------------------------------------------------------- loading */

  if (state === 'loading' || checking) {
    return (
      <IsbarShell showTabs={false}>
        <IsbarBusy label="Opening Isbar" />
      </IsbarShell>
    );
  }

  /* ----------------------------------------------------------- anonymous */

  if (state === 'anonymous') {
    return (
      <IsbarShell showTabs={false}>
        <Card className="mx-auto max-w-lg rounded-2xl border">
          <CardContent className="space-y-5 p-7">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Create your account
              </p>
              <h1 className="font-display text-2xl font-bold">Sign yourself up</h1>
              <p className="text-sm text-muted-foreground">
                Isbar is for adults learning independently. Verify your email first, then you pick
                the name and language to use. Two steps, and nobody has to invite you.
              </p>
            </div>
            <ol className="space-y-2 text-sm">
              {[
                'Verify your email',
                'Choose your name and language',
                'Set a goal and get placed',
              ].map((step, index) => (
                <li key={step} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold">
                    {index + 1}
                  </span>
                  <span className="text-muted-foreground">{step}</span>
                </li>
              ))}
            </ol>
            <Button size="lg" className="w-full" onClick={() => goToSignIn('signup')}>
              Continue with email
            </Button>
            <p className="text-xs text-muted-foreground">
              No invite code, no teacher and no parent. Children&apos;s accounts are still created
              only by a teacher or a parent.
            </p>
          </CardContent>
        </Card>
      </IsbarShell>
    );
  }

  /* ------------------------------------------------- already has an account */

  if (alreadySelf) {
    return (
      <IsbarShell showTabs={false}>
        <Card className="mx-auto max-w-lg rounded-2xl border">
          <CardContent className="space-y-5 p-7">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Check className="h-4.5 w-4.5" />
              You already have an Isbar account
            </div>
            <p className="text-sm text-muted-foreground">
              Signed in as {profile?.display_name}. Nothing to fill in — your path and your reviews
              are waiting where you left them.
            </p>
            <Button asChild size="lg" className="w-full">
              <Link to="/isbar">
                Continue learning
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </IsbarShell>
    );
  }

  /* --------------------------------------------- signed in as another role */

  if (otherRole) {
    return (
      <IsbarShell showTabs={false}>
        <Card className="mx-auto max-w-lg rounded-2xl border">
          <CardContent className="space-y-5 p-7">
            <div className="space-y-2">
              <h1 className="font-display text-2xl font-bold">You already have an account</h1>
              <p className="text-sm text-muted-foreground">
                This email is {ROLE_WORDING[existingRole] ?? 'an existing account'}. That stays
                exactly as it is — Isbar does not change it, and it is not converted into a
                self-learner account.
              </p>
              <p className="text-sm text-muted-foreground">
                You can still open Isbar and learn on your own with it. If you want a separate
                self-learner account, sign up with a different email address.
              </p>
            </div>
            <Button asChild size="lg" className="w-full">
              <Link to="/isbar">
                Open Isbar
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </IsbarShell>
    );
  }

  /* ----------------------------------------------------------- signup form */

  return (
    <IsbarShell showTabs={false}>
      <div className="mx-auto max-w-lg space-y-6">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Step 2 of 2
          </p>
          <h1 className="font-display text-2xl font-bold">Set up your learning account</h1>
          <p className="text-sm text-muted-foreground">
            Three quick answers, then you set your goal and the placement check works out where to
            start you.
          </p>
        </div>

        <Card className="rounded-2xl border">
          <CardContent className="space-y-4 p-5">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold" htmlFor="isbar-name">
                What should we call you?
              </label>
              <Input
                id="isbar-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Your name"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold">Teach me in</label>
              <Select value={language} onValueChange={setLanguage}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {languageOptions.map((lang) => (
                    <SelectItem key={lang.code} value={lang.code}>
                      {lang.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                You can change this later without losing your progress.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold">How did you hear about Isbar?</label>
              <Select value={channel} onValueChange={setChannel}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ISBAR_CHANNELS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-secondary/60 p-3.5">
              <input
                type="checkbox"
                checked={adult}
                onChange={(event) => setAdult(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-foreground"
              />
              <span className="text-sm text-muted-foreground">
                I am an adult signing myself up. I understand this is a self-learner account with no
                teacher and no parent attached.
              </span>
            </label>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <Button size="lg" className="w-full" onClick={submit} disabled={saving}>
              {saving ? 'Creating your account' : 'Create my account'}
            </Button>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          Looking for a child&apos;s account? Those are created by a teacher or a parent, never
          through this page.
        </p>
      </div>
    </IsbarShell>
  );
}