# ZakiLearn Kids Core 4

This branch contains the small family-first ZakiLearn experience.

## Fixed child profiles

- Salman
- Siham
- Suhaib
- Samir
- Sudais
- Mohamed
- Hamza

## Learning areas

1. Qur'an words and translation
2. Du'a with English meaning
3. Qur'an history
4. Seerah of Prophet Muhammad ﷺ

## Locked learning model

### Qur'an

- Qur'an order is the backbone.
- Lessons stay inside a short contiguous passage instead of jumping around the selected Surahs.
- Frequency and the child's progress decide which words inside that passage are worth teaching.
- Example ayat remain in Qur'an order and use mushaf-style Arabic presentation.
- Exams contain at least 10 questions, with about 80% target-word mastery and 20% ayah/context understanding.
- Correct/wrong feedback appears immediately under the question.
- Missed words return through review.

### Du'a, Qur'an History, and Seerah

All three use one adaptive learning engine:

- begin with older concepts that are due for review;
- teach one small chunk at a time;
- use active recall as well as multiple choice;
- give a minimum 10-question mastery check;
- show immediate correct/wrong feedback under each question;
- track concepts separately as New, Learning, Strong, and Mastered;
- do not mark a concept Mastered from same-day success alone;
- require correct recall across multiple days;
- schedule review using expanding intervals;
- connect related ideas across subjects;
- show a verified source for every lesson;
- Claude may simplify approved material but may not invent religious facts.

Starter adaptive review intervals after successful recall are approximately 1, 3, 7, 14, then 30 days. A wrong answer makes the concept due again immediately.

## External services

- UmmahAPI is the primary no-key Qur'an provider for full-Qur'an and word-by-word learning.
- Quran Foundation remains an optional secondary provider when credentials are available.
- Al Quran Cloud is the last-resort continuity fallback.
- Anthropic Claude supplies short child-friendly explanations around approved lesson material.
- The browser never receives provider secret keys.

## Server environment variables

- ANTHROPIC_API_KEY
- ANTHROPIC_MODEL (optional)
- AI_PROVIDER_MODE=own (optional; useful when using only the owner's Claude key)
- QF_CLIENT_ID (optional while Quran Foundation credentials are unavailable)
- QF_CLIENT_SECRET (optional while Quran Foundation credentials are unavailable)
- QF_ENV=prelive during Quran Foundation development

No secret values belong in this repository.

## Current persistence limitation

Family progress is currently stored in browser localStorage. It is per browser/device, not cloud-synced yet. Before relying on progress across the children's separate phones and tablets, move adaptive progress and lesson position to the shared backend/Firebase.
