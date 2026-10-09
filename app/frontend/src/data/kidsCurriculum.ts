export type AdaptiveArea = 'dua' | 'history' | 'seerah';

export type ConceptQuestion = {
  id: string;
  prompt: string;
  answer: string;
  options: string[];
  mode?: 'choice' | 'text';
  acceptedAnswers?: string[];
};

export type LearningConcept = {
  id: string;
  label: string;
  questions: [ConceptQuestion, ConceptQuestion];
};

export type AdaptiveLesson = {
  id: string;
  area: AdaptiveArea;
  title: string;
  subtitle: string;
  source: string;
  arabic?: string;
  transliteration?: string;
  steps: { title: string; body: string }[];
  story?: {
    theme: string;
    opening: string;
    beforePauseDepth?: { minAge: number; body: string }[];
    pausePrompt: string;
    pauseOptions: string[];
    continuation: string;
    afterPauseDepth?: { minAge: number; body: string }[];
    whyItMatters: string;
    reflectionDepth?: { minAge: number; body: string }[];
  };
  takeaway: string;
  connection?: string;
  concepts: LearningConcept[];
};

const choice = (id: string, prompt: string, answer: string, options: string[]): ConceptQuestion => ({
  id,
  prompt,
  answer,
  options,
  mode: 'choice',
});

const text = (
  id: string,
  prompt: string,
  answer: string,
  acceptedAnswers: string[] = [answer]
): ConceptQuestion => ({
  id,
  prompt,
  answer,
  options: [],
  mode: 'text',
  acceptedAnswers,
});

