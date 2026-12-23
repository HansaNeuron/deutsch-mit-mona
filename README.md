# Deutsch mit Mona – website version

A free, static learning website for **Deutsch für den Beruf (B1/B2)** with the guide character Mona. It runs entirely in the browser: no server, no accounts, no external requests. It works on phones first and can be installed to the home screen (PWA, also offline).

## What's inside

- **18 missions + 6 Café Talks**, following the topics of a B1/B2 Berufssprachkurs
- Per chapter:
  - **Lesen** – original reading text, 4 questions, self-check against a model answer, optional read-aloud
  - **Interview** – swipeable partner-interview cards with 90-second timer and follow-up ideas
  - **Rollenspiel** – role cards for person A and B, 5-minute timer, self-check list
  - **Spiele** (Wordwall-style)
    - *Glücksrad* – spin for a random interview question or speaking prompt
    - *Box öffnen* – 12 mystery boxes with short questions: only yes/no and W-questions, no subordinate clauses, answerable with or without work experience – no overlap with Glücksrad
    - *Sprechaufgaben* – 12 speaking tasks, one card per click (tell a story, persuade, role-play, Tabu, would-you-rather)
    - *Quiz* – 5 timed grammar/vocabulary questions
    - *Zuordnen* – match words to explanations
    - *Satzpuzzle* – put the words of a sentence in order
    - *Fehler finden* – 8 sentences with exactly one wrong word: tap it, choose the correct form, read a short explanation
- **Spiele** page: pick any chapter and game, good for projecting in class
- **Grammatik-Interview** (Interview tab and Spiele): 10 questions per chapter on the chapter's grammar (yes/no and W-questions), one big card per click, with full-screen mode
- **Training** (`#training`), independent of the chapters:
  - *Nomen-Verb-Verbindungen* (`#nvv`) – 60 collocations (30 B1, 30 B2): "Welches Verb?" quiz with meaning and example, matching, flashcards, list
  - *Wortschatz* (`#wortschatz`) – 10 work topics × 10 words for B1 and B2 (200 words) with article, plural and German definition: flashcards, der/die/das trainer, meaning quiz, word list
  - *Prüfungstraining DTB B1* (`#pruefung-b1`, 13 parts, items 1–52) and *DTB B2* (`#pruefung-b2`, 14 parts, items 1–58): every part in the official order and format of the telc model tests (Lesen Teil 1–4 → Lesen und Schreiben → Hören Teil 1–4 → Hören und Schreiben → Sprachbausteine → Schreiben → Sprechen), with the official item numbers. Listening texts can be played once, as in the exam (B1 Hören und Schreiben: twice), and unlock after answering; dialogues use two voices if the device has them. Writing tasks have a word counter, self-check and model answer (no automatic marking). All tasks are original practice material, not real exam items.
  - *E-Mail* (`#email-b2`, on the B2 page): answering a customer complaint in five steps – useful phrases, annotated model e-mail, "which step?" quiz and three writing tasks with model answers
- Points (XP), career ladder and badges, saved in the browser (`localStorage`)
- **Backup code** (`#sichern`): learners move their progress to another phone or browser with a short code (copy, share or type it in). No server involved; importing keeps the better result from both devices.

## Publish on GitHub Pages

1. Create a new repository on GitHub, e.g. `deutsch-mit-mona`.
2. Upload all files from this folder (keep the folder structure, including the hidden `.nojekyll` file).
   - Web: *Add file → Upload files*, drag the contents of the folder in, commit.
   - Or with git:
     ```bash
     git init
     git add .
     git commit -m "Deutsch mit Mona website"
     git branch -M main
     git remote add origin https://github.com/YOUR-USER/deutsch-mit-mona.git
     git push -u origin main
     ```
3. In the repository: *Settings → Pages → Build and deployment → Source: Deploy from a branch*, branch `main`, folder `/ (root)`, save.
4. After a minute the site is live at `https://YOUR-USER.github.io/deutsch-mit-mona/`.

## Before going public (Germany)

- Fill in **`impressum.html`** and **`datenschutz.html`** – all yellow fields are placeholders. Have them checked; the templates are not legal advice.
- Fonts are self-hosted (no Google Fonts requests) and nothing is loaded from third parties.
- Make sure you hold the rights to the Mona illustrations and name the source in the Impressum.

## Editing content

- `js/content.js` – chapters: reading texts, questions, interview questions, role plays, Café Talks
- `js/games.js` – games per chapter: `quiz` (index `a` = correct option, options are shuffled automatically), `paare`, `saetze`, `impulse`, plus `BOXEN` (12 yes/no and W-questions per chapter for Box öffnen) `AUFGABEN` (12 speaking tasks per chapter for Sprechaufgaben) and `FEHLER` (8 per chapter: `["Satz mit {wrong|right|option|option}", "explanation"]`)
- `js/training.js` – `nvv` (level, noun, correct verb, wrong verbs, meaning, example), `ws` (topics with `b1`/`b2` word lists: article, word, plural, definition), `pruefung` (B1/B2 exam overview, tips and tasks), `email` (e-mail training: `schritte`, `muster`, `quiz`, `aufgaben`)
- After changing any file, raise `VERSION` in `sw.js`. Pages, scripts and styles are always loaded fresh from the network first (the cache is only used offline), and the page reloads itself once when a new version takes over, so old and new files are never mixed.

## Test locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Licences

- Fonts: Nunito and Nunito Sans, SIL Open Font License 1.1 (`fonts/OFL-LICENSE.txt`)
- Texts, exercises and code: © the site owner

## Audio (read-aloud and listening tasks)

All texts are pre-recorded as MP3 files in `audio/` (about 1,420 clips), made with the free open-source TTS engine [Piper](https://github.com/rhasspy/piper) and two CC0 voices: **Kerstin (medium)** for Mona and all single texts, **Thorsten (high)** for male speakers in the listening tasks. CC0 means no attribution is required.

- `audio/index.json` lists the available clips. Each file is named after a hash of its text (same function in `js/app.js` and `audio-tools/audio-key.js`), so a changed text automatically falls back to the device voice until it is recorded again.
- To regenerate after changing texts: run `audio-tools` (kept outside the website folder, not needed on GitHub): `node audio-list.js <website-folder> > audio-list.json`, then `python3 generate.py <piper-voices-folder> <website-folder>/audio`. Existing clips are skipped.
- Tip: upload the `audio` folder with GitHub Desktop – the GitHub website only accepts 100 files per upload.
