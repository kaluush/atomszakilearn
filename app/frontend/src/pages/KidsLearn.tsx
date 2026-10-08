import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Heart,
  Landmark,
  MoonStar,
  Search,
  Sparkles,
  UserRound,
} from 'lucide-react';

type ChildName = 'Salman' | 'Siham' | 'Suhaib' | 'Samir' | 'Sudais' | 'Mohamed' | 'Hamza';
type AreaId = 'quran' | 'dua' | 'history' | 'seerah';

type ProgressState = Record<string, Record<string, boolean>>;

type StaticLesson = {
  id: string;
  title: string;
  body: string;
  arabic?: string;
  transliteration?: string;
  source?: string;
  quiz: {
    prompt: string;
    options: string[];
    answer: string;
  };
};

type QuranWord = {
  arabic: string;
  simple_arabic: string;
  translation: string;
  transliteration: string;
};

type QuranVerse = {
  verse_key: string;
  verse_number: number;
  arabic: string;
  translation: string;
  words: QuranWord[];
};

type QuranChapter = {
  chapter_start: number;
  chapter_end: number;
  translation: string;
  source: string;
  word_meanings_available?: boolean;
  verses: QuranVerse[];
};

const CHILDREN: ChildName[] = ['Salman', 'Siham', 'Suhaib', 'Samir', 'Sudais', 'Mohamed', 'Hamza'];

const AREAS = [
  {
    id: 'quran' as AreaId,
    title: 'Qur’an Words',
    subtitle: 'Learn repeated words, then see them inside real ayat.',
    icon: BookOpen,
  },
  {
    id: 'dua' as AreaId,
    title: 'Du‘a',
    subtitle: 'Short du‘as with simple English meaning.',
    icon: Heart,
  },
  {
    id: 'history' as AreaId,
    title: 'Qur’an History',
    subtitle: 'How revelation came and how the Qur’an was preserved.',
    icon: Landmark,
  },
  {
    id: 'seerah' as AreaId,
    title: 'Seerah',
    subtitle: 'Short lessons from the life of Prophet Muhammad ﷺ.',
    icon: MoonStar,
  },
];

const STATIC_LESSONS: Record<Exclude<AreaId, 'quran'>, StaticLesson[]> = {
  dua: [
    {
      id: 'dua-knowledge',
      title: 'Ask Allah for Knowledge',
      arabic: 'رَبِّ زِدْنِي عِلْمًا',
      transliteration: 'Rabbi zidni ‘ilma',
      body: 'My Lord, increase me in knowledge.',
      source: 'Qur’an 20:114',
      quiz: {
        prompt: 'What are you asking Allah to increase?',
        options: ['Knowledge', 'Money', 'Sleep'],
        answer: 'Knowledge',
      },
    },
    {
      id: 'dua-good',
      title: 'Good in This Life and the Next',
      arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
      transliteration: 'Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina ‘adhaban-nar',
      body: 'Our Lord, give us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.',
      source: 'Qur’an 2:201',
      quiz: {
        prompt: 'This du‘a asks for good in how many lives?',
        options: ['One', 'Two', 'Three'],
        answer: 'Two',
      },
    },
    {
      id: 'dua-parents',
      title: 'Ask Forgiveness for Your Parents',
      arabic: 'رَبِّ اغْفِرْ لِي وَلِوَالِدَيَّ',
      transliteration: 'Rabbighfir li wa liwalidayya',
      body: 'My Lord, forgive me and my parents.',
      source: 'Qur’anic du‘a',
      quiz: {
        prompt: 'Who are you asking Allah to forgive with you?',
        options: ['Your parents', 'Only your friends', 'Only your teacher'],
        answer: 'Your parents',
      },
    },
  ],
  history: [
    {
      id: 'history-revelation',
      title: 'Revelation Began',
      body: 'The Qur’an was revealed to Prophet Muhammad ﷺ through Angel Jibril. Revelation began in Makkah and continued over many years.',
      quiz: {
        prompt: 'Who brought revelation to the Prophet ﷺ?',
        options: ['Jibril', 'A merchant', 'A king'],
        answer: 'Jibril',
      },
    },
    {
      id: 'history-makkah-madinah',
      title: 'Makkah and Madinah',
      body: 'Some Qur’anic revelation came before the Hijrah in Makkah, and some came after the Hijrah in Madinah. The setting helps us understand the lessons and circumstances around many ayat.',
      quiz: {
        prompt: 'Did all revelation come in only one city?',
        options: ['Yes', 'No'],
        answer: 'No',
      },
    },
    {
      id: 'history-preservation',
      title: 'Preserving the Qur’an',
      body: 'The Qur’an was memorized and written during the Prophet’s ﷺ lifetime. The Muslim community continued carefully preserving and transmitting it.',
      quiz: {
        prompt: 'How was the Qur’an preserved?',
        options: ['By memory and writing', 'Only by pictures', 'Only by one person'],
        answer: 'By memory and writing',
      },
    },
  ],
  seerah: [
    {
      id: 'seerah-trust',
      title: 'Known for Trustworthiness',
      body: 'Before prophethood, Muhammad ﷺ was known among his people for honesty and trustworthiness. Good character was part of his life before revelation began.',
      quiz: {
        prompt: 'Which quality is highlighted in this lesson?',
        options: ['Trustworthiness', 'Laziness', 'Boasting'],
        answer: 'Trustworthiness',
      },
    },
    {
      id: 'seerah-hira',
      title: 'The First Revelation',
      body: 'Prophet Muhammad ﷺ used to spend time in the cave of Hira. There, the first revelation came to him through Angel Jibril.',
      quiz: {
        prompt: 'Where did the first revelation come to the Prophet ﷺ?',
        options: ['Cave of Hira', 'A marketplace', 'A ship'],
        answer: 'Cave of Hira',
      },
    },
    {
      id: 'seerah-hijrah',
      title: 'The Hijrah',
      body: 'The Prophet ﷺ and the Muslims migrated from Makkah to Madinah. This migration, called the Hijrah, became a major turning point for the Muslim community.',
      quiz: {
        prompt: 'The Hijrah was a journey from Makkah to where?',
        options: ['Madinah', 'Damascus', 'Cairo'],
        answer: 'Madinah',
      },
    },
  ],
};

