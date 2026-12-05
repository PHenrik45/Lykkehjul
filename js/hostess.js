// Værtinden: en original, tegnet figur i tre stillinger
//  - .v-side  : set fra siden, når hun går (spejles når hun går mod venstre)
//  - .v-back  : set bagfra, når hun vender bogstaver
//  - .v-front : set forfra med ansigt, når hun er færdig
window.HOSTESS_SVG = `
<svg viewBox="0 0 100 240" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="hSkin" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#e2a582"/><stop offset=".45" stop-color="#f7d3b6"/><stop offset="1" stop-color="#dc9f7c"/>
    </linearGradient>
    <linearGradient id="hLeg" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#d89a76"/><stop offset=".4" stop-color="#f5cfb2"/><stop offset="1" stop-color="#d4956f"/>
    </linearGradient>
    <radialGradient id="hFace" cx=".45" cy=".4" r=".7">
      <stop offset="0" stop-color="#fbdcc4"/><stop offset=".7" stop-color="#f2c4a3"/><stop offset="1" stop-color="#e2a985"/>
    </radialGradient>
    <linearGradient id="hHair" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#a45a2a"/><stop offset=".5" stop-color="#6e3416"/><stop offset="1" stop-color="#3f1a09"/>
    </linearGradient>
    <linearGradient id="hDress" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ff4f79"/><stop offset=".5" stop-color="#c8173f"/><stop offset="1" stop-color="#7d0a26"/>
    </linearGradient>
    <linearGradient id="hShine" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="hShoe" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff1a8"/><stop offset=".5" stop-color="#e0a526"/><stop offset="1" stop-color="#8a5a00"/>
    </linearGradient>
    <pattern id="hSeq" width="3" height="3" patternUnits="userSpaceOnUse">
      <circle cx="1.5" cy="1.5" r=".55" fill="#fff" opacity=".28"/>
    </pattern>

    <!-- Ben forfra/bagfra (hofteled i 0,0) -->
    <path id="hLegStraight" d="M-6.61,0 C-7.32,22 -5.90,44 -4.37,60 C-5.78,74 -5.31,92 -2.83,112 L2.60,112 C4.25,94 5.55,76 4.01,60 C5.78,44 6.84,22 6.14,0 Z"/>
    <path id="hShoeFront" d="M-2.9,111.5 L2.7,111.5 C4,115.5 4.3,119.5 2.6,123.2 Q0,124.6 -2.8,123.2 C-4.4,119.5 -4.1,115.5 -2.9,111.5 Z"/>
    <path id="hShoeStrap" d="M-3.1,113.6 Q0,115.2 2.9,113.6" fill="none" stroke="#fff1a8" stroke-width=".7"/>
    <!-- Ben fra siden: lår (hofte i 0,0) og underben (knæ i 0,0) -->
    <path id="hThigh" d="M-6.84,0 C-7.55,22 -5.43,46 -3.89,60 L4.01,60 C5.66,44 7.32,20 6.61,0 Z"/>
    <path id="hShin" d="M-3.89,0 C-6.14,12 -5.31,32 -2.60,52 L2.48,52 C3.30,34 4.37,14 4.01,0 Z"/>
    <path id="hShoeSide" d="M-2.6,49.5 C-0.6,51.5 1.8,52.5 3.6,54.5 C5.8,56.6 7.7,58.8 8.2,61 L1.6,61 L0.6,58.6 L-1.2,58.6 L-1.7,63 L-2.7,63 Z"/>
  </defs>

  <ellipse class="h-shadow" cx="50" cy="234" rx="22" ry="3.2" fill="rgba(0,0,0,.4)"/>

  <!-- ================= SET FRA SIDEN (går mod højre) ================= -->
  <g class="view v-side">
    <g class="bob">
      <!-- hår bagved -->
      <path class="hair-flow" d="M41,24 C38,10 55,7 59,18 C55,14 48,15 46,20 C46,32 45,46 47,62 C43,66 36,64 34.5,57 C37,47 38.5,36 41,24 Z" fill="url(#hHair)"/>
      <!-- bageste arm -->
      <g class="s-arm s-arm-back">
        <path d="M50,52 C49,64 48.5,76 49,98" stroke="#d6966f" stroke-width="5" fill="none" stroke-linecap="round"/>
      </g>
      <!-- bageste ben -->
      <g transform="translate(50,107)"><g class="s-leg s-leg-back" opacity=".88">
        <use href="#hThigh" fill="url(#hLeg)"/>
        <g transform="translate(0,60)"><g class="s-shin"><circle r="3.4" fill="#e3a885"/><use href="#hShin" fill="url(#hLeg)"/><use href="#hShoeSide" fill="url(#hShoe)"/></g></g>
      </g></g>
      <!-- forreste ben -->
      <g transform="translate(50,107)"><g class="s-leg s-leg-front">
        <use href="#hThigh" fill="url(#hLeg)"/>
        <g transform="translate(0,60)"><g class="s-shin"><circle r="3.4" fill="#efc0a0"/><use href="#hShin" fill="url(#hLeg)"/><use href="#hShoeSide" fill="url(#hShoe)"/></g></g>
      </g></g>
      <!-- hals og skuldre -->
      <path d="M48.5,36 L53.5,36 L54,50 L48,50 Z" fill="url(#hSkin)"/>
      <path d="M44,50 C47,47.5 54,47.5 57,50.5 L56,57 L45,57 Z" fill="#f1c3a2"/>
      <!-- kjole -->
      <path d="M44.5,53 C43.2,62 44,74 45.6,86 C42.6,94 41,104 41.6,114 L39.8,133 Q51,136.6 62.8,132.2 L59.6,114 C59,104 57.2,96 56,86 C56.4,78 60.8,72 60.6,64 C60.5,58.5 57.5,54.5 53.5,53 Q49,55 44.5,53 Z" fill="url(#hDress)"/>
      <path d="M44.5,53 C43.2,62 44,74 45.6,86 C42.6,94 41,104 41.6,114 L39.8,133 Q51,136.6 62.8,132.2 L59.6,114 C59,104 57.2,96 56,86 C56.4,78 60.8,72 60.6,64 C60.5,58.5 57.5,54.5 53.5,53 Q49,55 44.5,53 Z" fill="url(#hSeq)"/>
      <path d="M53,60 C55,80 55,105 57,132" stroke="url(#hShine)" stroke-width="5" fill="none" opacity=".8"/>
      <path d="M48.5,53.5 L49,48.5" stroke="#a3102f" stroke-width="1.2"/>
      <!-- hoved i profil -->
      <path d="M41,24 C41,13 53,10 58,17 C59.6,20 59.3,23 59.6,25 L62,29.3 L59.8,30.3 C60.3,31.2 60.2,32 59.6,32.6 C60.2,33.4 60.1,34.4 59.4,35.4 C58.6,38.6 55.6,40.2 52.5,39.6 C46.5,38.6 41,32.5 41,24 Z" fill="url(#hFace)"/>
      <path d="M55.4,25.4 Q57,24 58.4,25.3 Q57.2,26.4 55.4,25.4 Z" fill="#fff"/><circle cx="57.4" cy="25.3" r=".85" fill="#5a3a1e"/><circle cx="57.5" cy="25.3" r=".4" fill="#120804"/>
      <path d="M55.2,25.3 Q57,23.6 58.6,25.2 L59.4,24.4" stroke="#1f0f06" stroke-width=".85" fill="none" stroke-linecap="round"/>
      <path d="M55.2,22.2 Q57,21.2 58.8,22" stroke="#5c2c12" stroke-width=".8" fill="none" stroke-linecap="round"/>
      <path d="M59.6,32.6 Q60.6,33 59.6,33.6" stroke="#c23b57" stroke-width="1.3" fill="none" stroke-linecap="round"/>
      <circle cx="56" cy="30" r="2.2" fill="#f08a8a" opacity=".25"/>
      <path d="M48,26 C46.5,26.5 46.5,30 48.3,30.5" stroke="#d99a77" stroke-width="1" fill="#efbd9c"/>
      <circle cx="48" cy="32" r="1.1" fill="#ffd23f"/>
      <!-- hår foran: pande og top -->
      <path d="M41,25 C39.5,12 52,8 58,15.5 C59,17 59.2,18.5 59,20 C55,15.5 50,15.5 47,19 C45.5,21 44.5,24 43.5,28 Z" fill="url(#hHair)"/>
      <!-- forreste arm -->
      <g class="s-arm s-arm-front">
        <path d="M51,52 C50,64 49.5,76 50,98" stroke="#d6966f" stroke-width="5.8" fill="none" stroke-linecap="round"/>
        <path d="M51,52 C50,64 49.5,76 50,98" stroke="#f3c7a7" stroke-width="4.6" fill="none" stroke-linecap="round"/>
        <ellipse cx="50.2" cy="100.5" rx="2.4" ry="3.2" fill="#f0c19f"/>
      </g>
    </g>
  </g>

  <!-- ================= SET BAGFRA (vender bogstaver) ================= -->
  <g class="view v-back">
    <use href="#hLegStraight" transform="translate(45,106) rotate(2)" fill="url(#hLeg)"/>
    <use href="#hLegStraight" transform="translate(55,106) rotate(-2)" fill="url(#hLeg)"/>
    <g transform="translate(45,106) rotate(2)"><use href="#hShoeFront" fill="url(#hShoe)"/><use href="#hShoeStrap"/><rect x="-.6" y="114" width="1.2" height="9" fill="#8a5a00"/></g>
    <g transform="translate(55,106) rotate(-2)"><use href="#hShoeFront" fill="url(#hShoe)"/><use href="#hShoeStrap"/><rect x="-.6" y="114" width="1.2" height="9" fill="#8a5a00"/></g>
    <g class="b-arm b-arm-l">
      <path d="M36,52 C33,64 32,78 33,98" stroke="#d6966f" stroke-width="5.6" fill="none" stroke-linecap="round"/>
      <path d="M36,52 C33,64 32,78 33,98" stroke="#f3c7a7" stroke-width="4.4" fill="none" stroke-linecap="round"/>
      <ellipse cx="33" cy="100.5" rx="2.4" ry="3.2" fill="#f0c19f"/>
    </g>
    <path d="M45.5,36 L54.5,36 L55,50 L45,50 Z" fill="url(#hSkin)"/>
    <path d="M33.5,51 C40,47.5 60,47.5 66.5,51 L64,60 L36,60 Z" fill="url(#hSkin)"/>
    <path d="M36.5,57 Q43,58.5 46,64 Q50,70 54,64 Q57,58.5 63.5,57 C62.5,68 58.5,76 57.8,86 C60,96 63,106 64.5,118 L66.5,133 Q50,137.5 33.5,133 L35.5,118 C37,106 40,96 42.2,86 C41.5,76 37.5,68 36.5,57 Z" fill="url(#hDress)"/>
    <path d="M36.5,57 Q43,58.5 46,64 Q50,70 54,64 Q57,58.5 63.5,57 C62.5,68 58.5,76 57.8,86 C60,96 63,106 64.5,118 L66.5,133 Q50,137.5 33.5,133 L35.5,118 C37,106 40,96 42.2,86 C41.5,76 37.5,68 36.5,57 Z" fill="url(#hSeq)"/>
    <path d="M50,69 L50,100" stroke="#7d0a26" stroke-width=".7" opacity=".7"/>
    <path d="M40,56 L40.5,49.5 M60,56 L59.5,49.5" stroke="#b01335" stroke-width="1.2"/>
    <!-- hår bagfra: langt og bølget -->
    <path d="M37,24 C35.5,9 64.5,9 63,24 C64,36 66.5,50 66,63 C63,68 58,66 56,70 C52,73 48,73 44,70 C42,66 37,68 34,63 C33.5,50 36,36 37,24 Z" fill="url(#hHair)"/>
    <path d="M42,20 C41,36 41,52 43,66 M50,16 C49.5,34 49.5,52 50,70 M58,20 C59,36 59,52 57,66" stroke="#3a1707" stroke-width=".7" fill="none" opacity=".55"/>
    <path d="M45,18 C47,30 47,44 46,56" stroke="#c27a45" stroke-width="1" fill="none" opacity=".5"/>
    <g class="b-arm b-arm-r">
      <path d="M64,52 C67,64 68,78 67,98" stroke="#d6966f" stroke-width="5.6" fill="none" stroke-linecap="round"/>
      <path d="M64,52 C67,64 68,78 67,98" stroke="#f3c7a7" stroke-width="4.4" fill="none" stroke-linecap="round"/>
      <ellipse cx="67" cy="100.5" rx="2.4" ry="3.2" fill="#f0c19f"/>
      <circle class="spark" cx="67" cy="105" r="3" fill="#fffbe0"/>
    </g>
  </g>

  <!-- ================= SET FORFRA (med ansigt) ================= -->
  <g class="view v-front">
    <use href="#hLegStraight" transform="translate(46,106) rotate(3)" fill="url(#hLeg)"/>
    <use href="#hLegStraight" transform="translate(54.5,106) rotate(-6)" fill="url(#hLeg)"/>
    <g transform="translate(46,106) rotate(3)"><use href="#hShoeFront" fill="url(#hShoe)"/><use href="#hShoeStrap"/></g>
    <g transform="translate(54.5,106) rotate(-6)"><use href="#hShoeFront" fill="url(#hShoe)"/><use href="#hShoeStrap"/></g>
    <!-- hår bagved hovedet -->
    <path d="M37,24 C35,10 65,10 63,24 C64,37 66,50 67.5,62 C64,66 60,64 58,58 L42,58 C40,64 36,66 32.5,62 C34,50 36,37 37,24 Z" fill="url(#hHair)"/>
    <path d="M45.5,35 L54.5,35 L55,50 L45,50 Z" fill="url(#hSkin)"/>
    <path d="M46,44 Q50,47 54,44 L54.5,48 Q50,50 45.5,48 Z" fill="#d99a77" opacity=".5"/>
    <path d="M33.5,51 C40,47.5 60,47.5 66.5,51 L64,61 L36,61 Z" fill="url(#hSkin)"/>
    <path d="M44,57 Q50,60.5 56,57" stroke="#e0a07c" stroke-width=".7" fill="none"/>
    <!-- kjole forfra -->
    <path d="M36.5,57 Q40,55 44,57.5 Q48,59.5 50,61.5 Q52,59.5 56,57.5 Q60,55 63.5,57 C62.5,68 58.5,76 57.8,86 C60,96 63,106 64.5,118 L66.5,133 Q50,137.5 33.5,133 L35.5,118 C37,106 40,96 42.2,86 C41.5,76 37.5,68 36.5,57 Z" fill="url(#hDress)"/>
    <path d="M36.5,57 Q40,55 44,57.5 Q48,59.5 50,61.5 Q52,59.5 56,57.5 Q60,55 63.5,57 C62.5,68 58.5,76 57.8,86 C60,96 63,106 64.5,118 L66.5,133 Q50,137.5 33.5,133 L35.5,118 C37,106 40,96 42.2,86 C41.5,76 37.5,68 36.5,57 Z" fill="url(#hSeq)"/>
    <path d="M47,62 C47,80 46,104 44,132" stroke="url(#hShine)" stroke-width="6" fill="none" opacity=".8"/>
    <path d="M42.4,86 Q50,88.5 57.6,86" stroke="#7d0a26" stroke-width=".8" fill="none" opacity=".6"/>
    <path d="M40,56 L40.5,49.5 M60,56 L59.5,49.5" stroke="#b01335" stroke-width="1.2"/>
    <!-- venstre arm (hånd på hoften) -->
    <g class="f-arm f-arm-l">
      <path d="M36,52 C32,62 29.5,70 31,78 C33.5,84 37,88 41.5,90" stroke="#d6966f" stroke-width="5.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M36,52 C32,62 29.5,70 31,78 C33.5,84 37,88 41.5,90" stroke="#f3c7a7" stroke-width="4.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <ellipse cx="42.5" cy="90.5" rx="3" ry="2.3" fill="#f0c19f"/>
    </g>
    <!-- højre arm (vinker) -->
    <g class="f-arm f-arm-r">
      <path d="M64,52 C67,64 68,78 67,98" stroke="#d6966f" stroke-width="5.6" fill="none" stroke-linecap="round"/>
      <path d="M64,52 C67,64 68,78 67,98" stroke="#f3c7a7" stroke-width="4.4" fill="none" stroke-linecap="round"/>
      <ellipse cx="67" cy="100.5" rx="2.4" ry="3.2" fill="#f0c19f"/>
    </g>
    <!-- ansigt -->
    <path d="M39,24 C39,12 61,12 61,24 C61,33 56.5,40 50,41 C43.5,40 39,33 39,24 Z" fill="url(#hFace)"/>
    <ellipse cx="38.8" cy="27" rx="1.6" ry="2.6" fill="#eab593"/>
    <ellipse cx="61.2" cy="27" rx="1.6" ry="2.6" fill="#eab593"/>
    <path d="M38.8,29.5 L38.8,32.5 M61.2,29.5 L61.2,32.5" stroke="#ffd23f" stroke-width=".8"/>
    <circle cx="38.8" cy="33" r="1" fill="#ffd23f"/><circle cx="61.2" cy="33" r="1" fill="#ffd23f"/>
    <!-- øjne -->
    <g class="eyes">
      <path d="M42.4,26.6 Q45,24.6 47.6,26.6 Q45,28 42.4,26.6 Z" fill="#fff"/>
      <path d="M52.4,26.6 Q55,24.6 57.6,26.6 Q55,28 52.4,26.6 Z" fill="#fff"/>
      <circle cx="45" cy="26.4" r="1.25" fill="#5a3a1e"/><circle cx="55" cy="26.4" r="1.25" fill="#5a3a1e"/>
      <circle cx="45" cy="26.4" r=".55" fill="#120804"/><circle cx="55" cy="26.4" r=".55" fill="#120804"/>
      <circle cx="45.4" cy="26" r=".3" fill="#fff"/><circle cx="55.4" cy="26" r=".3" fill="#fff"/>
      <path d="M42,26.5 Q45,24 48,26.2 M52,26.2 Q55,24 58,26.5" stroke="#1f0f06" stroke-width=".9" fill="none" stroke-linecap="round"/>
      <path d="M41.8,26.4 L41.1,25.6 M58.2,26.4 L58.9,25.6" stroke="#1f0f06" stroke-width=".6" stroke-linecap="round"/>
    </g>
    <path d="M42.2,22.6 Q45,21 47.8,22.3 M52.2,22.3 Q55,21 57.8,22.6" stroke="#5c2c12" stroke-width=".9" fill="none" stroke-linecap="round"/>
    <path d="M50.2,27.5 Q49.4,31 48.7,32.4 Q50,33.3 51.4,32.6" stroke="#c88763" stroke-width=".6" fill="none" stroke-linecap="round"/>
    <circle cx="43.5" cy="31.5" r="2.6" fill="#f08a8a" opacity=".22"/><circle cx="56.5" cy="31.5" r="2.6" fill="#f08a8a" opacity=".22"/>
    <!-- smil -->
    <path d="M46.3,35.2 Q50,38.8 53.7,35.2 Q50,36 46.3,35.2 Z" fill="#fff"/>
    <path d="M46,35 Q50,34 54,35 Q50,39.5 46,35 Z" fill="none" stroke="#c23b57" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M46.4,35.1 Q48,34.2 50,34.8 Q52,34.2 53.6,35.1" stroke="#b8344f" stroke-width="1" fill="none"/>
    <!-- hår foran: sideskilning -->
    <path d="M38.6,27 C37,13 47,8.5 53.5,10.5 C60.5,12 63.5,18.5 61.5,28 C60,21 56,16.5 50,17 C45,17.5 41.5,21 40.4,30 Z" fill="url(#hHair)"/>
    <path d="M50,17 C45,19 42,23 41,29" stroke="#c27a45" stroke-width=".8" fill="none" opacity=".6"/>
  </g>
</svg>`;
