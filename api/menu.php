<?php
// Projektmenu (menuikon øverst til højre) via domænets fælles adgangssystem i /Web/admin/.
// Spillet er en statisk side, så menuen hentes herfra med JavaScript (nederst i js/game.js).
// Spillet selv kræver IKKE adgang: er enheden ikke tilmeldt eller har brugeren ikke adgang
// til projektet, svarer adgang_kraev() med redirect/403, og siden vises blot uden menu.
//   GET api/menu.php                    -> {"ok":true,"html":"..."}
//   GET api/menu.php?adgang_nummer=12   -> skifter nummer (håndteres af adgang.php) og svarer som ovenfor

$adgang = dirname(__DIR__, 3) . '/Web/admin/adgang.php';
if (!is_file($adgang)) {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo '{"ok":false}';
    exit;
}
require $adgang;
$bruger = adgang_kraev(); // stopper selv med redirect (ikke tilmeldt) eller 403 (ingen adgang)

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function e($s) { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }

// Valgt nummer med beskrivelse
$nummerTekst = '';
if ($bruger['nummer'] !== null) {
    $nummerTekst = 'Nr. ' . (int)$bruger['nummer'];
    foreach ($bruger['numre'] as $n) {
        if ((int)$n['nummer'] === (int)$bruger['nummer'] && trim((string)($n['beskrivelse'] ?? '')) !== '') {
            $nummerTekst .= ' – ' . $n['beskrivelse'];
            break;
        }
    }
}

$projekter = [];
$adminLink = null;
foreach (adgang_projekter() as $p) {
    if (($p['type'] ?? '') === 'admin') $adminLink = $p;
    elseif (($p['type'] ?? '') === 'projekt') $projekter[] = $p;
}

ob_start();
?>
<div class="pm-user">
  <strong><?= e($bruger['navn']) ?></strong>
<?php if ($nummerTekst !== ''): ?>
  <span><?= e($nummerTekst) ?></span>
<?php endif; ?>
</div>
<?php $vaelger = adgang_vaelger(); if (trim((string)$vaelger) !== ''): ?>
<div class="pm-vaelger"><?= $vaelger ?></div>
<?php endif; ?>
<?php if (count($projekter) > 1): ?>
<div class="pm-title">Projekter</div>
<ul class="pm-list">
<?php foreach ($projekter as $p): ?>
  <li><a href="<?= e($p['url']) ?>"<?= !empty($p['aktiv']) ? ' class="aktiv" aria-current="page"' : '' ?><?= trim((string)($p['beskrivelse'] ?? '')) !== '' && $p['beskrivelse'] !== $p['titel'] ? ' title="' . e($p['beskrivelse']) . '"' : '' ?>><?= e($p['titel']) ?></a></li>
<?php endforeach; ?>
</ul>
<?php endif; ?>
<?php if ($adminLink): ?>
<ul class="pm-list pm-sep">
  <li><a href="<?= e($adminLink['url']) ?>"><?= e($adminLink['titel']) ?></a></li>
</ul>
<?php endif; ?>
<ul class="pm-list pm-sep">
  <li><a href="/Web/admin/tilmeld.php">Enhed</a></li>
</ul>
<?php
echo json_encode(['ok' => true, 'html' => ob_get_clean()], JSON_UNESCAPED_UNICODE);