function readProgress(): ProgressState {
  try {
    return JSON.parse(localStorage.getItem('zakilearn-kids-progress-v1') || '{}');
  } catch {
    return {};
  }
}

function KidsLearn() {
  const [child, setChild] = useState<ChildName | null>(null);
  const [area, setArea] = useState<AreaId | null>(null);
  const [progress, setProgress] = useState<ProgressState>(() => readProgress());
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [chapterStart, setChapterStart] = useState(1);
  const [chapterEnd, setChapterEnd] = useState(2);
  const [chapter, setChapter] = useState<QuranChapter | null>(null);
  const [quranLoading, setQuranLoading] = useState(false);
  const [quranError, setQuranError] = useState('');
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [aiLoadingKey, setAiLoadingKey] = useState<string | null>(null);
  const [aiHelp, setAiHelp] = useState<Record<string, string>>({});
  const [aiErrors, setAiErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    localStorage.setItem('zakilearn-kids-progress-v1', JSON.stringify(progress));
  }, [progress]);

  const childProgress = child ? progress[child] || {} : {};
  const completedCount = Object.values(childProgress).filter(Boolean).length;

  const markComplete = (lessonId: string) => {
    if (!child) return;
    setProgress((current) => ({
      ...current,
      [child]: {
        ...(current[child] || {}),
        [lessonId]: true,
      },
    }));
  };

  const loadChapter = async () => {
    setQuranLoading(true);
    setQuranError('');
    setChapter(null);
    setSelectedWord(null);
    try {
      const start = Math.min(chapterStart, chapterEnd);
      const end = Math.max(chapterStart, chapterEnd);
      if (end - start > 9) {
        throw new Error('Choose at most 10 Surahs at a time for this family version.');
      }
      const response = await fetch(`/api/kids/quran/range/${start}/${end}`);
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.detail || 'Unable to load Qur’an content.');
      }
      setChapter(payload as QuranChapter);
    } catch (error) {
      setQuranError(error instanceof Error ? error.message : 'Unable to load Qur’an content.');
    } finally {
      setQuranLoading(false);
    }
  };

  const repeatedWords = useMemo(() => {
    if (!chapter) return [];
    const map = new Map<string, { arabic: string; translation: string; transliteration: string; count: number; verseKeys: Set<string> }>();

    for (const verse of chapter.verses) {
      for (const word of verse.words) {
        const key = (word.simple_arabic || word.arabic).trim();
        if (!key) continue;
        const current = map.get(key);
        if (current) {
          current.count += 1;
          current.verseKeys.add(verse.verse_key);
          if (!current.translation && word.translation) current.translation = word.translation;
        } else {
          map.set(key, {
            arabic: word.arabic || key,
            translation: word.translation,
            transliteration: word.transliteration,
            count: 1,
            verseKeys: new Set([verse.verse_key]),
          });
        }
      }
    }

    return Array.from(map.values())
      .filter((item) => item.count > 1)
      .sort((a, b) => b.count - a.count)
      .slice(0, 12)
      .map((item) => ({ ...item, verseKeys: Array.from(item.verseKeys) }));
  }, [chapter]);

  const matchingVerses = useMemo(() => {
    if (!chapter || !selectedWord) return [];
    const selected = repeatedWords.find((word) => word.arabic === selectedWord);
    if (!selected) return [];
    return chapter.verses.filter((verse) => selected.verseKeys.includes(verse.verse_key));
  }, [chapter, repeatedWords, selectedWord]);

  const explainWithAi = async (key: string, title: string, sourceText: string) => {
    if (!child || !area) return;
    setAiLoadingKey(key);
    setAiErrors((current) => ({ ...current, [key]: '' }));
    try {
      const response = await fetch('/api/kids/ai/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          child,
          area,
          title,
          source_text: sourceText,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.detail || 'Zaki could not explain this lesson right now.');
      }
      setAiHelp((current) => ({ ...current, [key]: payload.explanation }));
    } catch (error) {
      setAiErrors((current) => ({
        ...current,
        [key]: error instanceof Error ? error.message : 'Zaki could not explain this lesson right now.',
      }));
    } finally {
      setAiLoadingKey(null);
    }
  };

  const quranQuiz = useMemo(() => {
    if (repeatedWords.length < 3) return null;
    const target = repeatedWords[0];
    const distractors = repeatedWords
      .slice(1)
      .map((word) => word.translation)
      .filter((value) => value && value !== target.translation)
      .slice(0, 2);
    if (!target.translation || distractors.length < 2) return null;
    const options = [target.translation, ...distractors].sort((a, b) => a.localeCompare(b));
    return { target, options };
  }, [repeatedWords]);

  if (!child) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-emerald-50 via-white to-sky-50 px-4 py-8">
        <div className="mx-auto max-w-3xl">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-600 text-white shadow-lg">
              <Sparkles className="h-8 w-8" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">ZakiLearn</h1>
            <p className="mt-2 text-slate-600">Choose your name to start learning.</p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {CHILDREN.map((name) => (
              <button
                key={name}
                onClick={() => setChild(name)}
                className="rounded-3xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100">
                  <UserRound className="h-6 w-6 text-slate-700" />
                </div>
                <div className="text-lg font-semibold text-slate-900">{name}</div>
                <div className="mt-1 text-xs text-slate-500">Tap to continue</div>
              </button>
            ))}
          </div>
        </div>
      </main>
    );
  }

  if (!area) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-emerald-50 via-white to-sky-50 px-4 py-6">
        <div className="mx-auto max-w-4xl">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-emerald-700">Assalamu alaikum, {child}</p>
              <h1 className="text-3xl font-bold text-slate-900">What do you want to learn?</h1>
              <p className="mt-1 text-sm text-slate-500">{completedCount} lessons completed on this device</p>
            </div>
            <button
              onClick={() => setChild(null)}
              className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm"
            >
              Switch child
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {AREAS.map(({ id, title, subtitle, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setArea(id)}
                className="group rounded-3xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                  <Icon className="h-6 w-6" />
                </div>
                <h2 className="text-xl font-bold text-slate-900">{title}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">{subtitle}</p>
                <div className="mt-5 text-sm font-semibold text-emerald-700">Start learning →</div>
              </button>
            ))}
          </div>
        </div>
      </main>
    );
  }

  const areaMeta = AREAS.find((item) => item.id === area)!;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6">
      <div className="mx-auto max-w-4xl">
        <button
          onClick={() => {
            setArea(null);
            setAnswers({});
          }}
          className="mb-5 flex items-center gap-2 text-sm font-semibold text-slate-600"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>

        <div className="mb-6 rounded-3xl bg-slate-900 p-6 text-white shadow-lg">
          <p className="text-sm text-slate-300">{child}</p>
          <h1 className="mt-1 text-3xl font-bold">{areaMeta.title}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">{areaMeta.subtitle}</p>
        </div>

        {area === 'quran' ? (
          <section className="space-y-5">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <label className="text-sm font-semibold text-slate-800">Choose a Surah range</label>
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <label className="text-xs font-medium text-slate-500">
                  From
                  <input
                    type="number"
                    min={1}
                    max={114}
                    value={chapterStart}
                    onChange={(event) => setChapterStart(Math.min(114, Math.max(1, Number(event.target.value) || 1)))}
                    className="mt-1 block w-24 rounded-2xl border border-slate-300 px-4 py-3 text-lg font-semibold text-slate-900 outline-none focus:border-emerald-500"
                  />
                </label>
                <label className="text-xs font-medium text-slate-500">
                  To
                  <input
                    type="number"
                    min={1}
                    max={114}
                    value={chapterEnd}
                    onChange={(event) => setChapterEnd(Math.min(114, Math.max(1, Number(event.target.value) || 1)))}
                    className="mt-1 block w-24 rounded-2xl border border-slate-300 px-4 py-3 text-lg font-semibold text-slate-900 outline-none focus:border-emerald-500"
                  />
                </label>
                <button
                  onClick={loadChapter}
                  disabled={quranLoading}
                  className="flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 font-semibold text-white disabled:opacity-60"
                >
                  <Search className="h-4 w-4" />
                  {quranLoading ? 'Loading…' : 'Find repeated words'}
                </button>
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-500">
                Choose up to 10 Surahs at a time. ZakiLearn now uses UmmahAPI for full-Qur’an word-by-word learning. Quran Foundation remains an optional backup if its credentials become available later.
              </p>
              {quranError && (
                <div className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm leading-6 text-amber-900">{quranError}</div>
              )}
            </div>

            {chapter && (
              <>
                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-4 flex items-end justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Most repeated</p>
                      <h2 className="text-xl font-bold text-slate-900">Words to learn first</h2>
                    </div>
                    <div className="text-right text-xs text-slate-500">
                      <div>{chapter.translation}</div>
                      <div>{chapter.source}</div>
                    </div>
                  </div>

                  {repeatedWords.length === 0 ? (
                    <p className="text-sm text-slate-600">No repeated surface words were found in this Surah. Try another chapter.</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {repeatedWords.map((word) => (
                        <button
                          key={word.arabic + word.translation}
                          onClick={() => setSelectedWord(word.arabic)}
                          className={`rounded-2xl border p-4 text-left transition ${
                            selectedWord === word.arabic
                              ? 'border-emerald-500 bg-emerald-50'
                              : 'border-slate-200 hover:border-emerald-300'
                          }`}
                        >
                          <div dir="rtl" className="text-2xl font-semibold text-slate-900">{word.arabic}</div>
                          <div className="mt-2 text-sm font-medium text-slate-700">
                            {word.translation || (chapter.word_meanings_available ? 'Meaning unavailable' : 'Tap to learn in context')}
                          </div>
                          {word.transliteration && <div className="mt-1 text-xs text-slate-500">{word.transliteration}</div>}
                          <div className="mt-2 text-xs font-semibold text-emerald-700">{word.count} times</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {selectedWord && matchingVerses.length > 0 && (
                  <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                    <h2 className="text-xl font-bold text-slate-900">See the word inside the Qur’an</h2>
                    <div className="mt-4 space-y-4">
                      {matchingVerses.map((verse) => (
                        <div key={verse.verse_key} className="rounded-2xl bg-slate-50 p-4">
                          <div className="text-xs font-bold text-emerald-700">Ayah {verse.verse_key}</div>
                          <div dir="rtl" className="mt-3 text-right text-2xl leading-loose text-slate-900">{verse.arabic}</div>
                          <p className="mt-3 text-sm leading-6 text-slate-700">{verse.translation}</p>
                        </div>
                      ))}
                    </div>
                    <button
                      onClick={() =>
                        explainWithAi(
                          `quran-help-${chapter.chapter_start}-${chapter.chapter_end}-${selectedWord}`,
                          `Qur’an word: ${selectedWord}`,
                          matchingVerses
                            .map((verse) => `Ayah ${verse.verse_key}: ${verse.translation}`)
                            .join(' ')
                        )
                      }
                      disabled={aiLoadingKey === `quran-help-${chapter.chapter_start}-${chapter.chapter_end}-${selectedWord}`}
                      className="mt-4 rounded-2xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      {aiLoadingKey === `quran-help-${chapter.chapter_start}-${chapter.chapter_end}-${selectedWord}`
                        ? 'Zaki is thinking…'
                        : 'Explain this simply'}
                    </button>
                    {aiHelp[`quran-help-${chapter.chapter_start}-${chapter.chapter_end}-${selectedWord}`] && (
                      <div className="mt-4 rounded-2xl border border-sky-100 bg-sky-50 p-4 text-sm leading-6 text-slate-700">
                        <div className="mb-1 font-bold text-sky-800">Zaki explains</div>
                        {aiHelp[`quran-help-${chapter.chapter_start}-${chapter.chapter_end}-${selectedWord}`]}
                      </div>
                    )}
                    {aiErrors[`quran-help-${chapter.chapter_start}-${chapter.chapter_end}-${selectedWord}`] && (
                      <div className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
                        {aiErrors[`quran-help-${chapter.chapter_start}-${chapter.chapter_end}-${selectedWord}`]}
                      </div>
                    )}
                  </div>
                )}

                {quranQuiz && (
                  <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">Quick check</p>
                    <h2 className="mt-1 text-lg font-bold text-slate-900">
                      What does <span dir="rtl" className="mx-1 inline-block text-2xl">{quranQuiz.target.arabic}</span> mean?
                    </h2>
                    <div className="mt-4 grid gap-2">
                      {quranQuiz.options.map((option) => {
                        const key = `quran-${chapter.chapter_start}-${chapter.chapter_end}`;
                        const chosen = answers[key];
                        const isCorrect = chosen === quranQuiz.target.translation;
                        return (
                          <button
                            key={option}
                            onClick={() => {
                              setAnswers((current) => ({ ...current, [key]: option }));
                              if (option === quranQuiz.target.translation) markComplete(key);
                            }}
                            className={`rounded-2xl border px-4 py-3 text-left text-sm font-medium ${
                              chosen === option
                                ? option === quranQuiz.target.translation
                                  ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                                  : 'border-rose-300 bg-rose-50 text-rose-900'
                                : 'border-slate-200 bg-white text-slate-700'
                            }`}
                          >
                            {option}
                            {chosen === option && isCorrect && <CheckCircle2 className="ml-2 inline h-4 w-4" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        ) : (
          <section className="space-y-4">
            {STATIC_LESSONS[area].map((lesson) => {
              const chosen = answers[lesson.id];
              const isCorrect = chosen === lesson.quiz.answer;
              const done = Boolean(childProgress[lesson.id]);
              return (
                <article key={lesson.id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">{lesson.title}</h2>
                      {lesson.source && <p className="mt-1 text-xs font-semibold text-emerald-700">{lesson.source}</p>}
                    </div>
                    {done && <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />}
                  </div>

                  {lesson.arabic && (
                    <div dir="rtl" className="mt-5 rounded-2xl bg-emerald-50 p-4 text-right text-2xl leading-loose text-slate-900">
                      {lesson.arabic}
                    </div>
                  )}
                  {lesson.transliteration && <p className="mt-3 text-sm italic text-slate-500">{lesson.transliteration}</p>}
                  <p className="mt-4 text-base leading-7 text-slate-700">{lesson.body}</p>

                  <button
                    onClick={() =>
                      explainWithAi(
                        `lesson-help-${lesson.id}`,
                        lesson.title,
                        [lesson.body, lesson.source ? `Source: ${lesson.source}` : '', lesson.transliteration || '']
                          .filter(Boolean)
                          .join(' ')
                      )
                    }
                    disabled={aiLoadingKey === `lesson-help-${lesson.id}`}
                    className="mt-4 rounded-2xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {aiLoadingKey === `lesson-help-${lesson.id}` ? 'Zaki is thinking…' : 'Explain this simply'}
                  </button>
                  {aiHelp[`lesson-help-${lesson.id}`] && (
                    <div className="mt-4 rounded-2xl border border-sky-100 bg-sky-50 p-4 text-sm leading-6 text-slate-700">
                      <div className="mb-1 font-bold text-sky-800">Zaki explains</div>
                      {aiHelp[`lesson-help-${lesson.id}`]}
                    </div>
                  )}
                  {aiErrors[`lesson-help-${lesson.id}`] && (
                    <div className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
                      {aiErrors[`lesson-help-${lesson.id}`]}
                    </div>
                  )}

                  <div className="mt-5 rounded-2xl bg-slate-50 p-4">
                    <p className="text-sm font-bold text-slate-900">{lesson.quiz.prompt}</p>
                    <div className="mt-3 grid gap-2">
                      {lesson.quiz.options.map((option) => (
                        <button
                          key={option}
                          onClick={() => {
                            setAnswers((current) => ({ ...current, [lesson.id]: option }));
                            if (option === lesson.quiz.answer) markComplete(lesson.id);
                          }}
                          className={`rounded-xl border px-4 py-2.5 text-left text-sm font-medium ${
                            chosen === option
                              ? option === lesson.quiz.answer
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                                : 'border-rose-300 bg-rose-50 text-rose-900'
                              : 'border-slate-200 bg-white text-slate-700'
                          }`}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                    {chosen && (
                      <p className={`mt-3 text-sm font-semibold ${isCorrect ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {isCorrect ? 'Correct — good job!' : 'Try again.'}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>
    </main>
  );
}

export default KidsLearn;
