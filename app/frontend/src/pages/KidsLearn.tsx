import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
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
type WordProgress = { attempts: number; correct: number };
type WordProgressState = Record<string, Record<string, WordProgress>>;

type StaticLesson = {
  id: string;
  title: string;
  body: string;
  arabic?: string;
  transliteration?: string;
  source?: string;
  quiz: { prompt: string; options: string[]; answer: string };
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

type RankedWord = QuranWord & {
  key: string;
  count: number;
  verseKeys: string[];
};

type PassageLesson = {
  chapterNumber: number;
  startVerse: number;
  endVerse: number;
  verses: QuranVerse[];
  words: RankedWord[];
};

type ExamQuestion = {
  id: string;
  wordKey: string;
  category: 'word' | 'context';
  prompt: string;
  options: string[];
  answer: string;
  verseKey?: string;
  verseArabic?: string;
};

const CHILDREN: ChildName[] = ['Salman', 'Siham', 'Suhaib', 'Samir', 'Sudais', 'Mohamed', 'Hamza'];

const AREAS = [
  { id: 'quran' as AreaId, title: 'Qur’an Words', subtitle: 'Learn common Qur’an words through real ayat.', icon: BookOpen },
  { id: 'dua' as AreaId, title: 'Du‘a', subtitle: 'Short du‘as with simple English meaning.', icon: Heart },
  { id: 'history' as AreaId, title: 'Qur’an History', subtitle: 'How revelation came and how the Qur’an was preserved.', icon: Landmark },
  { id: 'seerah' as AreaId, title: 'Seerah', subtitle: 'Short lessons from the life of Prophet Muhammad ﷺ.', icon: MoonStar },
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
      quiz: { prompt: 'What are you asking Allah to increase?', options: ['Knowledge', 'Money', 'Sleep'], answer: 'Knowledge' },
    },
    {
      id: 'dua-good',
      title: 'Good in This Life and the Next',
      arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
      transliteration: 'Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina ‘adhaban-nar',
      body: 'Our Lord, give us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.',
      source: 'Qur’an 2:201',
      quiz: { prompt: 'This du‘a asks for good in how many lives?', options: ['One', 'Two', 'Three'], answer: 'Two' },
    },
    {
      id: 'dua-parents',
      title: 'Ask Forgiveness for Your Parents',
      arabic: 'رَبِّ اغْفِرْ لِي وَلِوَالِدَيَّ',
      transliteration: 'Rabbighfir li wa liwalidayya',
      body: 'My Lord, forgive me and my parents.',
      source: 'Qur’anic du‘a',
      quiz: { prompt: 'Who are you asking Allah to forgive with you?', options: ['Your parents', 'Only your friends', 'Only your teacher'], answer: 'Your parents' },
    },
  ],
  history: [
    {
      id: 'history-revelation',
      title: 'Revelation Began',
      body: 'The Qur’an was revealed to Prophet Muhammad ﷺ through Angel Jibril. Revelation began in Makkah and continued over many years.',
      quiz: { prompt: 'Who brought revelation to the Prophet ﷺ?', options: ['Jibril', 'A merchant', 'A king'], answer: 'Jibril' },
    },
    {
      id: 'history-makkah-madinah',
      title: 'Makkah and Madinah',
      body: 'Some Qur’anic revelation came before the Hijrah in Makkah, and some came after the Hijrah in Madinah. The setting helps us understand the circumstances around many ayat.',
      quiz: { prompt: 'Did all revelation come in only one city?', options: ['Yes', 'No'], answer: 'No' },
    },
    {
      id: 'history-preservation',
      title: 'Preserving the Qur’an',
      body: 'The Qur’an was memorized and written during the Prophet’s ﷺ lifetime. The Muslim community continued carefully preserving and transmitting it.',
      quiz: { prompt: 'How was the Qur’an preserved?', options: ['By memory and writing', 'Only by pictures', 'Only by one person'], answer: 'By memory and writing' },
    },
  ],
  seerah: [
    {
      id: 'seerah-trust',
      title: 'Known for Trustworthiness',
      body: 'Before prophethood, Muhammad ﷺ was known among his people for honesty and trustworthiness. Good character was part of his life before revelation began.',
      quiz: { prompt: 'Which quality is highlighted in this lesson?', options: ['Trustworthiness', 'Laziness', 'Boasting'], answer: 'Trustworthiness' },
    },
    {
      id: 'seerah-hira',
      title: 'The First Revelation',
      body: 'Prophet Muhammad ﷺ used to spend time in the cave of Hira. There, the first revelation came to him through Angel Jibril.',
      quiz: { prompt: 'Where did the first revelation come to the Prophet ﷺ?', options: ['Cave of Hira', 'A marketplace', 'A ship'], answer: 'Cave of Hira' },
    },
    {
      id: 'seerah-hijrah',
      title: 'The Hijrah',
      body: 'The Prophet ﷺ and the Muslims migrated from Makkah to Madinah. This migration, called the Hijrah, became a major turning point for the Muslim community.',
      quiz: { prompt: 'The Hijrah was a journey from Makkah to where?', options: ['Madinah', 'Damascus', 'Cairo'], answer: 'Madinah' },
    },
  ],
};

