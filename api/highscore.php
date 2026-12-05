<?php
// Highscoreliste for Ordhjulet
//   GET  api/highscore.php            -> {"ok":true,"list":[{id,navn,beloeb,created}, ...]} (top 10)
//   POST api/highscore.php {navn,beloeb} -> {"ok":true,"id":..,"rank":..,"list":[...]}
// Databaseoplysningerne læses fra config.php på webhotellet (ligger aldrig i git), se nedenfor.

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function svar($code, $data) {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

// Find konfigurationen: api/config.php (skrevet af deploy) eller jeres egen config.php
// i spillets mappe eller en af mapperne over den (gerne uden for webroden).
// Understøtter jeres skabelon: ['db' => [host, user, password, database, charset], 'tables' => ['Highscore' => '...']]
$cfg = null;
$dir = __DIR__;
for ($i = 0; $i < 5 && !$cfg; $i++) {
    $f = $dir . '/config.php';
    if (is_file($f)) {
        $c = include $f;
        if (is_array($c) && (!empty($c['dsn']) || !empty($c['db']))) $cfg = $c;
    }
    $op = dirname($dir);
    if ($op === $dir) break;
    $dir = $op;
}
if (!$cfg) svar(503, ['ok' => false, 'fejl' => 'Highscorelisten er ikke sat op endnu.']);

if (!empty($cfg['db'])) {
    $d = $cfg['db'];
    $dsn = $d['dsn'] ?? sprintf('mysql:host=%s;%sdbname=%s;charset=%s',
        $d['host'] ?? 'localhost', !empty($d['port']) ? 'port=' . (int)$d['port'] . ';' : '',
        $d['database'] ?? '', $d['charset'] ?? 'utf8mb4');
    $user = $d['user'] ?? null;
    $pass = $d['password'] ?? null;
    $TABEL = $cfg['tables']['Highscore'] ?? 'Highscore';
} else {
    $dsn = $cfg['dsn'];
    $user = $cfg['user'] ?? null;
    $pass = $cfg['pass'] ?? null;
    $TABEL = $cfg['table'] ?? 'Highscore';
}
if (!preg_match('/^[A-Za-z0-9_]+$/', $TABEL)) svar(500, ['ok' => false, 'fejl' => 'Ugyldigt tabelnavn i config.php.']);

try {
    $db = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
} catch (Exception $e) {
    svar(503, ['ok' => false, 'fejl' => 'Kunne ikke forbinde til databasen.']);
}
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
