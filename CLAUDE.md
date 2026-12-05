# Arbejdsgang for Claude

- Når en ændring er færdig og testet: commit, push, opret en pull request mod `main` og merge den automatisk – uden at spørge først. Ejeren har givet generel tilladelse til dette.
- Merge udløser deploy via `.github/workflows/deploy.yml` (FTP til webhotellet). Tjek bagefter, at deploy-kørslen lykkedes, og rapportér resultatet.
- Merge ikke, hvis tests eller browsertjek fejler, eller hvis deploy fejlede ved forrige kørsel uden at årsagen er rettet – rapportér i stedet.
- Kommunikation med ejeren foregår på dansk.

# Projektet
Ordhjulet: statisk dansk ordspil med lykkehjul (HTML/CSS/JS, ingen server-side kode).
- `js/game.js` spillogik og computerspillere, `js/wheel.js` hjul, `js/puzzles.js` opgaver, `js/sound.js` lyd, `audio/intro.mp3` intromusik.
- Test lokalt med `python3 -m http.server` og Playwright.
