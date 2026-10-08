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

## External services

- Quran Foundation Content API supplies verified Qur'an text and translation.
- Anthropic Claude supplies short child-friendly explanations around approved lesson material.
- The browser never receives either provider's secret key.

## Server environment variables

- ANTHROPIC_API_KEY
- ANTHROPIC_MODEL (optional)
- AI_PROVIDER_MODE=own (optional; useful when using only the owner's Claude key)
- QF_CLIENT_ID
- QF_CLIENT_SECRET
- QF_ENV=prelive during development

No secret values belong in this repository.
