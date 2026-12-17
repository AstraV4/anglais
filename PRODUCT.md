# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Mostly French-speaking adults learning English for study, work and travel, at every level from A1 to C2. The owner uses it himself and shares it with family and friends. They use it mostly on a phone, in short daily sessions (about 20 minutes), sometimes on a laptop.

## Product Purpose
Learn English quickly through real sentences instead of isolated words: read and listen to graded texts, keep useful sentences and words, review them with spaced repetition, practise grammar with explanations in French, speak and write with a tutor. Success: the learner comes back every day, understands every mistake, and climbs CEFR levels.

## Positioning
Unlike gamified apps built on absurd stand-alone sentences, every exercise here uses real English, every answer is translated into French, and every mistake is explained (why it is wrong, the rule, how to avoid it). The game layer (path, hearts, XP, streak, mini-games) serves that method rather than replacing it.

## Operating Context
Daily habit on a phone; progress synced through an account (pseudo + password on the self-hosted site, the Claude account inside Claude). Audio via Claude's voice or the browser voice; microphone dictation where available; an AI tutor when an API key or Claude is available.

## Capabilities and Constraints
- Single-page vanilla HTML/CSS/JS app, no build tooling, no framework; data in JSON files (5,533 frequency-ranked words with French translations, 36 grammar lessons with fully explained questions, 24 bilingual texts A1–C2, 105 irregular verbs, 97 phrasal verbs, 80 idioms, 11 everyday themes).
- Node server without dependencies: static files, accounts (scrypt, signed cookie), progress storage in DATA_DIR, optional AI tutor endpoint.
- Also runs as a Claude artifact (capabilities: db, user, tts, dictation, sample); must work as a plain static page too.
- Views: home/dashboard, path (units, nodes, level-up test), reader, mini-games, vocabulary, grammar, reviews, speaking, writing, profile/account, placement test, full-screen exercise player.
- Product name: Tournure (replaces Phrasé; chosen by Claude after the owner asked for a new name, easy to change).

## Brand Commitments
French interface, English content. Explanations always in simple French. No invented testimonials, user counts or results.

## Evidence on Hand
All learning content above is real and in the repo (`public/*.json`). No testimonials, press, metrics or user photos exist: do not fabricate any.

## Product Principles
1. Every English sentence comes with its French translation, and every error with its reason and fix.
2. Real language over drill sentences.
3. Short daily sessions that are pleasant to come back to; the game motivates, it never blocks learning (texts, words and grammar stay open even without hearts).
4. Works for absolute beginners and near-bilingual learners alike.

## Accessibility & Inclusion
Adults of all ages, often on small phones: readable sizes, 44px targets, works without audio, respects reduced motion, both light and dark themes.