export const ADAPTIVE_CURRICULUM: Record<AdaptiveArea, AdaptiveLesson[]> = {
  dua: [
    {
      id: 'dua-knowledge',
      area: 'dua',
      title: 'Ask Allah for Knowledge',
      subtitle: 'Learn the words, meaning, source, and when this du‘a fits.',
      source: 'Qur’an 20:114',
      arabic: 'رَبِّ زِدْنِي عِلْمًا',
      transliteration: 'Rabbi zidni ‘ilma',
      steps: [
        { title: 'Read it', body: 'Rabbi means “my Lord.” Zidni means “increase me.” ‘Ilma means “knowledge.”' },
        { title: 'Understand it', body: 'The du‘a asks Allah to increase beneficial knowledge. It is short enough to use often while learning.' },
        { title: 'Use it', body: 'A good time to remember this du‘a is before studying, reading, or beginning a lesson.' },
      ],
      takeaway: 'Learning is something we ask Allah to increase.',
      connection: 'This du‘a connects directly to every ZakiLearn lesson: learning itself can be an act of worship.',
      concepts: [
        {
          id: 'dua-knowledge-meaning',
          label: 'overall meaning',
          questions: [
            choice('q1', 'What are you asking Allah to increase?', 'Knowledge', ['Knowledge', 'Money', 'Sleep']),
            text('q2', 'Type the main thing this du‘a asks Allah for.', 'knowledge', ['knowledge', 'ilm', '‘ilm']),
          ],
        },
        {
          id: 'dua-knowledge-rabbi',
          label: 'Rabbi',
          questions: [
            choice('q3', 'What does “Rabbi” mean?', 'My Lord', ['My Lord', 'My book', 'My teacher']),
            choice('q4', 'Which part means “My Lord”?', 'رَبِّ', ['رَبِّ', 'زِدْنِي', 'عِلْمًا']),
          ],
        },
        {
          id: 'dua-knowledge-zidni',
          label: 'zidni',
          questions: [
            choice('q5', 'What does “zidni” mean here?', 'Increase me', ['Increase me', 'Forgive me', 'Guide them']),
            choice('q6', 'Which Arabic word asks for an increase?', 'زِدْنِي', ['عِلْمًا', 'رَبِّ', 'زِدْنِي']),
          ],
        },
        {
          id: 'dua-knowledge-source',
          label: 'source',
          questions: [
            choice('q7', 'Where is this du‘a found?', 'Qur’an 20:114', ['Qur’an 20:114', 'Qur’an 1:1', 'Qur’an 112:1']),
            choice('q8', 'Is this du‘a Qur’anic?', 'Yes', ['Yes', 'No', 'Only a proverb']),
          ],
        },
        {
          id: 'dua-knowledge-use',
          label: 'when to use it',
          questions: [
            choice('q9', 'Which situation best fits this du‘a?', 'Before studying', ['Before studying', 'When buying shoes', 'When choosing a game']),
            choice('q10', 'What is the main lesson?', 'Ask Allah to grow your knowledge', ['Ask Allah to grow your knowledge', 'Knowledge does not matter', 'Only learn when tested']),
          ],
        },
      ],
    },
    {
      id: 'dua-good',
      area: 'dua',
      title: 'Good in This Life and the Next',
      subtitle: 'Understand the balance inside one of the Qur’an’s great du‘as.',
      source: 'Qur’an 2:201',
      arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
      transliteration: 'Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina ‘adhaban-nar',
      steps: [
        { title: 'Three requests', body: 'The du‘a asks for good in this world, good in the Hereafter, and protection from the Fire.' },
        { title: 'Balanced thinking', body: 'Islam teaches us not to forget either life: we ask Allah for good here and good after death.' },
        { title: 'Remember the structure', body: 'Dunya: good. Akhirah: good. Fire: protection.' },
      ],
      takeaway: 'Ask Allah for a good life, a good Hereafter, and protection.',
      connection: 'This connects daily life to the Hereafter instead of treating them as separate worlds.',
      concepts: [
        {
          id: 'dua-good-dunya',
          label: 'dunya',
          questions: [
            choice('q1', 'What does “dunya” refer to here?', 'This world', ['This world', 'The Hereafter', 'Only Makkah']),
            choice('q2', 'What do we ask for in the dunya?', 'Good', ['Good', 'Punishment', 'Nothing']),
          ],
        },
        {
          id: 'dua-good-akhirah',
          label: 'akhirah',
          questions: [
            choice('q3', 'What does “akhirah” mean?', 'The Hereafter', ['The Hereafter', 'This morning', 'A journey']),
            choice('q4', 'What do we ask for in the Hereafter?', 'Good', ['Good', 'More sleep', 'A new house only']),
          ],
        },
        {
          id: 'dua-good-protection',
          label: 'protection',
          questions: [
            choice('q5', 'What are we asking Allah to protect us from?', 'The punishment of the Fire', ['The punishment of the Fire', 'Learning', 'Good deeds']),
            choice('q6', 'Which idea completes the du‘a?', 'Protection', ['Protection', 'Boasting', 'Forgetting']),
          ],
        },
        {
          id: 'dua-good-source',
          label: 'source',
          questions: [
            choice('q7', 'Where is this du‘a found?', 'Qur’an 2:201', ['Qur’an 2:201', 'Qur’an 20:114', 'Qur’an 71:28']),
            choice('q8', 'How many big requests are in this du‘a?', 'Three', ['Three', 'One', 'Five']),
          ],
        },
        {
          id: 'dua-good-balance',
          label: 'balance',
          questions: [
            choice('q9', 'Which summary is best?', 'Good here, good in the Hereafter, and protection', ['Good here, good in the Hereafter, and protection', 'Only worldly success', 'Only one request']),
            choice('q10', 'What does this du‘a teach us not to forget?', 'Both this life and the Hereafter', ['Both this life and the Hereafter', 'Only school', 'Only travel']),
          ],
        },
      ],
    },
    {
      id: 'dua-parents',
      area: 'dua',
      title: 'Ask Forgiveness for Your Parents',
      subtitle: 'Learn a Qur’anic du‘a that includes your parents.',
      source: 'Qur’an 71:28',
      arabic: 'رَبِّ اغْفِرْ لِي وَلِوَالِدَيَّ',
      transliteration: 'Rabbighfir li wa liwalidayya',
      steps: [
        { title: 'Begin with Allah', body: 'Rabbi means “my Lord.” The du‘a begins by turning directly to Allah.' },
        { title: 'Ask forgiveness', body: 'Aghfir li means “forgive me.” The child asks forgiveness for himself or herself.' },
        { title: 'Include your parents', body: 'Wa liwalidayya means “and my parents.” The du‘a teaches us to remember our parents in prayer.' },
      ],
      takeaway: 'Ask Allah to forgive you and your parents.',
      connection: 'This connects worship with gratitude and care for family.',
      concepts: [
        {
          id: 'dua-parents-meaning',
          label: 'overall meaning',
          questions: [
            choice('q1', 'Who is included in this du‘a?', 'You and your parents', ['You and your parents', 'Only friends', 'Only teachers']),
            text('q2', 'Type the family members mentioned in this du‘a.', 'parents', ['parents', 'my parents']),
          ],
        },
        {
          id: 'dua-parents-ghfir',
          label: 'forgiveness',
          questions: [
            choice('q3', 'What does “ighfir li” ask for?', 'Forgiveness for me', ['Forgiveness for me', 'Food for me', 'Travel for me']),
            choice('q4', 'What is the main action being asked from Allah?', 'Forgive', ['Forgive', 'Buy', 'Hide']),
          ],
        },
        {
          id: 'dua-parents-walidayya',
          label: 'parents',
          questions: [
            choice('q5', 'What does “walidayya” refer to?', 'My parents', ['My parents', 'My books', 'My neighbors']),
            choice('q6', 'Which phrase includes the parents?', 'وَلِوَالِدَيَّ', ['وَلِوَالِدَيَّ', 'رَبِّ', 'لِي']),
          ],
        },
        {
          id: 'dua-parents-source',
          label: 'source',
          questions: [
            choice('q7', 'Which Qur’an reference contains this du‘a?', 'Qur’an 71:28', ['Qur’an 71:28', 'Qur’an 2:201', 'Qur’an 20:114']),
            choice('q8', 'Is remembering parents in du‘a part of the Qur’anic example?', 'Yes', ['Yes', 'No', 'Only on holidays']),
          ],
        },
        {
          id: 'dua-parents-lesson',
          label: 'lesson',
          questions: [
            choice('q9', 'What character lesson fits this du‘a?', 'Remember your parents in prayer', ['Remember your parents in prayer', 'Forget everyone else', 'Never ask forgiveness']),
            choice('q10', 'What are you asking Allah to do for your parents?', 'Forgive them', ['Forgive them', 'Test them', 'Ignore them']),
          ],
        },
      ],
    },
  ],
  history: [
    {
      id: 'history-revelation',
      area: 'history',
      title: 'How Revelation Began',
      subtitle: 'Build the first part of the Qur’an history timeline.',
      source: 'Sahih al-Bukhari 3',
      steps: [
        { title: 'Place', body: 'Prophet Muhammad ﷺ used to spend time in the cave of Hira near Makkah.' },
        { title: 'Messenger', body: 'Angel Jibril came to him with the beginning of revelation.' },
        { title: 'Beginning', body: 'This marked the beginning of Qur’anic revelation to Prophet Muhammad ﷺ.' },
      ],
      takeaway: 'The first revelation came through Jibril to Prophet Muhammad ﷺ at Hira.',
      connection: 'You will meet the same event in Seerah. Qur’an History asks what it means for revelation; Seerah asks what happened in the Prophet’s ﷺ life.',
      concepts: [
        { id: 'history-revelation-person', label: 'recipient', questions: [
          choice('q1', 'Who received the Qur’anic revelation?', 'Prophet Muhammad ﷺ', ['Prophet Muhammad ﷺ', 'A merchant', 'A king']),
          choice('q2', 'Who was the Prophet receiving revelation in this lesson?', 'Muhammad ﷺ', ['Muhammad ﷺ', 'Musa عليه السلام', 'A traveler']),
        ]},
        { id: 'history-revelation-jibril', label: 'Jibril', questions: [
          choice('q3', 'Who brought the first revelation?', 'Angel Jibril', ['Angel Jibril', 'A poet', 'A ruler']),
          text('q4', 'Type the name of the angel who brought revelation.', 'Jibril', ['jibril', 'jibreel', 'gabriel']),
        ]},
        { id: 'history-revelation-place', label: 'Hira', questions: [
          choice('q5', 'Where did the first revelation come?', 'Cave of Hira', ['Cave of Hira', 'A market', 'A ship']),
          choice('q6', 'Hira is connected with which event?', 'The first revelation', ['The first revelation', 'The Hijrah arrival', 'The compilation under Abu Bakr']),
        ]},
        { id: 'history-revelation-order', label: 'sequence', questions: [
          choice('q7', 'Which came first in our Qur’an-history timeline?', 'The beginning of revelation', ['The beginning of revelation', 'Compilation under Abu Bakr', 'Standard copies under Uthman']),
          choice('q8', 'What did the event at Hira begin?', 'Qur’anic revelation to Muhammad ﷺ', ['Qur’anic revelation to Muhammad ﷺ', 'The Hijrah to Madinah', 'A trade journey']),
        ]},
        { id: 'history-revelation-source', label: 'source', questions: [
          choice('q9', 'Which source is listed for this lesson?', 'Sahih al-Bukhari 3', ['Sahih al-Bukhari 3', 'Qur’an 9:40', 'Qur’an 71:28']),
          choice('q10', 'What should you connect Hira with?', 'The start of revelation', ['The start of revelation', 'The end of revelation', 'Only a geography fact']),
        ]},
      ],
    },
    {
      id: 'history-makkah-madinah',
      area: 'history',
      title: 'Revelation Over Time',
      subtitle: 'Understand that the Qur’an was revealed gradually across different periods.',
      source: 'Qur’an 17:106; Makki/Madani classification',
      steps: [
        { title: 'Gradual revelation', body: 'The Qur’an was revealed over time, not handed down to the community as one completed book in a single day.' },
        { title: 'Before Hijrah', body: 'Revelation before the Hijrah is called Makki in the standard classification.' },
        { title: 'After Hijrah', body: 'Revelation after the Hijrah is called Madani in the standard classification.' },
      ],
      takeaway: 'The Hijrah is the key dividing point for Makki and Madani revelation.',
      connection: 'This connects directly to the Seerah lesson on the Hijrah from Makkah to Madinah.',
      concepts: [
        { id: 'history-period-gradual', label: 'gradual revelation', questions: [
          choice('q1', 'Was the Qur’an revealed all at once to the community?', 'No', ['No', 'Yes', 'Only in Madinah']),
          choice('q2', 'Which description is correct?', 'Revelation came over time', ['Revelation came over time', 'It arrived as one printed book', 'It began after the Hijrah only']),
        ]},
        { id: 'history-period-makki', label: 'Makki', questions: [
          choice('q3', 'In the standard classification, what is revelation before the Hijrah called?', 'Makki', ['Makki', 'Madani', 'Andalusi']),
          choice('q4', 'Which event separates Makki from Madani?', 'The Hijrah', ['The Hijrah', 'A school year', 'A trade fair']),
        ]},
        { id: 'history-period-madani', label: 'Madani', questions: [
          choice('q5', 'What is revelation after the Hijrah called?', 'Madani', ['Madani', 'Makki', 'Hirawi']),
          choice('q6', 'Madani revelation belongs to which side of the Hijrah?', 'After it', ['After it', 'Before it', 'Unrelated to it']),
        ]},
        { id: 'history-period-sequence', label: 'timeline', questions: [
          choice('q7', 'Which comes first?', 'Makki period', ['Makki period', 'Madani period', 'They are simultaneous']),
          choice('q8', 'What major Seerah event sits between the two periods?', 'Hijrah', ['Hijrah', 'First trade journey', 'Birth']),
        ]},
        { id: 'history-period-source', label: 'source idea', questions: [
          choice('q9', 'What does Qur’an 17:106 help us understand?', 'Revelation was given over time', ['Revelation was given over time', 'There are only two Surahs', 'The Qur’an is a history book only']),
          choice('q10', 'Why does the period matter?', 'It helps place revelation in its historical setting', ['It helps place revelation in its historical setting', 'It changes the Arabic alphabet', 'It removes the need for context']),
        ]},
      ],
    },
    {
      id: 'history-preservation',
      area: 'history',
      title: 'Preserving and Compiling the Qur’an',
      subtitle: 'See how memorization, writing, and compilation fit together.',
      source: 'Qur’an 75:17; Sahih al-Bukhari 4986–4987',
      steps: [
        { title: 'During the Prophet’s ﷺ life', body: 'The Qur’an was recited, memorized, and written during the Prophet’s ﷺ lifetime.' },
        { title: 'After his death', body: 'Under Abu Bakr, the Qur’an was gathered into a compiled collection after careful verification.' },
        { title: 'Later standard copies', body: 'Under Uthman ibn Affan, standard copies were prepared and sent out to help the Muslim community remain unified in recitation.' },
      ],
      takeaway: 'Preservation involved memorization, writing, careful collection, and transmission.',
      connection: 'This lesson follows the revelation timeline: first revelation, then years of recitation, then preservation and compilation.',
      concepts: [
        { id: 'history-preserve-lifetime', label: 'Prophet lifetime', questions: [
          choice('q1', 'How was the Qur’an preserved during the Prophet’s ﷺ lifetime?', 'By memorization and writing', ['By memorization and writing', 'Only by pictures', 'Only after his death']),
          choice('q2', 'Which happened while the Prophet ﷺ was alive?', 'Recitation, memorization, and writing', ['Recitation, memorization, and writing', 'Printing presses', 'Modern recording']),
        ]},
        { id: 'history-preserve-abubakr', label: 'Abu Bakr compilation', questions: [
          choice('q3', 'Under whose caliphate was the Qur’an gathered into a compiled collection?', 'Abu Bakr', ['Abu Bakr', 'Heraclius', 'Abu Lahab']),
          choice('q4', 'Which came first after the Prophet’s ﷺ death?', 'Compilation under Abu Bakr', ['Compilation under Abu Bakr', 'Standard copies under Uthman', 'A modern translation']),
        ]},
        { id: 'history-preserve-uthman', label: 'Uthman copies', questions: [
          choice('q5', 'Who oversaw preparation of standard copies later?', 'Uthman ibn Affan', ['Uthman ibn Affan', 'Abu Jahl', 'Najashi']),
          choice('q6', 'Why were standard copies prepared?', 'To help preserve unity in recitation', ['To help preserve unity in recitation', 'To replace Arabic', 'To shorten the Qur’an']),
        ]},
        { id: 'history-preserve-order', label: 'sequence', questions: [
          choice('q7', 'Put these in the correct order.', 'Revelation → preservation during the Prophet’s life → compilation → standard copies', ['Revelation → preservation during the Prophet’s life → compilation → standard copies', 'Standard copies → revelation → compilation', 'Compilation → first revelation → writing']),
          choice('q8', 'Which method was NOT part of early preservation?', 'Printing press', ['Printing press', 'Memorization', 'Writing']),
        ]},
        { id: 'history-preserve-source', label: 'source', questions: [
          choice('q9', 'Which hadith references are listed for compilation and standard copies?', 'Sahih al-Bukhari 4986–4987', ['Sahih al-Bukhari 4986–4987', 'Qur’an 2:201', 'Qur’an 71:28']),
          choice('q10', 'Which summary is strongest?', 'Preservation used several careful methods', ['Preservation used several careful methods', 'Only one person preserved everything', 'Writing was never used']),
        ]},
      ],
    },
  ],
  seerah: [
    {
      id: 'seerah-trust',
      area: 'seerah',
      title: 'Known for Truthfulness',
      subtitle: 'Begin Seerah by looking at character before prophethood.',
      source: 'Sahih al-Bukhari 7',
      story: {
        theme: 'Truthfulness',
        opening: 'Years after the Prophet Muhammad ﷺ had begun calling people to Islam, the Roman ruler Heraclius questioned Abu Sufyan about him. At that time Abu Sufyan was not yet Muslim. Heraclius wanted to know what kind of man Muhammad ﷺ had been before he claimed prophethood.',
        beforePauseDepth: [
          {
            minAge: 9,
            body: 'Abu Sufyan was traveling with a group from Quraysh when Heraclius summoned them. Heraclius asked which man was most closely related to Muhammad ﷺ, then placed Abu Sufyan in front and his companions behind him. He told the companions to correct Abu Sufyan if he lied. That made the questioning serious: Abu Sufyan was speaking in front of people who knew the facts.',
          },
          {
            minAge: 11,
            body: 'Heraclius did not ask only one question. He asked about Muhammad’s ﷺ family background, whether anyone had accused him of lying before, what kind of people followed him, whether his followers were increasing or decreasing, whether people abandoned the faith after accepting it, and whether Muhammad ﷺ broke agreements. Heraclius was trying to judge a pattern, not collect a single impressive fact.',
          },
          {
            minAge: 13,
            body: 'This makes the report especially interesting. Abu Sufyan was still an opponent of the Prophet ﷺ, so he had no reason to make him look better. Yet he was constrained by facts that the other men present could challenge. A careful learner should notice the difference between praise from a supporter and reluctant testimony from an opponent.',
          },
        ],
        pausePrompt: 'If someone who opposed Muhammad ﷺ was asked whether he had been known as a liar before prophethood, what do you think he would have to admit?',
        pauseOptions: ['He had been known for lying', 'He had not been accused of lying', 'He did not know him at all'],
        continuation: 'Abu Sufyan admitted that they had not accused Muhammad ﷺ of lying before his claim of prophethood. Heraclius used that answer as part of his reasoning: a person who had not been known to lie about people was not likely to suddenly invent lies about Allah.',
        afterPauseDepth: [
          {
            minAge: 9,
            body: 'Abu Sufyan also acknowledged that the Prophet ﷺ called people to worship Allah alone, to leave the worship of other things, to pray, to be truthful, and to keep family ties. Heraclius compared the answers together instead of judging only one detail.',
          },
          {
            minAge: 11,
            body: 'Heraclius reasoned through several answers: the Prophet’s ﷺ followers were growing, his followers were not leaving the religion in large numbers after accepting it, and he was not known for betrayal. The lesson is not that one question proved everything. It is that consistent character and consistent behavior across time can tell us something important.',
          },
          {
            minAge: 13,
            body: 'For an older student, this is also a lesson in evaluating evidence. Heraclius asked about claims that could be checked by people who knew Muhammad ﷺ personally. He considered background, behavior, followers, and consistency. That kind of careful questioning is very different from accepting or rejecting a person based only on emotion.',
          },
        ],
        whyItMatters: 'A powerful testimony can come even from someone who is not trying to praise you. The Prophet’s ﷺ truthfulness was known before revelation, and his character became evidence people could examine.',
        reflectionDepth: [
          { minAge: 11, body: 'Think about why a reputation is built slowly. One truthful action matters, but a life of truthfulness creates trust that becomes difficult even for an opponent to deny.' },
          { minAge: 13, body: 'A deeper question is worth carrying forward: if someone wants others to trust an important message, what kind of character should people already see in that person?' },
        ],
      },
      steps: [],
      takeaway: 'Truthfulness was part of the Prophet’s ﷺ known character.',
      connection: 'Later Seerah events make more sense when you remember the character people had already seen in him.',
      concepts: [
        { id: 'seerah-trust-before', label: 'before prophethood', questions: [
          choice('q1', 'When did people know Muhammad ﷺ personally?', 'Before prophethood as well as after', ['Before prophethood as well as after', 'Only after the Hijrah', 'Only after his death']),
          choice('q2', 'What character quality is central to this lesson?', 'Truthfulness', ['Truthfulness', 'Boasting', 'Carelessness']),
        ]},
        { id: 'seerah-trust-report', label: 'Abu Sufyan report', questions: [
          choice('q3', 'In the Heraclius report, what did Abu Sufyan say about earlier accusations of lying?', 'He had not been accused of lying', ['He had not been accused of lying', 'Everyone accused him of lying', 'He had never met him']),
          choice('q4', 'Why is that testimony useful?', 'It describes his known character before the claim of prophethood', ['It describes his known character before the claim of prophethood', 'It gives a Qur’an translation', 'It describes Madinah geography']),
        ]},
        { id: 'seerah-trust-character', label: 'character', questions: [
          choice('q5', 'Which behavior matches truthfulness?', 'Speaking honestly', ['Speaking honestly', 'Making up stories', 'Breaking every promise']),
          choice('q6', 'Why study character in Seerah?', 'It helps us understand how the Prophet ﷺ lived', ['It helps us understand how the Prophet ﷺ lived', 'It replaces learning events', 'It removes the need for evidence']),
        ]},
        { id: 'seerah-trust-sequence', label: 'sequence', questions: [
          choice('q7', 'Does this lesson come before or after the first revelation?', 'Before', ['Before', 'After only', 'Unrelated']),
          choice('q8', 'What comes next in our Seerah sequence?', 'The first revelation', ['The first revelation', 'Compilation under Uthman', 'A modern event']),
        ]},
        { id: 'seerah-trust-source', label: 'source', questions: [
          choice('q9', 'Which source is listed?', 'Sahih al-Bukhari 7', ['Sahih al-Bukhari 7', 'Qur’an 71:28', 'Qur’an 2:201']),
          choice('q10', 'Which summary is best?', 'Known truthfulness helps us understand his character', ['Known truthfulness helps us understand his character', 'Character does not matter', 'Only dates matter in Seerah']),
        ]},
      ],
    },
    {
      id: 'seerah-hira',
      area: 'seerah',
      title: 'The First Revelation at Hira',
      subtitle: 'Follow the event as a Seerah episode, not just a fact.',
      source: 'Sahih al-Bukhari 3',
      story: {
        theme: 'Revelation, courage, and support',
        opening: 'Before revelation began, Prophet Muhammad ﷺ would spend time in the cave of Hira worshipping Allah in seclusion. Then, during one of those stays, Angel Jibril came to him and the first revelation began. It was an overwhelming moment, unlike anything he had experienced before.',
        beforePauseDepth: [
          {
            minAge: 9,
            body: 'Jibril commanded him to read. The Prophet ﷺ answered that he was not a reader. The encounter was repeated, and then Jibril delivered the opening revelation from Surah al-‘Alaq. This was the beginning of a mission that would change the rest of the Prophet’s ﷺ life.',
          },
          {
            minAge: 11,
            body: 'The first revealed words directed attention to Allah as Creator and to knowledge. The Prophet ﷺ had not gone to Hira expecting to begin a public mission. The change came to him suddenly, which helps explain why the experience was so intense when he returned home.',
          },
          {
            minAge: 13,
            body: 'Notice the contrast: the Prophet ﷺ was in quiet seclusion, and then he received a responsibility that would eventually require public teaching, patience under opposition, leadership, migration, and years of perseverance. A major calling can begin in a moment, but carrying it faithfully can take a lifetime.',
          },
        ],
        pausePrompt: 'After such an overwhelming event, where do you think the Prophet ﷺ went first?',
        pauseOptions: ['Back to Khadijah رضي الله عنها', 'To a marketplace', 'To leave Makkah immediately'],
        continuation: 'The Prophet ﷺ returned to Khadijah رضي الله عنها with his heart beating strongly and asked to be covered. He told her what had happened. Khadijah comforted him and reminded him of the good he consistently did: keeping family ties, helping people in need, honoring guests, and supporting those facing hardship.',
        afterPauseDepth: [
          {
            minAge: 9,
            body: 'Khadijah رضي الله عنها did not dismiss what he felt. She listened, reassured him, and then took him to her relative Waraqa ibn Nawfal, an elderly man who knew earlier scripture. Waraqa recognized the seriousness of what had happened and told the Prophet ﷺ that people would oppose him.',
          },
          {
            minAge: 11,
            body: 'The Prophet ﷺ was surprised by the idea that his own people would drive him out. Waraqa explained that people who brought a message like this had faced hostility before. That turned the moment from a private experience into the beginning of a difficult public responsibility.',
          },
          {
            minAge: 13,
            body: 'Khadijah’s response deserves careful attention. She did not reassure him with empty words. She pointed to a pattern of character: family responsibility, care for the weak, generosity to guests, and help for people facing hardship. In other words, she used what she knew about his life to give him confidence at a moment of fear.',
          },
        ],
        whyItMatters: 'The first revelation teaches more than where revelation began. It also shows the value of good character and the importance of a trustworthy person who gives calm, wise support during a frightening moment.',
        reflectionDepth: [
          { minAge: 11, body: 'Support does not always mean solving another person’s problem. Sometimes it means listening carefully, reminding them of what is true, and helping them take the next wise step.' },
          { minAge: 13, body: 'The episode also connects private character with public responsibility. The qualities Khadijah رضي الله عنها named before the mission became qualities the Prophet ﷺ would need throughout the mission.' },
        ],
      },
      steps: [],
      takeaway: 'Hira is both a Seerah turning point and the beginning of Qur’anic revelation.',
      connection: 'You already meet this same event in Qur’an History. Here, focus on where it sits in the Prophet’s ﷺ life.',
      concepts: [
        { id: 'seerah-hira-place', label: 'place', questions: [
          choice('q1', 'Where was the Prophet ﷺ when the first revelation began?', 'Cave of Hira', ['Cave of Hira', 'Madinah market', 'A ship']),
          text('q2', 'Type the name of the cave.', 'Hira', ['hira', 'ḥirā', 'hiraa']),
        ]},
        { id: 'seerah-hira-jibril', label: 'Jibril', questions: [
          choice('q3', 'Who came to the Prophet ﷺ at Hira?', 'Angel Jibril', ['Angel Jibril', 'A king', 'A merchant']),
          choice('q4', 'What did Jibril bring?', 'Revelation', ['Revelation', 'A trade contract', 'A map']),
        ]},
        { id: 'seerah-hira-turning', label: 'turning point', questions: [
          choice('q5', 'Why is Hira a major turning point?', 'Revelation and the prophetic mission began', ['Revelation and the prophetic mission began', 'The Qur’an was printed', 'The Hijrah ended']),
          choice('q6', 'Which subject also studies this event?', 'Qur’an History', ['Qur’an History', 'Only mathematics', 'Only geography']),
        ]},
        { id: 'seerah-hira-order', label: 'sequence', questions: [
          choice('q7', 'Which comes first?', 'Known character before prophethood', ['Known character before prophethood', 'First revelation', 'Hijrah']),
          choice('q8', 'Which comes after the first revelation in our broad Seerah timeline?', 'The Makkan mission and later Hijrah', ['The Makkan mission and later Hijrah', 'Birth before revelation', 'Compilation under Abu Bakr immediately']),
        ]},
        { id: 'seerah-hira-source', label: 'source', questions: [
          choice('q9', 'Which source is listed for the Hira account?', 'Sahih al-Bukhari 3', ['Sahih al-Bukhari 3', 'Qur’an 9:40', 'Qur’an 2:201']),
          choice('q10', 'What should “Hira” immediately remind you of?', 'The first revelation', ['The first revelation', 'The final compilation', 'A Madinah battle']),
        ]},
      ],
    },
    {
      id: 'seerah-hijrah',
      area: 'seerah',
      title: 'The Hijrah to Madinah',
      subtitle: 'Understand the journey and why it changed the Muslim community.',
      source: 'Qur’an 9:40; Sahih al-Bukhari 3905',
      story: {
        theme: 'Trust in Allah and careful preparation',
        opening: 'When permission came for the Prophet Muhammad ﷺ to migrate from Makkah, Abu Bakr رضي الله عنه was chosen to accompany him. This was not a careless escape. Their journey was prepared carefully, and they stayed for three nights in the cave of Thawr while people in Makkah were searching for them.',
        beforePauseDepth: [
          {
            minAge: 9,
            body: 'Abu Bakr رضي الله عنه had already prepared two riding animals for migration. When the Prophet ﷺ told him that permission to leave had come and that Abu Bakr would accompany him, Abu Bakr was deeply moved. The journey was dangerous, but it was not unplanned.',
          },
          {
            minAge: 11,
            body: 'Different people had specific responsibilities. Abdullah ibn Abi Bakr brought news about what was happening in Makkah. Amir ibn Fuhayrah brought sheep near the cave. Asma bint Abi Bakr prepared food for the journey. The Prophet ﷺ and Abu Bakr also hired a skilled guide who knew the routes well.',
          },
          {
            minAge: 13,
            body: 'The guide they hired was trusted for his skill even though he did not share their faith at that time. That detail shows careful judgment: trustworthiness and expertise mattered for the task. The migration combined spiritual trust with information, logistics, secrecy, timing, supplies, and professional skill.',
          },
        ],
        pausePrompt: 'What do you think this journey teaches: should trust in Allah mean making no plan, or should a believer trust Allah while also preparing carefully?',
        pauseOptions: ['Trust Allah and prepare carefully', 'Make no plan at all', 'Rely only on the plan'],
        continuation: 'Information and supplies were brought to them while they stayed in the cave, and an experienced guide was arranged for the journey. Qur’an 9:40 also remembers the moment in the cave and Allah’s help. The Prophet ﷺ and Abu Bakr then continued toward Madinah.',
        afterPauseDepth: [
          {
            minAge: 9,
            body: 'The search for them was serious, but the journey continued after the planned stay in the cave. They did not simply walk along the most obvious road without thought. They used the guide and the preparations they had made, then continued toward Madinah.',
          },
          {
            minAge: 11,
            body: 'The Hijrah therefore was not one person doing everything. It involved companionship, family support, information, food, animals, a guide, patience, and trust in Allah. Many people contributed different skills to one important goal.',
          },
          {
            minAge: 13,
            body: 'For an older student, this is a useful leadership lesson. Good planning does not compete with tawakkul. Planning recognizes responsibility; tawakkul recognizes that results are ultimately with Allah. The Prophet ﷺ used the best available means without treating those means as independent of Allah.',
          },
        ],
        whyItMatters: 'The Hijrah combines tawakkul with action: trust Allah, then use the means available to you responsibly. It also marks the movement from the Makkan stage of the Muslim community to a new stage in Madinah.',
        reflectionDepth: [
          { minAge: 11, body: 'Think about the team behind the journey. A strong plan often works because different people handle different responsibilities well.' },
          { minAge: 13, body: 'The deeper lesson is balance: neither careless “trust” without effort nor confidence in planning without reliance on Allah. The Hijrah shows both responsibility and tawakkul together.' },
        ],
      },
      steps: [],
      takeaway: 'The Hijrah moved the Seerah from the Makkan period into the Madinan period.',
      connection: 'This is also the dividing point used in Qur’an History for Makki and Madani revelation.',
      concepts: [
        { id: 'seerah-hijrah-route', label: 'route', questions: [
          choice('q1', 'The Hijrah in this lesson was from Makkah to where?', 'Madinah', ['Madinah', 'Cairo', 'Damascus']),
          text('q2', 'Type the city the Prophet ﷺ migrated to.', 'Madinah', ['madinah', 'medina']),
        ]},
        { id: 'seerah-hijrah-cave', label: 'cave', questions: [
          choice('q3', 'What does Qur’an 9:40 mention during the journey?', 'The Prophet ﷺ and his companion in the cave', ['The Prophet ﷺ and his companion in the cave', 'A sea voyage', 'A printed book']),
          choice('q4', 'Which verse is listed for this lesson?', 'Qur’an 9:40', ['Qur’an 9:40', 'Qur’an 20:114', 'Qur’an 71:28']),
        ]},
        { id: 'seerah-hijrah-turning', label: 'turning point', questions: [
          choice('q5', 'Why is the Hijrah a major turning point?', 'It begins a new stage for the Muslim community in Madinah', ['It begins a new stage for the Muslim community in Madinah', 'It ends all revelation', 'It happens before prophethood']),
          choice('q6', 'Which period comes after the Hijrah?', 'Madinan period', ['Madinan period', 'Makkan period', 'Pre-prophethood only']),
        ]},
        { id: 'seerah-hijrah-connection', label: 'history connection', questions: [
          choice('q7', 'What Qur’an History idea uses the Hijrah as a dividing point?', 'Makki and Madani revelation', ['Makki and Madani revelation', 'Arabic alphabet order', 'Number of prophets']),
          choice('q8', 'Which comes first in the Seerah sequence?', 'First revelation', ['First revelation', 'Hijrah', 'They are the same event']),
        ]},
        { id: 'seerah-hijrah-lesson', label: 'lesson', questions: [
          choice('q9', 'Which summary is best?', 'The Hijrah moved the community from the Makkan stage to the Madinan stage', ['The Hijrah moved the community from the Makkan stage to the Madinan stage', 'The Hijrah was only a sightseeing trip', 'The Hijrah happened before revelation']),
          choice('q10', 'What should “Hijrah” help you place on a timeline?', 'The move from Makkah to Madinah', ['The move from Makkah to Madinah', 'The first compilation', 'The Prophet’s ﷺ birth']),
        ]},
      ],
    },
  ],
};
