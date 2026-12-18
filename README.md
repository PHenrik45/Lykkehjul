# Ordhjulet

Dansk ordspil med lykkehjul – drej hjulet, gæt bogstaverne og løs opgaven.

## Spil
Åbn `index.html` i en browser (eller deploy mappen til en webserver). Selve spillet kræver ingen server-side kode; kun highscorelisten bruger PHP + MySQL (`api/highscore.php`).

- **Spil alene** eller **mod 2 computerspillere** (Birthe og Kaj), hver med sværhedsgrad *Let*, *Mellem* eller *Svær*.
- **Risiko på hjulet** (menuen under spillet): *Normal*, *🍀 Mindre* (sjældnere FALLIT/MIST TUR) eller *🛡️ Ingen* (aldrig FALLIT/MIST TUR). Gælder kun den menneskelige spiller og starter altid på Normal.
- Når der ikke er flere konsonanter tilbage, **ringer klokken** – derefter kan man kun købe vokaler eller løse opgaven.
- **Highscoreliste** (top 10): ved spillets slutning kan man gemme sit beløb; listen kan også ses fra startskærmen. Data ligger i MySQL-tabellen `Highscore` (`ID`, `Navn`, `Beloeb`, `Created`). Databaseoplysningerne læses fra en `config.php` på webhotellet (ligger aldrig i git), placeret i spilmappen eller en mappe over den, i formatet `['db' => ['host','user','password','database','charset'], 'tables' => ['Highscore' => '<tabelnavn>']]`. Findes den ikke, viser spillet blot, at listen ikke er sat op.
- **Projektmenu** (menuikon øverst til højre): hentes fra `api/menu.php`, som bruger domænets fælles adgangssystem i `/Web/admin/` (`adgang_kraev()`, `adgang_vaelger()`, `adgang_projekter()`). Viser navn, valgt nummer, nummervalg, projekter, evt. admin-link og "Enhed". Spillet kræver ikke adgang: er enheden ikke tilmeldt, eller har brugeren ikke adgang til projektet, vises spillet blot uden menuen.
- Vælg om **værtinden går hen og vender bogstaverne**, eller om de **vendes med det samme** (kan også skiftes under spillet).
- 165 danske opgaver i kategorierne Ordsprog, Talemåde, Ting, Seværdighed, Mad og drikke, Dyr, Fritid, Højtid, Hjemmet, Natur og Erhverv.
- Konsonanter giver hjulets beløb pr. bogstav, vokaler koster 250 kr. FALLIT nulstiller rundens penge, MIST TUR giver turen videre.
- Spillet starter med intromusikken `audio/intro.mp3` (brugt med skriftlig tilladelse fra TV 2). Den tones ud, første gang hjulet drejes. Kan filen ikke afspilles, bruges en indbygget jingle i stedet. Filen kan skiftes via `INTRO_FILE` i `js/sound.js`.
- **Bonusrunde** til sidst (kan slås fra): vinderen vælger 5 konsonanter og 2 vokaler (ingen bogstaver gives på forhånd) og har 15 sekunder til at løse opgaven. Gevinsten (10.000–100.000 kr) ligger i en kuvert. Vinder en computerspiller, spiller den selv bonusrunden.
- Når man løser en opgave, udfylder man kun de manglende bogstaver – svaret har derfor altid den rigtige længde.
- Når en runde er vundet (også bonusrunden), afspilles `audio/round-win.mp3`. Mangler den, bruges sekund 7–10 af `audio/intro.mp3`, og ellers en indbygget fanfare.
- I **Menu** kan man under hele spillet slå **🍀 Mindre risiko** til og fra. Den mindsker chancen for FALLIT og MIST TUR for spilleren (75 % af de udfald drejes om) og gælder ikke computerspillerne. Hvert spil starter med normale sandsynligheder.
- Tastatur: bogstavtaster vælger bogstav, mellemrum/Enter drejer hjulet.

## Filer
- `index.html` – siden
- `js/hostess.js` – værten (værtinde eller vært, vælges på startskærmen og i menuen): fotoserier (`img/hostess/kvinde|mand/*.webp`, ét ark pr. bevægelse, grøn baggrund fjernet) afspillet på canvas med bløde overgange – gang, drejning, hvile, vink, jubel og vending af bogstaver i tre højder
- `css/style.css` – udseende
- `js/wheel.js` – hjulet (canvas)
- `js/game.js` – spillogik og computerspillere
- `js/puzzles.js` – opgaver (tilføj gerne flere)
- `js/sound.js`, `js/confetti.js` – effekter
