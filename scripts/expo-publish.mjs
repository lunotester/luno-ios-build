// Luno Phone – publikálás az Expo (EAS) szervereire a SZERVEZET (organization) alá, hogy a szervezet tagjait meghívhasd a projekthez.
//   node scripts/expo-publish.mjs            interaktív menü (az expo-publish.bat ezt indítja)
//   node scripts/expo-publish.mjs --check    csak ellenőrzés (bejelentkezés, szervezet, projekt állapota) – nem módosít semmit
// Lépések: EAS bejelentkezés → szervezet kiválasztása (app.json "owner") → projekt létrehozása a szervezet alatt (eas init) →
// EAS Update beállítása → menü: 1) frissítés publikálása (Expo Go-hoz) · 2) Android APK · 3) iOS build · 4) meghívás / linkek.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const phone = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(phone);
process.env.EAS_NO_VCS = '1';             // a projekt nem git repository: a feltöltés a .easignore szerint történik
process.env.EXPO_NO_TELEMETRY = '1';
const check = process.argv.includes('--check');
const C = { r: '\x1b[31m', g: '\x1b[32m', y: '\x1b[33m', d: '\x1b[2m', b: '\x1b[1m', c: '\x1b[36m', x: '\x1b[0m' };
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = async (q, d = '') => ((await rl.question(d ? `${q} [${d}]: ` : `${q}: `)).trim() || d);
const yes = async (q, d = 'n') => /^(i|igen|y|yes)$/i.test(await ask(`${q} (i/n)`, d === 'y' ? 'i' : 'n'));
const die = (m) => { console.error(`\n${C.r}[HIBA]${C.x} ${m}`); rl.close(); process.exit(1); };

