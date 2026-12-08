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
    - *Box öffnen* – 12 mystery boxes with their own playful speaking cards (would-you-rather, role-play, Tabu, 30-second stories) – no overlap with Glücksrad
    - *Quiz* – 5 timed grammar/vocabulary questions
    - *Zuordnen* – match words to explanations
    - *Satzpuzzle* – put the words of a sentence in order
- **Spiele** page: pick any chapter and game, good for projecting in class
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
- `js/games.js` – games per chapter: `quiz` (index `a` = correct option, options are shuffled automatically), `paare`, `saetze`, `impulse`
- After changing any file, raise `VERSION` in `sw.js` (e.g. `mona-v2`) so phones load the new version.

## Test locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Licences

- Fonts: Nunito and Nunito Sans, SIL Open Font License 1.1 (`fonts/OFL-LICENSE.txt`)
- Texts, exercises and code: © the site owner
