/** Zaki Learn landing page and console chooser. */
import { Link } from 'react-router-dom';
import { BookOpenCheck, HeartHandshake, Route as RouteIcon, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ASSETS, SUBJECT_ORDER, SUBJECTS } from '@/lib/zaki';
import { goToSignIn } from '@/lib/firebase';
import { BrandMark, RoleCard, SubjectBadge, useAuth } from '@/components/zaki-ui';

const PRINCIPLES = [
  {
    icon: ShieldCheck,
    title: 'Measured only against yourself',
    body: 'No class averages, no percentiles, no predictions. Zaki reacts to the mistakes this child actually made.',
  },
  {
    icon: RouteIcon,
    title: 'A real curriculum, not a game loop',
    body: 'English, Math and Science alongside a text-based Arabic module — sequenced, not shuffled.',
  },
  {
    icon: BookOpenCheck,
    title: 'The teacher decides, always',
    body: 'Anything the AI writes arrives as options to review, edit or ignore. Nothing is applied on its own.',
  },
  {
    icon: HeartHandshake,
    title: 'Effort gets celebrated out loud',
    body: 'Mastery sets off a real celebration, and a parent can put a message on the screen the moment it happens.',
  },
];

export default function Index() {
  const { state } = useAuth();

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <BrandMark />
        {state === 'authenticated' ? (
          <Button variant="outline" className="!bg-transparent hover:!bg-transparent" asChild>
            <Link to="/teacher">Teacher console</Link>
          </Button>
        ) : state === 'anonymous' ? (
          <Button onClick={() => goToSignIn('signin')}>Sign in</Button>
        ) : (
          <span className="h-9 w-24 animate-pulse rounded-full bg-secondary" />
        )}
      </header>

      {/* Hero: asymmetric 3/2 split rather than a centred stack. */}
      <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-4 pt-6 sm:px-6 lg:grid-cols-5 lg:gap-12 lg:pt-12">
        <div className="lg:col-span-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-accent px-3.5 py-1.5 text-sm font-bold text-accent-foreground">
            Built for six kids first, now open to teachers
          </span>
          <h1 className="mt-5 font-display text-[clamp(2.25rem,5vw+1rem,4rem)] font-extrabold leading-[1.05] tracking-tight">
            The tutor that remembers{' '}
            <span className="text-primary">what your child got wrong</span> — and nothing about
            anyone else.
          </h1>
          <p className="mt-5 max-w-prose text-lg text-muted-foreground">
            Zaki Learn writes each exam from one student's own history, walks them through their own
            mistakes with guiding questions instead of answers, and hands every decision back to the
            teacher.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button size="lg" asChild>
              <Link to="/teacher">Open the teacher console</Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="!bg-transparent hover:!bg-transparent"
              asChild
            >
              <Link to="/student">I am a student</Link>
            </Button>
          </div>
          <div className="mt-7 flex flex-wrap gap-2">
            {SUBJECT_ORDER.map((key) => (
              <SubjectBadge key={key} subject={key} />
            ))}
          </div>
        </div>

        <div className="relative lg:col-span-2">
          <img
            src={ASSETS.heroClassroom}
            alt="Six children working at colourful desks with tablets and open books in a bright classroom"
            className="w-full rounded-3xl border-2 border-border object-cover"
          />
          <img
            src={ASSETS.mascot}
            alt=""
            aria-hidden
            className="absolute -bottom-6 -left-4 h-24 w-24 animate-gentle-float object-contain drop-shadow"
          />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h2 className="font-display text-2xl">Pick your console</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Three views of the same child, each showing only what that person should see.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <RoleCard
            to="/teacher"
            icon="teacher"
            tone="bg-primary"
            title="Teacher"
            body="Your students only. Draft exams, edit them before they go out, and see who needs you in person."
          />
          <RoleCard
            to="/student"
            icon="student"
            tone="bg-subject-english"
            title="Student"
            body="Today's lesson, your own journey of topics, and practice whenever you feel like it."
          />
          <RoleCard
            to="/parent"
            icon="parent"
            tone="bg-subject-math"
            title="Parent"
            body="A plain-language note about your child's day, and a celebration you can send to their screen right now."
          />
        </div>

        {/* Isbar is the adult product: a separate module, a separate tone, no teacher or parent. */}
        <Card className="mt-4 rounded-3xl border-2 bg-card">
          <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
            <div className="flex-1">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                For adults learning on their own
              </p>
              <h3 className="mt-1 font-display text-lg font-bold">Zaki Isbar</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Set your own goal, get placed at the right starting point, and work through a path
                that rechecks what you learned so it actually sticks. No teacher, no parent, no
                invite code.
              </p>
            </div>
            <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
              <Button asChild size="lg">
                <Link to="/isbar/signup">Sign yourself up</Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="!bg-transparent !hover:bg-transparent"
              >
                <Link to="/isbar">Open Isbar</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Principles: deliberately varied card sizes rather than an identical grid. */}
      <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
        <div className="grid gap-4 md:grid-cols-3">
          {PRINCIPLES.map((principle, i) => {
            const Icon = principle.icon;
            return (
              <Card
                key={principle.title}
                className={
                  i === 0
                    ? 'rounded-3xl border-2 border-primary/25 bg-primary/5 md:col-span-2'
                    : 'rounded-3xl border-2'
                }
              >
                <CardContent className="flex gap-4 p-6">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                    <Icon className="h-5.5 w-5.5" />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-bold">{principle.title}</h3>
                    <p className="mt-1.5 text-sm text-muted-foreground">{principle.body}</p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          <Card className="rounded-3xl border-2 border-subject-arabic/30 bg-subject-arabic/5 md:col-span-2">
            <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
              <img
                src={ASSETS.arabicModule}
                alt="An open book showing large decorative Arabic letters with an arabesque border"
                className="h-28 w-full rounded-2xl object-cover sm:w-44"
              />
              <div>
                <h3 className="font-display text-base font-bold">
                  {SUBJECTS.arabic.label} in version one
                </h3>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Letters, vocabulary, grammar and reading — written right-to-left and run through
                  the same mistake and mastery pipeline as every other subject.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <footer className="border-t border-border py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 px-4 text-center sm:px-6">
          <BrandMark compact />
          <p className="text-sm text-muted-foreground">
            Zaki Learn — a prototype. Every student is judged only against their own past progress.
          </p>
          {/* Staff entry point. Analytics and account tools stay behind the role gate. */}
          <Link
            to="/admin"
            className="mt-1 text-xs font-semibold text-muted-foreground underline decoration-dotted underline-offset-4 transition-colors duration-150 hover:md:text-primary"
          >
            Staff console
          </Link>
        </div>
      </footer>
    </div>
  );
}