function readJson<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || '') as T;
  } catch {
    return fallback;
  }
}

function normalizeArabic(value: string) {
  return (value || '')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[ٱأإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .trim();
}

function arabicDigits(value: number) {
  const digits = '٠١٢٣٤٥٦٧٨٩';
  return String(value).replace(/\d/g, (digit) => digits[Number(digit)]);
}

function cleanOptions(values: string[], answer: string) {
  const unique = Array.from(new Set(values.filter(Boolean)));
  if (!unique.includes(answer)) unique.unshift(answer);
  return unique.slice(0, 3);
}

function KidsLearn() {
  const [child, setChild] = useState<ChildName | null>(null);
  const [area, setArea] = useState<AreaId | null>(null);
  const [progress, setProgress] = useState<ProgressState>(() => readJson('zakilearn-kids-progress-v1', {}));
  const [wordProgress, setWordProgress] = useState<WordProgressState>(() => readJson('zakilearn-word-progress-v1', {}));
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [chapterStart, setChapterStart] = useState(1);
  const [chapterEnd, setChapterEnd] = useState(2);
  const [chapter, setChapter] = useState<QuranChapter | null>(null);
  const [quranLoading, setQuranLoading] = useState(false);
  const [quranError, setQuranError] = useState('');
  const [lessonNumber, setLessonNumber] = useState(1);
  const [lessonStep, setLessonStep] = useState(0);
  const [examIndex, setExamIndex] = useState(0);
  const [examAnswers, setExamAnswers] = useState<Record<string, string>>({});
  const [examDone, setExamDone] = useState(false);
  const [aiLoadingKey, setAiLoadingKey] = useState<string | null>(null);
  const [aiHelp, setAiHelp] = useState<Record<string, string>>({});
  const [aiErrors, setAiErrors] = useState<Record<string, string>>({});

  useEffect(() => localStorage.setItem('zakilearn-kids-progress-v1', JSON.stringify(progress)), [progress]);
  useEffect(() => localStorage.setItem('zakilearn-word-progress-v1', JSON.stringify(wordProgress)), [wordProgress]);

  const childProgress = child ? progress[child] || {} : {};
  const childWordProgress = child ? wordProgress[child] || {} : {};
  const completedCount = Object.values(childProgress).filter(Boolean).length;

  const markComplete = (lessonId: string) => {
    if (!child) return;
    setProgress((current) => ({ ...current, [child]: { ...(current[child] || {}), [lessonId]: true } }));
  };

  const resetLesson = () => {
    setLessonStep(0);
    setExamIndex(0);
    setExamAnswers({});
    setExamDone(false);
  };

  const loadChapter = async () => {
    setQuranLoading(true);
    setQuranError('');
    setChapter(null);
    setLessonNumber(1);
    resetLesson();
    try {
      const start = Math.min(chapterStart, chapterEnd);
      const end = Math.max(chapterStart, chapterEnd);
      if (end - start > 9) throw new Error('Choose at most 10 Surahs at a time for this family version.');
      const response = await fetch(`/api/kids/quran/range/${start}/${end}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.detail || 'Unable to load Qur’an content.');
      setChapter(payload as QuranChapter);
    } catch (error) {
      setQuranError(error instanceof Error ? error.message : 'Unable to load Qur’an content.');
    } finally {
      setQuranLoading(false);
    }
  };

  const repeatedWords = useMemo<RankedWord[]>(() => {
    if (!chapter) return [];
    const map = new Map<string, RankedWord>();
    for (const verse of chapter.verses) {
      for (const word of verse.words) {
        const key = normalizeArabic(word.simple_arabic || word.arabic);
        if (!key) continue;
        const current = map.get(key);
        if (current) {
          current.count += 1;
          if (!current.verseKeys.includes(verse.verse_key)) current.verseKeys.push(verse.verse_key);
          if (!current.translation && word.translation) current.translation = word.translation;
          if (!current.transliteration && word.transliteration) current.transliteration = word.transliteration;
        } else {
          map.set(key, { ...word, key, count: 1, verseKeys: [verse.verse_key] });
        }
      }
    }
    return Array.from(map.values())
      .filter((word) => word.translation)
      .sort((a, b) => b.count - a.count);
  }, [chapter]);

  const rankedWords = useMemo(() => {
    return [...repeatedWords].sort((a, b) => {
      const ap = childWordProgress[a.key] || { attempts: 0, correct: 0 };
      const bp = childWordProgress[b.key] || { attempts: 0, correct: 0 };
      const aUnseen = ap.attempts === 0 ? 0 : 1;
      const bUnseen = bp.attempts === 0 ? 0 : 1;
      if (aUnseen !== bUnseen) return aUnseen - bUnseen;
      if (ap.correct !== bp.correct) return ap.correct - bp.correct;
      return b.count - a.count;
    });
  }, [repeatedWords, childWordProgress]);

  const passageLessons = useMemo<PassageLesson[]>(() => {
    if (!chapter) return [];

    const wordByKey = new Map(repeatedWords.map((word) => [word.key, word]));
    const byChapter = new Map<number, QuranVerse[]>();

    for (const verse of chapter.verses) {
      const chapterNumber = Number(String(verse.verse_key).split(':')[0]) || chapter.chapter_start;
      if (!byChapter.has(chapterNumber)) byChapter.set(chapterNumber, []);
      byChapter.get(chapterNumber)!.push(verse);
    }

    const lessons: PassageLesson[] = [];
    const chapterNumbers = Array.from(byChapter.keys()).sort((a, b) => a - b);

    for (const chapterNumber of chapterNumbers) {
      const verses = (byChapter.get(chapterNumber) || []).sort((a, b) => a.verse_number - b.verse_number);
      let index = 0;

      while (index < verses.length) {
        let endIndex = Math.min(index + 2, verses.length - 1);
        let selectedWords: RankedWord[] = [];

        while (endIndex < verses.length) {
          const passage = verses.slice(index, endIndex + 1);
          const localCounts = new Map<string, number>();

          for (const verse of passage) {
            for (const word of verse.words) {
              const key = normalizeArabic(word.simple_arabic || word.arabic);
              if (key && wordByKey.has(key)) localCounts.set(key, (localCounts.get(key) || 0) + 1);
            }
          }

          selectedWords = Array.from(localCounts.keys())
            .map((key) => wordByKey.get(key)!)
            .sort((a, b) => {
              const ap = childWordProgress[a.key] || { attempts: 0, correct: 0 };
              const bp = childWordProgress[b.key] || { attempts: 0, correct: 0 };
              const aNeedsReview = ap.correct < 2 ? 0 : 1;
              const bNeedsReview = bp.correct < 2 ? 0 : 1;
              if (aNeedsReview !== bNeedsReview) return aNeedsReview - bNeedsReview;

              const aLocal = localCounts.get(a.key) || 0;
              const bLocal = localCounts.get(b.key) || 0;
              if (aLocal !== bLocal) return bLocal - aLocal;
              return b.count - a.count;
            })
            .slice(0, 4);

          if (selectedWords.length >= 4 || endIndex - index + 1 >= 7 || endIndex === verses.length - 1) {
            const passage = verses.slice(index, endIndex + 1);
            if (selectedWords.length > 0) {
              lessons.push({
                chapterNumber,
                startVerse: passage[0].verse_number,
                endVerse: passage[passage.length - 1].verse_number,
                verses: passage,
                words: selectedWords,
              });
            }
            index = endIndex + 1;
            break;
          }

          endIndex += 1;
        }
      }
    }

    return lessons;
  }, [chapter, repeatedWords, childWordProgress]);

  const currentPassage = passageLessons[Math.min(lessonNumber - 1, Math.max(0, passageLessons.length - 1))] || null;
  const lessonWords = currentPassage?.words || [];

  const reviewWords = useMemo(
    () =>
      repeatedWords
        .filter((word) => {
          const p = childWordProgress[word.key];
          return p && p.attempts > 0 && p.correct < 2 && !lessonWords.some((lessonWord) => lessonWord.key === word.key);
        })
        .sort((a, b) => b.count - a.count)
        .slice(0, 2),
    [repeatedWords, childWordProgress, lessonWords]
  );

  const learnedStats = useMemo(() => {
    const learned = repeatedWords.filter((word) => (childWordProgress[word.key]?.correct || 0) > 0);
    return { words: learned.length, occurrences: learned.reduce((sum, word) => sum + word.count, 0) };
  }, [repeatedWords, childWordProgress]);

  const exampleVersesFor = (word: RankedWord) => {
    if (!currentPassage) return [];
    return currentPassage.verses
      .filter((verse) => verse.words.some((item) => normalizeArabic(item.simple_arabic || item.arabic) === word.key))
      .slice(0, 2);
  };

  const examQuestions = useMemo<ExamQuestion[]>(() => {
    const questions: ExamQuestion[] = [];

    // 8 target-word questions: four direct meaning checks, then four
    // recognition-in-ayah checks. No identical question is repeated.
    for (const word of lessonWords) {
      const meaningChoices = [
        word.translation,
        ...lessonWords.filter((item) => item.key !== word.key).map((item) => item.translation),
        ...repeatedWords.filter((item) => item.key !== word.key).slice(0, 6).map((item) => item.translation),
      ];
      questions.push({
        id: `meaning-${word.key}`,
        wordKey: word.key,
        category: 'word',
        prompt: `What does ${word.arabic} mean?`,
        options: cleanOptions(meaningChoices, word.translation),
        answer: word.translation,
      });
    }

    for (const word of lessonWords) {
      const verse = exampleVersesFor(word)[0];
      if (!verse) continue;
      const arabicChoices = [
        word.arabic,
        ...lessonWords.filter((item) => item.key !== word.key).map((item) => item.arabic),
      ];
      questions.push({
        id: `recognize-${word.key}-${verse.verse_key}`,
        wordKey: word.key,
        category: 'word',
        prompt: 'Which target word from this lesson appears in this ayah?',
        options: cleanOptions(arabicChoices, word.arabic),
        answer: word.arabic,
        verseKey: verse.verse_key,
        verseArabic: verse.arabic,
      });
    }

    // 2 context questions: use the ayah itself rather than asking the
    // same vocabulary question again.
    const contextVerses = lessonWords
      .flatMap((word) => exampleVersesFor(word))
      .filter((verse, index, all) => all.findIndex((item) => item.verse_key === verse.verse_key) === index)
      .slice(0, 2);

    contextVerses.forEach((verse, index) => {
      const presentLessonWords = lessonWords.filter((word) =>
        verse.words.some((item) => normalizeArabic(item.simple_arabic || item.arabic) === word.key)
      );
      const presentKeys = new Set(presentLessonWords.map((word) => word.key));
      const missingWord = lessonWords.find((word) => !presentKeys.has(word.key));

      if (index === 0) {
        const count = Math.max(1, presentLessonWords.length);
        questions.push({
          id: `context-count-${verse.verse_key}`,
          wordKey: presentLessonWords[0]?.key || lessonWords[0]?.key || 'context',
          category: 'context',
          prompt: 'How many of today’s target words can you find in this ayah?',
          options: cleanOptions([String(count), String(Math.max(1, count - 1)), String(count + 1)], String(count)),
          answer: String(count),
          verseKey: verse.verse_key,
          verseArabic: verse.arabic,
        });
      } else if (missingWord) {
        const distractors = presentLessonWords.map((word) => word.arabic);
        questions.push({
          id: `context-missing-${verse.verse_key}`,
          wordKey: missingWord.key,
          category: 'context',
          prompt: 'Which target word is NOT in this ayah?',
          options: cleanOptions([missingWord.arabic, ...distractors], missingWord.arabic),
          answer: missingWord.arabic,
          verseKey: verse.verse_key,
          verseArabic: verse.arabic,
        });
      }
    });

    return questions.slice(0, 10);
  }, [lessonWords, repeatedWords, chapter]);

  const finishExam = () => {
    if (!child) return;
    setWordProgress((current) => {
      const nextChild = { ...(current[child] || {}) };
      for (const question of examQuestions) {
        const previous = nextChild[question.wordKey] || { attempts: 0, correct: 0 };
        const correct = examAnswers[question.id] === question.answer;
        nextChild[question.wordKey] = {
          attempts: previous.attempts + 1,
          correct: previous.correct + (correct ? 1 : 0),
        };
      }
      return { ...current, [child]: nextChild };
    });
    markComplete(`quran-${chapterStart}-${chapterEnd}-lesson-${lessonNumber}`);
    setExamDone(true);
  };

  const explainWithAi = async (key: string, title: string, sourceText: string) => {
    if (!child || !area) return;
    setAiLoadingKey(key);
    setAiErrors((current) => ({ ...current, [key]: '' }));
    try {
      const response = await fetch('/api/kids/ai/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ child, area, title, source_text: sourceText }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.detail || 'Zaki could not explain this lesson right now.');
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

  const renderMushafAyah = (verse: QuranVerse, focusWord: RankedWord) => {
    const lessonKeys = new Set(lessonWords.map((word) => word.key));
    const pieces = verse.arabic.split(/\s+/);
    return (
      <div key={verse.verse_key} className="mb-5 last:mb-0">
        <div
          dir="rtl"
          className="rounded-xl border-[5px] border-double border-emerald-800/35 bg-[#fffdf3] px-5 py-6 text-center text-[30px] leading-[2.25] text-slate-950 shadow-inner sm:text-[36px]"
          style={{ fontFamily: '"Amiri Quran", "Noto Naskh Arabic", "Scheherazade New", serif' }}
        >
          {pieces.map((piece, index) => {
            const normalized = normalizeArabic(piece);
            const isLessonWord = lessonKeys.has(normalized);
            const isFocus = normalized === focusWord.key;
            return (
              <span
                key={`${piece}-${index}`}
                className={isFocus ? 'rounded bg-emerald-200/80 px-1' : isLessonWord ? 'rounded bg-amber-100 px-1' : ''}
              >
                {piece}{' '}
              </span>
            );
          })}
          <span className="mx-1 inline-block text-emerald-800">۝{arabicDigits(verse.verse_number)}</span>
        </div>
        <div className="mt-3 text-sm font-semibold text-emerald-800">Ayah {verse.verse_key}</div>
        <p className="mt-1 text-sm leading-6 text-slate-700">{verse.translation}</p>
      </div>
    );
  };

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
              <button key={name} onClick={() => setChild(name)} className="rounded-3xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100"><UserRound className="h-6 w-6 text-slate-700" /></div>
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
          <div className="mb-6 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-emerald-700">Assalamu alaikum, {child}</p>
              <h1 className="text-3xl font-bold text-slate-900">What do you want to learn?</h1>
              <p className="mt-1 text-sm text-slate-500">{completedCount} lessons completed on this device</p>
            </div>
            <button onClick={() => setChild(null)} className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm">Switch child</button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {AREAS.map(({ id, title, subtitle, icon: Icon }) => (
              <button key={id} onClick={() => setArea(id)} className="rounded-3xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><Icon className="h-6 w-6" /></div>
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
  const currentWord = lessonStep > 0 && lessonStep <= lessonWords.length ? lessonWords[lessonStep - 1] : null;
  const currentQuestion = examQuestions[examIndex];

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6">
      <div className="mx-auto max-w-4xl">
        <button onClick={() => { setArea(null); setAnswers({}); }} className="mb-5 flex items-center gap-2 text-sm font-semibold text-slate-600">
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
                <label className="text-xs font-medium text-slate-500">From
                  <input type="number" min={1} max={114} value={chapterStart} onChange={(event) => setChapterStart(Math.min(114, Math.max(1, Number(event.target.value) || 1)))} className="mt-1 block w-24 rounded-2xl border border-slate-300 px-4 py-3 text-lg font-semibold text-slate-900 outline-none focus:border-emerald-500" />
                </label>
                <label className="text-xs font-medium text-slate-500">To
                  <input type="number" min={1} max={114} value={chapterEnd} onChange={(event) => setChapterEnd(Math.min(114, Math.max(1, Number(event.target.value) || 1)))} className="mt-1 block w-24 rounded-2xl border border-slate-300 px-4 py-3 text-lg font-semibold text-slate-900 outline-none focus:border-emerald-500" />
                </label>
                <button onClick={loadChapter} disabled={quranLoading} className="flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 font-semibold text-white disabled:opacity-60">
                  <Search className="h-4 w-4" /> {quranLoading ? 'Building lesson…' : 'Build my lesson'}
                </button>
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-500">Choose up to 10 Surahs. Lessons now move through the Qur’an in order. Each lesson stays inside a nearby passage, while frequency decides which words are most worth teaching.</p>
              {quranError && <div className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm leading-6 text-amber-900">{quranError}</div>}
            </div>

            {chapter && lessonWords.length > 0 && (
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                      Lesson {lessonNumber}{currentPassage ? ` · Surah ${currentPassage.chapterNumber}, Ayat ${currentPassage.startVerse}–${currentPassage.endVerse}` : ''}
                    </p>
                    <h2 className="text-2xl font-bold text-slate-900">
                      {lessonStep === 0 ? 'Words to learn' : lessonStep <= lessonWords.length ? `Word ${lessonStep} of ${lessonWords.length}` : 'Quick exam'}
                    </h2>
                  </div>
                  <div className="text-right text-xs text-slate-500">
                    <div>{chapter.translation}</div>
                    <div>{chapter.source}</div>
                    <div className="mt-1 font-semibold text-emerald-700">{learnedStats.words} words learned · {learnedStats.occurrences} appearances unlocked</div>
                  </div>
                </div>

                {lessonStep === 0 && (
                  <>
                    {reviewWords.length > 0 && (
                      <div className="mb-5 rounded-2xl bg-amber-50 p-4">
                        <div className="text-xs font-bold uppercase tracking-wide text-amber-800">Quick review</div>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {reviewWords.map((word) => (
                            <span key={word.key} className="rounded-full bg-white px-3 py-2 text-sm text-slate-700 shadow-sm">
                              <span dir="rtl" className="mr-2 text-lg font-semibold">{word.arabic}</span>{word.translation}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <p className="mb-4 text-sm leading-6 text-slate-600">
                      Learn the highest-value words from this passage first. Then move through the selected ayat in their Qur’an order.
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {lessonWords.map((word) => {
                        const p = childWordProgress[word.key] || { attempts: 0, correct: 0 };
                        return (
                          <div key={word.key} className="rounded-2xl border border-slate-200 p-4">
                            <div dir="rtl" className="text-3xl font-semibold text-slate-950" style={{ fontFamily: '"Amiri Quran", "Noto Naskh Arabic", serif' }}>{word.arabic}</div>
                            <div className="mt-2 text-base font-semibold text-slate-800">{word.translation}</div>
                            {word.transliteration && <div className="mt-1 text-sm text-slate-500">{word.transliteration}</div>}
                            <div className="mt-2 text-xs font-semibold text-emerald-700">{word.count} times in this range · {p.correct >= 2 ? 'Strong' : p.attempts > 0 ? 'Learning' : 'New'}</div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}

                {currentWord && (
                  <>
                    <div className="mb-4 rounded-2xl bg-emerald-50 p-4">
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <div>
                          <div dir="rtl" className="text-4xl font-semibold text-slate-950" style={{ fontFamily: '"Amiri Quran", "Noto Naskh Arabic", serif' }}>{currentWord.arabic}</div>
                          <div className="mt-2 text-lg font-bold text-slate-900">{currentWord.translation}</div>
                          {currentWord.transliteration && <div className="text-sm text-slate-500">{currentWord.transliteration}</div>}
                        </div>
                        <div className="text-sm font-semibold text-emerald-800">{currentWord.count} appearances</div>
                      </div>
                    </div>

                    <div className="mb-3 text-sm font-semibold text-slate-700">See it in the Qur’an</div>
                    {exampleVersesFor(currentWord).map((verse) => renderMushafAyah(verse, currentWord))}

                    <button
                      onClick={() =>
                        explainWithAi(
                          `quran-word-${currentWord.key}`,
                          `Qur’an word: ${currentWord.arabic} — ${currentWord.translation}`,
                          exampleVersesFor(currentWord).map((verse) => `Ayah ${verse.verse_key}: ${verse.translation}`).join(' ')
                        )
                      }
                      disabled={aiLoadingKey === `quran-word-${currentWord.key}`}
                      className="rounded-2xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      {aiLoadingKey === `quran-word-${currentWord.key}` ? 'Zaki is thinking…' : 'Explain this word simply'}
                    </button>
                    {aiHelp[`quran-word-${currentWord.key}`] && (
                      <div className="mt-4 rounded-2xl border border-sky-100 bg-sky-50 p-4 text-sm leading-6 text-slate-700">
                        <div className="mb-1 font-bold text-sky-800">Zaki explains</div>{aiHelp[`quran-word-${currentWord.key}`]}
                      </div>
                    )}
                    {aiErrors[`quran-word-${currentWord.key}`] && <div className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">{aiErrors[`quran-word-${currentWord.key}`]}</div>}
                  </>
                )}

                {lessonStep > lessonWords.length && !examDone && currentQuestion && (
                  <div>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold uppercase tracking-wide text-sky-700">Question {examIndex + 1} of {examQuestions.length}</div>
                      <div className="text-xs font-semibold text-slate-500">
                        {currentQuestion.category === 'context' ? 'Ayah understanding' : 'Target word'}
                      </div>
                    </div>

                    {currentQuestion.category === 'context' && currentQuestion.verseArabic && (
                      <div
                        dir="rtl"
                        className="mb-4 rounded-xl border-[5px] border-double border-emerald-800/35 bg-[#fffdf3] px-5 py-5 text-center text-[28px] leading-[2.1] text-slate-950 shadow-inner sm:text-[34px]"
                        style={{ fontFamily: '"Amiri Quran", "Noto Naskh Arabic", serif' }}
                      >
                        {currentQuestion.verseArabic}
                        {currentQuestion.verseKey && (
                          <div dir="ltr" className="mt-2 text-xs font-sans font-semibold text-emerald-800">Ayah {currentQuestion.verseKey}</div>
                        )}
                      </div>
                    )}

                    <h3 className="text-xl font-bold text-slate-900">{currentQuestion.prompt}</h3>

                    {examAnswers[currentQuestion.id] && (
                      <div
                        className={`mt-3 rounded-2xl p-3 text-sm font-semibold ${
                          examAnswers[currentQuestion.id] === currentQuestion.answer
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-rose-50 text-rose-800'
                        }`}
                      >
                        {examAnswers[currentQuestion.id] === currentQuestion.answer
                          ? 'Correct ✓'
                          : `Wrong — the correct answer is ${currentQuestion.answer}.`}
                      </div>
                    )}

                    <div className="mt-4 grid gap-2">
                      {currentQuestion.options.map((option) => {
                        const chosen = examAnswers[currentQuestion.id];
                        const answered = Boolean(chosen);
                        const isCorrectOption = option === currentQuestion.answer;
                        const isChosenWrong = answered && chosen === option && option !== currentQuestion.answer;
                        const isArabic =
                          option === lessonWords.find((word) => word.key === currentQuestion.wordKey)?.arabic ||
                          lessonWords.some((word) => word.arabic === option);

                        const stateClass = answered
                          ? isCorrectOption
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                            : isChosenWrong
                              ? 'border-rose-400 bg-rose-50 text-rose-900'
                              : 'border-slate-200 bg-white text-slate-500'
                          : 'border-slate-200 bg-white hover:border-emerald-300';

                        return (
                          <button
                            key={option}
                            disabled={answered}
                            onClick={() => setExamAnswers((current) => ({ ...current, [currentQuestion.id]: option }))}
                            className={`rounded-2xl border px-4 py-3 text-left font-medium transition ${stateClass} disabled:cursor-default`}
                          >
                            <span
                              dir={isArabic ? 'rtl' : 'ltr'}
                              className={isArabic ? 'text-2xl' : 'text-sm'}
                              style={isArabic ? { fontFamily: '"Amiri Quran", "Noto Naskh Arabic", serif' } : undefined}
                            >
                              {option}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                  </div>
                )}

                {examDone && (
                  <div className="rounded-2xl bg-emerald-50 p-5">
                    <CheckCircle2 className="h-8 w-8 text-emerald-600" />
                    <h3 className="mt-2 text-xl font-bold text-slate-900">Lesson complete</h3>
                    <p className="mt-1 text-sm leading-6 text-slate-700">
                      You got {examQuestions.filter((question) => examAnswers[question.id] === question.answer).length} of {examQuestions.length} correct.
                      Words you miss will come back for review in future lessons.
                    </p>
                    <button
                      onClick={() => {
                        setLessonNumber((value) => Math.min(value + 1, passageLessons.length));
                        resetLesson();
                      }}
                      disabled={lessonNumber >= passageLessons.length}
                      className="mt-4 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      {lessonNumber < passageLessons.length ? 'Next lesson' : 'Range complete'}
                    </button>
                  </div>
                )}

                {!examDone && (
                  <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                    <button
                      onClick={() => {
                        if (lessonStep > 0) {
                          if (lessonStep > lessonWords.length && examIndex > 0) setExamIndex((value) => value - 1);
                          else setLessonStep((value) => Math.max(0, value - 1));
                        }
                      }}
                      disabled={lessonStep === 0}
                      className="flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 disabled:opacity-40"
                    >
                      <ArrowLeft className="h-4 w-4" /> Previous
                    </button>

                    {lessonStep <= lessonWords.length ? (
                      <button
                        onClick={() => setLessonStep((value) => value + 1)}
                        className="flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white"
                      >
                        {lessonStep === lessonWords.length ? 'Start 10-question exam' : 'Next'} <ArrowRight className="h-4 w-4" />
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          if (!examAnswers[currentQuestion.id]) return;
                          if (examIndex < examQuestions.length - 1) setExamIndex((value) => value + 1);
                          else finishExam();
                        }}
                        disabled={!examAnswers[currentQuestion.id]}
                        className="flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-40"
                      >
                        {examIndex === examQuestions.length - 1 ? 'Finish exam' : 'Next question'} <ArrowRight className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {chapter && lessonWords.length === 0 && (
              <div className="rounded-3xl border border-slate-200 bg-white p-5 text-sm text-slate-700 shadow-sm">No repeated word meanings were available for this range. Try a different range.</div>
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
                    <div><h2 className="text-xl font-bold text-slate-900">{lesson.title}</h2>{lesson.source && <p className="mt-1 text-xs font-semibold text-emerald-700">{lesson.source}</p>}</div>
                    {done && <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />}
                  </div>
                  {lesson.arabic && <div dir="rtl" className="mt-5 rounded-2xl bg-[#fffdf3] p-5 text-right text-3xl leading-loose text-slate-950" style={{ fontFamily: '"Amiri Quran", "Noto Naskh Arabic", serif' }}>{lesson.arabic}</div>}
                  {lesson.transliteration && <p className="mt-3 text-sm italic text-slate-500">{lesson.transliteration}</p>}
                  <p className="mt-4 text-base leading-7 text-slate-700">{lesson.body}</p>
                  <button onClick={() => explainWithAi(`lesson-help-${lesson.id}`, lesson.title, [lesson.body, lesson.source ? `Source: ${lesson.source}` : '', lesson.transliteration || ''].filter(Boolean).join(' '))} disabled={aiLoadingKey === `lesson-help-${lesson.id}`} className="mt-4 rounded-2xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">
                    {aiLoadingKey === `lesson-help-${lesson.id}` ? 'Zaki is thinking…' : 'Explain this simply'}
                  </button>
                  {aiHelp[`lesson-help-${lesson.id}`] && <div className="mt-4 rounded-2xl border border-sky-100 bg-sky-50 p-4 text-sm leading-6 text-slate-700"><div className="mb-1 font-bold text-sky-800">Zaki explains</div>{aiHelp[`lesson-help-${lesson.id}`]}</div>}
                  {aiErrors[`lesson-help-${lesson.id}`] && <div className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">{aiErrors[`lesson-help-${lesson.id}`]}</div>}
                  <div className="mt-5 rounded-2xl bg-slate-50 p-4">
                    <p className="text-sm font-bold text-slate-900">{lesson.quiz.prompt}</p>
                    <div className="mt-3 grid gap-2">
                      {lesson.quiz.options.map((option) => (
                        <button key={option} onClick={() => { setAnswers((current) => ({ ...current, [lesson.id]: option })); if (option === lesson.quiz.answer) markComplete(lesson.id); }} className={`rounded-xl border px-4 py-2.5 text-left text-sm font-medium ${chosen === option ? option === lesson.quiz.answer ? 'border-emerald-500 bg-emerald-50 text-emerald-900' : 'border-rose-300 bg-rose-50 text-rose-900' : 'border-slate-200 bg-white text-slate-700'}`}>{option}</button>
                      ))}
                    </div>
                    {chosen && <p className={`mt-3 text-sm font-semibold ${isCorrect ? 'text-emerald-700' : 'text-rose-700'}`}>{isCorrect ? 'Correct — good job!' : 'Try again.'}</p>}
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
