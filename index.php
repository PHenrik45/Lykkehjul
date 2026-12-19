<?php
// Fælles adgangssystem: siden må ses af alle; menuen vises kun for tilmeldte enheder.
require dirname(__DIR__, 2) . '/Web/admin/adgang.php';
$bruger = adgang_bruger();
header('Cache-Control: no-store');
?>
<!doctype html>
<html lang="da">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Ordhjulet</title>
  <meta name="description" content="Dansk ordspil med lykkehjul – drej hjulet, gæt bogstaverne og løs opgaven.">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="css/style.css?v=__VERSION__">
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='46' fill='%23ffd23f'/><path d='M50 4 A46 46 0 0 1 96 50 L50 50Z' fill='%23e8364f'/><path d='M50 96 A46 46 0 0 1 4 50 L50 50Z' fill='%231fa4e0'/><circle cx='50' cy='50' r='10' fill='%231a0f3d'/></svg>">
</head>
<body>
  <div class="spotlights" aria-hidden="true"></div>

  <header class="topbar">
    <div class="logo"><span class="logo-wheel" aria-hidden="true"></span><span>Ord<em>hjulet</em></span></div>
    <div class="round-info" id="roundInfo"></div>
    <div class="toggles">
      <button class="chip" id="btnAnim" title="Skift mellem at se værten vende bogstaverne eller vende dem med det samme"></button>
      <button class="chip icon" id="btnSound"></button>
      <span class="chip badge" id="safeBadge" hidden title="Risikoen er sat ned – kan ændres i menuen">🍀 Mindre risiko</span>
      <button class="chip" id="btnMenu">Menu</button>
    </div>
    <?= adgang_dropdown('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>', 'projekt-menu') ?>
  </header>

  <main class="stage">
    <section class="left">
      <div class="wheel-wrap">
        <canvas id="wheel" aria-label="Lykkehjul – klik for at dreje"></canvas>
        <div class="pointer" id="pointer" aria-hidden="true"></div>
      </div>
      <div class="players" id="players"></div>
    </section>

    <section class="right">
      <div class="category-wrap"><div class="category" id="category"></div></div>

      <div class="board-wrap" id="boardWrap">
        <div class="board" id="board"></div>
        <div class="hostess" id="hostess" aria-hidden="true"></div>
      </div>

      <div class="message" id="message" role="status" aria-live="polite"></div>

      <div class="actions">
        <button class="btn primary big" id="btnSpin">Drej hjulet</button>
        <button class="btn" id="btnVowel">Køb vokal <small>250 kr</small></button>
        <button class="btn gold" id="btnSolve">Løs opgaven</button>
      </div>

      <div class="keyboard" id="keyboard"></div>
    </section>
  </main>

  <!-- Startskærm -->
  <div class="overlay" id="startOverlay" hidden>
    <div class="card start">
      <div class="start-title">Ord<span>hjulet</span></div>
      <p class="sub">Drej hjulet, gæt bogstaverne og løs opgaven!</p>

      <label class="field">
        <span>Dit navn</span>
        <input id="nameInput" maxlength="14" autocomplete="off">
      </label>

      <div class="field">
        <span>Spilform</span>
        <div class="seg" data-seg="mode">
          <button data-v="solo">Spil alene</button>
          <button data-v="cpu">Mod 2 computere</button>
        </div>
      </div>

      <div class="cpu-settings" id="cpuSettings">
        <div class="field">
          <span>Birthe</span>
          <div class="seg small" data-seg="lvl0">
            <button data-v="0">Let</button><button data-v="1">Mellem</button><button data-v="2">Svær</button>
          </div>
        </div>
        <div class="field">
          <span>Kaj</span>
          <div class="seg small" data-seg="lvl1">
            <button data-v="0">Let</button><button data-v="1">Mellem</button><button data-v="2">Svær</button>
          </div>
        </div>
      </div>

      <div class="field">
        <span>Antal runder</span>
        <div class="seg small" data-seg="rounds">
          <button data-v="3">3</button><button data-v="4">4</button><button data-v="5">5</button><button data-v="6">6</button>
        </div>
      </div>

      <div class="field">
        <span>Bonusrunde til sidst</span>
        <div class="seg small" data-seg="bonus">
          <button data-v="1">Med bonusrunde</button><button data-v="0">Uden</button>
        </div>
      </div>

      <div class="field">
        <span>Vært</span>
        <div class="seg" data-seg="host">
          <button data-v="kvinde">Værtinde</button>
          <button data-v="mand">Vært</button>
        </div>
      </div>

      <div class="field">
        <span>Bogstaverne</span>
        <div class="seg" data-seg="animate">
          <button data-v="1">Værten vender dem</button>
          <button data-v="0">Vend med det samme</button>
        </div>
      </div>

      <button class="btn primary big wide" id="btnStart">Start spillet</button>
      <button class="btn wide hs-open" id="btnHighscore">🏆 Highscoreliste</button>

      <details class="rules">
        <summary>Sådan spiller du</summary>
        <ul>
          <li>Drej hjulet og gæt en konsonant. Du får beløbet for hvert bogstav, der findes i opgaven.</li>
          <li>Vokaler (A E I O U Y Æ Ø Å) koster 250 kr.</li>
          <li>Rammer du <b>FALLIT</b>, mister du rundens penge. <b>MIST TUR</b> giver turen videre.</li>
          <li>Gætter du forkert, går turen videre. Løser du opgaven, vinder du rundens penge + 500 kr i bonus.</li>
          <li>Spiller du alene, har du 5 fejl pr. runde.</li>
          <li>Under spillet kan du i <b>Menu</b> vælge <b>🍀 Mindre risiko</b> (sjældnere FALLIT og MIST TUR) eller <b>🛡️ Ingen risiko</b> (aldrig FALLIT eller MIST TUR). Det gælder kun dig, ikke computerne, og starter altid på Normal.</li>
          <li>Når der ikke er flere konsonanter tilbage, ringer klokken 🔔 – så kan du kun købe vokaler eller løse opgaven.</li>
          <li><b>Bonusrunde:</b> Vinderen vælger 5 konsonanter og 2 vokaler og har 15 sekunder til at løse opgaven. Gevinsten ligger i en kuvert.</li>
          <li>Når du løser en opgave, udfylder du kun de manglende bogstaver.</li>
          <li>Tastatur: bogstavtaster vælger bogstaver, mellemrum/Enter drejer hjulet.</li>
        </ul>
      </details>
    </div>
  </div>

  <!-- Menu under spillet -->
  <div class="overlay" id="menuOverlay" hidden>
    <div class="card menu">
      <h2>Menu</h2>
      <div class="sw-row host-row" id="menuRiskRow">
        <span class="sw-text"><b>Risiko på hjulet</b><small>Gælder kun dig og starter altid på Normal. Kan kun ændres under et spil.</small></span>
        <div class="seg small" data-seg="menuRisk">
          <button data-v="0">Normal</button>
          <button data-v="1">🍀 Mindre</button>
          <button data-v="2">🛡️ Ingen</button>
        </div>
      </div>
      <div class="sw-row host-row">
        <span class="sw-text"><b>Vært</b><small>Vælg hvem der vender bogstaverne.</small></span>
        <div class="seg small" data-seg="menuHost">
          <button data-v="kvinde">Værtinde</button>
          <button data-v="mand">Vært</button>
        </div>
      </div>
      <div class="sw-row">
        <label class="switch" for="menuAnim">
          <input type="checkbox" id="menuAnim">
          <span class="knob" aria-hidden="true"></span>
          <span class="sw-text"><b>Værten vender bogstaverne</b><small>Slået fra vendes bogstaverne med det samme.</small></span>
          <span class="sw-state" aria-hidden="true">FRA</span>
        </label>
      </div>
      <div class="sw-row">
        <label class="switch" for="menuSound">
          <input type="checkbox" id="menuSound">
          <span class="knob" aria-hidden="true"></span>
          <span class="sw-text"><b>Lyd</b><small>Musik og lydeffekter.</small></span>
          <span class="sw-state" aria-hidden="true">FRA</span>
        </label>
      </div>
      <div class="row-btns">
        <button class="btn primary" id="menuResume">Fortsæt spillet</button>
        <button class="btn" id="menuQuit">Afslut spillet</button>
      </div>
    </div>
  </div>

  <!-- Highscoreliste -->
  <div class="overlay" id="hsOverlay" hidden>
    <div class="card hs-card">
      <h2>🏆 Highscoreliste</h2>
      <div class="hs-list" id="hsList"></div>
      <div class="row-btns"><button class="btn primary" id="hsClose">Luk</button></div>
    </div>
  </div>

  <!-- Rundeslut -->
  <div class="overlay" id="roundOverlay" hidden><div class="card result"></div></div>

  <!-- Løs opgaven -->
  <div class="overlay" id="solveOverlay" hidden>
    <div class="card solve">
      <h2>Løs opgaven</h2>
      <div class="solve-pattern" id="solvePattern"></div>
      <div class="bonus-timer" id="solveTimer" hidden><b>15</b><span>sekunder</span><div class="bar"><i></i></div></div>
      <p class="solve-hint">Udfyld de manglende bogstaver</p>
      <div class="row-btns">
        <button class="btn primary" id="solveOk">Løs</button>
        <button class="btn" id="solveCancel">Fortryd</button>
      </div>
    </div>
  </div>

  <script src="js/puzzles.js?v=__VERSION__"></script>
  <script src="js/sound.js?v=__VERSION__"></script>
  <script src="js/confetti.js?v=__VERSION__"></script>
  <script src="js/wheel.js?v=__VERSION__"></script>
  <script src="js/hostess.js?v=__VERSION__"></script>
  <script src="js/game.js?v=__VERSION__"></script>
</body>
</html>