const appFile = path.join(phone, 'app.json');
const readApp = () => JSON.parse(fs.readFileSync(appFile, 'utf8'));
const writeApp = (j) => fs.writeFileSync(appFile, JSON.stringify(j, null, 2) + '\n');
const eas = (args, capture = false) => spawnSync('npx', ['--yes', 'eas-cli@latest', ...args], { cwd: phone, shell: true, encoding: 'utf8', stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit' });

// ---- 1) bejelentkezés + fiókok (személyes + szervezetek) ----
function whoami() {
  const r = eas(['whoami', '--non-interactive'], true);
  const out = `${r.stdout || ''}${r.stderr || ''}`;
  if (r.status !== 0 || /not logged in/i.test(out)) return null;
  const lines = out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const accounts = [...out.matchAll(/^[•*-]\s*(\S+)\s*\(Role:\s*([^)]+)\)/gm)].map((m) => ({ name: m[1], role: m[2] }));
  return { user: lines[0], accounts };
}
let me = whoami();
if (!me) {
  if (check) die('Nincs bejelentkezve az EAS CLI. Futtasd az expo-publish.bat-ot (bejelentkezést kér).');
  console.log(`${C.y}Nincs bejelentkezve az Expo fiókba.${C.x} Jelentkezz be (a szervezeted tagjaként):\n`);
  eas(['login']);
  me = whoami();
  if (!me) die('A bejelentkezés nem sikerült.');
}
console.log(`${C.b}Bejelentkezve:${C.x} ${me.user}   ${C.d}fiókok: ${me.accounts.map((a) => `${a.name} (${a.role})`).join(', ')}${C.x}`);

// ---- 2) szervezet (owner) ----
let app = readApp();
const orgs = me.accounts.filter((a) => a.name !== me.user);                  // a személyes fiók neve = a felhasználónév
let owner = app.expo.owner;
if (!owner || !me.accounts.some((a) => a.name === owner)) {
  if (!orgs.length) die('Nincs olyan szervezet (organization), aminek a tagja vagy. Hozz létre egyet: https://expo.dev → Create organization.');
  if (check) { owner = orgs[0].name; }
  else {
    console.log('\nMelyik szervezet alá kerüljön a projekt?');
    orgs.forEach((o, i) => console.log(`  ${i + 1}) ${o.name}  ${C.d}(${o.role})${C.x}`));
    const n = parseInt(await ask('Választás', '1'), 10);
    owner = (orgs[n - 1] || orgs[0]).name;
    app.expo.owner = owner; writeApp(app);
    console.log(`${C.g}✓${C.x} app.json: owner = ${owner}`);
  }
}
const slug = app.expo.slug;
console.log(`${C.b}Szervezet:${C.x} ${owner}   ${C.b}Projekt:${C.x} @${owner}/${slug}`);

// ---- 3) projekt létrehozása a szervezet alatt + EAS Update ----
app = readApp();
let projectId = app.expo.extra?.eas?.projectId;
if (check) {
  console.log(`${C.b}EAS projekt:${C.x} ${projectId ? C.g + projectId + C.x : C.y + 'még nincs létrehozva (az első futtatáskor létrejön)' + C.x}`);
  console.log(`${C.b}EAS Update beállítva:${C.x} ${app.expo.updates?.url ? 'igen' : 'nem (az első futtatáskor beáll)'}`);
  console.log(`${C.d}Szervezeti tagok meghívása: https://expo.dev/accounts/${owner}/settings/members${C.x}`);
  rl.close(); process.exit(0);
}
if (!projectId) {
  console.log(`\n${C.y}A projekt még nincs létrehozva az Expo-n.${C.x} Létrehozom a(z) ${C.b}${owner}${C.x} szervezet alatt (eas init) – válaszolj igennel a kérdésre:\n`);
  if (!(await yes(`Létrehozzam a(z) @${owner}/${slug} projektet az Expo fiókodban?`, 'y'))) { rl.close(); process.exit(0); }
  eas(['init']);
  app = readApp(); projectId = app.expo.extra?.eas?.projectId;
  if (!projectId) die('A projekt létrehozása nem sikerült (nincs projectId az app.json-ban).');
}
if (!readApp().expo.updates?.url) {
  console.log('\nEAS Update beállítása (expo-updates telepítése, updates.url, runtimeVersion)...\n');
  eas(['update:configure', '--platform', 'all', '--non-interactive']);
}
app = readApp(); projectId = app.expo.extra?.eas?.projectId;
const dash = `https://expo.dev/accounts/${owner}/projects/${slug}`;

// ---- 4) menü ----
for (;;) {
  console.log(`\n${C.b}══════ LUNO PHONE – EXPO PUBLISH ══════${C.x}  ${C.d}@${owner}/${slug}${C.x}`);
  console.log(`  ${C.c}1${C.x}) Frissítés publikálása (EAS Update) – Expo Go-ban / telepített buildben azonnal elérhető`);
  console.log(`  ${C.c}2${C.x}) Android APK építése (EAS Build, felhőben, telepíthető fájl)`);
  console.log(`  ${C.c}3${C.x}) iOS build (TestFlight / internal; fizetős Apple Developer fiók kell)`);
  console.log(`  ${C.c}4${C.x}) Meghívás és linkek (hogyan nyitják meg mások)`);
  console.log(`  ${C.c}0${C.x}) Kilépés`);
  const c = await ask('>');
  if (c === '0' || c === '') break;
  if (c === '1') {
    const branch = await ask('Ág (branch) neve', 'main');
    const msg = await ask('Üzenet', `Update ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`);
    console.log(`\n${C.y}Figyelem:${C.x} a telefonos app JavaScript csomagja feltöltődik az Expo (EAS) szervereire, a(z) ${owner} szervezet projektje alá.`);
    console.log(`${C.d}A csomagban a backend Tailscale címei is benne vannak (privát címek), jelszó vagy kulcs nincs.${C.x}`);
    if (!(await yes('Feltöltöd?', 'y'))) continue;
    const r = eas(['update', '--branch', branch, '--message', msg, '--environment', 'production', '--non-interactive']);
    if (r.status === 0) {
      console.log(`\n${C.g}✓ Publikálva.${C.x}  ${dash}/updates`);
      console.log(`  Expo Go-ban: a szervezet tagjai bejelentkezve az Expo-ba a „Projects” fülön látják, vagy: ${C.b}exp://u.expo.dev/${projectId}?channel-name=${branch}${C.x}`);
    }
  } else if (c === '2' || c === '3') {
    const plat = c === '2' ? 'android' : 'ios';
    console.log(`\n${C.y}Figyelem:${C.x} a projekt a felhőben épül (az Expo szervezeted build-keretét használja), a forráskód feltöltődik az Expo szervereire.`);
    if (!(await yes(`Indítsam a(z) ${plat} buildet?`, 'n'))) continue;
    eas(['build', '-p', plat, '--profile', 'preview']);
  } else if (c === '4') {
    console.log(`\n${C.b}Meghívás:${C.x}\n  1. Tagok hozzáadása a szervezethez: https://expo.dev/accounts/${owner}/settings/members  (Invite)\n  2. A meghívott elfogadja, majd Expo Go-ba a SAJÁT Expo fiókjával jelentkezik be\n  3. Az app a „Projects” fülön megjelenik (vagy a publikálás után kiírt exp://u.expo.dev/… linkkel nyitható)`);
    console.log(`\n${C.b}Projekt:${C.x} ${dash}\n${C.b}Fontos:${C.x} az appot csak az használja, aki a Tailscale hálózatban van (a backend csak onnan érhető el).`);
  }
}
rl.close();
