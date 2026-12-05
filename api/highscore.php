<?php
// Highscoreliste for Ordhjulet
//   GET  api/highscore.php            -> {"ok":true,"list":[{id,navn,beloeb,created}, ...]} (top 10)
//   POST api/highscore.php {navn,beloeb} -> {"ok":true,"id":..,"rank":..,"list":[...]}
// Databaseoplysninger ligger i api/config.php, som skrives af deploy-workflowet ud fra
// GitHub-secrets (DB_HOST, DB_NAME, DB_USER, DB_PASSWORD) og aldrig ligger i git.

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function svar($code, $data) {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

$cfgFile = __DIR__ . '/config.php';
if (!is_file($cfgFile)) svar(503, ['ok' => false, 'fejl' => 'Highscorelisten er ikke sat op endnu.']);
$cfg = require $cfgFile;
if (!is_array($cfg) || empty($cfg['dsn'])) svar(503, ['ok' => false, 'fejl' => 'Highscorelisten er ikke sat op endnu.']);

try {
    $db = new PDO($cfg['dsn'], $cfg['user'] ?? null, $cfg['pass'] ?? null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
} catch (Exception $e) {
    svar(503, ['ok' => false, 'fejl' => 'Kunne ikke forbinde til databasen.']);
}
$TABEL = $cfg['table'] ?? 'Highscore';
const TOP = 10;
const MAKS_BELOEB = 5000000;

function topliste($db, $tabel) {
    $q = $db->query("SELECT ID, Navn, Beloeb, Created FROM `$tabel` ORDER BY Beloeb DESC, Created ASC, ID ASC LIMIT " . TOP);
    $ud = [];
    foreach ($q as $r) {
        $ud[] = ['id' => (int)$r['ID'], 'navn' => $r['Navn'], 'beloeb' => (int)$r['Beloeb'], 'created' => $r['Created']];
    }
    return $ud;
}

try {
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        svar(200, ['ok' => true, 'list' => topliste($db, $TABEL)]);
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') svar(405, ['ok' => false, 'fejl' => 'Metoden er ikke tilladt.']);

    $in = json_decode(file_get_contents('php://input', false, null, 0, 2000), true);
    if (!is_array($in)) svar(400, ['ok' => false, 'fejl' => 'Ugyldige data.']);

    // Navn: trimmet, uden kontroltegn, 1-20 tegn
    $navn = preg_replace('/[\x00-\x1F\x7F<>]/u', '', strip_tags((string)($in['navn'] ?? '')));
    $navn = trim(preg_replace('/\s+/u', ' ', $navn));
    if (function_exists('mb_substr')) $navn = mb_substr($navn, 0, 20, 'UTF-8');
    else $navn = substr($navn, 0, 20);
    if ($navn === '') svar(400, ['ok' => false, 'fejl' => 'Skriv et navn.']);

    $beloeb = filter_var($in['beloeb'] ?? null, FILTER_VALIDATE_INT);
    if ($beloeb === false || $beloeb <= 0 || $beloeb > MAKS_BELOEB) svar(400, ['ok' => false, 'fejl' => 'Ugyldigt beløb.']);

    $st = $db->prepare("INSERT INTO `$TABEL` (Navn, Beloeb, Created) VALUES (?, ?, CURRENT_TIMESTAMP)");
    $st->execute([$navn, $beloeb]);
    $id = (int)$db->lastInsertId();

    $st = $db->prepare("SELECT COUNT(*) FROM `$TABEL` WHERE Beloeb > ?");
    $st->execute([$beloeb]);
    $rank = (int)$st->fetchColumn() + 1;

    svar(200, ['ok' => true, 'id' => $id, 'rank' => $rank, 'list' => topliste($db, $TABEL)]);
} catch (Exception $e) {
    svar(500, ['ok' => false, 'fejl' => 'Der skete en fejl på serveren.']);
}
