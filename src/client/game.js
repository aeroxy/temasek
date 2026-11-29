/*! Includes pixelfx (https://github.com/patch-gg/pixelfx), MIT License.
 * Copyright (c) 2026 Patch. Copyright (c) 2026 Hugo Duprez.
 * Parts adapt Sprite Fusion pixel art VFX, Copyright (c) 2026 Hugo Duprez, MIT License,
 * and Hollow Crown, Copyright (c) 2026 rehan-remade, MIT License.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software
 * and associated documentation files (the "Software"), to deal in the Software without
 * restriction, including without limitation the rights to use, copy, modify, merge, publish,
 * distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the
 * Software is furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING
 * BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
import { createSaveSlot } from './save.ts';
import { createFrame, clearFrame, createFx, composite, PAL }
  from './vendor/pixelfx/core/index.js';
import * as muzzleShotgun from './vendor/pixelfx/fx/projectiles/muzzle-shotgun.js';
import * as hitSpark from './vendor/pixelfx/fx/impacts/hit-spark.js';
import * as damageNumber from './vendor/pixelfx/fx/ui/damage-number.js';
import * as waterSplash from './vendor/pixelfx/fx/water/splash.js';
import * as smallExplosion from './vendor/pixelfx/fx/explosions/small-explosion.js';
import * as barrelExplosion from './vendor/pixelfx/fx/explosions/barrel-explosion.js';
import * as waterRipples from './vendor/pixelfx/fx/water/ripples.js';
import * as powerStar from './vendor/pixelfx/fx/pickups/power-star.js';
import * as whirlpoolFx from './vendor/pixelfx/fx/water/whirlpool.js';
import * as waterfallFx from './vendor/pixelfx/fx/water/waterfall.js';
import * as coinSpin from './vendor/pixelfx/fx/pickups/coin-spin.js';
import * as collectBurst from './vendor/pixelfx/fx/pickups/collect-burst.js';
import * as questCompleteFx from './vendor/pixelfx/fx/ui/quest-complete.js';
import * as fireworkBurst from './vendor/pixelfx/fx/explosions/firework-burst.js';

const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;
const fxSeed = () => (Math.random() * 1e6) | 0;

/* ═══════════════════ MODULE 1: 16-BIT PIXEL ART & AUDIO ═══════════════════ */
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
function angDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

function mkRng(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  return { c, x };
}

function px(x, rx, ry, rw, rh, col) {
  x.fillStyle = col;
  x.fillRect(rx | 0, ry | 0, rw | 0, rh | 0);
}

/* ---------- 32x32 16-bit Character Portraits (UW2 Style) ---------- */
const PORTRAIT_META = {
  kandar: { name: 'Captain Kandar', role: 'CAPTAIN' },
  melur:  { name: 'Siti Melur',     role: 'QUARTERMASTER' },
  demang: { name: 'Bendahara Demang', role: 'REGENT' },
  batin:  { name: 'Tok Batin',      role: 'SEA ELDER' },
  wira:   { name: 'Wira Merah',     role: 'CORSAIR' },
  wang:   { name: 'Wang Dayuan',    role: 'CHRONICLER' },
  prince: { name: 'Sang Nila Utama', role: 'PRINCE' },
  singa:  { name: 'The Golden Singa', role: 'GUARDIAN' },
  xu:     { name: 'Inspector Xu',   role: 'YUAN OFFICIAL' },
  taru:   { name: 'Chief Taru',     role: 'LIUQIU ELDER' },
  lin:    { name: 'Master Lin',     role: 'QUANZHOU FACTOR' },
  amay:   { name: 'Elder A-May',    role: 'MOUNTAIN GUIDE' },
  anula:  { name: 'Lady Anula',     role: 'SINHALESE ENVOY' },
  alaga:  { name: 'Min. Alagakkonara', role: 'LANKA MINISTER' },
  battuta:{ name: 'Ibn Battuta',    role: 'MOROCCAN TRAVELER' },
  arya:   { name: 'King Aryacakravarti', role: 'JAFFNA RULER' },
};

const PORTRAITS = {};

function buildPortraits() {
  const make = (id, fn) => {
    const { c, x } = mkCanvas(32, 32);
    fn(x);
    PORTRAITS[id] = c;
  };

  // Shared human bust helper (Koei 16-bit portrait style)
  function baseBust(x, bg1, bg2, skin, skinSh, coat, coatTrim, hair) {
    px(x, 0, 0, 32, 20, bg1);
    px(x, 0, 20, 32, 12, bg2);
    // Subtle dither sky line
    for (let i = 0; i < 32; i += 2) px(x, i, 19, 1, 1, bg2);
    // Shoulders / coat
    px(x, 5, 23, 22, 9, coat);
    px(x, 7, 22, 18, 10, coat);
    px(x, 12, 22, 8, 10, coatTrim);
    // Neck
    px(x, 13, 19, 6, 4, skinSh);
    px(x, 14, 19, 4, 3, skin);
    // Hair back
    px(x, 9, 8, 14, 12, hair);
    // Face oval
    px(x, 10, 9, 12, 11, skin);
    px(x, 11, 8, 10, 12, skin);
    px(x, 10, 16, 2, 3, skinSh);
    px(x, 20, 16, 2, 3, skinSh);
    px(x, 12, 19, 8, 1, skinSh);
    // Ears
    px(x, 9, 13, 1, 3, skinSh);
    px(x, 22, 13, 1, 3, skinSh);
    // Nose & mouth
    px(x, 15, 14, 2, 2, skinSh);
    px(x, 14, 17, 4, 1, '#7a3e2c');
  }

  // 1. Captain Kandar (Hero — Orang Laut navigator, crimson/gold destar)
  make('kandar', x => {
    baseBust(x, '#1e4e6e', '#143652', '#d49a6a', '#a87044', '#1f3b5c', '#c94332', '#1c1718');
    // Gold sash & buttons
    px(x, 10, 23, 2, 9, '#e8b948');
    px(x, 20, 23, 2, 9, '#e8b948');
    // Eyes (bright determined)
    px(x, 12, 13, 2, 2, '#181414'); px(x, 12, 13, 1, 1, '#fff');
    px(x, 18, 13, 2, 2, '#181414'); px(x, 18, 13, 1, 1, '#fff');
    px(x, 11, 12, 3, 1, '#1c1718'); px(x, 18, 12, 3, 1, '#1c1718');
    // Confident smile
    px(x, 14, 17, 4, 1, '#6e2e20'); px(x, 18, 16, 1, 1, '#6e2e20');
    // Malay destar / headcloth (crimson + gold trim + peak)
    px(x, 9, 5, 14, 5, '#b82d25');
    px(x, 10, 4, 12, 2, '#d94538');
    px(x, 18, 2, 5, 4, '#d94538');
    px(x, 19, 3, 3, 2, '#ffd666');
    px(x, 9, 9, 14, 1, '#e8b948');
    // Wind-blown hair strands
    px(x, 9, 10, 2, 3, '#1c1718'); px(x, 21, 10, 2, 3, '#1c1718');
  });

  // 2. Siti Melur (Quartermaster — teal kebaya, jasmine hairpin)
  make('melur', x => {
    baseBust(x, '#2a4c5e', '#1a3342', '#deb084', '#b88358', '#1e7874', '#f0d88b', '#1b141a');
    // Hair bun (sanggul) & jasmine flower
    px(x, 8, 6, 16, 5, '#1b141a');
    px(x, 20, 5, 5, 5, '#1b141a');
    px(x, 21, 6, 2, 2, '#fff7d6'); // melur jasmine blossom
    px(x, 23, 5, 2, 1, '#ffd666'); // gold pin
    px(x, 8, 10, 2, 8, '#1b141a');
    px(x, 22, 10, 2, 7, '#1b141a');
    // Eyes + subtle blush
    px(x, 12, 13, 2, 2, '#1a1216'); px(x, 12, 13, 1, 1, '#fff');
    px(x, 18, 13, 2, 2, '#1a1216'); px(x, 18, 13, 1, 1, '#fff');
    px(x, 11, 15, 2, 1, '#d98a7c'); px(x, 19, 15, 2, 1, '#d98a7c');
    px(x, 14, 17, 4, 1, '#a8443d');
    // Gold kerongsang brooch
    px(x, 15, 24, 2, 2, '#ffd666');
    px(x, 15, 28, 2, 2, '#ffd666');
  });

  // 3. Bendahara Demang (Royal Regent — royal yellow songket, silver beard)
  make('demang', x => {
    baseBust(x, '#422436', '#2b1524', '#c99467', '#9c6a42', '#d4a12a', '#7a1f24', '#bfc6d4');
    // Royal tanjak headdress (gold + burgundy)
    px(x, 8, 4, 16, 6, '#e6b84c');
    px(x, 11, 2, 10, 3, '#ffd973');
    px(x, 8, 8, 16, 2, '#7a1f24');
    px(x, 15, 5, 2, 2, '#57d6c8'); // emerald jewel
    // Wise eyes & silver brows
    px(x, 11, 12, 3, 1, '#dce2ed'); px(x, 18, 12, 3, 1, '#dce2ed');
    px(x, 12, 13, 2, 2, '#181414'); px(x, 18, 13, 2, 2, '#181414');
    // Silver moustache & pointed beard
    px(x, 12, 16, 8, 2, '#dce2ed');
    px(x, 13, 18, 6, 4, '#bfc6d4');
    px(x, 14, 21, 4, 2, '#dce2ed');
  });

  // 4. Tok Batin (Orang Laut Sea Elder — woven conical hat, shell necklace)
  make('batin', x => {
    baseBust(x, '#18545c', '#0e363d', '#b87d4f', '#8c5932', '#4a3525', '#6e4e34', '#8e96a0');
    // Wide conical woven rattan hat
    px(x, 12, 2, 8, 2, '#d4b26a');
    px(x, 8, 4, 16, 2, '#c29c52');
    px(x, 4, 6, 24, 3, '#a67f3c');
    px(x, 5, 8, 22, 1, '#755422');
    // Eyes & warm smile
    px(x, 12, 13, 2, 2, '#141212'); px(x, 18, 13, 2, 2, '#141212');
    px(x, 13, 17, 6, 1, '#5e2c1c');
    // Shell necklace
    for (let i = 10; i <= 20; i += 2) px(x, i, 23 + (i === 14 || i === 16 ? 1 : 0), 2, 2, '#f5eed6');
  });

  // 5. Captain Wira Merah (Rival Corsair — crimson bandana, eyepatch, scar)
  make('wira', x => {
    baseBust(x, '#4a181c', '#290c10', '#c28a5e', '#94613b', '#261e24', '#b82525', '#171316');
    // Bandana
    px(x, 9, 6, 14, 4, '#c42727');
    px(x, 22, 8, 4, 4, '#991b1b'); // bandana tails
    px(x, 9, 9, 14, 1, '#261e24');
    // Eyepatch over left eye, fierce glare in right
    px(x, 11, 11, 11, 1, '#121014');
    px(x, 11, 12, 4, 3, '#121014');
    px(x, 18, 13, 2, 2, '#121014'); px(x, 19, 13, 1, 1, '#ffcf5c');
    px(x, 17, 12, 4, 1, '#171316');
    // Cheek scar & smirk
    px(x, 19, 15, 2, 3, '#8f332c');
    px(x, 13, 17, 5, 1, '#4a1b16');
    // Gold earring
    px(x, 22, 15, 2, 2, '#ffd666');
  });

  // 6. Wang Dayuan (Yuan Dynasty Chronicler & Explorer)
  make('wang', x => {
    baseBust(x, '#223b4f', '#152736', '#e0b88f', '#b88e65', '#2a596e', '#d6c69c', '#1c1b21');
    // Yuan scholar black cap (futou)
    px(x, 10, 4, 12, 5, '#1e202b');
    px(x, 6, 7, 20, 2, '#1e202b');
    px(x, 14, 5, 4, 2, '#62d1b2'); // jade clasp
    // Calm eyes & wispy goatee
    px(x, 12, 13, 2, 1, '#181418'); px(x, 18, 13, 2, 1, '#181418');
    px(x, 14, 19, 4, 3, '#2b2a33');
    // Scroll in corner
    px(x, 22, 24, 6, 7, '#f2e5bf');
    px(x, 23, 25, 4, 1, '#5e4b2b');
    px(x, 23, 27, 4, 1, '#5e4b2b');
  });

  // 7. Prince Sang Nila Utama (Royal Srivijayan Prince)
  make('prince', x => {
    baseBust(x, '#3d2a5c', '#23163b', '#d9a477', '#ad784e', '#a8222a', '#f2c54b', '#1b141a');
    // Tall Srivijayan golden crown (mahkota)
    px(x, 14, 1, 4, 3, '#ffe785');
    px(x, 11, 3, 10, 3, '#f2c54b');
    px(x, 9, 6, 14, 3, '#d99e26');
    px(x, 15, 6, 2, 2, '#e33b3b'); // ruby
    px(x, 11, 7, 1, 1, '#57e6d5'); px(x, 20, 7, 1, 1, '#57e6d5');
    // Noble gaze
    px(x, 12, 13, 2, 2, '#1a1216'); px(x, 12, 13, 1, 1, '#fff');
    px(x, 18, 13, 2, 2, '#1a1216'); px(x, 18, 13, 1, 1, '#fff');
    px(x, 14, 17, 4, 1, '#7a332b');
    // Gold collar
    px(x, 10, 22, 12, 3, '#ffe073');
  });

  // 8. The Golden Singa (Mythic Lion Spirit of Singapura)
  make('singa', x => {
    px(x, 0, 0, 32, 32, '#132842');
    // Radiant aura rays
    for (let i = 0; i < 32; i += 4) {
      px(x, i, 2, 2, 2, '#4a6ea8');
      px(x, 30 - i, 28, 2, 2, '#4a6ea8');
    }
    // Blazing golden mane
    px(x, 5, 5, 22, 22, '#c96f16');
    px(x, 7, 3, 18, 26, '#e89b24');
    px(x, 3, 8, 26, 16, '#e89b24');
    px(x, 6, 6, 20, 20, '#ffca42');
    // Lion face
    px(x, 9, 9, 14, 14, '#ffe585');
    px(x, 10, 8, 12, 16, '#ffe585');
    // Ears
    px(x, 8, 6, 4, 4, '#f2b830'); px(x, 20, 6, 4, 4, '#f2b830');
    // Glowing emerald eyes
    px(x, 11, 13, 3, 2, '#143828'); px(x, 12, 13, 2, 2, '#42ffaa');
    px(x, 18, 13, 3, 2, '#143828'); px(x, 18, 13, 2, 2, '#42ffaa');
    // Snout & roar
    px(x, 14, 16, 4, 2, '#8a3a14');
    px(x, 12, 19, 8, 3, '#6e1d14');
    px(x, 13, 19, 2, 2, '#fff'); px(x, 17, 19, 2, 2, '#fff');
  });

  // Inspector Xu — Yuan official at Penghu (blue robe, official cap, moustache)
  make('xu', x => {
    baseBust(x, '#28405e', '#172a40', '#d2a070', '#a97448', '#29598a', '#d8c07a', '#191a22');
    px(x, 12, 3, 8, 4, '#1a1b26');
    px(x, 8, 6, 16, 2, '#1a1b26');
    px(x, 14, 5, 4, 1, '#d8b64c');
    px(x, 12, 16, 8, 2, '#2b2a33');
    px(x, 14, 19, 4, 3, '#3a3540');
    px(x, 12, 13, 2, 1, '#141414'); px(x, 18, 13, 2, 1, '#141414');
    px(x, 10, 23, 3, 9, '#e8c451');
    px(x, 19, 23, 3, 9, '#e8c451');
  });
  // Chief Taru — Liuqiu tribal elder (flower wreath, woven cloak, bead necklaces)
  make('taru', x => {
    baseBust(x, '#1e4b3c', '#123528', '#b87c4c', '#8c5832', '#7d4b28', '#c9a052', '#231a18');
    px(x, 8, 6, 16, 3, '#231a18');
    for (let i = 8; i <= 22; i += 3) { px(x, i, 5, 2, 2, i % 2 ? '#f28b9d' : '#ffd86b'); px(x, i, 3, 1, 2, '#5db85c'); }
    px(x, 12, 13, 2, 2, '#141414'); px(x, 18, 13, 2, 2, '#141414');
    px(x, 14, 17, 4, 1, '#f0d9c0');
    for (let i = 10; i <= 20; i += 2) px(x, i, 23, 2, 2, '#f2dcae');
    px(x, 6, 24, 20, 8, '#8b5a34');
    for (let i = 6; i < 26; i += 4) px(x, i, 25, 1, 6, '#c69a58');
  });
  // Master Lin — Quanzhou factor (round scholar cap, grey beard, ledger)
  make('lin', x => {
    baseBust(x, '#3a3547', '#24212f', '#d9a77b', '#ac7d52', '#3c5a72', '#c9b98e', '#c8ccd4');
    px(x, 10, 5, 12, 4, '#262631');
    px(x, 8, 8, 16, 2, '#262631');
    px(x, 14, 3, 4, 3, '#57c4b4');
    px(x, 12, 18, 8, 5, '#c8ccd4');
    px(x, 12, 13, 2, 1, '#141414'); px(x, 18, 13, 2, 1, '#141414');
    px(x, 23, 23, 7, 9, '#f2e5bf');
    px(x, 24, 25, 5, 1, '#6a522f'); px(x, 24, 27, 5, 1, '#6a522f');
  });
  // Elder A-May — Liuqiu northern mountain weaver & guide (indigo woven tunic, coral beads)
  make('amay', x => {
    baseBust(x, '#224c54', '#133238', '#c48a5c', '#99643c', '#2a4d6e', '#e05a47', '#201918');
    px(x, 8, 6, 16, 4, '#201918');
    px(x, 9, 7, 14, 2, '#e05a47');
    px(x, 12, 7, 2, 1, '#ffe07d'); px(x, 18, 7, 2, 1, '#ffe07d');
    px(x, 12, 13, 2, 2, '#141414'); px(x, 18, 13, 2, 2, '#141414');
    px(x, 14, 17, 4, 1, '#8c3c30');
    for (let i = 10; i <= 20; i += 2) px(x, i, 23, 2, 2, i % 4 === 0 ? '#57e6d5' : '#ff8c66');
  });
  // Lady Anula of Sengjiala (Sri Lanka): crimson-gold Kandyan osariya, jasmine braid, sapphire pendant
  make('anula', x => {
    baseBust(x, '#4a2038', '#2c1122', '#b57b50', '#8c5833', '#b8243a', '#f2c84b', '#171116');
    px(x, 8, 6, 16, 4, '#171116');
    px(x, 7, 9, 3, 10, '#171116'); px(x, 22, 9, 3, 10, '#171116');
    px(x, 15, 7, 2, 2, '#ffd76e');        // gold forehead jewel
    px(x, 12, 13, 2, 2, '#141014'); px(x, 12, 13, 1, 1, '#fff');
    px(x, 18, 13, 2, 2, '#141014'); px(x, 18, 13, 1, 1, '#fff');
    px(x, 14, 17, 4, 1, '#8c2c32');
    px(x, 9, 15, 1, 2, '#ffd76e'); px(x, 22, 15, 1, 2, '#ffd76e');
    px(x, 8, 22, 16, 2, '#ffe07d');
    px(x, 15, 24, 2, 2, '#4ba8ff');       // Ceylon blue sapphire pendant
  });
  // Minister Alagakkonara — Royal Court of Gaolangbu (Colombo): white-gold Sinhalese royal wrap & jewel crown
  make('alaga', x => {
    baseBust(x, '#4a3218', '#2c1b0b', '#aa7248', '#80502e', '#e8d8b0', '#d48a24', '#1d1616');
    px(x, 9, 3, 14, 6, '#e8b84c');
    px(x, 12, 1, 8, 3, '#ffe07d');
    px(x, 15, 4, 2, 2, '#4ba8ff');        // blue sapphire crest
    px(x, 12, 13, 2, 2, '#141014'); px(x, 18, 13, 2, 2, '#141014');
    px(x, 11, 16, 10, 2, '#221a1a');
    px(x, 10, 22, 12, 3, '#ffd76e');
  });
  // Ibn Battuta — Famous 14th-century Moroccan traveler (visited Sri Lanka in 1344!)
  make('battuta', x => {
    baseBust(x, '#1b475e', '#102b3b', '#c99366', '#9e6b44', '#1f5282', '#e8c456', '#211c1a');
    px(x, 7, 3, 18, 7, '#f7f3e6');
    px(x, 9, 2, 14, 2, '#ffffff');
    px(x, 8, 8, 16, 1, '#d8c9a8');
    px(x, 12, 13, 2, 2, '#141212'); px(x, 12, 13, 1, 1, '#fff');
    px(x, 18, 13, 2, 2, '#141212'); px(x, 18, 13, 1, 1, '#fff');
    px(x, 11, 17, 10, 4, '#241e1c');
    px(x, 13, 21, 6, 1, '#241e1c');
    px(x, 23, 24, 5, 5, '#ffd76e');
    px(x, 24, 25, 3, 3, '#102b3b');
  });
  // King Aryacakravarti of Jaffna — 14th-century ruler of the Mannar Pearl Fisheries
  make('arya', x => {
    baseBust(x, '#2e1d4a', '#190e2b', '#a86e44', '#7e4e2d', '#7a2038', '#f2c54b', '#171414');
    px(x, 8, 3, 16, 7, '#f2c54b');
    px(x, 11, 1, 10, 3, '#ffe480');
    px(x, 15, 4, 2, 2, '#e63946');        // star ruby gem
    px(x, 11, 12, 3, 1, '#171414'); px(x, 18, 12, 3, 1, '#171414');
    px(x, 12, 13, 2, 2, '#141010'); px(x, 18, 13, 2, 2, '#141010');
    px(x, 11, 17, 10, 3, '#1c1818');
    for (let i = 10; i <= 20; i += 2) px(x, i, 23, 2, 2, '#f5f2e6'); // Mannar pearl necklace
  });
}

function drawPortraitTo(canvasEl, id) {
  if (!canvasEl || !PORTRAITS[id]) return;
  const x = canvasEl.getContext('2d');
  x.imageSmoothingEnabled = false;
  x.clearRect(0, 0, canvasEl.width, canvasEl.height);
  x.drawImage(PORTRAITS[id], 0, 0, canvasEl.width, canvasEl.height);
}

/* ---------- 16-bit Pixel Ship Sprites (top-down, crisp) ---------- */
const SHIP_SPRITES = {};
function buildShipSprites() {
  const mkShip = (id, hullCol, hullDk, deckCol, sailCol, sailTrim, flagCol, big) => {
    const sz = big ? 28 : 22;
    const { c, x } = mkCanvas(sz, sz);
    const mid = sz >> 1;
    // Ship faces RIGHT (+X) so rotation matches atan2 cleanly
    // Hull silhouette
    const len = big ? 22 : 16;
    const wid = big ? 10 : 8;
    const x0 = mid - (len >> 1);
    const y0 = mid - (wid >> 1);
    px(x, x0 + 2, y0, len - 5, wid, hullDk);
    px(x, x0 + 3, y0 + 1, len - 6, wid - 2, hullCol);
    // Pointed prow (+X)
    px(x, x0 + len - 3, y0 + 1, 2, wid - 2, hullDk);
    px(x, x0 + len - 1, mid - 1, 2, 2, '#ffd76e'); // gilded lion bowsprit
    // Stern deck
    px(x, x0 + 1, y0 + 1, 3, wid - 2, deckCol);
    px(x, x0 + 4, y0 + 2, len - 8, wid - 4, deckCol);
    // Fore & Main Malay Tanja Sails (canted square lugsails)
    const drawSail = (sx, sh) => {
      px(x, sx, mid - (sh >> 1), 3, sh, '#3d2714'); // yardarm
      px(x, sx + 1, mid - (sh >> 1) + 1, 4, sh - 2, sailCol);
      px(x, sx + 3, mid - (sh >> 1) + 2, 2, sh - 4, sailTrim);
    };
    if (big) {
      drawSail(mid - 5, 16);
      drawSail(mid + 2, 14);
    } else {
      drawSail(mid - 2, 14);
    }
    // Fluttering stern pennant
    px(x, x0 - 2, mid - 1, 4, 2, flagCol);
    SHIP_SPRITES[id] = c;
  };
  mkShip('lancaran', '#6e4724', '#402610', '#b88c58', '#f5ecd2', '#e0c994', '#e85d38', false);
  mkShip('jong',     '#7c4d24', '#47280f', '#c99b62', '#fff4d4', '#ffd76e', '#e85d38', true);
  mkShip('mendam',   '#8f2b22', '#4d1410', '#d4a652', '#fff8e0', '#ffd24c', '#57e6d5', true);
  mkShip('trader',   '#5c422c', '#362415', '#a6865e', '#e6d2a2', '#c4a86e', '#4ab8c9', false);
  mkShip('pirate',   '#361b22', '#1c0c10', '#69343b', '#b82e2a', '#7a1919', '#ff5e47', false);
  mkShip('boss',     '#2e1218', '#140609', '#7d2a26', '#d42c24', '#ffd04c', '#ffcf33', true);
}

/* ---------- 56x28 Pixel Port Banner Scenes ---------- */
function drawPortBanner(canvasEl, port) {
  const x = canvasEl.getContext('2d');
  x.imageSmoothingEnabled = false;
  const W = canvasEl.width, H = canvasEl.height;
  // Sky gradient bands
  const sky = port.theme === 'cove' ? ['#2e2540', '#593654', '#a85752']
            : port.theme === 'shrine' ? ['#22385e', '#4c6d9c', '#e6b86a']
            : ['#265c8a', '#4a90b8', '#99d1d9'];
  px(x, 0, 0, W, 6, sky[0]);
  px(x, 0, 6, W, 6, sky[1]);
  px(x, 0, 12, W, 6, sky[2]);
  // Sun / Moon
  px(x, 42, 4, 5, 5, port.theme === 'cove' ? '#ffe599' : '#fff6b8');
  // Distant hills / jungle
  px(x, 0, 14, W, 6, '#2f6338');
  px(x, 6, 11, 20, 6, '#3d7d43');
  px(x, 30, 12, 18, 6, '#356e3c');
  // Theme landmark
  if (port.theme === 'capital' || port.theme === 'shrine') {
    // Golden Bukit Larangan terraced pagoda/istana
    px(x, 18, 12, 14, 6, '#9c6e38');
    px(x, 16, 10, 18, 2, '#d94832');
    px(x, 19, 8, 12, 2, '#e8b84c');
    px(x, 23, 5, 4, 3, '#ffd966');
  } else if (port.theme === 'stilt') {
    // Twin Long Ya Men granite fangs + stilt houses
    px(x, 6, 6, 5, 13, '#6e7880'); px(x, 7, 4, 3, 3, '#96a0a8');
    px(x, 44, 7, 5, 12, '#6e7880'); px(x, 45, 5, 3, 3, '#96a0a8');
    for (let i = 16; i <= 32; i += 8) {
      px(x, i, 15, 6, 4, '#7d5432');
      px(x, i - 1, 13, 8, 2, '#c99c52');
      px(x, i + 1, 19, 1, 3, '#4a3019'); px(x, i + 4, 19, 1, 3, '#4a3019');
    }
  } else if (port.theme === 'cove') {
    // Smuggler lantern piers + red sails
    px(x, 12, 13, 8, 5, '#473028');
    px(x, 11, 11, 10, 2, '#8c2824');
    px(x, 24, 10, 5, 7, '#c42e28');
    px(x, 15, 15, 2, 2, '#ffd65c');
  } else if (port.theme === 'station') {
    // Penghu: salt pans, Yuan patrol junk, low sandy isles
    px(x, 2, 18, 52, 4, '#e6d39a');
    for (let i = 4; i < 46; i += 10) {
      px(x, i, 17, 7, 2, '#f7efd4');
      px(x, i + 1, 15, 5, 1, '#fff9e6');
    }
    px(x, 30, 11, 16, 5, '#7d5228');
    px(x, 28, 9, 20, 2, '#c94332');
    px(x, 36, 5, 2, 4, '#ffd76e');
  } else if (port.theme === 'tribal') {
    // Liuqiu: huge forest trees, bamboo rafts, terraced hills
    px(x, 2, 13, 52, 5, '#2c6b3a');
    for (const tx of [10, 30, 47]) {
      px(x, tx, 7, 3, 11, '#6e4722');
      px(x, tx - 6, 5, 15, 3, '#3f9143');
      px(x, tx - 4, 3, 11, 2, '#67bb57');
    }
    px(x, 17, 20, 14, 2, '#b48849'); // bamboo raft
    px(x, 20, 21, 8, 1, '#6e4722');
  } else if (port.theme === 'lanka') {
    // Sengjiala (Sri Lanka): white Buddhist dagoba stupa with golden spire, palms & cinnamon port
    px(x, 0, 12, W, 6, '#2f6e3a');
    px(x, 12, 14, 14, 4, '#ede6d0');      // dagoba base
    px(x, 14, 10, 10, 4, '#f7f2e4');      // white dome
    px(x, 16, 8, 6, 2, '#ffffff');
    px(x, 18, 4, 2, 4, '#ffd76e');        // golden spire
    px(x, 34, 10, 8, 8, '#f5ecd2');       // outrigger sail
    px(x, 33, 17, 10, 2, '#5e3a1c');
    px(x, 4, 11, 2, 7, '#754e28'); px(x, 1, 9, 8, 2, '#499c46');
  } else {
    // Palm trees & wooden jetty
    for (const tx of [12, 26, 38]) {
      px(x, tx, 11, 2, 7, '#754e28');
      px(x, tx - 3, 9, 8, 2, '#499c46');
      px(x, tx - 2, 8, 6, 1, '#6cc45c');
    }
  }
  // Beach & quay
  px(x, 0, 18, W, 3, '#e0c684');
  // Sparkling sea foreground
  px(x, 0, 21, W, 7, '#185478');
  px(x, 0, 21, W, 2, '#2d829e');
  for (let i = 3; i < W; i += 7) px(x, i, 24 + (i % 2), 3, 1, '#79cfe0');
}

/* ---------- 16-bit Chiptune WebAudio Synth ---------- */
let audioCtx = null;
let soundEnabled = true;
function sfx(type) {
  if (!soundEnabled) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    const tone = (freq, dur, wave, vol, delay = 0) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = wave;
      o.frequency.setValueAtTime(freq, now + delay);
      g.gain.setValueAtTime(vol, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      o.connect(g).connect(audioCtx.destination);
      o.start(now + delay);
      o.stop(now + delay + dur + 0.02);
    };
    if (type === 'coin') {
      tone(988, 0.08, 'square', 0.07, 0);
      tone(1319, 0.16, 'square', 0.07, 0.07);
    } else if (type === 'cannon') {
      const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.24, audioCtx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.5);
      const src = audioCtx.createBufferSource(); src.buffer = buf;
      const flt = audioCtx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 520;
      const g = audioCtx.createGain(); g.gain.value = 0.28;
      src.connect(flt).connect(g).connect(audioCtx.destination);
      src.start(now);
    } else if (type === 'hit') {
      tone(150, 0.16, 'sawtooth', 0.12, 0);
      tone(90, 0.18, 'square', 0.09, 0.05);
    } else if (type === 'blip') {
      tone(520, 0.04, 'triangle', 0.05, 0);
    } else if (type === 'fanfare') {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'square', 0.07, i * 0.1));
    } else if (type === 'dock') {
      tone(440, 0.1, 'triangle', 0.08, 0);
      tone(554, 0.12, 'triangle', 0.08, 0.08);
      tone(659, 0.2, 'triangle', 0.08, 0.16);
    }
  } catch (_) {}
}

buildPortraits();
buildShipSprites();

/* ---------- Background Music Controller (bundled track, looped by the <audio> element) ---------- */
let bgmEnabled = true;
const bgmAudio = $('#bgm');

// Browsers reject play() until the first tap or key press; onFirstUserGesture retries then.
function playBgm() {
  bgmAudio.play().catch(() => {});
}

function initBgm() {
  if (bgmEnabled) playBgm();
}

function updateBgmUI() {
  const hudBtn = $('#bgmBtn');
  if (hudBtn) {
    hudBtn.textContent = bgmEnabled ? '♫' : '✕♫';
    hudBtn.title = `Toggle Music (B) — Currently ${bgmEnabled ? 'ON' : 'MUTED'}`;
    hudBtn.classList.toggle('btn-gold', bgmEnabled);
    hudBtn.setAttribute('aria-pressed', bgmEnabled ? 'true' : 'false');
  }
  const titleBtn = $('#titleBgmBtn');
  if (titleBtn) {
    titleBtn.textContent = bgmEnabled ? '♫ MUSIC: ON' : '♫ MUSIC: OFF';
    titleBtn.classList.toggle('btn-gold', bgmEnabled);
    titleBtn.setAttribute('aria-pressed', bgmEnabled ? 'true' : 'false');
  }
  const pauseBtn = $('#pauseBgmBtn');
  if (pauseBtn) {
    pauseBtn.textContent = bgmEnabled ? '♫ MUSIC: ON' : '♫ MUSIC: OFF';
    pauseBtn.classList.toggle('btn-gold', bgmEnabled);
    pauseBtn.setAttribute('aria-pressed', bgmEnabled ? 'true' : 'false');
  }
}

function setBgm(enable, notify = true) {
  bgmEnabled = enable;
  updateBgmUI();
  if (bgmEnabled) playBgm();
  else bgmAudio.pause();
  if (notify) toast(bgmEnabled ? 'BACKGROUND MUSIC: ON' : 'BACKGROUND MUSIC: MUTED');
}

function toggleBgm() {
  setBgm(!bgmEnabled);
}

// User-gesture unlock for browsers requiring a click to start audio. A touch only counts as a
// gesture on pointerup/click, so keep trying until play() succeeds.
let userUnlockedAudio = false;
function onFirstUserGesture() {
  if (userUnlockedAudio || !bgmEnabled) return;
  bgmAudio.play().then(() => { userUnlockedAudio = true; }, () => {});
}
for (const type of ['pointerdown', 'pointerup', 'click', 'keydown']) {
  window.addEventListener(type, onFirstUserGesture, { passive: true });
}

/* ═══════════════════ MODULE 2: 16-BIT DUAL-MAP WORLD ENGINE & ECONOMY ═══════════════════ */
const TS = 16;
const TW = 160, TH = 112;
const WORLD_W = TW * TS, WORLD_H = TH * TS;

// Terrain codes: 0=deep, 1=mid, 2=shallow, 3=sand, 4=grass, 5=jungle, 6=hill, 7=rock
let currentRegionId = 'temasek';
let grid = new Uint8Array(TW * TH);
const gAt = (tx, ty) => (tx < 0 || ty < 0 || tx >= TW || ty >= TH) ? 0 : grid[ty * TW + tx];
const gSet = (tx, ty, v) => { if (tx >= 0 && ty >= 0 && tx < TW && ty < TH) grid[ty * TW + tx] = v; };

function isWaterTile(tx, ty) {
  if (tx < 1 || ty < 1 || tx >= TW - 1 || ty >= TH - 1) return false;
  return gAt(tx, ty) <= 2;
}

function isWaterXY(x, y, pad = 6) {
  return (
    isWaterTile((x - pad) / TS | 0, (y - pad) / TS | 0) &&
    isWaterTile((x + pad) / TS | 0, (y - pad) / TS | 0) &&
    isWaterTile((x - pad) / TS | 0, (y + pad) / TS | 0) &&
    isWaterTile((x + pad) / TS | 0, (y + pad) / TS | 0)
  );
}

// Find coastal shore tile + guaranteed open-water anchor tile along a ray from an island center
function placePortOnCoast(islands, islId, angleDeg) {
  const isl = islands.find(i => i.id === islId);
  const rad = angleDeg * Math.PI / 180;
  let lastLand = { tx: isl.cx | 0, ty: isl.cy | 0 };
  for (let r = 1; r < 55; r += 0.5) {
    const tx = Math.round(isl.cx + Math.cos(rad) * r);
    const ty = Math.round(isl.cy + Math.sin(rad) * r);
    if (gAt(tx, ty) >= 3 && gAt(tx, ty) !== 7) {
      lastLand = { tx, ty };
    } else if (gAt(tx, ty) <= 2) {
      let anchor = null, depart = null;
      for (let k = 1.5; k <= 8; k += 0.5) {
        const ax = (tx + Math.cos(rad) * k) * TS + TS / 2;
        const ay = (ty + Math.sin(rad) * k) * TS + TS / 2;
        if (isWaterXY(ax, ay, 9)) {
          if (!anchor) anchor = { x: ax, y: ay };
          else if (!depart && dist(ax, ay, anchor.x, anchor.y) >= 24) {
            depart = { x: ax, y: ay };
            break;
          }
        }
      }
      if (anchor) {
        return {
          shoreTx: lastLand.tx, shoreTy: lastLand.ty,
          x: anchor.x, y: anchor.y,
          leaveX: (depart || anchor).x, leaveY: (depart || anchor).y,
          seaAngle: rad,
        };
      }
    }
  }
  return { shoreTx: isl.cx, shoreTy: isl.cy, x: 1200, y: 1200, leaveX: 1200, leaveY: 1240, seaAngle: Math.PI / 2 };
}

/* ---------- Regional & Specialty Trade Goods ---------- */
const GOODS = [
  // Temasek / Strait of Melaka goods
  { id: 'rice',       name: 'Fragrant Rice',        base: 8,   icon: '🌾', origin: 'shared'  },
  { id: 'rattan',     name: 'Kallang Rattan',       base: 14,  icon: '🎋', origin: 'temasek' },
  { id: 'lakawood',   name: 'Lakawood Incense',     base: 22,  icon: '🪵', origin: 'temasek' },
  { id: 'tin',        name: 'Straits Tin',          base: 28,  icon: '⛏', origin: 'temasek' },
  { id: 'nutmeg',     name: 'Moluccan Nutmeg',      base: 42,  icon: '🌰', origin: 'temasek' },
  { id: 'porcelain',  name: 'Yuan Porcelain',       base: 56,  icon: '🏺', origin: 'shared'  },
  { id: 'silk',       name: 'Quanzhou Silk',        base: 74,  icon: '🧣', origin: 'shared'  },
  { id: 'pearls',     name: 'Black Pearls',         base: 95,  icon: '🦪', origin: 'temasek' },
  // Taiwan Strait (Penghu & Liuqiu) exclusives
  { id: 'salt',       name: 'Penghu Sea Salt',      base: 20,  icon: '🧂', origin: 'taiwan'  },
  { id: 'sulfur',     name: 'Liuqiu Sulfur',        base: 34,  icon: '🟡', origin: 'taiwan'  },
  { id: 'hides',      name: 'Deer & Leopard Hides', base: 48,  icon: '🦌', origin: 'taiwan'  },
  { id: 'beeswax',    name: 'Mountain Beeswax',     base: 40,  icon: '🕯', origin: 'taiwan'  },
  { id: 'agate',      name: 'Liuqiu Agate',         base: 66,  icon: '🔮', origin: 'taiwan'  },
  { id: 'golddust',   name: 'Placer Gold Dust',     base: 120, icon: '✨', origin: 'taiwan'  },
  // Sengjiala (14th-Century Sri Lanka) exclusives
  { id: 'cinnamon',   name: 'Ceylon Cinnamon',      base: 34,  icon: '🪵', origin: 'lanka'   },
  { id: 'cardamom',   name: 'Hill Cardamom',        base: 48,  icon: '🌿', origin: 'lanka'   },
  { id: 'ivory',      name: 'Carved Ivory',         base: 76,  icon: '🐘', origin: 'lanka'   },
  { id: 'sapphire',   name: 'Blue Sapphires',       base: 115, icon: '💎', origin: 'lanka'   },
  { id: 'ruby',       name: 'Star Rubies',          base: 145, icon: '♦',  origin: 'lanka'   },
];

const SHIP_CLASSES = [
  { id: 'lancaran', name: 'Sri Temasek (Lancaran)', maxHull: 100, cargo: 28, speed: 128, turn: 2.8, guns: 1, dmg: 14, cost: 0,
    desc: 'A nimble Malay outrigger-lancaran. Quick in coastal currents with light swivel-guns.' },
  { id: 'jong',     name: 'Nusantara Jong',         maxHull: 170, cargo: 52, speed: 142, turn: 2.5, guns: 2, dmg: 22, cost: 650,
    desc: 'A twin-masted Malay jong built for rich spice runs and dual broadside volleys.' },
  { id: 'mendam',   name: 'Royal Mendam Berahi',    maxHull: 260, cargo: 80, speed: 158, turn: 2.7, guns: 3, dmg: 30, cost: 1650,
    desc: 'A legendary royal galley-jong with gilded lion figurehead and triple bronze lela cannons.' },
];

/* ---------- TWO SEPARATE SEA CHARTS: MAP 1 (TEMASEK) & MAP 2 (TAIWAN STRAIT) ---------- */
const REGION_DEFS = {
  temasek: {
    id: 'temasek', name: 'Strait of Temasek', seed: 134901,
    islands: [
      { id: 'temasek',  cx: 80,  cy: 48, rx: 35, ry: 20, ph: [0.5, 1.9, 4.1], rough: 0.16 },
      { id: 'belakang', cx: 68,  cy: 80, rx: 11, ry: 5.5, ph: [1.4, 3.2, 5.0], rough: 0.22 },
      { id: 'rhu',      cx: 112, cy: 72, rx: 8,  ry: 4.5, ph: [2.2, 4.0, 1.2], rough: 0.24 },
      { id: 'tekong',   cx: 129, cy: 34, rx: 11, ry: 7.5, ph: [0.3, 4.9, 2.5], rough: 0.19 },
      { id: 'ubin',     cx: 108, cy: 21, rx: 8,  ry: 4.0, ph: [1.8, 0.9, 3.7], rough: 0.22 },
      { id: 'sisters',  cx: 42,  cy: 74, rx: 6,  ry: 4.2, ph: [2.9, 1.3, 4.6], rough: 0.26 },
      { id: 'puteh',    cx: 145, cy: 86, rx: 4,  ry: 3.2, ph: [0.8, 2.7, 5.4], rough: 0.20 },
    ],
    carve() {
      for (let y = 62; y <= 70; y++) { gSet(77, y, 2); gSet(78, y, 2); }
      for (let y = 58; y <= 68; y++) { gSet(93, y, 2); gSet(94, y, 2); }
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          if (dx * dx / 16 + dy * dy / 9 <= 1) gSet(75 + dx, 55 + dy, 6);
        }
      }
      gSet(55, 68, 7); gSet(56, 68, 7); gSet(55, 69, 7);
      gSet(57, 75, 7); gSet(58, 75, 7); gSet(57, 76, 7);
    },
    decorate(c, drawMapText) {
      const sx = 75 * TS, sy = 54 * TS;
      px(c, sx - 10, sy + 12, 36, 6, '#3b2b18');
      px(c, sx - 8, sy + 4, 32, 10, '#c49435');
      px(c, sx - 12, sy + 1, 40, 4, '#b82e24');
      px(c, sx - 6, sy - 4, 28, 5, '#e8b84c');
      px(c, sx - 8, sy - 7, 32, 3, '#b82e24');
      px(c, sx + 4, sy - 14, 8, 7, '#ffd966');
      px(c, sx + 7, sy - 18, 2, 4, '#fff7cc');
      drawMapText('TEMASEK (SINGAPURA)', 80 * TS, 42 * TS, '#ffe9a8', 15);
      drawMapText('BUKIT LARANGAN', 75 * TS, 52 * TS, '#ffd76e', 10);
      drawMapText('LONG YA MEN', 56 * TS, 66 * TS, '#9ce8f5', 10);
      drawMapText('PULAU BELAKANG MATI', 68 * TS, 80 * TS, '#f0e2b6', 10);
      drawMapText('PULAU TEKONG', 129 * TS, 34 * TS, '#f0e2b6', 10);
      drawMapText('PULAU UBIN', 108 * TS, 21 * TS, '#e0d6b4', 9);
      drawMapText('SELAT MELAKA', 24 * TS, 54 * TS, 'rgba(156,224,232,.55)', 13);
      drawMapText('LAUT SELATAN', 82 * TS, 102 * TS, 'rgba(156,224,232,.55)', 13);
    },
    landmarks: {
      whirlpool: { x: Math.round(56.5 * TS), y: Math.round(72 * TS) },
      waterfall: { x: Math.round(71.5 * TS), y: Math.round(63.5 * TS), height: 42 },
    },
    ports: [
      {
        id: 'harbour', name: 'Temasek Harbour', sub: 'Danmaxi — Royal Quay of the Sea Town',
        isl: 'temasek', angle: 98, theme: 'capital', hasShipyard: true,
        stock: ['rice', 'lakawood', 'porcelain', 'silk'],
        desc: 'Jongs from Quanzhou, prahus from Java, and Orang Laut sampans crowd the mouth of the Singapore River.',
        prices: { rice: 0.72, rattan: 0.96, lakawood: 0.85, tin: 1.18, nutmeg: 1.32, porcelain: 0.76, silk: 0.78, pearls: 1.30 },
        rumor: 'Wang Dayuan writes: "Porcelain and Silk arrive cheap at Temasek Harbour — carry them to Pulau Tekong or Belakang Mati for a fortune!"',
      },
      {
        id: 'larangan', name: 'Bukit Larangan', sub: 'Banzu — Foot of the Forbidden Hill',
        isl: 'temasek', angle: 124, theme: 'shrine', hasShipyard: false,
        stock: ['lakawood', 'rice', 'rattan'],
        desc: 'Stone steps wind past the sacred spring Pancur Larangan up to the golden royal istana and ancient burial shrine.',
        prices: { rice: 1.12, rattan: 0.86, lakawood: 0.68, tin: 1.08, nutmeg: 1.15, porcelain: 1.28, silk: 1.34, pearls: 1.44 },
        rumor: 'The shrine keepers say a radiant Golden Lion sleeps beneath Bukit Larangan — waiting for three sea-relics to awaken Singapura.',
      },
      {
        id: 'kallang', name: 'Kallang Market', sub: 'River Village of the Orang Kallang',
        isl: 'temasek', angle: 64, theme: 'village', hasShipyard: false,
        stock: ['rattan', 'rice', 'lakawood'],
        desc: 'Drums echo over the Kallang estuary. Bamboo weavers pile fragrant rattan and dried fish along wooden jetties.',
        prices: { rice: 0.84, rattan: 0.60, lakawood: 0.78, tin: 0.98, nutmeg: 1.24, porcelain: 1.30, silk: 1.38, pearls: 1.14 },
        rumor: 'Weavers laugh: "Buy our Kallang Rattan here for pennies — the shipwrights on Pulau Tekong and Belakang Mati pay double!"',
      },
      {
        id: 'batuberlayar', name: 'Batu Berlayar', sub: 'Long Ya Men — Orang Laut Stilt Village',
        isl: 'temasek', angle: 158, theme: 'stilt', hasShipyard: false,
        stock: ['pearls', 'nutmeg', 'rattan'],
        desc: 'Stilt-houses cling beside the twin granite fangs of Dragon’s Tooth Gate. The Orang Laut know every secret tide of the strait.',
        prices: { rice: 1.26, rattan: 0.82, lakawood: 1.12, tin: 1.26, nutmeg: 0.78, porcelain: 1.32, silk: 1.42, pearls: 0.76 },
        rumor: 'Tok Batin warns: "Captain Wira Merah’s red flagship Naga Merah prowls the southern channel near Tanjong Rhu."',
      },
      {
        id: 'rhu', name: 'Tanjong Rhu Cove', sub: 'Smugglers’ Mangrove Anchorage',
        isl: 'rhu', angle: 25, theme: 'cove', hasShipyard: true,
        stock: ['nutmeg', 'tin', 'silk'],
        desc: 'Lanterns flicker under tangled mangrove roots where corsairs unload stolen spice chests and bronze swivel-guns.',
        prices: { rice: 1.38, rattan: 1.18, lakawood: 1.15, tin: 0.66, nutmeg: 0.64, porcelain: 0.88, silk: 0.76, pearls: 0.96 },
        rumor: 'A scarred lookout whispers: "Moluccan Nutmeg and Straits Tin are dirt-cheap here — just watch Wira Merah’s crimson sails!"',
      },
      {
        id: 'belakang', name: 'Pulau Belakang Mati', sub: 'Isle of the Deep Pearl Divers',
        isl: 'belakang', angle: 105, theme: 'village', hasShipyard: true,
        stock: ['pearls', 'tin', 'rice'],
        desc: 'Emerald coves hide deep oyster reefs where divers brave sea-spirits to harvest lustrous black pearls.',
        prices: { rice: 1.28, rattan: 1.36, lakawood: 1.22, tin: 0.90, nutmeg: 1.08, porcelain: 1.40, silk: 1.24, pearls: 0.62 },
        rumor: 'Divers boast: "Our Black Pearls fetch royal ransom at Bukit Larangan and Temasek Harbour! Look east for the Singing Coral Arch."',
      },
      {
        id: 'tekong', name: 'Pulau Tekong Outpost', sub: 'Eastern Strait Frontier Quay',
        isl: 'tekong', angle: 65, theme: 'village', hasShipyard: true,
        stock: ['tin', 'nutmeg', 'lakawood'],
        desc: 'A bustling eastern frontier jetty where northern tin barges meet spice runners from the Riau archipelago.',
        prices: { rice: 1.22, rattan: 1.34, lakawood: 1.28, tin: 0.62, nutmeg: 0.74, porcelain: 1.44, silk: 1.40, pearls: 1.16 },
        rumor: 'Frontier traders say: "Bring Porcelain or Silk from Temasek Harbour! And sail far southeast to glimpse the star-stone of Batu Puteh."',
      },
    ],
    discoveries: [
      { id: 'longyamen', name: 'Long Ya Men (Dragon’s Tooth Gate)', tx: 56, ty: 72, fame: 35, gold: 80,
        desc: 'Two towering granite fangs frame the western sea-gate — Wang Dayuan recorded ships threading this perilous passage since 1349.' },
      { id: 'pancur',    name: 'Pancur Larangan (Forbidden Spring)', tx: 71, ty: 65, fame: 30, gold: 60,
        desc: 'Crystal water cascades from the western flank of Bukit Larangan, said to be the royal bath of Temasek’s ancient queens.' },
      { id: 'wreck',     name: 'Sunken Quanzhou Treasure Junk', tx: 46, ty: 90, fame: 45, gold: 160,
        desc: 'Beneath turquoise shoals lies a Yuan merchant hull gleaming with blue-and-white porcelain shards and gold coins!' },
      { id: 'coral',     name: 'The Singing Coral Arch', tx: 90, ty: 88, fame: 40, gold: 100,
        desc: 'A luminous reef arch where monsoon currents hum like a gamelan orchestra — the Orang Laut say the Sea-Lion’s breath plays it.' },
      { id: 'batuputeh', name: 'Batu Puteh Star-Stone', tx: 141, ty: 92, fame: 50, gold: 140,
        desc: 'A pale granite outcrop at the eastern mouth of the Strait, etched with ancient compass runes guiding navigators across the South China Sea.' },
    ],
  },

  taiwan: {
    id: 'taiwan', name: 'Taiwan Strait (Penghu & Liuqiu)', seed: 134902,
    islands: [
      // Penghu Archipelago (Pescadores) on the WEST side of the Taiwan Strait
      { id: 'penghu',   cx: 38,  cy: 58, rx: 11, ry: 8,  ph: [1.1, 3.8, 0.6], rough: 0.28 },
      { id: 'penghu_n', cx: 34,  cy: 39, rx: 7,  ry: 5,  ph: [2.6, 0.4, 4.2], rough: 0.26 },
      { id: 'penghu_s', cx: 43,  cy: 75, rx: 6,  ry: 4.5, ph: [0.9, 4.4, 2.1], rough: 0.28 },
      // Liuqiu (14th-Century Taiwan) — dramatic towering north-south mountain island on the EAST!
      { id: 'liuqiu',   cx: 118, cy: 56, rx: 22, ry: 40, ph: [0.4, 3.2, 5.1], rough: 0.16 },
      // Southern Pisheye / Xiaoliuqiu & Lanyu islets
      { id: 'pisheye',  cx: 93,  cy: 95, rx: 7,  ry: 4.8, ph: [1.9, 4.7, 2.3], rough: 0.26 },
      { id: 'lanyu',    cx: 146, cy: 90, rx: 6,  ry: 4.5, ph: [3.0, 1.2, 5.8], rough: 0.24 },
    ],
    carve() {
      // Towering mountain spine down central-east Liuqiu (Mount Dazhi, Futou Shan, Cuilu!)
      for (let y = 24; y <= 84; y++) {
        const cx = 121 + Math.round(Math.sin(y * 0.12) * 3);
        for (let dx = -5; dx <= 5; dx++) {
          if (gAt(cx + dx, y) >= 4) gSet(cx + dx, y, 6);
        }
      }
      // Jagged basalt reef stacks near Futou Shan & Penghu channel
      gSet(100, 32, 7); gSet(101, 32, 7);
      gSet(55, 62, 7); gSet(55, 63, 7);
    },
    decorate(c, drawMapText) {
      // Penghu salt pans glittering white on the low west shore
      for (let i = 0; i < 4; i++) {
        px(c, (34 + i * 2) * TS, 56 * TS, 12, 8, '#f5ecd2');
        px(c, (34 + i * 2) * TS + 2, 56 * TS + 2, 8, 4, '#fffdf0');
      }
      // Yuan Patrol Watchtower at Penghu
      const px0 = 40 * TS, py0 = 55 * TS;
      px(c, px0, py0, 14, 10, '#8c5d30');
      px(c, px0 - 2, py0 - 3, 18, 4, '#b82e24');
      px(c, px0 + 4, py0 - 7, 6, 4, '#ffd76e');
      // Snow/mist-capped peak highlights on Mount Dazhi & Futou Shan
      px(c, 118 * TS, 28 * TS, 18, 8, '#cfd9d4');
      px(c, 122 * TS, 46 * TS, 14, 6, '#cfd9d4');

      drawMapText('PENGHU', 38 * TS, 50 * TS, '#ffe9a8', 13);
      drawMapText('(PESCADORES)', 38 * TS, 53 * TS, '#d8e3f5', 8);
      drawMapText('LIUQIU (TAIWAN)', 118 * TS, 57 * TS, '#ffe9a8', 14);
      drawMapText('MOUNT DAZHI', 120 * TS, 26 * TS, '#ffd76e', 10);
      drawMapText('FUTOU SHAN', 123 * TS, 44 * TS, '#f0e2b6', 9);
      drawMapText('PISHEYE', 93 * TS, 95 * TS, '#f0e2b6', 9);
      drawMapText('BLACK DITCH', 75 * TS, 40 * TS, 'rgba(156,224,232,.6)', 11);
      drawMapText('(HEISHUI GOU)', 75 * TS, 44 * TS, 'rgba(156,224,232,.48)', 9);
      drawMapText('TAIWAN STRAIT', 73 * TS, 98 * TS, 'rgba(156,224,232,.52)', 12);
    },
    landmarks: {
      whirlpool: { x: Math.round(74 * TS), y: Math.round(58 * TS) },
      waterfall: { x: Math.round(103 * TS), y: Math.round(28 * TS), height: 42 },
    },
    ports: [
      {
        id: 'penghu', name: 'Penghu Inspectorate', sub: 'Pescadores — Yuan Patrol Station (Est. 1281)',
        isl: 'penghu', angle: 15, theme: 'station', hasShipyard: true,
        stock: ['salt', 'porcelain', 'silk', 'rice'],
        desc: 'Salt pans glitter on low coral isles under Tong’an County’s patrol banner — the Yuan dynasty’s last outpost facing the eastern sea.',
        prices: { rice: 0.95, porcelain: 0.72, silk: 0.80, salt: 0.55, sulfur: 1.36, hides: 1.30, beeswax: 1.24, agate: 1.28, golddust: 1.28 },
        rumor: 'Inspector Xu says: "From our salt pans you can see Mount Dazhi across the Black Ditch. Bring Yuan Porcelain east — the chiefs of Liuqiu prize fine bowls!"',
      },
      {
        id: 'liuqiu', name: 'Liuqiu West Coast', sub: 'Taiwan — Bamboo-Raft Landing of Chief Taru',
        isl: 'liuqiu', angle: 195, theme: 'tribal', hasShipyard: false,
        stock: ['hides', 'beeswax', 'agate'],
        desc: 'Bamboo rafts ride the surf beneath towering coastal forests. Austronesian chiefs greet peaceful traders with deer hides, beeswax and sulfur.',
        prices: { porcelain: 1.58, silk: 1.48, salt: 1.38, sulfur: 0.62, hides: 0.56, beeswax: 0.62, agate: 0.66, golddust: 0.74 },
        rumor: 'Chief Taru’s kin say: "We boil seawater for salt and brew sweet sugarcane wine. Bring porcelain and glass beads — never swords."',
      },
      {
        id: 'dazhicove', name: 'Mount Dazhi Cove', sub: 'Northern Liuqiu — Sulfur & Gold-Sand Bay',
        isl: 'liuqiu', angle: 235, theme: 'tribal', hasShipyard: false,
        stock: ['sulfur', 'golddust', 'beeswax'],
        desc: 'Steam rises from mountain vents above a lush bay where Elder A-May guides travelers along streams sparkling with placer gold.',
        prices: { porcelain: 1.52, silk: 1.44, salt: 1.30, sulfur: 0.48, hides: 0.72, beeswax: 0.56, agate: 0.68, golddust: 0.58 },
        rumor: 'Elder A-May says: "Climb the mist of Mount Dazhi at dawn and you can see Penghu’s islets gleaming across the Black Ditch!"',
      },
      {
        id: 'pisheye', name: 'Pisheye Reef Cove', sub: 'Southern Shoal — Wild Raider Anchorage',
        isl: 'pisheye', angle: 225, theme: 'cove', hasShipyard: true,
        stock: ['agate', 'hides', 'sulfur'],
        desc: 'Jagged coral shoals hide a wild southern landing recorded by Wang Dayuan as Pisheye — where swift raiders ambush passing junks.',
        prices: { porcelain: 1.15, silk: 1.08, salt: 1.24, sulfur: 0.76, hides: 0.80, beeswax: 0.84, agate: 0.58, golddust: 0.70 },
        rumor: 'Lookouts whisper: "Captain Hei Lang’s black-sailed raider captured a foreign noblewoman from the Western Ocean — she’s held in his brig or right here in the cove!"',
      },
    ],
    discoveries: [
      { id: 'dazhishan',  name: 'Mount Dazhi (Great Ridge)', tx: 96, ty: 24, fame: 60, gold: 180,
        desc: 'The high, precipitous peak Wang Dayuan saw looming from Penghu — from its slopes the entire west coast of Liuqiu unfolds.' },
      { id: 'futou',      name: 'Futou Shan (Axe-Head Peak)', tx: 92, ty: 44, fame: 55, gold: 150,
        desc: 'A sheer coastal peak named for its axe-like crown in the Daoyi Zhilüe — every bamboo raft navigates by its silhouette.' },
      { id: 'heishui',    name: 'The Black Ditch (Heishui Gou)', tx: 74, ty: 58, fame: 60, gold: 170,
        desc: 'A treacherous deep-indigo ocean trench splitting Penghu from Liuqiu, feared by Fujian sailors for its roaring northward current.' },
      { id: 'liuqiujade', name: 'Liuqiu Greenstone Shoal', tx: 85, ty: 78, fame: 65, gold: 220,
        desc: 'A submerged reef glittering with Taiwanese nephrite jade pebbles — traded by Austronesian mariners across the entire South China Sea.' },
      { id: 'lanyucove',  name: 'Hidden Cove of Lanyu (Orchid Isle)', tx: 146, ty: 98, fame: 70, gold: 120, hidden: true,
        desc: 'Tucked behind the misty volcanic cliffs of Lanyu lies a wrecked Sinhalese spice-ship from Sengjiala — and a stranded Sri Lankan noblewoman signaling with a silk lantern!' },
    ],
  },

  lanka: {
    id: 'lanka', name: 'Sengjiala (14th-Century Sri Lanka)', seed: 134403,
    islands: [
      // Iconic teardrop island of Sengjiala (Ceylon / Sri Lanka) in the center-east
      { id: 'lanka_n',  cx: 82,  cy: 24, rx: 14, ry: 11, ph: [0.6, 2.2, 4.1], rough: 0.22 }, // Jaffna Peninsula
      { id: 'lanka_m',  cx: 86,  cy: 56, rx: 32, ry: 34, ph: [1.4, 3.3, 0.8], rough: 0.15 }, // Central Ceylon & Highlands
      { id: 'lanka_s',  cx: 88,  cy: 84, rx: 22, ry: 13, ph: [2.5, 4.4, 1.7], rough: 0.17 }, // Galle & Dondra South Coast
      // Mannar Pearl Reefs & Adam's Bridge shoals to the northwest
      { id: 'mannar',   cx: 54,  cy: 26, rx: 10, ry: 4.5, ph: [1.1, 3.9, 5.2], rough: 0.28 },
      // Small outer coral islet off the west monsoon lane
      { id: 'westisle', cx: 30,  cy: 64, rx: 6,  ry: 5.0, ph: [2.8, 0.9, 4.5], rough: 0.25 },
    ],
    carve() {
      // Towering Central Highlands & Sri Pada (Adam's Peak)
      for (let dy = -11; dy <= 11; dy++) {
        for (let dx = -10; dx <= 10; dx++) {
          if (dx * dx / 100 + dy * dy / 121 <= 1 && gAt(86 + dx, 63 + dy) >= 4) {
            gSet(86 + dx, 63 + dy, 6);
          }
        }
      }
      // Deep natural harbour notch at Trincomalee (Gokanna) on the northeast coast
      for (let x = 104; x <= 118; x++) { gSet(x, 42, 2); gSet(x, 43, 2); }
      // Coral reefs framing Mannar Pearl Banks
      gSet(62, 32, 7); gSet(63, 32, 7);
    },
    decorate(c, drawMapText) {
      // White Buddhist Dagoba Stupas at Colombo (Gaolangbu) & Central Shrine
      const drawDagoba = (tx, ty) => {
        const sx = tx * TS, sy = ty * TS;
        px(c, sx - 6, sy + 6, 18, 4, '#8a7a5c');
        px(c, sx - 4, sy, 14, 6, '#f2ecdc');
        px(c, sx - 2, sy - 4, 10, 4, '#ffffff');
        px(c, sx + 2, sy - 10, 2, 6, '#ffd76e');
      };
      drawDagoba(62, 64);
      drawDagoba(86, 52);
      // Sri Pada (Adam's Peak) sacred golden summit glow
      const ax = 86 * TS, ay = 64 * TS;
      px(c, ax - 10, ay + 4, 24, 8, '#667538');
      px(c, ax - 6, ay - 2, 16, 6, '#cfd9d4');
      px(c, ax - 1, ay - 6, 6, 4, '#ffe07d');
      // Koneswaram Golden Cliff Temple overlooking Trincomalee Bay
      px(c, 114 * TS, 39 * TS, 12, 8, '#c9882c');
      px(c, 116 * TS, 35 * TS, 8, 4, '#ffd76e');

      drawMapText('SENGJIALA', 86 * TS, 47 * TS, '#ffe9a8', 15);
      drawMapText('(SRI LANKA · LION ISLAND)', 86 * TS, 50.5 * TS, '#ffd76e', 8);
      drawMapText('SRI PADA (ADAM’S PEAK)', 86 * TS, 62 * TS, '#fff5b8', 9);
      drawMapText('JAFFNA', 82 * TS, 22 * TS, '#f0e2b6', 10);
      drawMapText('MANNAR PEARLS', 54 * TS, 20 * TS, '#9ce8f5', 9);
      drawMapText('GAOLANGBU (COLOMBO)', 46 * TS, 68 * TS, '#ffe9a8', 9);
      drawMapText('TRINCOMALEE', 124 * TS, 44 * TS, '#f0e2b6', 9);
      drawMapText('GALLE', 88 * TS, 96 * TS, '#f0e2b6', 10);
      drawMapText('INDIAN OCEAN', 26 * TS, 46 * TS, 'rgba(156,224,232,.55)', 13);
      drawMapText('BAY OF BENGAL', 135 * TS, 22 * TS, 'rgba(156,224,232,.52)', 11);
    },
    landmarks: {
      whirlpool: { x: Math.round(52 * TS), y: Math.round(35 * TS) },
      waterfall: { x: Math.round(76 * TS), y: Math.round(68 * TS), height: 46 },
    },
    ports: [
      {
        id: 'colombo', name: 'Gaolangbu (Colombo)', sub: 'Sengjiala — Western Spice & Sapphire Quay',
        isl: 'lanka_m', angle: 162, theme: 'lanka', hasShipyard: true,
        stock: ['cinnamon', 'sapphire', 'cardamom', 'rice'],
        desc: 'Wang Dayuan called this bustling jewel port Gaolangbu — where cinnamon bales, blue sapphires, and Chinese porcelain change hands beneath white dagobas.',
        prices: { cinnamon: 0.58, cardamom: 0.72, sapphire: 0.64, ruby: 1.05, ivory: 1.12, rice: 0.90, porcelain: 1.56, silk: 1.48 },
        rumor: 'Jewel brokers say: "Ceylon Cinnamon and Blue Sapphires are cheapest here in Gaolangbu — while Temasek and Penghu pay exotic fortunes for them!"',
      },
      {
        id: 'galle', name: 'Galle Harbour', sub: 'Southern Monsoon Crossroads of the Indian Ocean',
        isl: 'lanka_s', angle: 120, theme: 'lanka', hasShipyard: true,
        stock: ['cinnamon', 'ivory', 'silk'],
        desc: 'Palm headlands shelter junks from Quanzhou and dhows from Hormuz alike — the southern gateway where travelers wait for the monsoon winds.',
        prices: { cinnamon: 0.66, cardamom: 0.90, ivory: 0.64, sapphire: 1.15, ruby: 1.10, silk: 0.86, porcelain: 1.50 },
        rumor: 'Harbour pilots whisper: "The famous Moroccan scholar Ibn Battuta is staying right here in Galle before climbing Adam’s Peak!"',
      },
      {
        id: 'jaffna', name: 'Jaffna (Nallur)', sub: 'Northern Pearl Kingdom of King Aryacakravarti',
        isl: 'lanka_n', angle: 205, theme: 'cove', hasShipyard: false,
        stock: ['pearls', 'ruby', 'cardamom'],
        desc: 'War-catamarans guard the rich pearl fisheries of Mannar under King Aryacakravarti — whose cinnamon and pearl fleets dominate the northern strait.',
        prices: { pearls: 0.60, ruby: 0.68, cardamom: 0.64, cinnamon: 1.18, sapphire: 1.12, porcelain: 1.62, silk: 1.52 },
        rumor: 'Sailors warn: "Admiral Chola-Vira’s patrol flagship guards the Mannar shoals! Only sea victory — or a gift of 6 Ceylon Cinnamon — will win King Aryacakravarti’s free-passage charter."',
      },
      {
        id: 'trinco', name: 'Trincomalee (Gokanna)', sub: 'Eastern Deep Bay & Cliff-Temple Sanctuary',
        isl: 'lanka_m', angle: 345, theme: 'shrine', hasShipyard: true,
        stock: ['sapphire', 'ruby', 'ivory'],
        desc: 'Beneath the gilded cliff-temple of Koneswaram lies one of the deepest natural harbours on earth, rich with star rubies and carved ivory.',
        prices: { sapphire: 0.66, ruby: 0.60, ivory: 0.68, cinnamon: 1.15, cardamom: 1.05, porcelain: 1.46, silk: 1.42 },
        rumor: 'Temple monks say: "Sail past Swami Rock at dawn to behold the Koneswaram cliff shrine, and round Dondra Head to the south!"',
      },
    ],
    discoveries: [
      { id: 'sripada',    name: 'Sri Pada (Adam’s Peak)', tx: 60, ty: 72, fame: 70, gold: 200,
        desc: 'The misty sacred peak towering over Sengjiala — both Wang Dayuan and Ibn Battuta wrote in awe of the giant footprint revered upon its summit!' },
      { id: 'mannar',     name: 'Mannar Pearl Banks', tx: 52, ty: 36, fame: 65, gold: 190,
        desc: 'Shimmering turquoise shoals where generations of divers descend on weighted ropes for the famed pearls of Sengjiala.' },
      { id: 'koneswaram', name: 'Koneswaram Cliff Shrine', tx: 118, ty: 38, fame: 65, gold: 180,
        desc: 'A thousand-pillared golden temple crowning sheer granite cliffs above Trincomalee’s emerald bay.' },
      { id: 'dondra',     name: 'Dondra Head Monsoon Cape', tx: 90, ty: 102, fame: 60, gold: 170,
        desc: 'The southernmost cape of the Lion Island — where the Indian Ocean swells divide the voyage home to Temasek from the sea road to Arabia.' },
    ],
  },
};

function bakeRegion(def) {
  const g = new Uint8Array(TW * TH);
  grid = g;
  const rng = mkRng(def.seed);

  for (let ty = 0; ty < TH; ty++) {
    for (let tx = 0; tx < TW; tx++) {
      let maxVal = 0;
      for (const isl of def.islands) {
        const dx = (tx - isl.cx) / isl.rx;
        const dy = (ty - isl.cy) / isl.ry;
        const a = Math.atan2(dy, dx);
        const mod = 1 + isl.rough * (Math.sin(a * 3 + isl.ph[0]) * 0.5 + Math.sin(a * 5 + isl.ph[1]) * 0.3 + Math.sin(a * 7 + isl.ph[2]) * 0.2);
        const v = 1 - Math.hypot(dx, dy) / mod;
        if (v > maxVal) maxVal = v;
      }
      if (maxVal > 0.05) {
        if (maxVal > 0.62) gSet(tx, ty, 6);
        else if (maxVal > 0.26) gSet(tx, ty, 5);
        else if (maxVal > 0.13) gSet(tx, ty, 4);
        else gSet(tx, ty, 3);
      }
    }
  }
  def.carve();

  const copy = new Uint8Array(g);
  for (let ty = 0; ty < TH; ty++) {
    for (let tx = 0; tx < TW; tx++) {
      if (copy[ty * TW + tx] >= 3) continue;
      let nearLand = 99;
      for (let dy = -5; dy <= 5; dy++) {
        for (let dx = -5; dx <= 5; dx++) {
          const v = (tx + dx >= 0 && ty + dy >= 0 && tx + dx < TW && ty + dy < TH) ? copy[(ty + dy) * TW + (tx + dx)] : 0;
          if (v >= 3) {
            const dd = Math.hypot(dx, dy);
            if (dd < nearLand) nearLand = dd;
          }
        }
      }
      if (nearLand <= 2.3) gSet(tx, ty, 2);
      else if (nearLand <= 5.2) gSet(tx, ty, 1);
      else gSet(tx, ty, 0);
    }
  }
  for (let i = 0; i < 400; i++) {
    const tx = (rng() * TW) | 0, ty = (rng() * TH) | 0;
    if (gAt(tx, ty) === 4 && rng() < 0.35) gSet(tx, ty, 5);
  }

  // Place ports & discoveries on guaranteed open water
  for (const p of def.ports) {
    Object.assign(p, placePortOnCoast(def.islands, p.isl, p.angle));
  }
  for (const d of def.discoveries) {
    d.x = d.tx * TS + TS / 2;
    d.y = d.ty * TS + TS / 2;
    if (!isWaterXY(d.x, d.y, 6)) {
      for (let r = 1; r <= 18; r++) {
        let ok = false;
        for (let a = 0; a < 16; a++) {
          const nx = d.x + Math.cos(a / 16 * TAU) * r * TS;
          const ny = d.y + Math.sin(a / 16 * TAU) * r * TS;
          if (isWaterXY(nx, ny, 8)) { d.x = nx; d.y = ny; ok = true; break; }
        }
        if (ok) break;
      }
    }
  }

  // Render crisp 16-bit map canvas
  const cv = document.createElement('canvas');
  cv.width = WORLD_W; cv.height = WORLD_H;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  const pal = def.id === 'taiwan'
    ? ['#0d2e57', '#16497a', '#237596', '#e6cf8c', '#539948', '#2a6636', '#677541', '#5c6670']
    : def.id === 'lanka'
      ? ['#0e4463', '#166185', '#288ca3', '#edd291', '#4fa346', '#287033', '#73853e', '#5c6670']
      : ['#123c69', '#195485', '#257a9c', '#e6cf8c', '#539948', '#2e6e36', '#69783a', '#5c6670'];

  for (let ty = 0; ty < TH; ty++) {
    for (let tx = 0; tx < TW; tx++) {
      const t = gAt(tx, ty);
      const x = tx * TS, y = ty * TS;
      px(c, x, y, TS, TS, pal[t]);
      if (t === 0 || t === 1) {
        if (def.id === 'taiwan' && tx >= 67 && tx <= 83 && t === 0) {
          // Deep indigo Black Ditch (Heishui Gou) current tint
          px(c, x, y, TS, TS, '#092142');
          if (((tx + ty) & 3) === 0) px(c, x + 5, y + 4, 2, 6, '#153c6e');
        } else {
          if (((tx * 7 + ty * 13) & 3) === 0) px(c, x + 3, y + 6, 4, 1, t === 0 ? '#1b4f82' : '#266ca0');
          if (((tx * 11 + ty * 5) & 7) === 0) px(c, x + 9, y + 12, 3, 1, t === 0 ? '#0e3054' : '#13426b');
        }
      } else if (t === 2) {
        if (((tx + ty) & 1) === 0) px(c, x + 4, y + 8, 3, 1, '#3b97b8');
        if (gAt(tx, ty - 1) >= 3) px(c, x, y, TS, 2, '#9ce0e8');
        if (gAt(tx, ty + 1) >= 3) px(c, x, y + TS - 2, TS, 2, '#9ce0e8');
        if (gAt(tx - 1, ty) >= 3) px(c, x, y, 2, TS, '#9ce0e8');
        if (gAt(tx + 1, ty) >= 3) px(c, x + TS - 2, y, 2, TS, '#9ce0e8');
      } else if (t === 3) {
        px(c, x + 2, y + 4, 2, 1, '#d1b56d');
        px(c, x + 10, y + 11, 2, 1, '#f2e1ab');
        if (gAt(tx, ty + 1) <= 2) px(c, x, y + TS - 2, TS, 2, '#b89b56');
        if (gAt(tx, ty - 1) <= 2) px(c, x, y, TS, 2, '#f5e8ba');
      } else if (t === 4) {
        px(c, x + 3, y + 5, 2, 2, '#69b555');
        px(c, x + 10, y + 11, 2, 2, '#3d7a37');
        if (rng() < 0.25) {
          px(c, x + 7, y + 7, 2, 7, '#754e28');
          px(c, x + 3, y + 5, 10, 2, '#358038');
          px(c, x + 5, y + 3, 6, 2, '#6cc45c');
        }
      } else if (t === 5) {
        px(c, x + 1, y + 3, 14, 11, '#23542b');
        px(c, x + 2, y + 2, 12, 9, '#317538');
        px(c, x + 4, y + 2, 7, 4, '#4c9e47');
        px(c, x + 3, y + 12, 10, 2, '#1a3d20');
      } else if (t === 6) {
        px(c, x + 1, y + 2, 14, 12, '#53612b');
        px(c, x + 3, y + 1, 10, 9, '#798c42');
        px(c, x + 5, y + 2, 6, 4, '#9ab054');
      } else if (t === 7) {
        px(c, x, y, TS, TS, '#257a9c');
        px(c, x + 2, y + 4, 12, 11, '#3e4752');
        px(c, x + 4, y + 1, 8, 12, '#6e7c8a');
        px(c, x + 6, y + 0, 4, 7, '#a2b0bd');
        px(c, x + 1, y + 13, 14, 2, '#9ce0e8');
      }
    }
  }

  for (const p of def.ports) {
    const bx = p.shoreTx * TS, by = p.shoreTy * TS;
    const dx = Math.sign(p.x - (bx + 8)), dy = Math.sign(p.y - (by + 8));
    px(c, bx + 6 + dx * 6, by + 6 + dy * 6, 8, 8, '#7d5228');
    px(c, bx + 1, by + 3, 14, 11, '#8c5d30');
    px(c, bx - 1, by, 18, 5, p.theme === 'cove' ? '#a62626' : p.theme === 'station' ? '#29598a' : p.theme === 'capital' ? '#d98a26' : '#c94a32');
    px(c, bx + 4, by - 3, 8, 3, '#ffd76e');
    px(c, bx + 6, by + 8, 4, 6, '#2e1d10');
  }

  const drawMapText = (txt, x, y, col, sz = 11) => {
    c.save();
    c.font = `bold ${sz}px "Silkscreen", monospace`;
    c.textAlign = 'center';
    c.fillStyle = 'rgba(8,14,26,.82)';
    c.fillText(txt, x + 2, y + 2);
    c.fillStyle = col;
    c.fillText(txt, x, y);
    c.restore();
  };
  def.decorate(c, drawMapText);

  const mini = document.createElement('canvas');
  mini.width = 168; mini.height = 118;
  const mx = mini.getContext('2d');
  mx.imageSmoothingEnabled = false;
  mx.drawImage(cv, 0, 0, mini.width, mini.height);

  return {
    id: def.id, name: def.name, grid: g, mapCanvas: cv, miniCanvasBase: mini,
    ports: def.ports, discoveries: def.discoveries, landmarks: def.landmarks,
  };
}

const REGIONS = {
  temasek: bakeRegion(REGION_DEFS.temasek),
  taiwan:  bakeRegion(REGION_DEFS.taiwan),
  lanka:   bakeRegion(REGION_DEFS.lanka),
};
const ALL_DISCOVERIES = [...REGIONS.temasek.discoveries, ...REGIONS.taiwan.discoveries, ...REGIONS.lanka.discoveries];

let mapCanvas = REGIONS.temasek.mapCanvas;
let miniCanvasBase = REGIONS.temasek.miniCanvasBase;
let PORTS = REGIONS.temasek.ports;
let DISCOVERIES = REGIONS.temasek.discoveries;

function applyRegion(regionId) {
  const reg = REGIONS[regionId] || REGIONS.temasek;
  currentRegionId = reg.id;
  grid = reg.grid;
  mapCanvas = reg.mapCanvas;
  miniCanvasBase = reg.miniCanvasBase;
  PORTS = reg.ports;
  DISCOVERIES = reg.discoveries;
}
applyRegion('temasek');

/* ═══════════════════ MODULE 3: STATE, STORYLINE & DIALOGUE ENGINE ═══════════════════ */
const SAVE_KEY = 'temasek_newhorizons_v2';

const RELICS = {
  conch: { name: 'Conch of the Tides',       where: 'Batu Berlayar (Tok Batin)', desc: 'A spiral sea-horn bound in gold rattan. Calls the monsoon winds.' },
  seal:  { name: 'Royal Seal of Srivijaya',  where: 'Defeat Wira Merah (Naga Merah) near Tanjong Rhu', desc: 'Stolen crimson-jade seal of Temasek’s ancient kings.' },
  pearl: { name: 'Moon-Pearl of Belakang Mati', where: 'Pulau Belakang Mati (Pearl Shrine)', desc: 'A luminous black pearl pulled from the singing reef.' },
};

const PLAYABLE_CAPTAINS = [
  { id: 'kandar', name: 'Capt. Kandar', fullName: 'Captain Kandar', role: 'Orang Laut Hero', shipName: 'Sri Temasek',
    gold: 250, fame: 10, hullBonus: 0, speedMult: 1.12, dmgMult: 1.0, tradeBonus: false, discMult: 1.0,
    perk: '+12% SAIL SPEED' },
  { id: 'melur',  name: 'Siti Melur',   fullName: 'Captain Siti Melur', role: 'Master Merchant', shipName: 'Bunga Melur',
    gold: 380, fame: 15, hullBonus: 0, speedMult: 1.0, dmgMult: 1.0, tradeBonus: true, discMult: 1.0,
    perk: '380G · +12% TRADE' },
  { id: 'wang',   name: 'Wang Dayuan',  fullName: 'Chronicler Wang Dayuan', role: 'Yuan Explorer', shipName: 'Quanzhou Star',
    gold: 260, fame: 25, hullBonus: 0, speedMult: 1.04, dmgMult: 1.0, tradeBonus: false, discMult: 1.5,
    perk: '+50% DISCOVERY' },
  { id: 'wira',   name: 'Wira Merah',   fullName: 'Captain Wira Merah', role: 'Crimson Corsair', shipName: 'Naga Merah',
    gold: 220, fame: 20, hullBonus: 25, speedMult: 1.0, dmgMult: 1.35, tradeBonus: false, discMult: 1.0,
    perk: '+35% CANNON · +25 HULL' },
];
let selectedCaptainId = 'kandar';
function getCaptainDef(id) { return PLAYABLE_CAPTAINS.find(c => c.id === id) || PLAYABLE_CAPTAINS[0]; }
function curCaptain() { return getCaptainDef(state ? state.captainId : selectedCaptainId); }
function curMaxHull() { return curShip().maxHull + curCaptain().hullBonus; }

let mode = 'title'; // 'title' | 'playing' | 'paused' | 'dialog' | 'port' | 'logbook' | 'victory'
let state = null;

function createFreshState(captainId = selectedCaptainId) {
  applyRegion('temasek');
  const cap = getCaptainDef(captainId);
  const startPort = PORTS.find(p => p.id === 'harbour');
  return {
    region: 'temasek',
    captainId: cap.id,
    gold: cap.gold,
    fame: cap.fame,
    day: 1,
    dayClock: 0.32, // 0..1 (0.32 = bright morning)
    shipIdx: 0,
    hull: SHIP_CLASSES[0].maxHull + cap.hullBonus,
    food: 100,
    water: 100,
    crew: 18,
    cargo: Object.fromEntries(GOODS.map(g => [g.id, 0])),
    // Ship position & physics
    x: startPort.leaveX,
    y: startPort.leaveY + 18,
    a: -Math.PI / 2,
    v: 0,
    // Wind
    windDir: 0.65,
    windTimer: 22,
    // Story & World Progress
    storyStep: 0, // 0=need talk Demang, 1=go Batu Berlayar, 2=collect Seal+Pearl, 3=go Bukit Larangan, 4=complete!
    relics: { conch: false, seal: false, pearl: false },
    wiraDefeated: false,
    discoveries: {},     // id -> true
    reportedDisc: {},    // id -> true
    visitedPorts: { harbour: true },
    tradesDone: 0,
    piratesSunk: 0,
    marketShift: 0,
    // Wang's Eastern Sea continuation arc (Map 2 — Taiwan Strait)
    arc2Active: false,
    arc2Step: 0,
    arc2Done: false,
    arc2: { chart: false, salt: false, pact: false, scroll: false, anulaRescued: false, amayMet: false },
    // Wang's Hidden Chapter 3 — Sengjiala / Sri Lanka (unlocks if Lady Anula was rescued at Hidden Cove of Lanyu!)
    arc3Active: false,
    arc3Step: 0, // 0=escort Anula to Colombo, 1=Battuta + Mannar Dispute + 2 Lanka wonders, 2=Council Finale, 3=done
    arc3Done: false,
    arc3: { metCourt: false, astrolabe: false, truce: false, arrivedLanka: false },
  };
}

function curShip() { return SHIP_CLASSES[state.shipIdx]; }
function cargoUsed() { return GOODS.reduce((s, g) => s + (state.cargo[g.id] || 0), 0); }
function relicCount() { return (state.relics.conch ? 1 : 0) + (state.relics.seal ? 1 : 0) + (state.relics.pearl ? 1 : 0); }
// state.discoveries spans every sea sailed, so count only this chart's against its total.
function chartedHere() { return DISCOVERIES.filter(d => state.discoveries[d.id]).length; }
function captainRank() {
  if (state.storyStep >= 4) return curCampaign().rank;
  if (state.fame >= 150) return 'Grand Navigator';
  if (state.fame >= 80)  return 'Master of the Straits';
  if (state.fame >= 35)  return 'Merchant Captain';
  return 'Scout of Temasek';
}

const ARC2_CHAPTERS = [
  s => ({ ch: 'EASTERN SEA I · THE UNWRITTEN SHORE', obj: 'Return to Temasek Harbour — Master Lin bears a new commission to sail for Taiwan.' }),
  s => ({ ch: 'EASTERN SEA II · PENGHU INSPECTORATE', obj: s.region !== 'taiwan'
    ? 'Depart Temasek Harbour for Map 2: the Taiwan Strait (Penghu & Liuqiu)!'
    : s.arc2.chart
      ? 'Cross the Black Ditch east to Liuqiu West Coast and meet Chief Taru.'
      : 'Dock at Penghu Inspectorate and obtain the Eastern Sea Chart from Inspector Xu.' }),
  s => ({ ch: 'EASTERN SEA III · THE ISLAND OF CHIEFS', obj: s.arc2.pact
    ? 'Chart Mount Dazhi, Futou Shan & the Greenstone Shoal along the Liuqiu coast.'
    : 'Meet Chief Taru at Liuqiu West Coast — bring 6 Yuan Porcelain to win his peace pact.' }),
  s => ({ ch: 'EASTERN SEA IV · HOMEWARD SCROLL', obj: s.region === 'taiwan'
    ? 'Return to Penghu Inspectorate and sail back to Temasek Harbour with your scroll!'
    : 'Dock at Temasek Harbour and append the Liuqiu chapter to your Daoyi Zhilüe.' }),
  s => ({ ch: 'EPILOGUE · BEYOND THE EASTERN SEA', obj: 'The chronicle is complete — sail freely between Temasek and the Taiwan Strait!' }),
];

const ARC2_RELICS = {
  chart:        { name: 'Eastern Sea Chart', where: 'Penghu Inspectorate (Inspector Xu)', desc: 'The Yuan patrol map of Penghu and the mountains of Liuqiu beyond.' },
  pact:         { name: 'Chief Taru’s Peace Pact', where: 'Liuqiu West Coast — gift of 6 Yuan Porcelain', desc: 'A woven rattan bond traded for a chief’s friendship and safe passage.' },
  anulaRescued: { name: 'Secret: Stranded Lady of Lanyu', where: 'Hidden Cove behind Lanyu Isle (far SE of Map 2)', desc: 'Optional secret rescue — saves Lady Anula of Sri Lanka and unlocks Hidden Chapter 3!' },
  scroll:       { name: 'Liuqiu Chapter of the Daoyi Zhilüe', where: 'Temasek Harbour (Master Lin)', desc: 'The second scroll: rafts, salt, sulfur, deer hides and the island of chiefs.' },
};

const ARC3_CHAPTERS = [
  s => ({ ch: 'HIDDEN CH. III · ESCORT TO SENGJIALA', obj: s.region !== 'lanka'
    ? 'Depart Temasek Harbour to escort Lady Anula home to Sri Lanka (Map 3 — Sengjiala)!'
    : 'Dock at Gaolangbu (Colombo) and escort Lady Anula to Minister Alagakkonara.' }),
  s => {
    const a = s.arc3 || {};
    const lankaFound = REGIONS.lanka.discoveries.filter(d => s.discoveries[d.id]).length;
    const need = [];
    if (!a.astrolabe) need.push('meet Ibn Battuta at Galle Harbour');
    if (!a.truce) need.push('resolve Jaffna’s pearl toll (defeat Chola-Vira or bring 6 Ceylon Cinnamon to Jaffna)');
    if (lankaFound < 2) need.push(`chart ${2 - lankaFound} more Sri Lanka wonder(s)`);
    return {
      ch: 'HIDDEN CH. III · ISLAND OF THE SECOND LION',
      obj: need.length ? `Sengjiala objectives: ${need.join(' · ')}.` : 'All objectives complete! Return to Gaolangbu (Colombo) for the Council of Two Lions!',
    };
  },
  s => ({ ch: 'HIDDEN CH. III · COUNCIL OF TWO LIONS', obj: 'Dock at Gaolangbu (Colombo) to join Lady Anula, Minister Alagakkonara & Ibn Battuta!' }),
  s => ({ ch: 'EPILOGUE · CHRONICLER OF TWO LIONS', obj: 'From Singapura to Liuqiu to Sengjiala — sail all three seas freely!' }),
];

const ARC3_RELICS = {
  metCourt:  { name: 'Gaolangbu Royal Welcome', where: 'Gaolangbu / Colombo (Min. Alagakkonara)', desc: 'Lady Anula safely escorted home across the Indian Ocean.' },
  astrolabe: { name: 'Ibn Battuta’s Maghreb Astrolabe', where: 'Galle Harbour (Ibn Battuta)', desc: 'Gifted when China’s and Morocco’s greatest 14th-century travelers met in 1344.' },
  truce:     { name: 'Mannar Free-Passage Charter', where: 'Sink Chola-Vira off Jaffna OR gift 6 Cinnamon at Jaffna', desc: 'Secured safe passage through King Aryacakravarti’s pearl waters.' },
};

function lankaDiscoveryCount() {
  return REGIONS.lanka.discoveries.filter(d => state && state.discoveries[d.id]).length;
}
function arc3ReadyToFinish() {
  const a = state && state.arc3;
  return !!(a && a.metCourt && a.astrolabe && a.truce && lankaDiscoveryCount() >= 2);
}
function checkArc3Advance(silent = false) {
  if (!state) return;
  if (state.captainId === 'wang' && state.arc2Done && state.arc2?.anulaRescued && !state.arc3Active) {
    state.arc3Active = true;
    state.arc3Step = 0;
  }
  if (!state.arc3Active || state.arc3Done) return;
  const a = state.arc3;
  if (state.arc3Step < 1 && a.metCourt) state.arc3Step = 1;
  if (state.arc3Step < 2 && arc3ReadyToFinish()) {
    state.arc3Step = 2;
    if (!silent) {
      toast('SENGJIALA CHRONICLE READY! RETURN TO GAOLANGBU (COLOMBO)!');
      sfx('fanfare');
    }
  }
}

function switchRegion(regionId, arrivalPortId = null, arrivalScript = null) {
  if (!REGIONS[regionId]) return;
  activePort = null;
  nearPort = null;
  nearDiscovery = null;
  waypoint = null;
  combatTarget = null;
  state.region = regionId;
  applyRegion(regionId);
  const arrivePort = PORTS.find(p => p.id === arrivalPortId) || PORTS[0];
  state.x = arrivePort.leaveX;
  state.y = arrivePort.leaveY;
  state.a = arrivePort.seaAngle;
  state.v = 0;
  dockCooldown = 1.6;
  initEntities();
  ensureWaterSafety();
  setMode('playing');
  const banner = regionId === 'taiwan' ? 'TAIWAN STRAIT' : regionId === 'lanka' ? 'SENGJIALA · SRI LANKA' : 'STRAIT OF TEMASEK';
  celebrateBanner(banner);
  sfx('fanfare');
  if (arrivalScript) {
    startDialog(arrivalScript, () => { syncHUD(); }, 'playing');
  } else {
    toast(`ARRIVED IN ${REGIONS[regionId].name.toUpperCase()}!`);
  }
  syncHUD();
}

function revealEasternSea() {
  state.arc2Active = true;
  state.arc2Step = 0;
  toast('SPECIAL CHAPTER UNLOCKED! SPEAK TO MASTER LIN AT TEMASEK HARBOUR!');
  sfx('fanfare');
}

function arc2ReadyToFinish() {
  const a = state && state.arc2;
  return !!(a && a.chart && a.pact && state.discoveries.dazhishan && state.discoveries.futou);
}

function checkArc2Advance(silent = false) {
  if (!state || !state.arc2Active || state.arc2Done || state.arc2Step > 3) return;
  const a = state.arc2;
  let steppedTo3 = false, steppedTo2 = false;
  if (state.arc2Step >= 1 && state.arc2Step < 2 && a.chart && a.pact) {
    state.arc2Step = 2;
    steppedTo2 = true;
  }
  if (state.arc2Step >= 1 && state.arc2Step < 3 && arc2ReadyToFinish()) {
    state.arc2Step = 3;
    steppedTo3 = true;
  }
  if (!silent) {
    if (steppedTo3) {
      toast('LIUQIU CHARTED! RETURN TO TEMASEK HARBOUR TO APPEND THE CHAPTER!');
      sfx('fanfare');
    } else if (steppedTo2) {
      toast('CHART & PACT SECURED! NOW INSPECT MOUNT DAZHI & FUTOU SHAN!');
      sfx('fanfare');
    }
  }
}

function getChapterInfo() {
  if (state.arc3Active) {
    const i = clamp(state.arc3Step | 0, 0, ARC3_CHAPTERS.length - 1);
    return ARC3_CHAPTERS[i](state);
  }
  if (state.arc2Active) {
    const i = clamp(state.arc2Step | 0, 0, ARC2_CHAPTERS.length - 1);
    return ARC2_CHAPTERS[i](state);
  }
  const chapters = curCampaign().chapters;
  const i = clamp(state.storyStep | 0, 0, chapters.length - 1);
  return chapters[i](state);
}

function checkStoryAdvance() {
  const camp = curCampaign();
  const allDone = state.relics.conch && state.relics.seal && state.relics.pearl;
  // Wang's chronicle advances directly from Chapter II when the 3 essential charts are complete
  if (state.captainId === 'wang' && state.storyStep === 1 && allDone) {
    state.storyStep = 2;
    toast('ESSENTIAL CHARTS COMPLETE! RETURN TO TEMASEK HARBOUR TO TRANSCRIBE!');
    sfx('fanfare');
    return;
  }
  if (state.storyStep === 2 && allDone) {
    state.storyStep = 3;
    if (state.captainId === 'melur') toast('ALL 3 CONTRACTS SIGNED! RETURN TO TEMASEK HARBOUR!');
    else if (state.captainId === 'wang') toast('SCROLL READY! CARRY IT TO BUKIT LARANGAN!');
    else if (state.captainId === 'wira') toast('PROOF SECURED! SAIL TO BUKIT LARANGAN FOR A PARDON!');
    else toast('ALL 3 RELICS GATHERED! SAIL TO BUKIT LARANGAN!');
    sfx('fanfare');
  }
}

/* ---------- Dialogue Queue System ---------- */
let dialogQueue = [];
let dialogIndex = 0;
let dialogAfter = null;
let dialogReturnMode = 'playing';

function startDialog(lines, onFinish = null, returnMode = 'playing') {
  dialogQueue = lines;
  dialogIndex = 0;
  dialogAfter = onFinish;
  dialogReturnMode = returnMode;
  setMode('dialog');
  renderDialogLine();
}

function renderDialogLine() {
  const line = dialogQueue[dialogIndex];
  if (!line) return closeDialog();
  const cap = curCaptain();
  const whoId = (line.who === 'player' || (line.who === 'kandar' && !line.isMate && cap.id !== 'kandar')) ? cap.id : line.who;
  const meta = PORTRAIT_META[whoId] || { name: whoId, role: '' };
  drawPortraitTo($('#dlgPortrait'), whoId);
  $('#dlgSpeaker').textContent = line.name || (whoId === cap.id ? cap.fullName : meta.name);
  $('#dlgRole').textContent = whoId === cap.id ? 'CAPTAIN' : meta.role;
  const txt = (cap.id === 'kandar' || line.isMate || line.who === 'player') ? line.text : line.text.replace(/Captain Kandar/g, cap.fullName).replace(/\bKandar\b/g, cap.name);
  $('#dlgText').textContent = txt;
  $('#dlgStep').textContent = `${dialogIndex + 1} / ${dialogQueue.length}`;
  $('#dlgNextBtn').textContent = dialogIndex === dialogQueue.length - 1 ? 'FINISH ★' : 'NEXT ▶';
  sfx('blip');
}

function advanceDialog() {
  if (mode !== 'dialog') return;
  dialogIndex++;
  if (dialogIndex >= dialogQueue.length) closeDialog();
  else renderDialogLine();
}

function closeDialog() {
  const cb = dialogAfter;
  const ret = dialogReturnMode;
  dialogQueue = [];
  dialogAfter = null;
  setMode(ret);
  if (cb) cb();
}

/* ---------- Story Cutscenes ---------- */
function getIntroScript(capId) {
  if (capId === 'melur') {
    return [
      { who: 'kandar', isMate: true, text: 'Captain Siti Melur! The Bunga Melur is loaded and ready — but Master Lin has sent word from Temasek Harbour.' },
      { who: 'player', text: 'My father’s guild ledger... after all these years, the court may finally let House Melur trade again.' },
      { who: 'kandar', isMate: true, text: 'Three contracts stand between you and the spice monopoly — a Ledger, a Nutmeg Charter and a Silk Bond.' },
      { who: 'player', text: 'Then let’s make the strait our ledger! Every nutmeg and silk bolt will carry my name.' },
    ];
  }
  if (capId === 'wang') {
    return [
      { who: 'melur',  text: 'Master Wang Dayuan! The Quanzhou Star rides smoothly off Danmaxi — every ink-stick and astrolabe is ready.' },
      { who: 'player', text: 'The court has commissioned my Daoyi Zhilüe. Every reef, spring and wreck of this Sea Town must be charted before I write a single line.' },
      { who: 'melur',  text: 'Bendahara Demang waits at Temasek Harbour — he will grant the chronicle commission.' },
      { who: 'player', text: 'Then onward! History waits for no tide.' },
    ];
  }
  if (capId === 'wira') {
    return [
      { who: 'melur',  text: 'Captain! A ship flies our crimson colours south of Tanjong Rhu — but it is NOT ours. Si Hitam, your former first mate, has stolen the Royal Seal.' },
      { who: 'player', text: 'That treacherous dog... He will pay for my good name. Our Naga Merah carries heavier iron for just such a day!' },
      { who: 'melur',  text: 'Akar the smuggler swears he saw the theft. Win his testimony, sink Si Hitam, and the Prince may grant a pardon.' },
      { who: 'player', text: 'A pardon, a traitor, and my name back — sail to Tanjong Rhu!' },
    ];
  }
  return SCRIPTS.intro;
}

const SCRIPTS = {
  intro: [
    { who: 'melur',  text: 'Captain Kandar! Rise and shine — the northeast monsoon is filling our tanja sails, and Temasek Harbour is ringing its brass gong!' },
    { who: 'kandar', text: 'Easy, Melur. A good sailor hears the tide before the gong. What has the harbour in such a stir?' },
    { who: 'melur',  text: 'Bendahara Demang has summoned us to the Royal Hall! Word says corsairs under crimson sails have been raiding the spice junks... and a strange golden beast was seen atop Bukit Larangan.' },
    { who: 'kandar', text: 'Then let’s moor the Sri Temasek at Temasek Harbour right beside us. Adventure — and a tidy profit — awaits!' },
  ],
  demangBrief: [
    { who: 'demang', text: 'Welcome, Captain Kandar, son of the Orang Laut. Temasek — our Sea Town — stands at a turning point.' },
    { who: 'wang',   text: 'Allow me to introduce myself: Wang Dayuan, traveler from Quanzhou. In my chronicle I call your wondrous isle Danmaxi — crossroads of silk, tin, and spice!' },
    { who: 'demang', text: 'Yet the rogue corsair Wira Merah has stolen our Royal Seal of Srivijaya! Worse, Prince Sang Nila Utama seeks three ancient sea-relics to awaken the Guardian Singa of Bukit Larangan.' },
    { who: 'kandar', text: 'Give us the commission, Lord Bendahara! We’ll hunt Wira Merah’s crimson sails and recover all three relics.' },
    { who: 'demang', text: 'Well spoken! Take 120 Gold from the treasury. First, trade goods to fund your ship, then sail west through Long Ya Men — the Dragon’s Tooth Gate — to speak with Elder Tok Batin at Batu Berlayar.' },
    { who: 'wang',   text: 'And Captain — if you spot sparkling wonders across the sea, inspect them and report back to me here for fame and silver!' },
  ],
  batinGift: [
    { who: 'batin',  text: 'Ah, young Kandar! Still steering by the taste of the salt breeze, just like your father.' },
    { who: 'kandar', text: 'Greetings, Tok Batin! Bendahara Demang sent us seeking the ancient relics of Temasek.' },
    { who: 'batin',  text: 'Then take the first: the Conch of the Tides. Blow it upon Bukit Larangan and the sea itself will answer!' },
    { who: 'melur',  text: 'One relic secured! Where are the other two, Elder?' },
    { who: 'batin',  text: 'Wira Merah guards the stolen Royal Seal aboard his flagship Naga Merah near Tanjong Rhu Cove to the southeast. And the Moon-Pearl sleeps with the divers of Pulau Belakang Mati.' },
    { who: 'kandar', text: 'Upgrade our hull and cannons if we need to, Melur — Wira Merah won’t give up that Seal without a broadside!' },
  ],
  wiraTaunt: [
    { who: 'wira',   text: 'Hah! So Demang sent a boy in a coastal sampan to fetch his precious Seal? Come taste the bronze cannons of the Naga Merah!' },
    { who: 'kandar', text: 'Ready the swivel-guns, crew! Use SPACE to fire broadsides and send Wira Merah packing!' },
  ],
  wiraDefeat: [
    { who: 'wira',   text: 'Gah! My rudder! You sail like a demon of the Orang Laut, Kandar... Take your cursed Seal! We’ll meet again on wider seas!' },
    { who: 'melur',  text: 'We fished the Royal Seal of Srivijaya straight out of the wreckage — plus a chest of corsair gold!' },
  ],
  pearlBuy: [
    { who: 'melur',  text: 'Look at that shimmer — dark as midnight water, glowing like the moon! The Moon-Pearl of Belakang Mati is ours!' },
    { who: 'kandar', text: 'With the Conch, the Seal, and the Moon-Pearl... it’s time to climb Bukit Larangan.' },
  ],
  singaAwaken: [
    { who: 'prince', text: 'Captain Kandar! Siti Melur! You have braved corsairs, monsoons, and deep reefs to bring the three relics to Bukit Larangan.' },
    { who: 'kandar', text: 'For Temasek and all who sail the Strait of Melaka — let the Conch sound!' },
    { who: 'singa',  text: 'RROOOOAAAARRR!! THE SEA TOWN AWAKENS! MY GOLDEN MANE SHALL GUARD THESE WATERS FOR SEVEN CENTURIES!' },
    { who: 'prince', text: 'Behold the Lion! From this day forth, Temasek shall be known across every ocean as SINGAPURA — THE LION CITY!' },
    { who: 'demang', text: 'And by royal decree, Captain Kandar is named LAKSAMANA — Admiral of the Straits! Your name shall live forever in Wang Dayuan’s chronicles!' },
  ],
};

/* ═══════════════════ FOUR DISTINCT CAMPAIGNS ═══════════════════ */
const needList = (s, lines) => lines.filter(x => !x.got).map(x => x.text);

const CAMPAIGNS = {
  kandar: {
    name: 'THE LION OF SINGAPURA', rank: 'Laksamana of Singapura',
    goal: 'Awaken the Golden Singa of Bukit Larangan',
    relics: RELICS,
    boss: { name: 'WIRA MERAH', ship: 'Naga Merah', taunt: 'wiraTaunt', defeat: 'wiraDefeat', awardsSeal: true },
    chapters: [
      () => ({ ch: 'CHAPTER I · WHISPERS IN THE STRAIT', obj: 'Enter Temasek Harbour and speak to Bendahara Demang in the Hall.' }),
      () => ({ ch: 'CHAPTER II · THE DRAGON’S TOOTH GATE', obj: 'Sail west past Long Ya Men to Batu Berlayar and meet Tok Batin.' }),
      s => ({ ch: 'CHAPTER III · CRIMSON SAILS & MOON-PEARLS',
        obj: needList(s, [
          { got: s.relics.seal,  text: 'defeat Wira Merah near Tanjong Rhu for the Royal Seal' },
          { got: s.relics.pearl, text: 'claim the Moon-Pearl at Pulau Belakang Mati' },
        ]).length ? `Gather relics: ${needList(s, [
          { got: s.relics.seal,  text: 'defeat Wira Merah near Tanjong Rhu for the Royal Seal' },
          { got: s.relics.pearl, text: 'claim the Moon-Pearl at Pulau Belakang Mati' },
        ]).join(' & ')}.` : 'All 3 relics gathered! Sail to Bukit Larangan!' }),
      () => ({ ch: 'CHAPTER IV · THE LION OF SINGAPURA', obj: 'Dock at Bukit Larangan and present the 3 Relics to Prince Sang Nila Utama!' }),
      () => ({ ch: 'EPILOGUE · LAKSAMANA OF SINGAPURA', obj: 'The Golden Lion watches over Singapura. Sail freely, trade & chart all 5 discoveries!' }),
    ],
  },

  melur: {
    name: 'THE SPICE LEDGER', rank: 'Factor of the Straits',
    goal: 'Win the royal spice monopoly for House Melur',
    relics: {
      conch: { name: 'Guild Ledger of Temasek', where: 'Batu Berlayar (Master Lin)', desc: 'The old factor’s ledger proves your house’s right to trade.' },
      seal:  { name: 'Nutmeg Charter', where: 'Bukit Larangan — deliver 12 Nutmeg', desc: 'A royal charter sealed over a gift of Moluccan nutmeg.' },
      pearl: { name: 'Silk Bond of Tanjong Rhu', where: 'Tanjong Rhu Cove — deliver 10 Silk', desc: 'A corsair-quartermaster’s signed bond, bought with Quanzhou silk.' },
    },
    boss: { name: 'WIRA MERAH', ship: 'Naga Merah', taunt: 'wiraTaunt', defeat: 'wiraDefeat', awardsSeal: false },
    chapters: [
      () => ({ ch: 'CHAPTER I · THE FAMILY DEBT', obj: 'Enter Temasek Harbour and claim House Melur’s guild commission from Master Lin.' }),
      s => ({ ch: 'CHAPTER II · THREE CONTRACTS', obj: needList(s, [
        { got: s.relics.conch,  text: 'collect the Guild Ledger at Batu Berlayar' },
        { got: s.relics.seal,   text: 'deliver 12 Nutmeg to Bukit Larangan' },
        { got: s.relics.pearl,  text: 'deliver 10 Silk to Tanjong Rhu Cove' },
      ]).length ? `Complete the contracts: ${needList(s, [
        { got: s.relics.conch,  text: 'Guild Ledger (Batu Berlayar)' },
        { got: s.relics.seal,   text: '12 Nutmeg → Larangan' },
        { got: s.relics.pearl,  text: '10 Silk → Tanjong Rhu' },
      ]).join(' · ')}` : 'All three contracts signed! Return to Temasek Harbour.' }),
      () => ({ ch: 'CHAPTER III · THE FINAL LEDGER', obj: 'Return to Temasek Harbour and present the three contracts to Bendahara Demang.' }),
      () => ({ ch: 'CHAPTER IV · FACTOR OF THE STRAITS', obj: 'Claim the royal spice monopoly at Temasek Harbour!' }),
      () => ({ ch: 'EPILOGUE · HOUSE MELUR TRIUMPHANT', obj: 'Your name is stamped on every spice chest from Quanzhou to the Moluccas!' }),
    ],
  },

  wang: {
    name: 'THE CHRONICLE OF DANMAXI', rank: 'Keeper of the Chronicle',
    goal: 'Complete the Daoyi Zhilüe chronicle of Temasek',
    relics: {
      conch: { name: 'Long Ya Men Surveyed', where: 'Inspect the Dragon’s Tooth Gate at sea', desc: 'The twin granite fangs plotted for the imperial map.' },
      seal:  { name: 'Pancur Larangan Inscribed', where: 'Inspect the Forbidden Spring at sea', desc: 'The sacred royal spring of Bukit Larangan, recorded in ink.' },
      pearl: { name: 'Quanzhou Wreck Charted', where: 'Inspect the Sunken Treasure Junk at sea', desc: 'A sunken Yuan merchant hull and its blue-and-white porcelain.' },
    },
    boss: { name: 'WIRA MERAH', ship: 'Naga Merah', taunt: 'wiraTaunt', defeat: 'wiraDefeat', awardsSeal: false },
    discoveryAwards: { longyamen: 'conch', pancur: 'seal', wreck: 'pearl' },
    chapters: [
      () => ({ ch: 'CHAPTER I · THE EMPEROR’S SCROLL', obj: 'Speak to Bendahara Demang at Temasek Harbour to receive the chronicle commission.' }),
      s => ({ ch: 'CHAPTER II · CHARTING DANMAXI', obj: `Sail the strait and inspect the golden-star discoveries (${Object.keys(s.discoveries).length}/5 charted) — Long Ya Men, Pancur Larangan and the Sunken Junk are essential.` }),
      () => ({ ch: 'CHAPTER III · THE INK AND THE SEA', obj: 'Return to Temasek Harbour to transcribe your charts into the Daoyi Zhilüe.' }),
      () => ({ ch: 'CHAPTER IV · THE PRINCE’S AUDIENCE', obj: 'Carry the finished chronicle to Prince Sang Nila Utama at Bukit Larangan.' }),
      () => ({ ch: 'EPILOGUE · THE CHRONICLE LIVES ON', obj: 'Seven centuries later, your words are still read by scholars of Singapura!' }),
    ],
  },

  wira: {
    name: 'THE CRIMSON PARDON', rank: 'Admiral of the Crimson Sails',
    goal: 'Clear your name and hunt the traitor Si Hitam',
    relics: {
      conch: { name: 'Smuggler’s Testimony', where: 'Tanjong Rhu Cove (Akar, Smuggler Chief)', desc: 'Sworn word that Si Hitam — not Wira Merah — stole the Royal Seal.' },
      seal:  { name: 'Proof of Treachery', where: 'Sink Si Hitam’s Naga Hitam near Tanjong Rhu', desc: 'The traitor’s own logbook, seized from his burning flagship.' },
      pearl: { name: 'Prince’s Pardon', where: 'Bukit Larangan (Prince Sang Nila Utama)', desc: 'A royal writ wiping away the corsair’s alleged crimes.' },
    },
    boss: { name: 'SI HITAM', ship: 'Naga Hitam', taunt: 'hitamTaunt', defeat: 'hitamDefeat', awardsSeal: true },
    chapters: [
      () => ({ ch: 'CHAPTER I · FALSE COLOURS', obj: 'Meet your informant Akar at Tanjong Rhu Cove — someone is flying your colours.' }),
      s => ({ ch: 'CHAPTER II · THE TRAITOR’S SAILS', obj: needList(s, [
        { got: s.relics.conch, text: 'win Akar’s testimony at Tanjong Rhu' },
        { got: s.relics.seal,  text: 'sink Si Hitam’s Naga Hitam south of the cove' },
      ]).length ? `Hunt the truth: ${needList(s, [
        { got: s.relics.conch, text: 'Akar’s testimony (Tanjong Rhu)' },
        { got: s.relics.seal,  text: 'sink the Naga Hitam' },
      ]).join(' & ')}.` : 'Proof secured! Sail to Bukit Larangan for a royal pardon.' }),
      () => ({ ch: 'CHAPTER III · BEFORE THE PRINCE', obj: 'Lay your proofs before Prince Sang Nila Utama at Bukit Larangan.' }),
      () => ({ ch: 'CHAPTER IV · A CORSAIR PARDONED', obj: 'Present the Prince’s Pardon to Bendahara Demang at Temasek Harbour.' }),
      () => ({ ch: 'EPILOGUE · ADMIRAL OF THE CRIMSON SAILS', obj: 'The crimson sails now fly in Temasek’s service — the strait has a new guardian!' }),
    ],
  },
};

function curCampaign() { return CAMPAIGNS[state ? state.captainId : selectedCaptainId] || CAMPAIGNS.kandar; }
function campaignScript(key) {
  const camp = curCampaign();
  const bossKey = camp.boss[key];
  return SCRIPTS[bossKey] || SCRIPTS[key] || SCRIPTS.intro;
}

/* ---------- Campaign-Specific Cutscenes ---------- */
SCRIPTS.melurBrief = [
  { who: 'wang', name: 'Master Lin — Quanzhou Factor', text: 'Ah, Captain Siti Melur! Your father’s guild ledger still sits in my strongbox — and your family’s debts with it.' },
  { who: 'demang', text: 'The crown needs a trusted spice factor. Bring me three signed contracts and the spice monopoly of Temasek is yours.' },
  { who: 'player', text: 'Three contracts? Then I shall trade across the whole strait — nutmeg for the shrine, silk for the corsairs, and my name on the ledger!' },
];
SCRIPTS.melurCharter = [
  { who: 'demang', text: 'Twelve nutmegs, a signed charter... House Melur rises again!' },
  { who: 'player', text: 'Every chest that passes Temasek will carry my mark, Lord Bendahara.' },
];
SCRIPTS.melurBond = [
  { who: 'wira', name: 'Akar — Corsair Quartermaster', text: 'Ten bolts of Quanzhou silk? Aye, that’s a bond worth signing, merchant captain. The Naga Merah’s crew pays its debts!' },
];
SCRIPTS.melurFinale = [
  { who: 'demang', text: 'Ledger, Charter, Bond — all in order! By royal decree, House Melur holds the spice monopoly of Temasek.' },
  { who: 'player', text: 'Then let the bales be counted and the gongs rung! I am Factor of the Straits!' },
];
SCRIPTS.wangBrief = [
  { who: 'demang', text: 'Scholar of Quanzhou — the courts wish to know all of Danmaxi. Chart its sea-gates, springs and wrecks, and inscribe them.' },
  { who: 'player', text: 'I shall set every reef, monsoon and legend of this Sea Town into the Daoyi Zhilüe!' },
];
SCRIPTS.wangTranscribe = [
  { who: 'player', text: 'Long Ya Men, Pancur Larangan, the sunken junk — the ink is dry. Let the Prince see what I have written of his realm.' },
];
SCRIPTS.wangFinale = [
  { who: 'prince', text: 'Your scroll captures the soul of Temasek, Wang Dayuan. Keep it — for one day, long after our names fade, scholars will read of our Lion City.' },
  { who: 'player', text: 'Then history shall remember this strait, and the island they called Sea Town.' },
];
SCRIPTS.hitamTaunt = [
  { who: 'wira', name: 'Si Hitam — Traitor First Mate', text: 'Still flying the crimson colours, captain? The Royal Seal is mine now — and your reputation sank with it!' },
  { who: 'player', text: 'Ready the guns! I’ll take my name back from your burning wreck, Si Hitam!' },
];
SCRIPTS.hitamDefeat = [
  { who: 'wira', name: 'Si Hitam — Traitor First Mate', text: 'The logbook... take it! Demang will never believe you...' },
  { who: 'player', text: 'Akar’s testimony and your own handwriting — the truth sails to Bukit Larangan with me!' },
];
SCRIPTS.wiraPardon = [
  { who: 'prince', text: 'The testimony is sworn and the traitor’s logbook damning. Wira Merah, your pardon is granted — fight for Temasek now, not against it.' },
  { who: 'player', text: 'Then the crimson sails fly under your banner, Prince. Si Hitam will answer to me!' },
];
SCRIPTS.wiraFinale = [
  { who: 'demang', text: 'The pardon is sealed. Temasek needs a corsair who knows the raiders’ ways — welcome back, Admiral.' },
  { who: 'player', text: 'Call me when the strait runs red. Until then, the Naga Merah guards your waters.' },
];

/* ---------- Eastern Sea continuation cutscenes (Wang Dayuan) ---------- */
SCRIPTS.arc2Offer = [
  { who: 'lin', name: 'Master Lin — Quanzhou Factor', text: 'Your Liuqiu chapter has stirred the court, Wang Dayuan! A letters-case arrived from Quanzhou: chart the eastern sea beyond Penghu — the Yuan inspectorate has maps of Liuqiu.' },
  { who: 'player', text: 'A second scroll? The island the islanders call home... its mountains were only a rumour when I wrote of it.' },
  { who: 'lin', name: 'Master Lin — Quanzhou Factor', text: 'Sail northeast. Take porcelain for the chiefs — and return with truth, not poetry.' },
];
SCRIPTS.arc2Chart = [
  { who: 'xu', name: 'Inspector Xu — Yuan Patrol', text: 'The throne sent fleets to Liuqiu in 1292 and 1297. Both failed. Take this Eastern Sea Chart — it marks Dazhi mountain, which can be seen from our salt pans.' },
  { who: 'player', text: 'Then I shall sail with an open mind, Inspector. The chart is a beginning, not an ending.' },
];
SCRIPTS.arc2Pact = [
  { who: 'taru', name: 'Chief Taru — Liuqiu Elder', text: 'You bring Yuan bowls — fine ones. Our people have no king and no oared ships; we travel by bamboo raft. But we know every reef of this island.' },
  { who: 'player', text: 'I seek only to write what is true, Chief. Let your peace pact carry my ship safely to Dazhi and the greenstone shoal.' },
  { who: 'taru', name: 'Chief Taru — Liuqiu Elder', text: 'Take it, scholar. And learn why our fathers fought the fleets of the Great Khan.' },
];
SCRIPTS.arc2Arrive = [
  { who: 'melur', text: 'Master Wang! After weeks on the northeast monsoon, the salt pans of Penghu gleam on our port bow — we have reached the Taiwan Strait!' },
  { who: 'player', text: 'Look east across the dark water of the Black Ditch... even from Penghu, the towering crest of Mount Dazhi rises through the clouds!' },
  { who: 'melur', text: 'Let’s moor at Penghu Inspectorate first to speak with Inspector Xu — and load 6 Yuan Porcelain before we cross to Liuqiu.' },
];
SCRIPTS.arc2Amay = [
  { who: 'amay', name: 'Elder A-May — Mountain Guide', text: 'Welcome to Mount Dazhi Cove, scholar from Quanzhou. Few strangers climb our sulfur ridges with a brush instead of a spear.' },
  { who: 'player', text: 'I have noted your mountain sulfur, sweet beeswax, and shining gold-sand streams. Truly, Liuqiu’s richness rivals any port in the South Sea!' },
];
SCRIPTS.arc2Finale = [
  { who: 'player', text: 'Master Lin — the second scroll is written. Rafts and reef, salt and sulfur, the chief who would not kneel, and the mountain seen from Penghu.' },
  { who: 'lin', name: 'Master Lin — Quanzhou Factor', text: '"As for the various foreign countries across the sea, they truly begin from here" — your own first line, Wang Dayuan. Now the eastern sea has a voice too.' },
  { who: 'player', text: '海外諸國，蓋由此始 — beyond Temasek, beyond Liuqiu, the chart goes on forever.' },
];
/* ---------- Hidden Lanyu Rescue & Hidden Chapter 3: Sengjiala / Sri Lanka ---------- */
SCRIPTS.anulaRescue = [
  { who: 'anula',  text: 'Praise the skies — a friendly sail! I am Lady Anula, royal emissary from Gaolangbu in Sengjiala — the Island of the Lion!' },
  { who: 'player', text: 'Sengjiala — Sri Lanka! How did a Sinhalese spice-ship end up wrecked behind Lanyu in the Taiwan Strait?' },
  { who: 'anula',  text: 'A fierce typhoon blew us east past Temasek and drove us onto this hidden volcanic reef. Finish your Liuqiu chronicle, Master Wang — then please, sail me home to Sengjiala!' },
  { who: 'melur',  text: 'Lady Anula is safely aboard the Quanzhou Star! Once we append the Liuqiu scroll at Temasek Harbour, a hidden voyage to Sri Lanka will unlock!' },
];
SCRIPTS.arc3Unlock = [
  { who: 'anula',  text: 'Your Liuqiu scroll is complete, Master Wang! Now the monsoon blows westward — will you escort me home across the Indian Ocean to Gaolangbu?' },
  { who: 'player', text: 'Singapura means Lion City, and Sengjiala means Lion Island... How could a chronicler refuse to chart the second Lion? Set sails for Sri Lanka!' },
  { who: 'lin', name: 'Master Lin — Quanzhou Factor', text: 'Pack Temasek lakawood or Taiwan sulfur if you can, Wang — Ceylon ports pay exotic fortunes for goods from the Eastern Sea!' },
];
SCRIPTS.arc3Arrive = [
  { who: 'anula',  text: 'Breathe that wind, Master Wang — wild cinnamon, jasmine, and the misty crown of Sri Pada! We have reached Sengjiala!' },
  { who: 'player', text: 'I wrote parts of my Daoyi Zhilüe on these very shores years ago... Yet I see war-catamarans flying northern banners near Mannar.' },
  { who: 'anula',  text: 'King Aryacakravarti of Jaffna has closed the pearl straits! Quickly — dock at Gaolangbu (Colombo) to meet Minister Alagakkonara!' },
];
SCRIPTS.arc3MeetCourt = [
  { who: 'alaga',  text: 'Lady Anula returns unharmed! Scholar Wang Dayuan of Quanzhou, the court of Sengjiala honors your courage — accept 250 Gold and our royal sapphire seal!' },
  { who: 'anula',  text: 'Minister, we spotted Jaffna’s patrol fleet blocking the Mannar Pearl Banks. How fares the realm?' },
  { who: 'alaga',  text: 'King Aryacakravarti demands steep tolls across the northern strait. Yet a famed Moroccan traveler — Ibn Battuta — is resting at Galle Harbour before climbing Sri Pada! Seek his counsel, settle the Jaffna dispute, and chart our sacred island!' },
  { who: 'player', text: 'Ibn Battuta of Tangier is HERE in Galle?! The chronicler of the Rihla and the author of Daoyi Zhilüe meeting on Lion Island — I must sail south at once!' },
];
SCRIPTS.arc3Battuta = [
  { who: 'battuta', text: 'Salaam, traveler! Wait — Quanzhou celadon, Yuan brush-box... are you Wang Dayuan, chronicler of the Eastern Seas?!' },
  { who: 'player',  text: 'And you are Sheikh Ibn Battuta of Tangier! My Quanzhou Star has followed the monsoon from Penghu and Temasek; yours from Morocco, Delhi, and the Maldives!' },
  { who: 'battuta', text: 'Tomorrow I climb Sri Pada to see the sacred footprint. Take my Maghreb Astrolabe, brother scholar — together our books span the entire known sea!' },
  { who: 'player',  text: 'An honor for the ages! Now I shall settle King Aryacakravarti’s pearl-sea blockade and complete my Ceylon scroll.' },
];
SCRIPTS.cholaDefeat = [
  { who: 'arya', name: 'Admiral Chola-Vira', text: 'Stand down! This Yuan scholar’s swivel-guns out-sail our fastest war-catamarans! Tell Gaolangbu the Mannar Pearl Banks are open!' },
  { who: 'anula', text: 'The blockade is broken — Mannar’s waters are free for every merchant ship!' },
];
SCRIPTS.arc3Truce = [
  { who: 'arya',   text: 'Six chests of finest Gaolangbu Ceylon Cinnamon... and the personal seal of Ibn Battuta’s fellow scholar? Very well — Jaffna grants your ships free passage across the Mannar Pearl Banks!' },
  { who: 'player', text: 'May the pearls of Mannar and the cinnamon of Gaolangbu enrich all who sail in peace, Your Majesty.' },
];
SCRIPTS.arc3Finale = [
  { who: 'alaga',   text: 'Lady Anula is home, the Mannar straits stand open, and your third scroll captures the soul of Sengjiala — Lion Island!' },
  { who: 'battuta', text: 'I shall write your name into my Rihla, Wang Dayuan — the navigator who joined Singapura (the Lion City), Liuqiu, and Sengjiala (the Lion Island) in one grand chronicle.' },
  { who: 'anula',   text: 'Whenever the monsoon shifts, Gaolangbu’s beacons will always burn for the Quanzhou Star.' },
  { who: 'player',  text: 'Three seas, two Lions, one endless horizon — let the Daoyi Zhilüe endure for seven hundred years!' },
];

/* Saves live on the app's server, one per Reddit player (see save.ts for when they don't). */
const saveSlot = createSaveSlot(SAVE_KEY);
let savedRaw = null; // the saved voyage as JSON, as localStorage held it before

function initSaves() {
  saveSlot.load().then(raw => {
    savedRaw ??= raw; // a voyage saved while this loaded is newer
    $('#continueBtn').hidden = !loadSavedGame();
  }, () => toast('COULD NOT LOAD YOUR SAVED VOYAGE. RELOAD TO TRY AGAIN.'));
}

function saveGame() {
  const raw = JSON.stringify(state);
  saveSlot.save(raw).then(() => {
    savedRaw = raw;
    $('#continueBtn').hidden = !loadSavedGame();
    toast('VOYAGE SAVED TO LOGBOOK!');
    sfx('coin');
  }, () => toast('SAVE FAILED. PLEASE TRY AGAIN.'));
}
function loadSavedGame() {
  try {
    const raw = savedRaw;
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.gold === 'number' && typeof parsed.x === 'number') return parsed;
  } catch (_) {}
  return null;
}

/* ═══════════════════ MODULE 4: SIMULATION, COMBAT & PIXEL RENDERER ═══════════════════ */
const canvas = $('#game');
const ctx = canvas.getContext('2d');
const miniCv = $('#minimap');
const miniCtx = miniCv.getContext('2d');
const windCv = $('#windCanvas');
const windCtx = windCv.getContext('2d');

let viewW = 640, viewH = 360, pxScale = 2;
let camX = 0, camY = 0;
let worldTime = 0;
let shakeAmt = 0;
let hitFreeze = 0;
let splashThrottle = 0;
let dockCooldown = 0;
let fireCooldown = 0;
let activePort = null;
let nearPort = null;
let nearDiscovery = null;
let waypoint = null;
let wiraTaunted = false;

/* ---------- PixelFX Layer Buffers & Registries ---------- */
const fxLayerCv = document.createElement('canvas');
const fxLayerCtx = fxLayerCv.getContext('2d');
let seaFxFrame = null, topFxFrame = null, uiFxFrame = null, fxImgData = null;

const seaFxSet = new Set(); // world-space under ships (whirlpool, waterfall, critters, ripples)
const topFxSet = new Set(); // world-space over ships (muzzle, sparks, blasts, discovery stars, coins, weather)
const uiFxSet  = new Set(); // screen-space banners & victory fireworks

const CANNON_RANGE = 160;
const discoveryStarMap = new Map(); // discId -> fx
let squallTimer = 46;
let isSquall = false;
let squallAlpha = 0;
const rainRings = [];
let autoFire = true;
let combatTarget = null;
let nearestHostile = null;
let orbitHintShown = false;

function ensureFxBuffers() {
  if (seaFxFrame && seaFxFrame.w === viewW && seaFxFrame.h === viewH) return;
  fxLayerCv.width = viewW;
  fxLayerCv.height = viewH;
  fxLayerCtx.imageSmoothingEnabled = false;
  seaFxFrame = createFrame(viewW, viewH);
  topFxFrame = createFrame(viewW, viewH);
  uiFxFrame  = createFrame(viewW, viewH);
  fxImgData  = new ImageData(viewW, viewH);
}

function playSeaFx(mod, opts, ttl = 0) {
  const fx = createFx(mod, { seed: fxSeed(), light: 0.45, ...opts });
  if (ttl > 0) fx._stopAt = ttl;
  seaFxSet.add(fx);
  return fx;
}

function playTopFx(mod, opts, ttl = 0) {
  const fx = createFx(mod, { seed: fxSeed(), light: 0.55, ...opts });
  if (ttl > 0) fx._stopAt = ttl;
  topFxSet.add(fx);
  return fx;
}

function playUiFx(mod, opts) {
  const fx = createFx(mod, {
    x: Math.round(viewW / 2),
    y: Math.round(viewH * 0.28),
    seed: fxSeed(),
    light: 0.5,
    ...opts,
  });
  uiFxSet.add(fx);
  return fx;
}

function celebrateBanner(text) {
  playUiFx(questCompleteFx, { text, palette: PAL.gold });
}

function launchSingaFireworks(worldAnchorX, worldAnchorY) {
  if (reducedMotion) return;
  const cols = [PAL.gold, PAL.fire, PAL.water, PAL.holy];
  for (let i = 0; i < 4; i++) {
    setTimeout(() => {
      playTopFx(fireworkBurst, {
        x: worldAnchorX + (Math.random() - 0.5) * 140,
        y: worldAnchorY - 20 + (Math.random() - 0.5) * 70,
        palette: cols[i % cols.length],
        core: PAL.gold,
        light: 0.65,
      });
    }, i * 320);
  }
}

function inFxView(x, y, pad = 180) {
  return x >= camX - pad && x <= camX + viewW + pad && y >= camY - pad && y <= camY + viewH + pad;
}

function stepFxSet(set, dt, worldSpace = true) {
  for (const fx of set) {
    if (fx._stopAt !== undefined) {
      fx._stopAt -= dt;
      if (fx._stopAt <= 0 && !fx._stopped) { fx._stopped = true; fx.stop(); }
    }
    // Always advance one-shots or stopping loops; cull distant persistent ambient loops
    const shouldStep = !worldSpace || fx._stopped || fx._stopAt !== undefined || !fx.meta?.loop ||
      fx._screenFollow || inFxView(fx.options.x ?? camX, fx.options.y ?? camY, 200);
    if (shouldStep) fx.update(dt);
    if (fx.done()) set.delete(fx);
  }
}

function drawFxLayer(frame, set, ox, oy, lightK = 0.65) {
  if (set.size === 0) return;
  clearFrame(frame);
  frame.ox = ox;
  frame.oy = oy;
  let drew = false;
  for (const fx of set) {
    if ((ox !== 0 || oy !== 0) && !fx._screenFollow && !inFxView(fx.options.x ?? ox, fx.options.y ?? oy, 200)) continue;
    fx.draw(frame, 'back');
    drew = true;
  }
  if (!drew) return;
  for (const fx of set) {
    if ((ox !== 0 || oy !== 0) && !fx._screenFollow && !inFxView(fx.options.x ?? ox, fx.options.y ?? oy, 200)) continue;
    fx.draw(frame, 'front');
  }
  composite(frame, fxImgData.data, null, lightK);
  fxLayerCtx.putImageData(fxImgData, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(fxLayerCv, 0, 0);
  ctx.restore();
}

const keys = new Set();
const npcs = [];
const shots = [];
const particles = [];
const floatTexts = [];
const crates = [];
const creatures = [];

function spawnRandomWater(minDistFromHarbour = 220) {
  const hb = PORTS[0];
  for (let tries = 0; tries < 200; tries++) {
    const x = 96 + Math.random() * (WORLD_W - 192);
    const y = 96 + Math.random() * (WORLD_H - 192);
    if (isWaterXY(x, y, 14) && dist(x, y, hb.x, hb.y) >= minDistFromHarbour) {
      return { x, y };
    }
  }
  return { x: hb.leaveX, y: hb.leaveY };
}

function initEntities() {
  npcs.length = 0; shots.length = 0; particles.length = 0; floatTexts.length = 0; crates.length = 0; creatures.length = 0;
  seaFxSet.clear(); topFxSet.clear(); uiFxSet.clear(); discoveryStarMap.clear(); rainRings.length = 0;
  squallTimer = 46; isSquall = false; squallAlpha = 0; hitFreeze = 0;
  combatTarget = null; nearestHostile = null; waypoint = null;
  wiraTaunted = false;

  // 1. Active Region Sea Landmarks (Temasek: Long Ya Men & Pancur Larangan | Taiwan: Black Ditch & Mount Dazhi Falls)
  const lm = REGIONS[currentRegionId].landmarks;
  if (lm.whirlpool) playSeaFx(whirlpoolFx, { x: lm.whirlpool.x, y: lm.whirlpool.y, palette: PAL.water, light: 0.4 });
  if (lm.waterfall) playSeaFx(waterfallFx, { x: lm.waterfall.x, y: lm.waterfall.y, height: lm.waterfall.height, width: 9, ledge: true, palette: PAL.water, light: 0.45 });

  // 2. Uncharted Discovery Power-Star Beacons for THIS Map
  for (const d of DISCOVERIES) {
    if (state && state.discoveries[d.id]) continue;
    const star = playTopFx(powerStar, { x: Math.round(d.x), y: Math.round(d.y + 4), palette: PAL.gold, light: 0.5 });
    discoveryStarMap.set(d.id, star);
  }

  // 3. 7 Friendly Merchant Junks sailing between ports of THIS Map
  for (let i = 0; i < 7; i++) {
    const p = spawnRandomWater(160);
    const dest = PORTS[i % PORTS.length];
    npcs.push({
      id: 'trader_' + i, kind: 'trader', sprite: 'trader',
      x: p.x, y: p.y, a: Math.random() * TAU, v: 36,
      hull: 50, maxHull: 50, tx: dest.leaveX, ty: dest.leaveY,
      retarget: 3 + Math.random() * 5, fireCD: 0, flash: 0, respawn: 0,
    });
  }
  // 4. 5 Strait Corsairs / Raiders
  for (let i = 0; i < 5; i++) {
    const p = spawnRandomWater(340);
    npcs.push({
      id: 'pirate_' + i, kind: 'pirate', sprite: 'pirate',
      x: p.x, y: p.y, a: Math.random() * TAU, v: 42,
      hull: 55, maxHull: 55, tx: p.x, ty: p.y,
      retarget: 2 + Math.random() * 4, fireCD: 1.5, flash: 0, respawn: 0,
    });
  }
  // 5. Region Boss: Temasek -> Wira/Si Hitam | Taiwan -> Capt. Hei Lang (holds Lady Meera!) | Goa -> Sultan Jamal's War-Dhow
  if (currentRegionId === 'temasek') {
    const bossDef = curCampaign().boss;
    const rhu = PORTS.find(p => p.id === 'rhu');
    let bx = rhu.leaveX + 40, by = rhu.leaveY + 95;
    if (!isWaterXY(bx, by, 14)) { const sp = spawnRandomWater(450); bx = sp.x; by = sp.y; }
    npcs.push({
      id: state.captainId === 'wira' ? 'hitam' : 'wira',
      kind: 'boss', sprite: 'boss',
      name: `${bossDef.ship} (${bossDef.name})`, label: bossDef.name,
      x: bx, y: by, a: Math.PI, v: 46,
      hull: 150, maxHull: 150, tx: bx, ty: by,
      retarget: 2, fireCD: 1.5, flash: 0, respawn: 0,
      homeX: bx, homeY: by,
    });
  } else if (currentRegionId === 'taiwan') {
    const pish = PORTS.find(p => p.id === 'pisheye');
    let bx = pish ? pish.leaveX - 50 : 1200, by = pish ? pish.leaveY - 80 : 1150;
    if (!isWaterXY(bx, by, 14)) { const sp = spawnRandomWater(380); bx = sp.x; by = sp.y; }
    npcs.push({
      id: 'heilang', kind: 'boss', sprite: 'boss',
      name: 'Black-Tide Raider (Hei Lang)', label: 'CAPT. HEI LANG',
      x: bx, y: by, a: -Math.PI / 2, v: 46,
      hull: 120, maxHull: 120, tx: bx, ty: by,
      retarget: 3, fireCD: 1.6, flash: 0, respawn: 0,
      homeX: bx, homeY: by,
    });
  } else if (currentRegionId === 'lanka') {
    const jaf = PORTS.find(p => p.id === 'jaffna');
    let bx = jaf ? jaf.leaveX - 55 : 1020, by = jaf ? jaf.leaveY + 35 : 520;
    if (!isWaterXY(bx, by, 14)) { const sp = spawnRandomWater(380); bx = sp.x; by = sp.y; }
    npcs.push({
      id: 'cholavira', kind: 'boss', sprite: 'boss',
      name: 'Mannar Patrol Fleet (Chola-Vira)', label: 'CHOLA-VIRA',
      x: bx, y: by, a: Math.PI, v: 48,
      hull: 160, maxHull: 160, tx: bx, ty: by,
      retarget: 3, fireCD: 1.5, flash: 0, respawn: 0,
      homeX: bx, homeY: by,
    });
  }

  // 6. Miniature Map-Scale Fish Shoals (tiny 1-2px fish clusters, much smaller than a 22px ship!)
  for (let i = 0; i < 8; i++) {
    const p = spawnRandomWater(180);
    creatures.push({ x: p.x, y: p.y, a: Math.random() * TAU, phase: Math.random() * TAU });
  }
}

function addFloatText(x, y, text, color = '#ffe07d') {
  floatTexts.push({ x, y, text, color, life: 1.25, max: 1.25 });
}

function addSplash(x, y, col = '#b8f0fa', count = 5) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * TAU, sp = 14 + Math.random() * 28;
    particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      sz: 2 + ((Math.random() * 2) | 0), col, life: 0.45 + Math.random() * 0.25, max: 0.7,
    });
  }
}

function isBossDefeated(s) {
  if (s.kind !== 'boss') return false;
  if (s.id === 'heilang') return !!(state && state.arc2 && state.arc2.heilangDefeated);
  if (s.id === 'cholavira') return !!(state && state.arc3 && state.arc3.truce);
  return !!(state && state.wiraDefeated);
}

function findNearestHostile(maxDist = CANNON_RANGE) {
  let best = null, bestD = maxDist;
  for (const s of npcs) {
    if (s.kind === 'trader' || s.hull <= 0 || isBossDefeated(s)) continue;
    const d = dist(state.x, state.y, s.x, s.y);
    if (d <= bestD) { bestD = d; best = s; }
  }
  return best;
}

function isBroadsideAligned(target) {
  if (!target) return false;
  const toEnemy = Math.atan2(target.y - state.y, target.x - state.x);
  const rel = Math.abs(angDiff(state.a, toEnemy));
  // Port or starboard beam (~50°..130° off the bow) = true naval broadside!
  return rel >= 0.86 && rel <= 2.28;
}

function fireBroadside(fromPlayer = true, shooter = null, aimTarget = null) {
  if (fromPlayer) {
    if (mode !== 'playing' || fireCooldown > 0) return false;
    const ship = curShip();
    const tgt = aimTarget || (combatTarget && combatTarget.hull > 0 ? combatTarget : findNearestHostile(CANNON_RANGE + 24));
    fireCooldown = 0.62;
    const guns = ship.guns;
    const fx = Math.cos(state.a), fy = Math.sin(state.a);

    if (tgt) {
      // Smart aimed broadside with subtle velocity lead + tactical broadside CRIT bonus!
      const d = dist(state.x, state.y, tgt.x, tgt.y);
      const tFlight = clamp(d / 285, 0.05, 0.55);
      const enemySpd = tgt.kind === 'boss' ? 54 : 48;
      const lx = tgt.x + Math.cos(tgt.a) * enemySpd * tFlight * 0.65;
      const ly = tgt.y + Math.sin(tgt.a) * enemySpd * tFlight * 0.65;
      const baseAng = Math.atan2(ly - state.y, lx - state.x);
      const broadside = isBroadsideAligned(tgt);
      const dmgMult = curCaptain().dmgMult * (broadside ? 1.35 : 1.0);
      const spread = broadside
        ? (guns === 1 ? [-0.10, 0.10] : guns === 2 ? [-0.14, 0, 0.14] : [-0.18, -0.06, 0.06, 0.18])
        : (guns === 1 ? [0] : guns === 2 ? [-0.09, 0.09] : [-0.13, 0, 0.13]);

      for (const off of spread) {
        const ang = baseAng + off;
        shots.push({
          x: state.x + Math.cos(ang) * 10, y: state.y + Math.sin(ang) * 10,
          vx: Math.cos(ang) * 285 + fx * state.v * 0.2,
          vy: Math.sin(ang) * 285 + fy * state.v * 0.2,
          dmg: Math.round(ship.dmg * dmgMult), mine: true, crit: broadside, life: 0.95,
        });
      }
      if (broadside) addFloatText(state.x, state.y - 16, 'BROADSIDE!', '#ffe07d');
      playTopFx(muzzleShotgun, {
        x: Math.round(state.x + Math.cos(baseAng) * 11),
        y: Math.round(state.y + Math.sin(baseAng) * 11 + 4),
        angle: baseAng,
        height: 6,
        light: broadside ? 0.6 : 0.45,
      });
    } else {
      // Free manual volley when no enemy in range
      const angles = guns === 1 ? [0, Math.PI / 2, -Math.PI / 2]
                   : guns === 2 ? [0, Math.PI / 2 - 0.12, Math.PI / 2 + 0.12, -Math.PI / 2 - 0.12, -Math.PI / 2 + 0.12]
                   : [0, -0.14, 0.14, Math.PI / 2 - 0.15, Math.PI / 2, Math.PI / 2 + 0.15, -Math.PI / 2];
      for (const off of angles) {
        const ang = state.a + off;
        shots.push({
          x: state.x + Math.cos(ang) * 10, y: state.y + Math.sin(ang) * 10,
          vx: Math.cos(ang) * 280 + fx * state.v * 0.3,
          vy: Math.sin(ang) * 280 + fy * state.v * 0.3,
          dmg: Math.round(ship.dmg * curCaptain().dmgMult), mine: true, crit: false, life: 0.95,
        });
      }
      playTopFx(muzzleShotgun, {
        x: Math.round(state.x + fx * 11),
        y: Math.round(state.y + fy * 11 + 4),
        angle: state.a,
        height: 6,
        light: 0.5,
      });
    }
    if (!reducedMotion) shakeAmt = Math.min(6, shakeAmt + 2.0);
    sfx('cannon');
    return true;
  } else if (shooter) {
    const ang = Math.atan2(state.y - shooter.y, state.x - shooter.x) + (Math.random() - 0.5) * 0.22;
    shots.push({
      x: shooter.x + Math.cos(ang) * 10, y: shooter.y + Math.sin(ang) * 10,
      vx: Math.cos(ang) * 210, vy: Math.sin(ang) * 210,
      dmg: shooter.kind === 'boss' ? 12 : 7, mine: false, life: 1.0,
    });
    playTopFx(muzzleShotgun, {
      x: Math.round(shooter.x + Math.cos(ang) * 10),
      y: Math.round(shooter.y + Math.sin(ang) * 10 + 4),
      angle: ang,
      height: 6,
      light: 0.4,
    });
    sfx('cannon');
  }
  return false;
}

function ensureWaterSafety() {
  if (isWaterXY(state.x, state.y, 6)) return;
  for (let r = 8; r <= 640; r += 8) {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      const nx = state.x + Math.cos(a) * r, ny = state.y + Math.sin(a) * r;
      if (isWaterXY(nx, ny, 8)) {
        state.x = nx; state.y = ny;
        return;
      }
    }
  }
  state.x = PORTS[0].leaveX; state.y = PORTS[0].leaveY;
}

function updateSimulation(dt) {
  worldTime += dt;
  dockCooldown = Math.max(0, dockCooldown - dt);
  fireCooldown = Math.max(0, fireCooldown - dt);
  shakeAmt = Math.max(0, shakeAmt - dt * 18);

  // Day/Night clock & provisions
  state.dayClock += dt * 0.0085; // ~2 minutes per full tropical day
  if (state.dayClock >= 1) {
    state.dayClock -= 1;
    state.day += 1;
    state.marketShift += 1;
    state.food = Math.max(0, state.food - 4);
    state.water = Math.max(0, state.water - 5);
    if (state.food <= 15 || state.water <= 15) {
      toast('LOW PROVISIONS! RESTOCK FOOD & WATER AT ANY PORT!');
    }
  }

  // Monsoon wind gentle shift
  state.windTimer -= dt;
  if (state.windTimer <= 0) {
    state.windTimer = 18 + Math.random() * 14;
    state.windDir = (state.windDir + (Math.random() - 0.5) * 1.1 + TAU) % TAU;
  }

  // Player controls (ALWAYS responsive, can turn even while stationary!)
  const ship = curShip();
  const up = keys.has('w') || keys.has('arrowup');
  const dn = keys.has('s') || keys.has('arrowdown');
  const lt = keys.has('a') || keys.has('arrowleft');
  const rt = keys.has('d') || keys.has('arrowright');

  if (up || dn || lt || rt) { waypoint = null; combatTarget = null; }
  if (combatTarget && (combatTarget.hull <= 0 || isBossDefeated(combatTarget))) {
    combatTarget = null;
  }

  const windBoost = 0.80 + 0.45 * Math.max(0, Math.cos(angDiff(state.a, state.windDir)));
  const supplyFactor = (state.food <= 0 || state.water <= 0) ? 0.65 : 1.0;
  const maxSpeed = ship.speed * curCaptain().speedMult * windBoost * supplyFactor;

  let targetV = 0;
  if (lt) state.a -= ship.turn * dt;
  if (rt) state.a += ship.turn * dt;

  if (up) {
    targetV = maxSpeed;
  } else if (dn) {
    targetV = -maxSpeed * 0.36;
  } else if (combatTarget) {
    // Tactical Broadside Orbit around locked enemy (keeps enemy at ~100px on your beam!)
    const dxE = combatTarget.x - state.x, dyE = combatTarget.y - state.y;
    const dE = Math.hypot(dxE, dyE);
    const toEnemy = Math.atan2(dyE, dxE);
    const orbitRadius = 102;
    // Choose orbit direction closest to our current heading so turning feels natural
    const ccw = toEnemy + Math.PI / 2, cw = toEnemy - Math.PI / 2;
    const tangent = Math.abs(angDiff(state.a, ccw)) <= Math.abs(angDiff(state.a, cw)) ? ccw : cw;
    const radialBias = clamp((dE - orbitRadius) / 65, -0.75, 0.95);
    const wantA = Math.atan2(
      Math.sin(tangent) + Math.sin(toEnemy) * radialBias,
      Math.cos(tangent) + Math.cos(toEnemy) * radialBias
    );
    const diff = angDiff(state.a, wantA);
    state.a += clamp(diff, -ship.turn * 1.25 * dt, ship.turn * 1.25 * dt);
    targetV = maxSpeed * 0.88;
  } else if (waypoint) {
    const d = dist(state.x, state.y, waypoint.x, waypoint.y);
    if (d < 16) {
      waypoint = null;
      targetV = 0;
    } else {
      const wantA = Math.atan2(waypoint.y - state.y, waypoint.x - state.x);
      const diff = angDiff(state.a, wantA);
      state.a += clamp(diff, -ship.turn * 1.25 * dt, ship.turn * 1.25 * dt);
      targetV = maxSpeed * (Math.abs(diff) > 1.3 ? 0.45 : 1.0);
    }
  }

  state.v = lerp(state.v, targetV, Math.min(1, dt * 4.5));
  if (Math.abs(state.v) < 1 && targetV === 0) state.v = 0;

  // Axis-separated sliding collision so the ship glides smoothly along beaches!
  const dx = Math.cos(state.a) * state.v * dt;
  const dy = Math.sin(state.a) * state.v * dt;
  let moved = false;
  if (isWaterXY(state.x + dx, state.y, 7)) { state.x += dx; moved = true; }
  if (isWaterXY(state.x, state.y + dy, 7)) { state.y += dy; moved = true; }
  if (!moved && Math.abs(state.v) > 5) {
    state.v *= 0.4;
    if (waypoint) {
      // Gently steer around headland if auto-sailing hits coast
      state.a += 0.9 * dt;
    }
  }
  state.x = clamp(state.x, 32, WORLD_W - 32);
  state.y = clamp(state.y, 32, WORLD_H - 32);
  ensureWaterSafety();

  // Wake particles
  if (Math.abs(state.v) > 25 && Math.random() < 0.45) {
    particles.push({
      x: state.x - Math.cos(state.a) * 10 + (Math.random() - 0.5) * 4,
      y: state.y - Math.sin(state.a) * 10 + (Math.random() - 0.5) * 4,
      vx: -Math.cos(state.a) * 8, vy: -Math.sin(state.a) * 8,
      sz: 2, col: '#9ce6f2', life: 0.5, max: 0.5,
    });
  }

  // NPCs update
  for (const s of npcs) {
    if (isBossDefeated(s)) continue;
    if (s.hull <= 0) {
      s.respawn -= dt;
      if (s.respawn <= 0 && s.kind !== 'boss') {
        const sp = spawnRandomWater(360);
        s.x = sp.x; s.y = sp.y; s.hull = s.maxHull;
      }
      continue;
    }
    s.flash = Math.max(0, s.flash - dt);
    s.fireCD = Math.max(0, s.fireCD - dt);
    s.retarget -= dt;

    const dPlayer = dist(s.x, s.y, state.x, state.y);
    if (s.kind === 'boss') {
      if (s.id !== 'heilang' && s.id !== 'cholavira' && dPlayer < 210 && !wiraTaunted && state.storyStep >= 1) {
        wiraTaunted = true;
        startDialog(campaignScript('taunt'), null, 'playing');
      }
      if (dPlayer < 260) {
        s.tx = state.x; s.ty = state.y;
        if (dPlayer < 165 && s.fireCD <= 0) {
          fireBroadside(false, s);
          s.fireCD = 1.65;
        }
      } else if (s.retarget <= 0) {
        s.retarget = 5;
        s.tx = s.homeX + (Math.random() - 0.5) * 260;
        s.ty = s.homeY + (Math.random() - 0.5) * 220;
      }
    } else if (s.kind === 'pirate') {
      if (dPlayer < 210) {
        s.tx = state.x; s.ty = state.y;
        if (dPlayer < 145 && s.fireCD <= 0) {
          fireBroadside(false, s);
          s.fireCD = 2.1;
        }
      } else if (s.retarget <= 0) {
        s.retarget = 4 + Math.random() * 5;
        const sp = spawnRandomWater(260);
        s.tx = sp.x; s.ty = sp.y;
      }
    } else if (s.retarget <= 0) {
      s.retarget = 6 + Math.random() * 6;
      const dp = PORTS[(Math.random() * PORTS.length) | 0];
      s.tx = dp.leaveX; s.ty = dp.leaveY;
    }

    const wantA = Math.atan2(s.ty - s.y, s.tx - s.x);
    s.a += clamp(angDiff(s.a, wantA), -1.6 * dt, 1.6 * dt);
    const spd = (s.kind === 'boss' ? 54 : s.kind === 'pirate' ? 48 : 34);
    const nx = s.x + Math.cos(s.a) * spd * dt;
    const ny = s.y + Math.sin(s.a) * spd * dt;
    if (isWaterXY(nx, ny, 7)) { s.x = nx; s.y = ny; }
    else { s.a += 1.8 * dt; s.retarget = 0; }
  }

  // Miniature fish shoals ambient swim
  for (const cr of creatures) {
    cr.phase += dt * 3.2;
    cr.a += Math.sin(worldTime * 0.6 + cr.phase) * 0.45 * dt;
    const nx = cr.x + Math.cos(cr.a) * 16 * dt;
    const ny = cr.y + Math.sin(cr.a) * 16 * dt;
    if (isWaterXY(nx, ny, 14)) { cr.x = nx; cr.y = ny; }
    else cr.a += 1.5;
  }

  // Dynamic Full-Viewport Monsoon Weather & Auto-Swivel Gunners
  splashThrottle = Math.max(0, splashThrottle - dt);
  if (!reducedMotion) {
    squallTimer -= dt;
    if (squallTimer <= 0) {
      isSquall = !isSquall;
      squallTimer = isSquall ? (15 + Math.random() * 6) : (60 + Math.random() * 25);
      if (isSquall) toast('A PASSING MONSOON SQUALL SWEEPS THE STRAIT!');
    }
    squallAlpha = lerp(squallAlpha, isSquall ? 1 : 0, Math.min(1, dt * 1.2));
    if (squallAlpha > 0.15 && Math.random() < squallAlpha * 0.65) {
      rainRings.push({
        x: camX + Math.random() * viewW,
        y: camY + Math.random() * viewH,
        t: 0, max: 0.45 + Math.random() * 0.2,
      });
    }
    for (let i = rainRings.length - 1; i >= 0; i--) {
      rainRings[i].t += dt;
      if (rainRings[i].t >= rainRings[i].max) rainRings.splice(i, 1);
    }
  } else {
    squallAlpha = 0;
    rainRings.length = 0;
  }

  // Auto-Swivel Gunners: automatically fire when any hostile enters cannon range!
  nearestHostile = (combatTarget && combatTarget.hull > 0 && dist(state.x, state.y, combatTarget.x, combatTarget.y) <= CANNON_RANGE)
    ? combatTarget
    : findNearestHostile(CANNON_RANGE);
  if (autoFire && nearestHostile && fireCooldown <= 0) {
    fireBroadside(true, null, nearestHostile);
  }

  // Cannonballs
  for (let i = shots.length - 1; i >= 0; i--) {
    const b = shots[i];
    const expired = (b.life - dt) <= 0;
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    let dead = expired;
    const hitLand = !dead && !isWaterXY(b.x, b.y, 2);
    if (hitLand) {
      addSplash(b.x, b.y, '#e3cb88', 4);
      dead = true;
    }
    if (expired && splashThrottle <= 0) {
      playTopFx(waterSplash, { x: Math.round(b.x), y: Math.round(b.y + 4), stone: false, palette: PAL.water, light: 0.3 });
      splashThrottle = 0.12;
    }
    if (!dead && b.mine) {
      for (const s of npcs) {
        if (s.hull <= 0 || isBossDefeated(s)) continue;
        if (s.kind === 'trader') continue; // don't shoot peaceful junks
        const hitR = s.kind === 'boss' ? 18 : 13;
        if (dist(b.x, b.y, s.x, s.y) < hitR) {
          s.hull -= b.dmg; s.flash = 0.25; dead = true;
          playTopFx(hitSpark, {
            x: Math.round(s.x), y: Math.round(s.y + 4),
            flip: b.vx < 0, height: 8, light: 0.6,
          });
          playTopFx(damageNumber, {
            x: Math.round(s.x), y: Math.round(s.y - 4),
            text: `-${b.dmg}`, light: 0.45,
          });
          if (!reducedMotion) {
            hitFreeze = Math.max(hitFreeze, s.hull <= 0 ? 0.11 : 0.045);
            shakeAmt = Math.min(7, shakeAmt + 2.5);
          }
          sfx('hit');
          if (s.hull <= 0) {
            if (!reducedMotion) shakeAmt = Math.min(9, shakeAmt + 4.5);
            playSeaFx(waterRipples, { x: Math.round(s.x), y: Math.round(s.y + 4), palette: PAL.water, light: 0.35 }, 2.6);
            if (s.kind === 'boss') {
              playTopFx(barrelExplosion, { x: Math.round(s.x), y: Math.round(s.y + 8), light: 0.75 });
              state.piratesSunk += 1;
              if (s.id === 'heilang') {
                state.arc2.heilangDefeated = true;
                state.gold += 220; state.fame += 65;
                celebrateBanner('HEI LANG SUNK!');
                toast('CAPTAIN HEI LANG SUNK! +220G — CHECK THE HIDDEN COVE BEHIND LANYU ISLE!');
              } else if (s.id === 'cholavira') {
                state.arc3.truce = true;
                state.gold += 300; state.fame += 90;
                checkArc3Advance();
                celebrateBanner('MANNAR FREED!');
                startDialog(SCRIPTS.cholaDefeat, () => {
                  toast('CHOLA-VIRA WITHDRAWS! MANNAR PEARL BANKS ARE OPEN!');
                  sfx('fanfare');
                }, 'playing');
              } else {
                const camp = curCampaign();
                state.wiraDefeated = true;
                state.gold += 220;
                state.fame += 60;
                if (camp.boss.awardsSeal) { state.relics.seal = true; checkStoryAdvance(); }
                celebrateBanner(camp.boss.awardsSeal ? 'PROOF SEIZED!' : 'BOSS SHIP SUNK!');
                startDialog(campaignScript('defeat'), () => {
                  toast(`${curCampaign().boss.name} DEFEATED! +220 GOLD!`);
                  sfx('fanfare');
                }, 'playing');
              }
            } else {
              playTopFx(smallExplosion, { x: Math.round(s.x), y: Math.round(s.y + 6), size: 0.85, light: 0.65 });
              s.respawn = 24;
              state.piratesSunk += 1;
              state.fame += 12;
              const coinFx = playTopFx(coinSpin, { x: Math.round(s.x), y: Math.round(s.y + 4), palette: PAL.gold, light: 0.45 });
              crates.push({ x: s.x, y: s.y, gold: 45 + ((Math.random() * 40) | 0), life: 35, coinFx });
              addFloatText(s.x, s.y - 20, 'SUNK! +12 FAME', '#7ee0ff');
            }
          }
          break;
        }
      }
    } else if (!dead && !b.mine) {
      if (dist(b.x, b.y, state.x, state.y) < 13) {
        state.hull = Math.max(0, state.hull - b.dmg);
        dead = true;
        playTopFx(hitSpark, {
          x: Math.round(state.x), y: Math.round(state.y + 4),
          flip: b.vx < 0, height: 8, light: 0.6,
        });
        playTopFx(damageNumber, {
          x: Math.round(state.x), y: Math.round(state.y - 4),
          text: `-${b.dmg}`, light: 0.45,
        });
        if (!reducedMotion) {
          hitFreeze = Math.max(hitFreeze, 0.04);
          shakeAmt = Math.min(7, shakeAmt + 3.5);
        }
        sfx('hit');
        if (state.hull <= 0) {
          playTopFx(smallExplosion, { x: Math.round(state.x), y: Math.round(state.y + 6), size: 0.8, light: 0.6 });
          // Rescued by Orang Laut back to Temasek Harbour (never a frustrating dead-end!)
          const hb = PORTS[0];
          state.hull = Math.round(curMaxHull() * 0.55);
          state.gold = Math.max(0, state.gold - 40);
          state.x = hb.leaveX; state.y = hb.leaveY + 14; state.v = 0; waypoint = null;
          toast(`HULL BREACHED! ORANG LAUT TOWED YOU TO ${hb.name.toUpperCase()} (-40G).`);
        }
      }
    }
    if (dead) shots.splice(i, 1);
  }

  // Floating loot crates
  for (let i = crates.length - 1; i >= 0; i--) {
    const cr = crates[i];
    cr.life -= dt;
    if (dist(state.x, state.y, cr.x, cr.y) < 22) {
      state.gold += cr.gold;
      if (cr.coinFx) cr.coinFx.stop();
      playTopFx(collectBurst, { x: Math.round(cr.x), y: Math.round(cr.y + 4), palette: PAL.gold, light: 0.6 });
      addFloatText(cr.x, cr.y - 10, `+${cr.gold}G`, '#ffd76e');
      sfx('coin');
      crates.splice(i, 1);
    } else if (cr.life <= 0) {
      // Flag it too: stepFxSet only steps an offscreen loop once it's _stopped.
      if (cr.coinFx) { cr.coinFx._stopped = true; cr.coinFx.stop(); }
      crates.splice(i, 1);
    }
  }

  // Particles & floating texts
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = floatTexts.length - 1; i >= 0; i--) {
    const f = floatTexts[i];
    f.y -= 18 * dt; f.life -= dt;
    if (f.life <= 0) floatTexts.splice(i, 1);
  }

  // Proximity check: Ports & Discoveries (NEVER locks movement!)
  nearPort = null;
  if (dockCooldown <= 0) {
    let bestD = 54;
    for (const p of PORTS) {
      const d = dist(state.x, state.y, p.x, p.y);
      if (d < bestD) { bestD = d; nearPort = p; }
    }
  }
  nearDiscovery = null;
  for (const d of DISCOVERIES) {
    if (state.discoveries[d.id]) continue;
    if (dist(state.x, state.y, d.x, d.y) < 52) { nearDiscovery = d; break; }
  }
}

/* ---------- Camera & 16-bit Pixel Renderer ---------- */
function resizeCanvas() {
  const w = window.innerWidth, h = window.innerHeight;
  pxScale = w >= 1440 ? 3 : 2;
  viewW = Math.max(240, Math.round(w / pxScale));
  viewH = Math.max(200, Math.round(h / pxScale));
  canvas.width = viewW;
  canvas.height = viewH;
  ctx.imageSmoothingEnabled = false;
  ensureFxBuffers();
}

function updateCamera() {
  if (mode === 'title') {
    // Gentle scenic pan around Temasek Harbour & Bukit Larangan on the Title screen!
    const hb = PORTS[0];
    camX = clamp(hb.x - viewW / 2 + Math.sin(worldTime * 0.22) * 90, 0, Math.max(0, WORLD_W - viewW));
    camY = clamp(hb.y - 120 - viewH / 2 + Math.cos(worldTime * 0.17) * 45, 0, Math.max(0, WORLD_H - viewH));
  } else {
    camX = clamp(state.x - viewW / 2, 0, Math.max(0, WORLD_W - viewW));
    camY = clamp(state.y - viewH / 2, 0, Math.max(0, WORLD_H - viewH));
  }
}

function drawRotatedSprite(spr, x, y, angle, flash = 0) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  // Quantize to 16 crisp directions for authentic 16-bit pixel look!
  const snapped = Math.round(angle / (TAU / 16)) * (TAU / 16);
  ctx.rotate(snapped);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(spr, -(spr.width >> 1), -(spr.height >> 1));
  if (flash > 0) {
    ctx.globalAlpha = Math.min(0.85, flash * 3);
    ctx.fillStyle = '#fff5cc';
    ctx.fillRect(-(spr.width >> 1), -(spr.height >> 1), spr.width, spr.height);
  }
  ctx.restore();
}

function renderWorld() {
  updateCamera();
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, viewW, viewH);

  const sx = shakeAmt > 0.2 ? ((Math.random() - 0.5) * shakeAmt) | 0 : 0;
  const sy = shakeAmt > 0.2 ? ((Math.random() - 0.5) * shakeAmt) | 0 : 0;

  ctx.save();
  ctx.translate(-Math.round(camX) + sx, -Math.round(camY) + sy);

  // 1. Baked 16-bit Pixel Map (only visible slice!)
  const vx = Math.max(0, Math.floor(camX));
  const vy = Math.max(0, Math.floor(camY));
  const vw = Math.min(WORLD_W - vx, viewW + 2);
  const vh = Math.min(WORLD_H - vy, viewH + 2);
  ctx.drawImage(mapCanvas, vx, vy, vw, vh, vx, vy, vw, vh);

  // 2. Animated pixel wave sparkles in viewport
  const tStep = Math.floor(worldTime * 3);
  const tx0 = Math.max(0, (vx / TS) | 0), tx1 = Math.min(TW - 1, ((vx + vw) / TS) | 0);
  const ty0 = Math.max(0, (vy / TS) | 0), ty1 = Math.min(TH - 1, ((vy + vh) / TS) | 0);
  ctx.fillStyle = 'rgba(180,235,248,0.28)';
  for (let ty = ty0; ty <= ty1; ty += 2) {
    for (let tx = tx0; tx <= tx1; tx += 3) {
      if (gAt(tx, ty) <= 2 && ((tx + ty + tStep) % 5 === 0)) {
        const wx = tx * TS + ((tStep * 2 + ty * 3) % 10);
        ctx.fillRect(wx, ty * TS + 6, 4, 1);
      }
    }
  }

  // 2b. Miniature Map-Scale Fish Shoals (subtle 1-2px underwater silhouettes + silver surface glint)
  for (const cr of creatures) {
    if (cr.x < vx - 16 || cr.x > vx + vw + 16 || cr.y < vy - 16 || cr.y > vy + vh + 16) continue;
    const ca = Math.cos(cr.a), sa = Math.sin(cr.a);
    const pa = -sa, pb = ca;
    ctx.fillStyle = 'rgba(8,28,52,0.48)';
    for (let k = -2; k <= 2; k++) {
      const wag = Math.sin(cr.phase + k * 1.3) * 2.2;
      const fx = (cr.x + ca * (k * -2.2) + pa * (k * 1.6 + wag)) | 0;
      const fy = (cr.y + sa * (k * -2.2) + pb * (k * 1.6 + wag)) | 0;
      ctx.fillRect(fx, fy, 2, 1);
    }
    if (Math.sin(cr.phase * 0.8) > 0.72) {
      ctx.fillStyle = 'rgba(185,242,255,0.65)';
      ctx.fillRect(cr.x | 0, cr.y | 0, 1, 1);
    }
  }

  // 3. PixelFX Under-Ship Sea Layer (Whirlpool, Waterfall & Sinking Ripples!)
  ensureFxBuffers();
  drawFxLayer(seaFxFrame, seaFxSet, Math.round(camX) - sx, Math.round(camY) - sy, 0.55);

  // 4. Subtle Anchor Ring under Undiscovered Landmarks (Power-Star renders in topFxSet!)
  for (const d of DISCOVERIES) {
    if (state.discoveries[d.id]) continue;
    ctx.strokeStyle = 'rgba(255,233,125,0.45)';
    ctx.strokeRect((d.x - 5) | 0, (d.y - 5) | 0, 10, 10);
  }

  // 5. Port Anchor Beacons & Pixel Nameplates
  const isNight = state.dayClock > 0.74 || state.dayClock < 0.16;
  for (const p of PORTS) {
    const bob = Math.sin(worldTime * 3 + p.x) > 0 ? 0 : 1;
    // Harbor anchor ring
    ctx.strokeStyle = nearPort === p ? '#ffe07d' : 'rgba(255,224,125,0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect((p.x - 8) | 0, (p.y - 8) | 0, 16, 16);
    // Warm lantern glow at shore
    if (isNight || nearPort === p) {
      ctx.fillStyle = 'rgba(255,212,102,0.35)';
      ctx.fillRect(p.shoreTx * TS - 2, p.shoreTy * TS - 2, 20, 20);
    }
    // Crisp 16-bit port tag
    ctx.font = 'bold 8px "Silkscreen", monospace';
    ctx.textAlign = 'center';
    const label = p.name.toUpperCase();
    const tw = ctx.measureText(label).width + 6;
    const lx = Math.round(p.x), ly = Math.round(p.y + 15 + bob);
    ctx.fillStyle = nearPort === p ? 'rgba(184,107,27,0.92)' : 'rgba(14,20,36,0.82)';
    ctx.fillRect((lx - tw / 2) | 0, ly - 8, tw | 0, 10);
    ctx.fillStyle = nearPort === p ? '#fff9db' : '#ffe294';
    ctx.fillText(label, lx, ly);
  }

  // 6. Loot Crates
  for (const cr of crates) {
    const bob = Math.sin(worldTime * 5 + cr.x) > 0 ? 1 : 0;
    ctx.fillStyle = '#9e6828';
    ctx.fillRect((cr.x - 4) | 0, (cr.y - 4 + bob) | 0, 8, 8);
    ctx.fillStyle = '#ffd76e';
    ctx.fillRect((cr.x - 4) | 0, (cr.y - 1 + bob) | 0, 8, 2);
  }

  // 7. Click Waypoint Course Line OR Tactical Combat Orbit Ring
  if (combatTarget && combatTarget.hull > 0 && mode === 'playing') {
    ctx.strokeStyle = 'rgba(255,105,90,0.35)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(combatTarget.x | 0, combatTarget.y | 0, 102, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (waypoint && mode === 'playing') {
    ctx.strokeStyle = 'rgba(255,224,125,0.65)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(state.x | 0, state.y | 0);
    ctx.lineTo(waypoint.x | 0, waypoint.y | 0);
    ctx.stroke();
    ctx.setLineDash([]);
    const r = 4 + (((worldTime * 5) | 0) % 3);
    ctx.strokeStyle = '#ffe07d';
    ctx.strokeRect((waypoint.x - r) | 0, (waypoint.y - r) | 0, r * 2, r * 2);
  }

  // 7b. Top-Down Rain Splash Rings on Water
  if (rainRings.length > 0) {
    for (const rr of rainRings) {
      const k = rr.t / rr.max;
      const rad = (2 + k * 6) | 0;
      ctx.strokeStyle = `rgba(195,235,255,${(1 - k) * 0.48})`;
      ctx.strokeRect((rr.x - rad) | 0, (rr.y - rad * 0.7) | 0, rad * 2, Math.max(2, (rad * 1.4) | 0));
    }
  }

  // 8. NPC Ships + Target Reticles
  const activeTgt = combatTarget || (autoFire ? nearestHostile : null);
  for (const s of npcs) {
    if (s.hull <= 0 || isBossDefeated(s)) continue;
    drawRotatedSprite(SHIP_SPRITES[s.sprite], s.x, s.y, s.a, s.flash);
    if (s === activeTgt && mode === 'playing') {
      const pulse = (((worldTime * 6) | 0) % 2) ? 13 : 11;
      const isCrit = isBroadsideAligned(s);
      ctx.strokeStyle = isCrit ? '#ffe07d' : '#ff5e4d';
      ctx.strokeRect((s.x - pulse) | 0, (s.y - pulse) | 0, pulse * 2, pulse * 2);
    }
    if (s.kind === 'boss' || s.hull < s.maxHull) {
      const bw = s.kind === 'boss' ? 28 : 18;
      ctx.fillStyle = '#120c14';
      ctx.fillRect((s.x - bw / 2) | 0, (s.y - 18) | 0, bw, 4);
      ctx.fillStyle = s.kind === 'boss' ? '#ff4a3d' : '#e6a34c';
      ctx.fillRect((s.x - bw / 2 + 1) | 0, (s.y - 17) | 0, Math.max(0, ((bw - 2) * s.hull / s.maxHull) | 0), 2);
      if (s.kind === 'boss') {
        ctx.font = 'bold 7px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ff8f7a';
        ctx.fillText(s.label || curCampaign().boss.name, s.x | 0, (s.y - 21) | 0);
      }
    }
  }

  // 9. Player Ship + Tactical Broadside Arc when hostiles are in range
  if (mode !== 'title') {
    if (mode === 'playing' && (nearestHostile || combatTarget)) {
      const tgt = combatTarget || nearestHostile;
      const critReady = isBroadsideAligned(tgt);
      ctx.save();
      ctx.strokeStyle = critReady ? 'rgba(255,224,110,0.45)' : 'rgba(130,210,245,0.22)';
      ctx.lineWidth = 1;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(state.x | 0, state.y | 0, 26, state.a + side * 0.95, state.a + side * 2.18, side < 0);
        ctx.stroke();
      }
      ctx.restore();
    }
    const spr = SHIP_SPRITES[curShip().id] || SHIP_SPRITES.lancaran;
    drawRotatedSprite(spr, state.x, state.y, state.a, 0);
  }

  // 10. Cannonballs & Particles
  for (const b of shots) {
    ctx.fillStyle = '#181414';
    ctx.fillRect((b.x - 2) | 0, (b.y - 2) | 0, 4, 4);
    ctx.fillStyle = b.mine ? '#ffe07d' : '#ff6b52';
    ctx.fillRect((b.x - 1) | 0, (b.y - 1) | 0, 2, 2);
  }
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.col;
    ctx.fillRect(p.x | 0, p.y | 0, p.sz, p.sz);
  }
  ctx.globalAlpha = 1;

  // 11. Floating Pixel Combat/Loot Text
  ctx.font = 'bold 8px "Silkscreen", monospace';
  ctx.textAlign = 'center';
  for (const f of floatTexts) {
    ctx.globalAlpha = clamp(f.life / f.max, 0, 1);
    ctx.fillStyle = '#080c14';
    ctx.fillText(f.text, (f.x + 1) | 0, (f.y + 1) | 0);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x | 0, f.y | 0);
  }
  // 11b. Night Jungle Fireflies (hovering organically on jungle tiles, zero floating box!)
  if (!reducedMotion && (state.dayClock > 0.74 || state.dayClock < 0.16)) {
    for (let ty = ty0; ty <= ty1; ty += 2) {
      for (let tx = tx0; tx <= tx1; tx += 2) {
        if (gAt(tx, ty) >= 4 && ((tx * 17 + ty * 31) % 7 === 0)) {
          const ph = worldTime * 2.4 + tx * 1.7 + ty * 2.3;
          const glow = 0.5 + 0.5 * Math.sin(ph);
          if (glow > 0.35) {
            const fxX = (tx * TS + 8 + Math.sin(ph * 0.7) * 5) | 0;
            const fxY = (ty * TS + 8 + Math.cos(ph * 0.9) * 5) | 0;
            ctx.fillStyle = `rgba(255,232,115,${(glow * 0.28).toFixed(2)})`;
            ctx.fillRect(fxX - 1, fxY - 1, 4, 4);
            ctx.fillStyle = '#fff59e';
            ctx.fillRect(fxX, fxY, 2, 2);
          }
        }
      }
    }
  }

  ctx.globalAlpha = 1;
  ctx.restore();

  // 12. Subtle Day/Night & Squall Lighting Tint (full-screen, zero hard box!)
  const dc = state.dayClock;
  let tint = null;
  if (dc > 0.64 && dc <= 0.78) tint = `rgba(180,82,36,${((dc - 0.64) / 0.14) * 0.22})`; // golden dusk
  else if (dc > 0.78 || dc < 0.14) tint = 'rgba(10,18,46,0.32)';                         // moonlit strait
  else if (dc >= 0.14 && dc < 0.24) tint = `rgba(210,128,62,${((0.24 - dc) / 0.10) * 0.16})`; // tropical dawn
  if (tint) {
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // 12a. Seamless Full-Viewport Top-Down Monsoon Rain Streaks (no 320x180 box, no side-view floor!)
  if (squallAlpha > 0.02 && !reducedMotion) {
    ctx.fillStyle = `rgba(12,24,42,${(0.20 * squallAlpha).toFixed(2)})`;
    ctx.fillRect(0, 0, viewW, viewH);
    const wx = Math.cos(state.windDir) * 5;
    const wy = 9 + Math.abs(Math.sin(state.windDir)) * 3;
    ctx.strokeStyle = `rgba(190,232,255,${(0.46 * squallAlpha).toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const dropCount = Math.round((viewW * viewH) / 1500);
    const tShift = worldTime * 210;
    for (let i = 0; i < dropCount; i++) {
      const rx = ((i * 73 + tShift * (wx * 0.18 + 0.35)) % viewW + viewW) % viewW;
      const ry = ((i * 137 + tShift * (1 + (i % 3) * 0.18)) % viewH + viewH) % viewH;
      ctx.moveTo(rx | 0, ry | 0);
      ctx.lineTo((rx + wx) | 0, (ry + wy) | 0);
    }
    ctx.stroke();
  }

  // 12b. PixelFX Action, Glow & UI Ribbons Layer!
  drawFxLayer(topFxFrame, topFxSet, Math.round(camX) - sx, Math.round(camY) - sy, 0.65);
  drawFxLayer(uiFxFrame, uiFxSet, 0, 0, 0.65);

  // 13. Minimap & Wind Compass
  if (mode !== 'title') {
    renderMinimap();
    renderWindRose();
  }
}

function renderMinimap() {
  const mw = miniCv.width, mh = miniCv.height;
  miniCtx.imageSmoothingEnabled = false;
  miniCtx.drawImage(miniCanvasBase, 0, 0);
  const mx = v => (v / WORLD_W * mw) | 0;
  const my = v => (v / WORLD_H * mh) | 0;
  // Ports
  for (const p of PORTS) {
    miniCtx.fillStyle = '#ffd76e';
    miniCtx.fillRect(mx(p.x) - 1, my(p.y) - 1, 3, 3);
  }
  // Undiscovered sparkles (secret hidden locations stay off the minimap!)
  for (const d of DISCOVERIES) {
    if (state.discoveries[d.id] || d.hidden) continue;
    miniCtx.fillStyle = '#6cf0ff';
    miniCtx.fillRect(mx(d.x) - 1, my(d.y) - 1, 2, 2);
  }
  // Boss red pulsing blip
  const boss = npcs.find(s => s.kind === 'boss');
  if (boss && !isBossDefeated(boss) && boss.hull > 0 && ((worldTime * 4) | 0) % 2 === 0) {
    miniCtx.fillStyle = '#ff4238';
    miniCtx.fillRect(mx(boss.x) - 2, my(boss.y) - 2, 4, 4);
  }
  // Player ship blinking white blip
  miniCtx.fillStyle = '#ffffff';
  miniCtx.fillRect(mx(state.x) - 2, my(state.y) - 2, 4, 4);
  // Viewport rectangle
  miniCtx.strokeStyle = 'rgba(255,240,180,0.6)';
  miniCtx.strokeRect(mx(camX), my(camY), Math.max(6, mx(viewW)), Math.max(6, my(viewH)));
}

function renderWindRose() {
  const x = windCtx;
  x.clearRect(0, 0, 36, 36);
  // Compass ring
  x.strokeStyle = '#9e7628'; x.lineWidth = 2;
  x.beginPath(); x.arc(18, 18, 14, 0, TAU); x.stroke();
  // Wind arrow pointing in windDir
  x.save();
  x.translate(18, 18);
  x.rotate(state.windDir);
  x.fillStyle = '#57c4d6';
  x.beginPath();
  x.moveTo(11, 0); x.lineTo(-5, -5); x.lineTo(-2, 0); x.lineTo(-5, 5);
  x.closePath(); x.fill();
  x.restore();
  const dirs = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  const idx = Math.round(((state.windDir % TAU + TAU) % TAU) / (TAU / 8)) % 8;
  $('#hudWind').textContent = dirs[idx];
}

/* ═══════════════════ MODULE 5: UI, PORT SYSTEM, INPUT, LOOP & WEBMCP ═══════════════════ */
let portTab = 'palace';
let logTab = 'story';
let toastTimer = null;

function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), 3100);
  while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
}

function setMode(next) {
  mode = next;
  $('#hud').hidden = (mode === 'title');
  $('#titleOverlay').hidden = (mode !== 'title');
  $('#pauseOverlay').hidden = (mode !== 'paused');
  $('#dialogOverlay').hidden = (mode !== 'dialog');
  $('#portOverlay').hidden = (mode !== 'port');
  $('#logOverlay').hidden = (mode !== 'logbook');
  $('#victoryOverlay').hidden = (mode !== 'victory');
  // aria-modal alone doesn't stop Tab from reaching the HUD behind an open overlay.
  $('#hud').inert = (mode !== 'playing');
  canvas.inert = (mode !== 'playing');

  if (mode === 'playing') {
    keys.clear();
    canvas.focus();
  } else if (mode === 'paused') {
    keys.clear();
    const objectiveWord = state.captainId === 'melur' ? 'Contracts' : state.captainId === 'wang' ? 'Charts' : state.captainId === 'wira' ? 'Proofs' : 'Relics';
    $('#pauseSummary').textContent = `Day ${state.day} · ${state.gold} Gold · ${relicCount()}/3 ${objectiveWord} · ${chartedHere()}/${DISCOVERIES.length} Discoveries`;
    $('#resumeBtn').focus();
  } else if (mode === 'dialog') {
    keys.clear();
    $('#dlgNextBtn').focus();
  } else if (mode === 'port') {
    $(`#portTabs [data-tab="${portTab}"]`).focus();
  } else if (mode === 'logbook') {
    $('#logCloseBtn').focus();
  } else if (mode === 'victory') {
    $('#vicContinueBtn').focus();
  }
  syncHUD();
}

function syncHUD() {
  if (!state) return;
  const ship = curShip();
  const cap = curCaptain();
  const maxH = curMaxHull();
  $('#hudCapName').textContent = cap.name;
  $('#hudShipName').textContent = state.shipIdx === 0 ? cap.shipName : ship.name.split(' (')[0];
  $('#hudRank').textContent = captainRank();
  $('#hudGold').textContent = Math.floor(state.gold);
  $('#hudFame').textContent = Math.floor(state.fame);
  $('#hudDay').textContent = state.day;

  const hullPct = clamp(Math.round(state.hull / maxH * 100), 0, 100);
  const used = cargoUsed();
  const cargoPct = clamp(Math.round(used / ship.cargo * 100), 0, 100);

  $('#hudHullTxt').textContent = `${Math.ceil(state.hull)}`;
  $('#hudHullBar').style.width = hullPct + '%';
  $('#hudHullBar').style.background = hullPct < 30 ? '#d95241' : '#58b86a';

  $('#hudFoodTxt').textContent = `${Math.ceil(state.food)}`;
  $('#hudFoodBar').style.width = clamp(state.food, 0, 100) + '%';

  $('#hudWaterTxt').textContent = `${Math.ceil(state.water)}`;
  $('#hudWaterBar').style.width = clamp(state.water, 0, 100) + '%';

  $('#hudCargoTxt').textContent = `${used}/${ship.cargo}`;
  $('#hudCargoBar').style.width = cargoPct + '%';

  const ch = getChapterInfo();
  $('#hudChapter').textContent = ch.ch;
  $('#hudObjective').textContent = ch.obj;

  const dc = state.dayClock;
  const timeWord = isSquall ? 'SQUALL' : dc < 0.22 ? 'DAWN' : dc < 0.62 ? 'DAY' : dc < 0.78 ? 'DUSK' : 'NIGHT';
  $('#miniTime').textContent = currentRegionId === 'taiwan' ? `TAIWAN · ${timeWord}` : currentRegionId === 'lanka' ? `LANKA · ${timeWord}` : timeWord;

  // Contextual action button (never blocks movement!)
  if (mode === 'playing' && nearDiscovery) {
    $('#actionBar').hidden = false;
    $('#actionBtn').textContent = `★ [E] INSPECT ${nearDiscovery.name.split(' (')[0].toUpperCase()}`;
  } else if (mode === 'playing' && nearPort) {
    $('#actionBar').hidden = false;
    $('#actionBtn').textContent = `⚓ [E] ENTER ${nearPort.name.toUpperCase()}`;
  } else {
    $('#actionBar').hidden = true;
  }
}

/* ---------- Pricing & Per-Port Specialty Trading ---------- */
function portStocksGood(port, goodId) {
  return Array.isArray(port.stock) ? port.stock.includes(goodId) : true;
}
function isExoticInRegion(good, regionId = currentRegionId) {
  return good.origin && good.origin !== 'shared' && good.origin !== regionId;
}

function getGoodPrices(port, good) {
  const exotic = isExoticInRegion(good);
  const mult = exotic ? 1.62 : (port.prices[good.id] || 1.15);
  const wave = 1 + 0.08 * Math.sin(state.marketShift * 0.7 + port.id.length * 1.3 + good.id.length * 2.1);
  const tb = curCaptain().tradeBonus;
  const buy = Math.max(3, Math.round(good.base * mult * wave * (tb ? 0.92 : 1.0)));
  const sell = Math.max(2, Math.round(good.base * mult * wave * (exotic ? (tb ? 1.08 : 0.98) : (tb ? 0.98 : 0.88))));
  return { buy, sell, index: Math.round(mult * wave * 100), stocked: portStocksGood(port, good.id), exotic };
}

function tradeGood(port, goodId, side, qty) {
  const g = GOODS.find(x => x.id === goodId);
  if (!g) return { error: 'Unknown trade good.' };
  const { buy, sell, stocked } = getGoodPrices(port, g);
  const ship = curShip();
  if (side === 'buy') {
    if (!stocked) return { error: `${port.name} does not stock ${g.name}.` };
    const space = ship.cargo - cargoUsed();
    const maxAfford = Math.floor(state.gold / buy);
    const n = Math.min(qty, space, maxAfford);
    if (n <= 0) return { error: space <= 0 ? 'Ship hold is full!' : 'Not enough Gold!' };
    state.gold -= n * buy;
    state.cargo[g.id] = (state.cargo[g.id] || 0) + n;
    state.tradesDone++;
    sfx('coin');
    return { bought: n, good: g.name, spent: n * buy, gold: Math.floor(state.gold) };
  } else {
    const held = state.cargo[g.id] || 0;
    const n = Math.min(qty, held);
    if (n <= 0) return { error: `No ${g.name} in hold.` };
    state.gold += n * sell;
    state.cargo[g.id] -= n;
    state.tradesDone++;
    if (n * sell >= 80) state.fame += 2;
    sfx('coin');
    return { sold: n, good: g.name, earned: n * sell, gold: Math.floor(state.gold) };
  }
}

/* ---------- Port Interface ---------- */
function portHasStoryAction(port) {
  if (state.captainId === 'wang' && state.arc3Active) {
    checkArc3Advance(true);
    if (port.id === 'harbour' && currentRegionId === 'temasek' && !state.arc3Done && state.arc3Step === 0) return true;
    if (port.id === 'colombo' && (!state.arc3.metCourt || (arc3ReadyToFinish() && !state.arc3Done))) return true;
    if (port.id === 'galle' && !state.arc3.astrolabe) return true;
    if (port.id === 'jaffna' && !state.arc3.truce) return true;
    return ALL_DISCOVERIES.some(d => state.discoveries[d.id] && !state.reportedDisc[d.id]);
  }
  if (state.captainId === 'wang' && state.arc2Active) {
    checkArc2Advance(true);
    if (port.id === 'harbour' && !state.arc2Done && (state.arc2Step === 0 || state.arc2Step === 1 || arc2ReadyToFinish())) return true;
    if (port.id === 'penghu' && (!state.arc2.chart || arc2ReadyToFinish())) return true;
    if (port.id === 'liuqiu' && !state.arc2.pact) return true;
    if (port.id === 'dazhicove' && !state.arc2.amayMet) return true;
    return ALL_DISCOVERIES.some(d => state.discoveries[d.id] && !state.reportedDisc[d.id]);
  }
  if (port.id === 'harbour' && ALL_DISCOVERIES.some(d => state.discoveries[d.id] && !state.reportedDisc[d.id])) return true;
  if (state.captainId === 'kandar') {
    if (port.id === 'harbour' && state.storyStep === 0) return true;
    if (port.id === 'batuberlayar' && !state.relics.conch) return true;
    if (port.id === 'belakang' && !state.relics.pearl) return true;
    if (port.id === 'larangan' && relicCount() === 3 && state.storyStep < 4) return true;
  } else if (state.captainId === 'melur') {
    if (port.id === 'harbour' && (state.storyStep === 0 || (state.storyStep >= 3 && relicCount() === 3))) return true;
    if (port.id === 'batuberlayar' && !state.relics.conch) return true;
    if (port.id === 'larangan' && !state.relics.seal) return true;
    if (port.id === 'rhu' && !state.relics.pearl) return true;
  } else if (state.captainId === 'wang') {
    if (port.id === 'harbour' && (state.storyStep === 0 || (state.storyStep === 2 && relicCount() === 3))) return true;
    if (port.id === 'larangan' && state.storyStep === 3) return true;
  } else if (state.captainId === 'wira') {
    if (port.id === 'harbour' && state.storyStep === 3 && relicCount() === 3) return true;
    if (port.id === 'rhu' && !state.relics.conch) return true;
    if (port.id === 'larangan' && state.relics.seal && !state.relics.pearl) return true;
  }
  return false;
}

function enterPort(port) {
  if (!port) return;
  checkArc2Advance(true);
  checkArc3Advance(true);
  activePort = port;
  state.visitedPorts[port.id] = true;
  state.v = 0;
  waypoint = null;
  // Auto-refill a bit of water at Bukit Larangan's sacred spring!
  if (port.id === 'larangan' && state.water < 100) {
    state.water = 100;
    toast('FRESH WATER FILLED FREE FROM PANCUR LARANGAN SPRING!');
  }
  portTab = portHasStoryAction(port) ? 'palace' : 'market';
  drawPortBanner($('#portScene'), port);
  $('#portName').textContent = port.name.toUpperCase();
  $('#portSub').textContent = port.sub;
  sfx('dock');
  setMode('port');
  renderPortView();
}

function undockPort() {
  if (!activePort) { setMode('playing'); return; }
  const p = activePort;
  state.x = p.leaveX;
  state.y = p.leaveY;
  state.a = p.seaAngle;
  state.v = 36;
  waypoint = null;
  dockCooldown = 1.8;
  activePort = null;
  ensureWaterSafety();
  sfx('blip');
  setMode('playing');
  toast(`DEPARTED ${p.name.toUpperCase()} — FAIR WINDS!`);
}

function renderPortView() {
  if (!activePort) return;
  const p = activePort;
  const ship = curShip();
  $('#pGold').textContent = Math.floor(state.gold);
  $('#pFame').textContent = Math.floor(state.fame);
  $('#pCargo').textContent = `${cargoUsed()}/${ship.cargo}`;
  $('#pHull').textContent = `${Math.ceil(state.hull)}/${curMaxHull()}`;

  for (const btn of $$('#portTabs .port-tab')) {
    btn.setAttribute('aria-selected', btn.dataset.tab === portTab ? 'true' : 'false');
    btn.tabIndex = btn.dataset.tab === portTab ? 0 : -1;
    if (btn.dataset.tab === 'palace') {
      btn.textContent = portHasStoryAction(p) ? '★ HALL' : 'HALL';
    }
  }

  const body = $('#portBody');
  if (portTab === 'palace') {
    body.innerHTML = buildPalaceHTML(p);
    // Render portraits inside NPC cards
    for (const cv of body.querySelectorAll('canvas[data-portrait]')) {
      drawPortraitTo(cv, cv.dataset.portrait);
    }
  } else if (portTab === 'market') {
    body.innerHTML = buildMarketHTML(p);
  } else if (portTab === 'tavern') {
    body.innerHTML = buildTavernHTML(p);
    for (const cv of body.querySelectorAll('canvas[data-portrait]')) {
      drawPortraitTo(cv, cv.dataset.portrait);
    }
  } else if (portTab === 'shipyard') {
    body.innerHTML = buildShipyardHTML(p);
  }
}

function npcCard(portrait, title, text, buttonHtml = '', name = '') {
  return `<div class="npc-card">
    <canvas width="32" height="32" data-portrait="${portrait}"></canvas>
    <div>
      <h3>${title}</h3>
      <p>"${text}"</p>
      ${buttonHtml ? `<div style="margin-top:8px">${buttonHtml}</div>` : ''}
    </div>
  </div>`;
}
function rumorCard(p, who = 'melur', title = 'Quartermaster’s Notes') {
  return npcCard(who, title, p.rumor);
}
function reportDiscCard() {
  const unreported = ALL_DISCOVERIES.filter(d => state.discoveries[d.id] && !state.reportedDisc[d.id]);
  const isWang = state.captainId === 'wang';
  const totalHere = DISCOVERIES.length;
  const foundHere = DISCOVERIES.filter(d => state.discoveries[d.id]).length;
  return npcCard(isWang ? 'melur' : 'wang',
    isWang ? 'Siti Melur — Chart Archivist' : 'Wang Dayuan — Chronicler of Daoyi Zhilüe',
    unreported.length
      ? `Magnificent! You have charted ${unreported.length} new wonder(s)! Let me record them in the royal scroll and reward your crew!`
      : `Sail to the sparkling golden stars across ${REGIONS[currentRegionId].name} (${foundHere}/${totalHere} charted here) and report them at harbour!`,
    unreported.length ? `<button class="btn-gold" data-pact="reportDisc">★ REPORT ${unreported.length} DISCOVERY(S)</button>` : '');
}

function buildPalaceHTML(p) {
  const cap = curCaptain();
  if (cap.id === 'wang' && currentRegionId === 'lanka') return palaceLanka(p);
  if (cap.id === 'wang' && state.arc3Active && p.id === 'harbour') return palaceLanka(p);
  if (cap.id === 'wang' && state.arc2Active) return palaceEasternSea(p);
  const builders = { kandar: palaceKandar, melur: palaceMelur, wang: palaceWang, wira: palaceWira };
  const builder = builders[cap.id] || palaceKandar;
  return `<p style="margin:0 0 10px;color:#d6e0f2">${p.desc}</p>` + builder(p, cap);
}

function palaceLanka(p) {
  checkArc3Advance(true);
  const a = state.arc3;
  const readyFinal = arc3ReadyToFinish() && !state.arc3Done;
  let h = `<p style="margin:0 0 10px;color:#d6e0f2">${p.desc}</p>`;
  if (p.id === 'harbour') {
    h += npcCard('anula', 'Lady Anula — Royal Emissary of Sengjiala',
      state.arc3Done
        ? 'Singapura, Liuqiu, and Sengjiala are forever united in your chronicle! Sail to either distant sea whenever the monsoon calls.'
        : 'Thank you for saving me from Lanyu’s hidden reef, Master Wang! Ready the Quanzhou Star — let us cross the Indian Ocean to Gaolangbu (Sri Lanka)!',
      `<div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn-gold" data-pact="sailToLanka">⛵ ESCORT TO SRI LANKA (MAP 3)</button>
        <button data-pact="sailToTaiwan">⛵ TAIWAN STRAIT (MAP 2)</button>
      </div>`, 'Lady Anula');
    h += reportDiscCard();
  } else if (p.id === 'colombo') {
    if (!a.metCourt) {
      h += npcCard('alaga', 'Minister Alagakkonara &amp; Lady Anula',
        'You brought Lady Anula safely home from the Eastern Sea! Step before the court of Gaolangbu to receive our royal gratitude and learn of the crisis at Mannar.',
        '<button class="btn-gold" data-pact="arc3MeetCourt">★ PRESENT LADY ANULA TO THE COURT (+250G)</button>', 'Min. Alagakkonara');
    } else if (readyFinal) {
      h += npcCard('alaga', 'Council of Two Lions — Gaolangbu',
        'Lady Anula is home, Ibn Battuta has arrived from Galle, and Mannar’s waters stand open! Complete your third chronicle — uniting Singapura and Sengjiala!',
        '<button class="btn-gold" data-pact="arc3Finale">★ COMPLETE CHRONICLE OF TWO LIONS</button>', 'Min. Alagakkonara');
    } else {
      const lc = lankaDiscoveryCount();
      h += npcCard('alaga', 'Minister Alagakkonara — Gaolangbu Court',
        state.arc3Done
          ? 'Both Lion lands honor your name, Wang Dayuan! May your ships always find safe anchorage in Gaolangbu.'
          : `Complete the Sengjiala chronicle: Ibn Battuta at Galle (${a.astrolabe ? '✓' : '○'}) · Mannar Truce (${a.truce ? '✓' : '○'}) · Sri Lanka Wonders (${lc}/2).`,
        '', 'Min. Alagakkonara');
    }
    h += npcCard('lin', 'Indian Ocean Monsoon Passage',
      'Ride the eastward monsoon back to Temasek Harbour (Map 1) whenever you wish to sell Ceylon Sapphires, Rubies, or Cinnamon for exotic fortunes.',
      '<button class="btn-gold" data-pact="sailToTemasek">⛵ RETURN TO TEMASEK HARBOUR (MAP 1)</button>', 'Master Lin');
    h += reportDiscCard();
  } else if (p.id === 'galle') {
    h += npcCard('battuta', 'Sheikh Ibn Battuta — Traveler of Tangier (1344)',
      a.astrolabe
        ? 'May our two books — your Daoyi Zhilüe and my Rihla — guide sailors across every ocean! I leave tomorrow to climb Sri Pada.'
        : 'Wait — Yuan ink-stone and Quanzhou sails?! Are you Wang Dayuan?! Sit with me, brother chronicler, and let us trade charts across two oceans!',
      a.astrolabe ? '' : '<button class="btn-gold" data-pact="arc3Battuta">★ EXCHANGE CHARTS WITH IBN BATTUTA (+80 FAME)</button>', 'Ibn Battuta');
  } else if (p.id === 'jaffna') {
    const hasCin = (state.cargo.cinnamon || 0) >= 6;
    h += npcCard('arya', 'King Aryacakravarti — Ruler of Jaffna &amp; Mannar',
      a.truce
        ? 'Our free-passage charter stands, Master Wang. Trade freely across the Mannar Pearl Banks.'
        : `No foreign junk crosses Mannar’s pearl banks without tribute! Either defeat Admiral Chola-Vira’s patrol fleet offshore — or gift 6 Ceylon Cinnamon right here (bought at Gaolangbu/Galle!). Your hold: ${state.cargo.cinnamon || 0}/6.`,
      a.truce ? '' : `<button class="btn-gold" data-pact="arc3Truce" ${hasCin ? '' : 'disabled'}>★ GIFT 6 CEYLON CINNAMON FOR FREE PASSAGE</button>`, 'King Aryacakravarti');
  } else if (p.id === 'trinco') {
    h += npcCard('anula', 'Lady Anula — Koneswaram Sanctuary',
      'Look up at the golden pillars of Koneswaram above Trincomalee Bay! Star rubies and blue sapphires are finest along this eastern shore.', '', 'Lady Anula');
  } else h += rumorCard(p, 'anula', 'Lady Anula — Notes');
  return h;
}

function palaceEasternSea(p) {
  checkArc2Advance(true);
  const a = state.arc2;
  const readyFinal = arc2ReadyToFinish() && !state.arc2Done;
  let h = `<p style="margin:0 0 10px;color:#d6e0f2">${p.desc}</p>`;
  if (p.id === 'harbour') {
    if (state.arc2Step === 0) {
      h += npcCard('lin', 'Master Lin — Quanzhou Factor',
        'Your Temasek chronicle stirred the court! A new commission from Quanzhou: catch the northeast monsoon to Penghu and chart the island of Liuqiu (Taiwan)!',
        '<button class="btn-gold" data-pact="arc2Offer">★ ACCEPT EASTERN SEA COMMISSION (+200G)</button>', 'Master Lin');
    } else if (readyFinal) {
      h += npcCard('lin', 'Master Lin — Quanzhou Factor',
        'The second scroll awaits your ink — Penghu’s salt pans, the Black Ditch, Mount Dazhi, Futou Shan, and Chief Taru who would not kneel!',
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn-gold" data-pact="arc2Finale">★ APPEND THE LIUQIU CHAPTER</button><button data-pact="sailToTaiwan">⛵ SAIL BACK TO TAIWAN (MAP 2)</button></div>', 'Master Lin');
    } else {
      const dazhiOk = !!state.discoveries.dazhishan, futouOk = !!state.discoveries.futou;
      h += npcCard('lin', 'Master Lin — Quanzhou Factor',
        state.arc2Done
          ? 'Both scrolls of the Daoyi Zhilüe are sealed! You may ride the monsoon back to the Taiwan Strait whenever you wish.'
          : `Sail to the Taiwan Strait (Map 2) to finish the Liuqiu scroll. (Chart ${a.chart ? '✓' : '○'} · Pact ${a.pact ? '✓' : '○'} · Mt. Dazhi ${dazhiOk ? '✓' : '○'} · Futou ${futouOk ? '✓' : '○'})`,
        '<button class="btn-gold" data-pact="sailToTaiwan">⛵ SET SAIL FOR TAIWAN STRAIT (MAP 2)</button>', 'Master Lin');
    }
    h += reportDiscCard();
  } else if (p.id === 'penghu') {
    h += npcCard('xu', 'Inspector Xu — Yuan Patrol Station (Est. 1281)',
      a.chart
        ? 'My Eastern Sea Chart is yours, scholar. Cross the Black Ditch east — Mount Dazhi looms on the horizon. Our Yuan fleets of 1292 and 1297 failed; go in peace.'
        : 'The throne sent fleets to Liuqiu in 1292 and 1297 — both failed. Take my Eastern Sea Chart; it marks Mount Dazhi, visible from our salt pans on clear mornings.',
      a.chart ? '' : '<button class="btn-gold" data-pact="arc2Chart">★ TAKE THE EASTERN SEA CHART</button>', 'Inspector Xu');
    h += npcCard('lin', 'Monsoon Passage — Distant Seas',
      state.arc3Active
        ? 'Catch the monsoon home to Temasek Harbour (Map 1) — or sail straight west across the Indian Ocean to escort Lady Anula to Sri Lanka (Map 3)!'
        : 'Catch the southwest monsoon home to Temasek Harbour (Map 1) whenever you are ready to deliver your scroll or trade Liuqiu sulfur & hides.',
      `<div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn-gold" data-pact="sailToTemasek">⛵ RETURN TO TEMASEK HARBOUR (MAP 1)</button>
        ${state.arc3Active ? '<button class="btn-gold" data-pact="sailToLanka">⛵ ESCORT TO SRI LANKA (MAP 3)</button>' : ''}
      </div>`, 'Master Lin');
    h += reportDiscCard();
  } else if (p.id === 'liuqiu') {
    const hasPorcelain = state.cargo.porcelain >= 6;
    h += npcCard('taru', 'Chief Taru — Liuqiu Elder',
      a.pact
        ? 'Our peace pact is tied in rattan. Chart Mount Dazhi, Futou Shan, and the Greenstone Shoal — remember: we have no king and no oared ships, only bamboo rafts.'
        : `We boil seawater for salt and brew sugarcane wine. Fine Yuan porcelain bowls are welcome here — gift 6 Yuan Porcelain for a peace pact (available at Penghu!). Your hold: ${state.cargo.porcelain}/6.`,
      a.pact ? '' : `<button class="btn-gold" data-pact="arc2Pact" ${hasPorcelain ? '' : 'disabled'}>★ GIFT 6 PORCELAIN FOR PEACE PACT</button>`, 'Chief Taru');
  } else if (p.id === 'dazhicove') {
    h += npcCard('amay', 'Elder A-May — Mount Dazhi Guide',
      a.amayMet
        ? 'Fishermen whisper of a wrecked foreign ship hidden behind misty Lanyu Isle in the far southeast corner of this strait — a brave explorer might find someone stranded there!'
        : 'Few outsiders climb the slopes of Mount Dazhi with ink instead of iron! Speak with me to record the mountain’s customs — and hear a rumour about Lanyu Isle to the far southeast.',
      a.amayMet ? '' : '<button class="btn-gold" data-pact="arc2Amay">★ RECORD MOUNT DAZHI NOTES (+40 FAME)</button>', 'Elder A-May');
  } else if (p.id === 'pisheye') {
    h += npcCard('wira', 'Lookout Kuan — Pisheye Reef',
      a.anulaRescued
        ? 'Heard you rescued that Sri Lankan noblewoman from Lanyu’s hidden cove! Captain Hei Lang won’t bother you now.'
        : 'Watch your rudder in the Black Ditch — Captain Hei Lang prowls nearby! And fishermen saw a wrecked Ceylon spice-ship hidden behind Lanyu Isle to the east.',
      '', 'Lookout Kuan');
  } else h += rumorCard(p, 'lin', 'Master Lin — Sailing Notes');
  return h;
}

function palaceKandar(p, cap) {
  let h = '';
  if (p.id === 'harbour') {
    h += state.storyStep === 0
      ? npcCard('demang', 'Bendahara Demang &amp; Wang Dayuan',
          `${cap.fullName}! At last you have arrived. Speak with us to receive your royal commission for Temasek!`,
          '<button class="btn-gold" data-pact="briefDemang">★ ACCEPT ROYAL COMMISSION (+120G)</button>')
      : npcCard('demang', 'Bendahara Demang',
          state.storyStep >= 4 ? `All Singapura honors you, Laksamana ${cap.name}!` : 'Keep gathering the three ancient relics, Captain. Temasek counts on your sails!');
    h += reportDiscCard();
  } else if (p.id === 'batuberlayar') {
    h += npcCard('batin', 'Tok Batin — Orang Laut Elder',
      state.relics.conch
        ? `The Conch of the Tides is already yours, ${cap.name}. Hunt the red flagship near Tanjong Rhu and visit the pearl divers of Belakang Mati!`
        : `Welcome to Long Ya Men, ${cap.fullName}! Step forward and receive the sacred Conch of the Tides.`,
      state.relics.conch ? '' : '<button class="btn-gold" data-pact="getConch">★ RECEIVE CONCH OF THE TIDES</button>');
  } else if (p.id === 'belakang') {
    const cost = state.fame >= 80 ? 100 : 180;
    h += npcCard('batin', 'Master Pearl Diver of Belakang Mati',
      state.relics.pearl
        ? 'May the Moon-Pearl light your course up Bukit Larangan, Captain!'
        : `From the deep oyster reef we raised the sacred Moon-Pearl. For a captain of your renown, we ask ${cost} Gold${state.fame >= 80 ? ' (Fame discount!)' : ' (or 100G at 80+ Fame)'}.`,
      state.relics.pearl ? '' : `<button class="btn-gold" data-pact="buyPearl" ${state.gold < cost ? 'disabled' : ''}>★ CLAIM MOON-PEARL (${cost}G)</button>`);
  } else if (p.id === 'rhu') {
    h += npcCard('wira', 'Corsair Anchorage — Tanjong Rhu',
      state.relics.seal
        ? 'The corsairs whisper your name in awe since you took back the Royal Seal of Srivijaya!'
        : 'Wira Merah’s red flagship Naga Merah patrols the waters just south of this cove! Sink him in naval battle to win the Royal Seal — or bribe his quartermaster right here for 500 Gold.',
      state.relics.seal ? '' : `<button class="btn-gold" data-pact="ransomSeal" ${state.gold < 500 ? 'disabled' : ''}>PARLEY: RANSOM SEAL (500G)</button>`);
  } else if (p.id === 'larangan') {
    const ready = relicCount() === 3 && state.storyStep < 4;
    h += npcCard('prince', 'Prince Sang Nila Utama — Bukit Larangan Shrine',
      state.storyStep >= 4
        ? 'Singapura shines across the sea! The Golden Singa watches over every ship that enters our harbour.'
        : ready
          ? 'You carry the Conch, the Royal Seal, and the Moon-Pearl! Ascend the shrine steps with me and awaken the Guardian Lion!'
          : `Bring all three relics of Temasek (${relicCount()}/3 gathered) to this Forbidden Hill, and together we shall awaken Singapura.`,
      ready ? '<button class="btn-gold" data-pact="awakenSinga">★ AWAKEN THE GOLDEN SINGA!</button>' : '');
  } else h += rumorCard(p);
  return h;
}

function palaceMelur(p, cap) {
  let h = '';
  if (p.id === 'harbour') {
    if (state.storyStep === 0) {
      h += npcCard('wang', 'Master Lin — Quanzhou Factor',
        `${cap.fullName}! Your father’s guild ledger sits in my strongbox — and your family’s debts with it. The crown wants a trusted spice factor.`,
        '<button class="btn-gold" data-pact="melurBrief">★ CLAIM THE GUILD COMMISSION</button>', 'Master Lin');
    } else if (state.storyStep >= 4) {
      h += npcCard('demang', 'Bendahara Demang',
        'The spice monopoly is yours, Factor. Every chest that leaves this harbour carries the mark of House Melur.');
    } else if (state.storyStep === 3 && relicCount() === 3) {
      h += npcCard('demang', 'Bendahara Demang',
        'Ledger, Charter, Silk Bond — all in order! The spice monopoly of Temasek is yours to claim.',
        '<button class="btn-gold" data-pact="melurFinale">★ CLAIM THE SPICE MONOPOLY</button>');
    } else {
      h += npcCard('demang', 'Bendahara Demang',
        `Three signed contracts, ${cap.name} — the Guild Ledger, a Nutmeg Charter and a Silk Bond. Bring all three back here.`);
    }
    h += reportDiscCard();
  } else if (p.id === 'batuberlayar') {
    const have = state.relics.conch;
    h += npcCard('wang', 'Master Lin — Quanzhou Factor',
      have ? 'Your Guild Ledger is signed, sealed and safe in my strongbox.'
           : 'The old ledger is here — take it, and prove House Melur still knows how to trade.',
      have ? '' : '<button class="btn-gold" data-pact="melurLedger">★ TAKE THE GUILD LEDGER</button>', 'Master Lin');
  } else if (p.id === 'larangan') {
    const have = state.relics.seal;
    const enough = state.cargo.nutmeg >= 12;
    h += npcCard('demang', 'Shrine Steward — Bukit Larangan',
      have ? 'The Nutmeg Charter is yours, Factor. The shrine’s incense burns for your house tonight.'
           : `The Prince’s steward will seal a Nutmeg Charter for 12 Moluccan Nutmeg. Your hold: ${state.cargo.nutmeg}/12.`,
      have ? '' : `<button class="btn-gold" data-pact="melurNutmeg" ${enough ? '' : 'disabled'}>★ DELIVER 12 NUTMEG</button>`, 'Shrine Steward');
  } else if (p.id === 'rhu') {
    const have = state.relics.pearl;
    const enough = state.cargo.silk >= 10;
    h += npcCard('wira', 'Akar — Corsair Quartermaster',
      have ? 'Your Silk Bond is in my chest, captain. The Naga Merah’s crew pays its debts!'
           : `Ten bolts of Quanzhou silk buys a corsair’s signed bond. Your hold: ${state.cargo.silk}/10.`,
      have ? '' : `<button class="btn-gold" data-pact="melurSilk" ${enough ? '' : 'disabled'}>★ DELIVER 10 SILK</button>`, 'Akar');
  } else h += rumorCard(p);
  return h;
}

function palaceWang(p, cap) {
  let h = '';
  if (p.id === 'harbour') {
    if (state.storyStep === 0) {
      h += npcCard('demang', 'Bendahara Demang',
        `Scholar of Quanzhou — the courts wish to know all of Danmaxi. Chart its sea-gates, springs and wrecks, and inscribe them.`,
        '<button class="btn-gold" data-pact="wangBrief">★ ACCEPT THE CHRONICLE COMMISSION</button>');
    } else if (state.storyStep === 2 && relicCount() === 3) {
      h += npcCard('wang', 'Master Lin — Royal Archivist',
        'Long Ya Men, Pancur Larangan, the sunken junk — the ink is dry. Let the Prince see what you have written of his realm.',
        '<button class="btn-gold" data-pact="wangTranscribe">★ TRANSCRIBE THE DAOYI ZHILÜE</button>', 'Master Lin');
    } else {
      h += npcCard('wang', 'Master Lin — Royal Archivist',
        `Sail the strait, ${cap.fullName}. Inspect each golden-star discovery on the chart to record it in your chronicle. (${relicCount()}/3 essential charts complete.)`, '', 'Master Lin');
    }
    h += reportDiscCard();
  } else if (p.id === 'larangan') {
    if (state.storyStep === 3) {
      h += npcCard('prince', 'Prince Sang Nila Utama — Bukit Larangan Shrine',
        'You carry the finished Daoyi Zhilüe. Read me what the world will learn of Temasek.',
        '<button class="btn-gold" data-pact="wangFinale">★ PRESENT THE CHRONICLE</button>');
    } else {
      h += npcCard('prince', 'Prince Sang Nila Utama — Bukit Larangan Shrine',
        'The Forbidden Spring lies offshore, scholar. Chart it, and one day return with your finished scroll.');
    }
  } else h += rumorCard(p, 'melur', 'Siti Melur — Field Notes');
  return h;
}

function palaceWira(p, cap) {
  let h = '';
  if (p.id === 'harbour') {
    if (state.storyStep === 3 && relicCount() === 3) {
      h += npcCard('demang', 'Bendahara Demang',
        'The Princely Pardon is sealed. Temasek needs a corsair who knows the raiders’ ways.',
        '<button class="btn-gold" data-pact="wiraFinale">★ PRESENT THE PARDON</button>');
    } else {
      h += npcCard('melur', 'Quartermaster’s Report',
        state.storyStep === 0
          ? 'Captain! Someone is flying our crimson colours near Tanjong Rhu — Akar waits there with word of the traitor.'
          : 'Akar’s testimony, the traitor’s logbook, and the Prince’s pardon — that is the road back to your name.');
    }
    h += reportDiscCard();
  } else if (p.id === 'rhu') {
    const have = state.relics.conch;
    h += npcCard('batin', 'Akar — Smuggler Chief',
      have
        ? 'My testimony is yours, Wira Merah. Now hunt Si Hitam south of this cove — his Naga Hitam flies false crimson!'
        : 'So you dare show your face? Si Hitam framed you — and I saw it. Swear me an ally’s oath and my testimony is yours.',
      have ? '' : '<button class="btn-gold" data-pact="wiraTestimony">★ SWEAR THE SMUGGLER’S OATH</button>', 'Akar');
  } else if (p.id === 'larangan') {
    const have = state.relics.pearl;
    h += npcCard('prince', 'Prince Sang Nila Utama — Bukit Larangan Shrine',
      have
        ? 'Your pardon is granted, corsair. Fight for Temasek now, not against it.'
        : (state.relics.seal
            ? 'Akar’s testimony and Si Hitam’s own logbook... the truth is plain. Kneel for the Prince’s Pardon.'
            : 'Bring proof of the traitor Si Hitam before the Prince, corsair, and perhaps your name can be cleared.'),
      have || !state.relics.seal ? '' : '<button class="btn-gold" data-pact="wiraPardon">★ RECEIVE THE PRINCE’S PARDON</button>');
  } else h += rumorCard(p, 'melur', 'Quartermaster’s Report');
  return h;
}

function buildMarketHTML(p) {
  const list = GOODS.filter(g => portStocksGood(p, g.id) || (state.cargo[g.id] || 0) > 0);
  const rows = list.map(g => {
    const pr = getGoodPrices(p, g);
    const held = state.cargo[g.id] || 0;
    const tag = pr.exotic ? `<span class="tag-cheap" style="color:#ffd76e">★ EXOTIC IMPORT ${pr.index}%</span>`
              : !pr.stocked ? `<span class="tag-fair">CARGO ONLY (SELL HERE)</span>`
              : pr.index <= 82 ? `<span class="tag-cheap">SPECIALTY ${pr.index}%</span>`
              : pr.index >= 118 ? `<span class="tag-high">BOOM ${pr.index}%</span>`
              : `<span class="tag-fair">LOCAL ${pr.index}%</span>`;
    return `<tr>
      <td>${g.icon} <b>${g.name}</b><br>${tag}</td>
      <td class="r c-gold">${pr.stocked ? `${pr.buy}G` : '—'}</td>
      <td class="r" style="color:#9ce6b0">${pr.sell}G</td>
      <td class="r"><b>${held}</b></td>
      <td class="r"><div class="qty-btns">
        ${pr.stocked ? `<button data-trade="buy" data-g="${g.id}" data-q="1">B1</button>
        <button data-trade="buy" data-g="${g.id}" data-q="5">B5</button>
        <button data-trade="buy" data-g="${g.id}" data-q="99" class="btn-gold">MAX</button>` : ''}
        <button data-trade="sell" data-g="${g.id}" data-q="1" ${held ? '' : 'disabled'}>S1</button>
        <button data-trade="sell" data-g="${g.id}" data-q="99" ${held ? '' : 'disabled'}>ALL</button>
      </div></td>
    </tr>`;
  }).join('');
  return `<p style="margin:0 0 8px;font-size:17px;color:#b8c7e0">Each harbour stocks its own regional specialties. Carry foreign goods across seas for <b>★ EXOTIC</b> sell profits!</p>
  <table class="uw-table">
    <thead><tr><th>LOCAL STOCK / CARGO</th><th class="r">BUY</th><th class="r">SELL</th><th class="r">HOLD</th><th class="r">TRADE</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function buildTavernHTML(p) {
  return `<div class="npc-card">
    <canvas width="32" height="32" data-portrait="melur"></canvas>
    <div>
      <h3>Harbour Rumors &amp; Trade Tips</h3>
      <p>${p.rumor}</p>
    </div>
  </div>
  <div class="facility-grid">
    <div class="fac-card">
      <h3>RESTOCK PROVISIONS</h3>
      <p>Refill Food (${Math.ceil(state.food)}/100) &amp; Fresh Water (${Math.ceil(state.water)}/100) for long voyages across the strait.</p>
      <button class="btn-gold" data-pact="restock" ${(state.food >= 100 && state.water >= 100) || state.gold < 25 ? 'disabled' : ''}>RESTOCK ALL (25G)</button>
    </div>
    <div class="fac-card">
      <h3>TREAT CREW TO FEAST</h3>
      <p>Share roasted fish &amp; palm nectar with your ${state.crew} sailors. Boosts fame and spirit (+8 Fame).</p>
      <button data-pact="feast" ${state.gold < 40 ? 'disabled' : ''}>HOST FEAST (40G)</button>
    </div>
  </div>`;
}

function buildShipyardHTML(p) {
  const ship = curShip();
  const maxH = curMaxHull();
  const dmg = Math.ceil(maxH - state.hull);
  const repairCost = Math.max(0, Math.ceil(dmg * 0.6));
  const nextShip = SHIP_CLASSES[state.shipIdx + 1];

  return `<div class="facility-grid">
    <div class="fac-card">
      <h3>HULL REPAIR</h3>
      <p>Current Vessel: <b>${state.shipIdx === 0 ? curCaptain().shipName : ship.name}</b><br>Hull: ${Math.ceil(state.hull)} / ${maxH} · Hold: ${ship.cargo} · Guns: ${ship.guns}x Swivel</p>
      <button class="btn-gold" data-pact="repair" ${dmg <= 0 || state.gold < repairCost ? 'disabled' : ''}>
        ${dmg <= 0 ? 'HULL AT 100%' : `REPAIR HULL (${repairCost}G)`}
      </button>
    </div>
    <div class="fac-card">
      <h3>${nextShip ? `UPGRADE: ${nextShip.name.toUpperCase()}` : 'FLAGSHIP MAXED'}</h3>
      <p>${nextShip
        ? `${nextShip.desc}<br><b>Hull ${nextShip.maxHull} · Hold ${nextShip.cargo} · Speed ${nextShip.speed} · ${nextShip.guns}x Broadside</b>`
        : 'You command the legendary Royal Mendam Berahi — pride of Singapura!'}</p>
      ${nextShip ? `<button class="btn-gold" data-pact="upgradeShip" ${!p.hasShipyard || state.gold < nextShip.cost ? 'disabled' : ''}>
        ${!p.hasShipyard ? 'VISIT TEMASEK / TEKONG / RHU / BELAKANG SHIPYARD' : `COMMISSION (${nextShip.cost}G)`}
      </button>` : ''}
    </div>
  </div>`;
}

/* ---------- Discovery Inspection ---------- */
function inspectDiscovery(d) {
  if (!d || state.discoveries[d.id]) return;
  const star = discoveryStarMap.get(d.id);
  if (star) { star.stop(); discoveryStarMap.delete(d.id); }
  playTopFx(collectBurst, { x: Math.round(d.x), y: Math.round(d.y + 4), palette: PAL.gold, light: 0.65 });
  celebrateBanner('DISCOVERY!');
  const mult = curCaptain().discMult;
  const fameGain = Math.round(d.fame * mult);
  const goldGain = Math.round(d.gold * mult);
  state.discoveries[d.id] = true;
  state.fame += fameGain;
  state.gold += goldGain;
  // Wang's chronicle advances by charting the three essential sea-wonders!
  const awardKey = curCampaign().discoveryAwards?.[d.id];
  if (awardKey && !state.relics[awardKey]) {
    state.relics[awardKey] = true;
    state.fame += 20;
    checkStoryAdvance();
    toast(`CHRONICLE CHARTED: ${curCampaign().relics[awardKey].name.toUpperCase()}`);
  }
  sfx('fanfare');
  // Hidden Cove of Lanyu (Taiwan) — secret optional rescue of Lady Anula (Sri Lanka)!
  if (d.id === 'lanyucove' && state.captainId === 'wang') {
    state.arc2.anulaRescued = true;
    state.fame += 60;
    if (state.arc2Done && !state.arc3Active) {
      state.arc3Active = true;
      state.arc3Step = 0;
      celebrateBanner('SRI LANKA UNLOCKED!');
      startDialog([...SCRIPTS.anulaRescue, ...SCRIPTS.arc3Unlock], () => {
        toast('HIDDEN CHAPTER 3 UNLOCKED! DEPART FOR SRI LANKA FROM PENGHU OR TEMASEK!');
        syncHUD();
      }, 'playing');
    } else {
      celebrateBanner('LADY ANULA RESCUED!');
      startDialog(SCRIPTS.anulaRescue, () => {
        toast('SECRET RESCUE COMPLETE! FINISH CH. 2 TO UNLOCK SRI LANKA (MAP 3)!');
        syncHUD();
      }, 'playing');
    }
    syncHUD();
    return;
  }
  // Wang's Liuqiu & Sengjiala discoveries advance their arcs
  if (state.arc2Active && d.id === 'liuqiujade') {
    state.arc2.scroll = true;
    toast('GREENSTONE SHOAL ADDED TO THE EASTERN SEA SCROLL');
  }
  checkArc2Advance();
  checkArc3Advance();
  const mate = state.captainId === 'melur' ? 'kandar' : 'melur';
  startDialog([
    { who: mate, text: `DISCOVERY! "${d.name}" — ${d.desc}` },
    { who: 'player', text: `Mark it on the chart! (+${fameGain} Fame, +${goldGain} Gold${awardKey ? ' — one more essential chart for my chronicle!' : ' — report at Temasek Harbour for a chronicle bonus!'})` },
  ], null, 'playing');
  syncHUD();
}

/* ---------- Logbook Rendering ---------- */
function renderLogbook() {
  const cap = curCaptain();
  const tabWord = state.captainId === 'melur' ? 'CONTRACTS' : state.captainId === 'wang' ? 'CHARTS' : state.captainId === 'wira' ? 'PROOFS' : 'RELICS';
  $('#logStoryTab').textContent = state.arc3Active ? 'STORY & SRI LANKA' : state.arc2Active ? 'STORY & EASTERN SEA' : `STORY & ${tabWord}`;
  $('#logShipInfo').textContent = `${cap.fullName} · ${state.shipIdx === 0 ? cap.shipName : curShip().name} · ${captainRank()}`;
  for (const btn of $$('#logTabs .port-tab')) {
    btn.setAttribute('aria-selected', btn.dataset.ltab === logTab ? 'true' : 'false');
    btn.tabIndex = btn.dataset.ltab === logTab ? 0 : -1;
  }
  const body = $('#logBody');
  if (logTab === 'story') {
    const ch = getChapterInfo();
    const displayedRelics = state.arc3Active ? ARC3_RELICS : state.arc2Active ? ARC2_RELICS : curCampaign().relics;
    const flags = state.arc3Active ? state.arc3 : state.arc2Active ? state.arc2 : state.relics;
    const relicRows = Object.entries(displayedRelics).map(([k, r]) => {
      const has = !!flags[k];
      return `<div class="relic-row ${has ? 'owned' : ''}">
        <div><b style="color:${has ? '#6ee68a' : '#ffe07d'}">${r.name}</b><div style="font-size:17px;color:#b8c7e0">${r.desc} · <i>${r.where}</i></div></div>
        <span class="relic-badge" style="color:${has ? '#6ee68a' : '#ffd76e'}">${has ? 'OBTAINED' : 'MISSING'}</span>
      </div>`;
    }).join('');
    body.innerHTML = `<div class="fac-card" style="margin-bottom:12px">
      <h3>${ch.ch}</h3>
      <p>${ch.obj}</p>
      <p style="font-size:17px;color:#9fc0e6">Trades Completed: ${state.tradesDone} · Corsairs Sunk: ${state.piratesSunk} · Ports Visited: ${PORTS.filter(p => state.visitedPorts[p.id]).length}/${PORTS.length}</p>
    </div>${relicRows}`;
  } else if (logTab === 'discoveries') {
    body.innerHTML = DISCOVERIES.map(d => {
      const found = !!state.discoveries[d.id];
      return `<div class="relic-row ${found ? 'owned' : ''}">
        <div><b style="color:${found ? '#7ee0ff' : '#9fb0cc'}">${found ? d.name : '??? Uncharted Wonder'}</b>
        <div style="font-size:17px;color:#b8c7e0">${found ? d.desc : 'Seek sparkling golden stars across the Strait of Melaka.'}</div></div>
        <span class="relic-badge" style="color:${found ? '#6ee68a' : '#9fb0cc'}">${found ? (state.reportedDisc[d.id] ? 'REPORTED' : 'FOUND') : 'UNCHARTED'}</span>
      </div>`;
    }).join('');
  } else {
    const hdr = PORTS.map(p => `<th class="r">${p.name.split(' ')[0]}</th>`).join('');
    const regionGoods = GOODS.filter(g => PORTS.some(p => portStocksGood(p, g.id)) || (state.cargo[g.id] || 0) > 0);
    const rows = regionGoods.map(g => {
      const cols = PORTS.map(p => {
        if (!portStocksGood(p, g.id)) return `<td class="r" style="color:#5c6882">—</td>`;
        const pr = getGoodPrices(p, g);
        const col = pr.index <= 82 ? '#6ee68a' : pr.index >= 118 ? '#ff8f7a' : '#d6e0f2';
        return `<td class="r" style="color:${col}">${pr.buy}</td>`;
      }).join('');
      return `<tr><td>${g.icon} ${g.name}</td>${cols}</tr>`;
    }).join('');
    body.innerHTML = `<p style="margin:0 0 8px;font-size:18px;color:#b8c7e0">${REGIONS[currentRegionId].name} Buy Prices · "—" = not sold there (bring it from elsewhere to sell high!)</p>
      <table class="uw-table"><thead><tr><th>GOOD</th>${hdr}</tr></thead><tbody>${rows}</tbody></table>`;
  }
}

/* ---------- Start / Continue / Victory ---------- */
function selectCaptain(capId, playBlip = true) {
  const cap = getCaptainDef(capId);
  selectedCaptainId = cap.id;
  for (const btn of $$('#titleCast .cast-chip')) {
    const active = btn.dataset.captain === cap.id;
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
  const startBtn = $('#newGameBtn');
  if (startBtn) startBtn.textContent = `★ SAIL AS ${cap.name.toUpperCase()}`;
  if (playBlip) sfx('blip');
}

function startNewVoyage() {
  state = createFreshState(selectedCaptainId);
  initEntities();
  drawPortraitTo($('#hudPortrait'), state.captainId);
  setMode('playing');
  startDialog(getIntroScript(state.captainId), () => {
    toast('SAIL WITH WASD/ARROWS OR CLICK THE SEA!');
  }, 'playing');
}

function continueVoyage() {
  const saved = loadSavedGame();
  if (!saved) return startNewVoyage();
  state = Object.assign(createFreshState(saved.captainId || 'kandar'), saved);
  selectedCaptainId = state.captainId;
  applyRegion(state.region || 'temasek');
  checkArc2Advance(true);
  checkArc3Advance(true);
  initEntities();
  ensureWaterSafety();
  drawPortraitTo($('#hudPortrait'), state.captainId);
  setMode('playing');
  toast(`WELCOME BACK, ${curCaptain().name.toUpperCase()}!`);
}

function showVictory() {
  const camp = curCampaign();
  const cap = curCaptain();
  const endings = {
    kandar: () => `Over Bukit Larangan, the Golden Singa roars across the Strait of Melaka. Temasek enters legend as Singapura, the Lion City — and Captain Kandar is named Laksamana, Admiral of the Straits.`,
    melur: () => `The brass gong rings through Temasek Harbour as the spice monopoly is stamped into House Melur's ledger. From Quanzhou to the Moluccas, every spice chest now carries your mark — Siti Melur, Factor of the Straits.`,
    wang: () => state.arc3Done
      ? `From Singapura (Lion City) past Mount Dazhi in Liuqiu to Sengjiala (Lion Island) — you escorted Lady Anula home, traded charts with Sheikh Ibn Battuta in 1344, and wrote the grandest maritime chronicle of the 14th century!`
      : state.arc2Done
        ? `海外諸國，蓋由此始 — "As for the various foreign countries across the sea, they truly begin from here." Your Daoyi Zhilüe now carries both the Sea Town of Temasek and the island of Liuqiu: its rafts, its salt pans, its sulfur, its deer hides, and Chief Taru who would not kneel to an emperor.`
        : `Your Daoyi Zhilüe is copied onto fine Quanzhou paper and sealed for the imperial court. Seven centuries later, scholars will still read your words about Danmaxi, the island of the Sea Town — and of the Golden Lion it became.`,
    wira: () => `Si Hitam's crimson falsehood is burned on the quay. Pardoned by the Prince, Captain Wira Merah's Naga Merah now sails under Temasek's colours — a corsair's sword turned toward the strait's true enemies.`,
  };
  drawPortraitTo($('#victoryPortrait'), cap.id);
  $('#vicHeading').textContent = state.arc3Done ? 'CHRONICLER OF TWO LIONS' : state.arc2Done ? 'THE EASTERN SEA CHARTED' : camp.rank.toUpperCase();
  $('#vicText').textContent = (endings[cap.id] || endings.kandar)();
  $('#vicStats').innerHTML = `
    <div class="cast-chip"><div><b>DAYS SAILED</b><span>${state.day} Days</span></div></div>
    <div class="cast-chip"><div><b>TREASURY</b><span>${Math.floor(state.gold)} Gold</span></div></div>
    <div class="cast-chip"><div><b>FAME</b><span>${Math.floor(state.fame)}</span></div></div>
    <div class="cast-chip"><div><b>DISCOVERIES</b><span>${chartedHere()}/${DISCOVERIES.length}</span></div></div>
  `;
  setMode('victory');
}

// Reddit's webview (and iPhone browsers) don't allow fullscreen, so hide its controls there.
const canFullscreen = !!document.fullscreenEnabled;
for (const id of ['#titleFsBtn', '#fsBtn', '#pauseFsBtn']) $(id).hidden = !canFullscreen;

function toggleFullscreen() {
  if (!canFullscreen) return;
  const req = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  req.catch(() => toast('FULLSCREEN IS NOT AVAILABLE HERE.'));
}

/* ---------- Populate Title Cast Strip (2x2 Selectable Captains) ---------- */
function buildTitleCast() {
  const strip = $('#titleCast');
  strip.innerHTML = '';
  for (const c of PLAYABLE_CAPTAINS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cast-chip selectable';
    btn.dataset.captain = c.id;
    btn.setAttribute('aria-pressed', c.id === selectedCaptainId ? 'true' : 'false');
    const cv = document.createElement('canvas');
    cv.width = 32; cv.height = 32;
    drawPortraitTo(cv, c.id);
    btn.appendChild(cv);
    btn.insertAdjacentHTML('beforeend', `<div class="c-info"><b>${c.name}</b><span>${c.role}</span><div class="c-perk">${c.perk}</div></div>`);
    btn.addEventListener('click', () => selectCaptain(c.id, true));
    strip.appendChild(btn);
  }
  selectCaptain(selectedCaptainId, false);
  $('#continueBtn').hidden = !loadSavedGame();
}

/* ---------- Event Listeners ---------- */
$('#newGameBtn').addEventListener('click', startNewVoyage);
$('#continueBtn').addEventListener('click', continueVoyage);
$('#titleFsBtn').addEventListener('click', toggleFullscreen);
$('#fsBtn').addEventListener('click', toggleFullscreen);
$('#pauseFsBtn').addEventListener('click', toggleFullscreen);

$('#pauseBtn').addEventListener('click', () => { if (mode === 'playing') setMode('paused'); });
$('#resumeBtn').addEventListener('click', () => setMode('playing'));
$('#pauseOverlay').addEventListener('click', e => { if (e.target === $('#pauseOverlay')) setMode('playing'); });
$('#pauseLogBtn').addEventListener('click', () => { setMode('logbook'); renderLogbook(); });
$('#pauseSaveBtn').addEventListener('click', () => { saveGame(); setMode('playing'); });
$('#pauseTitleBtn').addEventListener('click', () => { buildTitleCast(); setMode('title'); });

$('#logBtn').addEventListener('click', () => { if (mode === 'playing') { setMode('logbook'); renderLogbook(); } });
$('#questBanner').addEventListener('click', () => { if (mode === 'playing') { setMode('logbook'); renderLogbook(); } });
$('#logCloseBtn').addEventListener('click', () => setMode('playing'));
$('#logTabs').addEventListener('click', e => {
  const b = e.target.closest('button[data-ltab]');
  if (!b) return;
  logTab = b.dataset.ltab;
  renderLogbook();
});

$('#soundBtn').addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  $('#soundBtn').textContent = soundEnabled ? '♪' : '✕';
  toast(soundEnabled ? 'SOUND EFFECTS: ON' : 'SOUND EFFECTS: MUTED');
});
$('#bgmBtn').addEventListener('click', toggleBgm);
$('#titleBgmBtn').addEventListener('click', toggleBgm);
$('#pauseBgmBtn').addEventListener('click', toggleBgm);

$('#dlgNextBtn').addEventListener('click', advanceDialog);
$('#dlgSkipBtn').addEventListener('click', closeDialog);
$('#dialogOverlay').addEventListener('click', e => {
  if (e.target === $('#dialogOverlay') || e.target.closest('.dlg-text')) advanceDialog();
});

$('#actionBtn').addEventListener('click', () => {
  if (mode !== 'playing') return;
  if (nearDiscovery) inspectDiscovery(nearDiscovery);
  else if (nearPort) enterPort(nearPort);
});
function toggleAutoGun() {
  autoFire = !autoFire;
  const btn = $('#autoGunBtn');
  if (btn) {
    btn.textContent = autoFire ? 'AUTO: ON' : 'AUTO: OFF';
    btn.classList.toggle('btn-gold', autoFire);
    btn.setAttribute('aria-pressed', autoFire ? 'true' : 'false');
  }
  toast(autoFire ? 'AUTO-GUNNERS: ON (FIRE IN RANGE)' : 'AUTO-GUNNERS: MANUAL ONLY');
}

$('#autoGunBtn').addEventListener('click', toggleAutoGun);
$('#fireBtn').addEventListener('pointerdown', e => {
  e.preventDefault();
  e.stopPropagation();
  fireBroadside(true);
});
// Enter on the focused button, or assistive tech, arrives as a click with no pointer press.
$('#fireBtn').addEventListener('click', e => { if (e.detail === 0) fireBroadside(true); });
$('#undockBtn').addEventListener('click', undockPort);

$('#portTabs').addEventListener('click', e => {
  const b = e.target.closest('button[data-tab]');
  if (!b) return;
  portTab = b.dataset.tab;
  renderPortView();
});

// Left and Right move between tabs, as role="tab" promises.
for (const list of [$('#portTabs'), $('#logTabs')]) {
  list.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    next.focus();
    next.click();
  });
}

$('#portBody').addEventListener('click', e => {
  const tradeBtn = e.target.closest('button[data-trade]');
  if (tradeBtn && activePort) {
    const res = tradeGood(activePort, tradeBtn.dataset.g, tradeBtn.dataset.trade, Number(tradeBtn.dataset.q));
    if (res.error) toast(res.error);
    renderPortView(); syncHUD();
    return;
  }
  const actBtn = e.target.closest('button[data-pact]');
  if (!actBtn || !activePort) return;
  const act = actBtn.dataset.pact;
  if (act === 'briefDemang') {
    state.storyStep = 1;
    state.gold += 120; state.fame += 15;
    celebrateBanner('ROYAL COMMISSION');
    sfx('fanfare');
    startDialog(SCRIPTS.demangBrief, () => { renderPortView(); syncHUD(); }, 'port');
  } else if (act === 'melurBrief') {
    state.storyStep = 1; state.fame += 10;
    celebrateBanner('GUILD COMMISSION');
    sfx('fanfare');
    startDialog(SCRIPTS.melurBrief, () => { renderPortView(); syncHUD(); }, 'port');
  } else if (act === 'melurLedger') {
    state.relics.conch = true; state.fame += 20;
    if (state.storyStep < 2) state.storyStep = 2;
    checkStoryAdvance(); celebrateBanner('GUILD LEDGER SECURED'); sfx('coin');
    renderPortView(); syncHUD();
  } else if (act === 'melurNutmeg') {
    if (state.cargo.nutmeg < 12) return;
    state.cargo.nutmeg -= 12; state.relics.seal = true; state.fame += 30;
    if (state.storyStep < 2) state.storyStep = 2;
    checkStoryAdvance();
    startDialog(SCRIPTS.melurCharter, () => { renderPortView(); syncHUD(); }, 'port');
  } else if (act === 'melurSilk') {
    if (state.cargo.silk < 10) return;
    state.cargo.silk -= 10; state.relics.pearl = true; state.fame += 25;
    if (state.storyStep < 2) state.storyStep = 2;
    checkStoryAdvance();
    startDialog(SCRIPTS.melurBond, () => { renderPortView(); syncHUD(); }, 'port');
  } else if (act === 'melurFinale') {
    state.storyStep = 4; state.fame += 120; state.gold += 600;
    celebrateBanner('SPICE MONOPOLY WON');
    launchSingaFireworks(80 * TS, 48 * TS);
    sfx('fanfare');
    startDialog(SCRIPTS.melurFinale, () => showVictory(), 'victory');
  } else if (act === 'wangBrief') {
    state.storyStep = 1; state.fame += 10;
    checkStoryAdvance(); // charts inspected before the commission still count
    celebrateBanner('CHRONICLE COMMISSION');
    sfx('fanfare');
    startDialog(SCRIPTS.wangBrief, () => { renderPortView(); syncHUD(); }, 'port');
  } else if (act === 'wangTranscribe') {
    state.storyStep = 3; state.fame += 40;
    celebrateBanner('SCROLL TRANSCRIBED'); sfx('fanfare');
    startDialog(SCRIPTS.wangTranscribe, () => { renderPortView(); syncHUD(); }, 'port');
  } else if (act === 'wangFinale') {
    state.storyStep = 4; state.fame += 130; state.gold += 400;
    revealEasternSea();
    celebrateBanner('EASTERN SEA UNLOCKED');
    launchSingaFireworks(75 * TS, 54 * TS);
    sfx('fanfare');
    startDialog(SCRIPTS.wangFinale, () => {
      toast('NEW CHAPTER: THE EASTERN SEA — RETURN TO MASTER LIN AT TEMASEK HARBOUR!');
      renderPortView(); syncHUD();
    }, 'port');
  } else if (act === 'arc2Offer') {
    state.arc2Step = 1; state.gold += 200; state.fame += 25;
    sfx('fanfare'); celebrateBanner('EASTERN SEA COMMISSION');
    startDialog(SCRIPTS.arc2Offer, () => { renderPortView(); syncHUD(); }, 'port');
  } else if (act === 'sailToTaiwan') {
    switchRegion('taiwan', 'penghu', !state.arc2.arrivedTaiwan ? (state.arc2.arrivedTaiwan = true, SCRIPTS.arc2Arrive) : null);
  } else if (act === 'sailToTemasek') {
    switchRegion('temasek', 'harbour', null);
  } else if (act === 'sailToLanka') {
    switchRegion('lanka', 'colombo', !state.arc3.arrivedLanka ? (state.arc3.arrivedLanka = true, SCRIPTS.arc3Arrive) : null);
  } else if (act === 'arc2Chart') {
    state.arc2.chart = true; state.fame += 35; state.gold += 80;
    checkArc2Advance(); celebrateBanner('CHART ACQUIRED'); sfx('coin');
    startDialog(SCRIPTS.arc2Chart, () => { renderPortView(); syncHUD(); }, 'port');
  } else if (act === 'arc2Amay') {
    state.arc2.amayMet = true; state.fame += 40; state.gold += 60;
    celebrateBanner('MOUNT DAZHI LORE'); sfx('coin');
    startDialog(SCRIPTS.arc2Amay, () => { renderPortView(); syncHUD(); }, 'port');
  } else if (act === 'arc2Pact') {
    if (state.cargo.porcelain < 6) return;
    state.cargo.porcelain -= 6;
    state.arc2.pact = true; state.fame += 55;
    checkArc2Advance(); celebrateBanner('CHIEF’S PACT');
    startDialog(SCRIPTS.arc2Pact, () => { renderPortView(); syncHUD(); }, 'port');
  } else if (act === 'arc2Finale') {
    state.arc2.scroll = true;
    state.arc2Step = 4; state.arc2Done = true;
    state.fame += 200; state.gold += 800;
    celebrateBanner('LIUQIU CHAPTER COMPLETE');
    launchSingaFireworks(80 * TS, 48 * TS);
    sfx('fanfare');
    if (state.arc2.anulaRescued) {
      state.arc3Active = true; state.arc3Step = 0;
      startDialog([...SCRIPTS.arc2Finale, ...SCRIPTS.arc3Unlock], () => {
        toast('HIDDEN CHAPTER 3 UNLOCKED: SENGJIALA (SRI LANKA) — ESCORT LADY ANULA!');
        renderPortView(); syncHUD();
      }, 'port');
    } else {
      startDialog(SCRIPTS.arc2Finale, () => showVictory(), 'victory');
    }
  } else if (act === 'arc3MeetCourt') {
    state.arc3.metCourt = true; state.gold += 250; state.fame += 50;
    checkArc3Advance(); celebrateBanner('ROYAL WELCOME'); sfx('fanfare');
    startDialog(SCRIPTS.arc3MeetCourt, () => { renderPortView(); syncHUD(); }, 'port');
  } else if (act === 'arc3Battuta') {
    state.arc3.astrolabe = true; state.fame += 80;
    checkArc3Advance(); celebrateBanner('TWO TRAVELERS MEET'); sfx('fanfare');
    startDialog(SCRIPTS.arc3Battuta, () => { renderPortView(); syncHUD(); }, 'port');
  } else if (act === 'arc3Truce') {
    if ((state.cargo.cinnamon || 0) < 6) return;
    state.cargo.cinnamon -= 6;
    state.arc3.truce = true; state.fame += 70;
    checkArc3Advance(); celebrateBanner('MANNAR CHARTER'); sfx('fanfare');
    startDialog(SCRIPTS.arc3Truce, () => { renderPortView(); syncHUD(); }, 'port');
  } else if (act === 'arc3Finale') {
    state.arc3Step = 3; state.arc3Done = true;
    state.fame += 300; state.gold += 1000;
    celebrateBanner('TWO LIONS UNITED');
    launchSingaFireworks(86 * TS, 56 * TS);
    sfx('fanfare');
    startDialog(SCRIPTS.arc3Finale, () => showVictory(), 'victory');
  } else if (act === 'wiraTestimony') {
    state.relics.conch = true; state.fame += 30;
    if (state.storyStep < 2) state.storyStep = 2;
    checkStoryAdvance(); celebrateBanner('TESTIMONY SWORN'); sfx('fanfare');
    renderPortView(); syncHUD();
  } else if (act === 'wiraPardon') {
    state.relics.pearl = true; state.fame += 45;
    state.storyStep = 3;
    checkStoryAdvance(); celebrateBanner('ROYAL PARDON GRANTED'); sfx('fanfare');
    startDialog(SCRIPTS.wiraPardon, () => { renderPortView(); syncHUD(); }, 'port');
  } else if (act === 'wiraFinale') {
    state.storyStep = 4; state.fame += 120; state.gold += 450;
    celebrateBanner('CORSAIR PARDONED');
    launchSingaFireworks(80 * TS, 48 * TS);
    sfx('fanfare');
    startDialog(SCRIPTS.wiraFinale, () => showVictory(), 'victory');
  } else if (act === 'reportDisc') {
    let bonusG = 0, bonusF = 0, cnt = 0;
    for (const d of ALL_DISCOVERIES) {
      if (state.discoveries[d.id] && !state.reportedDisc[d.id]) {
        state.reportedDisc[d.id] = true;
        bonusG += 75; bonusF += 25; cnt++;
      }
    }
    state.gold += bonusG; state.fame += bonusF;
    celebrateBanner('CHRONICLE LOGGED');
    sfx('fanfare');
    toast(`WANG DAYUAN RECORDED ${cnt} DISCOVERY(S): +${bonusG}G, +${bonusF} FAME!`);
    renderPortView(); syncHUD();
  } else if (act === 'getConch') {
    state.relics.conch = true;
    state.fame += 35;
    if (state.storyStep < 2) state.storyStep = 2;
    checkStoryAdvance();
    celebrateBanner('RELIC CLAIMED!');
    sfx('fanfare');
    startDialog(SCRIPTS.batinGift, () => { renderPortView(); syncHUD(); }, 'port');
  } else if (act === 'buyPearl') {
    const cost = state.fame >= 80 ? 100 : 180;
    if (state.gold < cost) { toast('NOT ENOUGH GOLD!'); return; }
    state.gold -= cost; state.relics.pearl = true; state.fame += 40;
    checkStoryAdvance();
    celebrateBanner('RELIC CLAIMED!');
    sfx('fanfare');
    startDialog(SCRIPTS.pearlBuy, () => { renderPortView(); syncHUD(); }, 'port');
  } else if (act === 'ransomSeal') {
    if (state.gold < 500) { toast('NOT ENOUGH GOLD!'); return; }
    state.gold -= 500; state.relics.seal = true; state.wiraDefeated = true; state.fame += 35;
    checkStoryAdvance();
    celebrateBanner('SEAL RECLAIMED!');
    sfx('fanfare');
    toast('ROYAL SEAL OF SRIVIJAYA RECLAIMED BY PARLEY!');
    renderPortView(); syncHUD();
  } else if (act === 'awakenSinga') {
    state.storyStep = 4; state.fame += 120; state.gold += 500;
    celebrateBanner('SINGAPURA AWAKENS');
    launchSingaFireworks(75 * TS, 54 * TS);
    sfx('fanfare');
    startDialog(SCRIPTS.singaAwaken, () => showVictory(), 'victory');
  } else if (act === 'restock') {
    if (state.gold < 25) return;
    state.gold -= 25; state.food = 100; state.water = 100;
    sfx('coin'); toast('FOOD & WATER RESTOCKED TO 100%!');
    renderPortView(); syncHUD();
  } else if (act === 'feast') {
    if (state.gold < 40) return;
    state.gold -= 40; state.fame += 8;
    sfx('coin'); toast('CREW CHEERS CAPTAIN KANDAR! +8 FAME!');
    renderPortView(); syncHUD();
  } else if (act === 'repair') {
    const maxH = curMaxHull();
    const cost = Math.ceil((maxH - state.hull) * 0.6);
    if (state.gold < cost) return;
    state.gold -= cost; state.hull = maxH;
    sfx('coin'); toast('HULL FULLY REPAIRED!');
    renderPortView(); syncHUD();
  } else if (act === 'upgradeShip') {
    const next = SHIP_CLASSES[state.shipIdx + 1];
    if (!next || state.gold < next.cost) return;
    state.gold -= next.cost;
    state.shipIdx += 1;
    state.hull = curMaxHull();
    state.crew += 12;
    state.fame += 30;
    sfx('fanfare');
    toast(`COMMISSIONED ${next.name.toUpperCase()}!`);
    renderPortView(); syncHUD();
  }
});

$('#vicContinueBtn').addEventListener('click', () => { undockPort(); });
$('#vicNewBtn').addEventListener('click', startNewVoyage);

/* ---------- Keyboard & Pointer Controls ---------- */
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'b') { e.preventDefault(); toggleBgm(); return; }
  if (mode === 'dialog') {
    // A focused button (Skip, Next) handles Space and Enter itself.
    if ((k === ' ' || k === 'enter') && !e.target.closest?.('button')) { e.preventDefault(); advanceDialog(); }
    else if (k === 'escape') { e.preventDefault(); closeDialog(); }
    return;
  }
  if (mode === 'paused') {
    if (k === 'p' || k === 'escape') { e.preventDefault(); setMode('playing'); }
    return;
  }
  if (mode === 'port') {
    if (k === 'escape') { e.preventDefault(); undockPort(); }
    return;
  }
  if (mode === 'logbook') {
    if (k === 'escape' || k === 'l') { e.preventDefault(); setMode('playing'); }
    return;
  }
  if (mode !== 'playing') return;

  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'p' || k === 'escape') { setMode('paused'); return; }
  if (k === 'l') { setMode('logbook'); renderLogbook(); return; }
  if (k === 'g') { toggleAutoGun(); return; }
  if (k === 'm') { $('#soundBtn').click(); return; }
  if (k === 'f') { toggleFullscreen(); return; }
  if (k === ' ') { fireBroadside(true); return; }
  if (k === 'e') {
    if (nearDiscovery) inspectDiscovery(nearDiscovery);
    else if (nearPort) enterPort(nearPort);
    return;
  }
  keys.add(k);
});
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

let steerPointerId = null;
function pointerToWorld(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: clamp((e.clientX - r.left) / r.width * viewW + camX, 24, WORLD_W - 24),
    y: clamp((e.clientY - r.top) / r.height * viewH + camY, 24, WORLD_H - 24),
  };
}
function findTappedHostile(wx, wy) {
  let best = null, bestD = 30;
  for (const s of npcs) {
    if (s.kind === 'trader' || s.hull <= 0 || isBossDefeated(s)) continue;
    const d = dist(wx, wy, s.x, s.y);
    if (d <= bestD) { bestD = d; best = s; }
  }
  return best;
}
canvas.addEventListener('pointerdown', e => {
  if (mode !== 'playing') return;
  canvas.focus();
  const pt = pointerToWorld(e);
  const tappedEnemy = findTappedHostile(pt.x, pt.y);
  if (tappedEnemy) {
    combatTarget = tappedEnemy;
    waypoint = null;
    if (!orbitHintShown) {
      orbitHintShown = true;
      toast('ORBIT-ENGAGING ENEMY FOR BROADSIDE! TAP SEA TO DISENGAGE.');
    }
    sfx('blip');
    return;
  }
  combatTarget = null;
  steerPointerId = e.pointerId;
  waypoint = pt;
});
canvas.addEventListener('pointermove', e => {
  if (steerPointerId !== e.pointerId || mode !== 'playing') return;
  waypoint = pointerToWorld(e);
});
function endSteerPointer(e) {
  if (e.pointerId === steerPointerId) steerPointerId = null;
}
window.addEventListener('pointerup', endSteerPointer);
window.addEventListener('pointercancel', endSteerPointer);

/* ---------- WebMCP Agent Tools ---------- */
if (document.modelContext) {
  const mc = document.modelContext;
  mc.registerTool({
    name: 'get_game_state',
    description: 'Returns Captain Kandar’s current voyage state: mode, gold, fame, hull, provisions, cargo, ship class, chapter objective, relics, discoveries, and map coordinates.',
    inputSchema: { type: 'object', properties: {} },
    execute() {
      const ch = getChapterInfo();
      return {
        mode,
        captain: curCaptain().id,
        captainName: curCaptain().name,
        selectedCaptain: selectedCaptainId,
        gold: Math.floor(state.gold),
        fame: Math.floor(state.fame),
        day: state.day,
        ship: state.shipIdx === 0 ? curCaptain().shipName : curShip().name,
        hull: Math.ceil(state.hull),
        maxHull: curMaxHull(),
        cargoUsed: cargoUsed(),
        cargoCap: curShip().cargo,
        cargo: { ...state.cargo },
        relics: { ...state.relics },
        easternSeaArc: { active: state.arc2Active, step: state.arc2Step, done: state.arc2Done, objectives: { ...state.arc2 } },
        lankaArc: { active: state.arc3Active, step: state.arc3Step, done: state.arc3Done, objectives: { ...state.arc3 } },
        discoveries: Object.keys(state.discoveries),
        chapter: ch.ch,
        objective: ch.obj,
        position: { x: Math.round(state.x), y: Math.round(state.y) },
        region: currentRegionId,
        regionName: REGIONS[currentRegionId].name,
        nearPort: nearPort ? nearPort.id : null,
        activePort: activePort ? activePort.id : null,
        bgmEnabled,
        soundEnabled,
      };
    },
    annotations: { readOnlyHint: true },
  });

  mc.registerTool({
    name: 'select_captain',
    description: 'Selects one of the four playable captains on the title screen.',
    inputSchema: {
      type: 'object',
      properties: {
        captainId: { type: 'string', enum: PLAYABLE_CAPTAINS.map(c => c.id), description: 'Captain ID to select.' },
      },
      required: ['captainId'],
    },
    execute({ captainId }) {
      const cap = PLAYABLE_CAPTAINS.find(c => c.id === captainId);
      if (!cap) return { error: `Unknown captain "${captainId}".`, captains: PLAYABLE_CAPTAINS.map(c => c.id) };
      selectCaptain(cap.id, false);
      return { selected: cap.id, name: cap.name, perk: cap.perk };
    },
  });

  mc.registerTool({
    name: 'toggle_bgm',
    description: 'Toggles or sets the background music on/off.',
    inputSchema: {
      type: 'object',
      properties: {
        enabled: { type: 'boolean', description: 'True to turn on music, false to mute. If omitted, toggles.' },
      },
    },
    execute({ enabled }) {
      if (typeof enabled === 'boolean') setBgm(enabled);
      else toggleBgm();
      return { bgmEnabled };
    },
  });

  mc.registerTool({
    name: 'list_ports',
    description: 'Lists all ports on the current sea chart with coordinates, stocked specialty goods, and buy prices.',
    inputSchema: { type: 'object', properties: {} },
    execute() {
      return PORTS.map(p => ({
        id: p.id, name: p.name, region: currentRegionId, x: Math.round(p.x), y: Math.round(p.y),
        stock: p.stock || [],
        prices: Object.fromEntries((p.stock || []).map(gid => [gid, getGoodPrices(p, GOODS.find(g => g.id === gid)).buy])),
      }));
    },
    annotations: { readOnlyHint: true },
  });

  mc.registerTool({
    name: 'sail_to_port',
    description: 'Sets an autopilot course toward a named port on the current sea chart.',
    inputSchema: {
      type: 'object',
      properties: {
        portId: {
          type: 'string',
          enum: [...REGIONS.temasek.ports, ...REGIONS.taiwan.ports, ...REGIONS.lanka.ports].map(p => p.id),
          description: 'Destination port ID.',
        },
      },
      required: ['portId'],
    },
    execute({ portId }) {
      const p = PORTS.find(x => x.id === portId);
      if (!p) return { error: `Port "${portId}" is not on the current chart (${currentRegionId}).`, ports: PORTS.map(x => x.id) };
      if (mode === 'victory') return { error: 'The voyage is complete. Choose Keep Sailing or New Voyage first.' };
      if (mode === 'title') startNewVoyage();
      if (mode === 'dialog') closeDialog();
      if (mode === 'port') undockPort();
      if (mode === 'paused' || mode === 'logbook') setMode('playing');
      combatTarget = null; // orbiting an enemy would otherwise win over the course
      waypoint = { x: p.x, y: p.y };
      return { sailingTo: p.name, target: waypoint };
    },
  });

  mc.registerTool({
    name: 'enter_port',
    description: 'Enters the nearby port (or specified port if within docking range) to open the Market, Hall, Tavern, and Shipyard.',
    inputSchema: { type: 'object', properties: {} },
    execute() {
      if (mode === 'port' && activePort) return { port: activePort.name, alreadyDocked: true };
      if (!nearPort) return { error: 'Not close enough to any port. Sail closer first.' };
      enterPort(nearPort);
      return { entered: activePort.name };
    },
  });

  mc.registerTool({
    name: 'undock_port',
    description: 'Departs the current port and returns to sailing.',
    inputSchema: { type: 'object', properties: {} },
    execute() {
      if (mode !== 'port') return { error: 'Not currently docked in a port.' };
      const name = activePort?.name;
      undockPort();
      return { departed: name, mode };
    },
  });

  mc.registerTool({
    name: 'trade_good',
    description: 'Buys or sells a trade good while docked inside a port.',
    inputSchema: {
      type: 'object',
      properties: {
        goodId: { type: 'string', enum: GOODS.map(g => g.id), description: 'Commodity ID.' },
        action: { type: 'string', enum: ['buy', 'sell'], description: 'Whether to buy or sell.' },
        quantity: { type: 'number', minimum: 1, maximum: 99, description: 'Number of units to trade.' },
      },
      required: ['goodId', 'action'],
    },
    execute({ goodId, action, quantity = 5 }) {
      if (mode !== 'port' || !activePort) return { error: 'Dock in a port before trading.' };
      const res = tradeGood(activePort, goodId, action, Math.max(1, Math.floor(quantity)));
      renderPortView(); syncHUD();
      return res;
    },
  });

  mc.registerTool({
    name: 'toggle_pause',
    description: 'Pauses or resumes the active voyage.',
    inputSchema: { type: 'object', properties: {} },
    execute() {
      if (mode === 'playing') { setMode('paused'); return { mode }; }
      if (mode === 'paused') { setMode('playing'); return { mode }; }
      return { error: `Cannot pause while in "${mode}" screen.` };
    },
  });

  mc.registerTool({
    name: 'fire_broadside',
    description: 'Fires a cannon broadside at sea to fight corsairs.',
    inputSchema: { type: 'object', properties: {} },
    execute() {
      if (mode !== 'playing') return { error: `Must be sailing to fire (current mode: ${mode}).` };
      const ok = fireBroadside(true);
      return ok ? { fired: true } : { error: 'Cannons reloading, try again in a moment.' };
    },
  });
}

/* ---------- Boot & Main Loop ---------- */
state = createFreshState();
initEntities();
drawPortraitTo($('#hudPortrait'), 'kandar');
buildTitleCast();
initSaves();
initBgm();
updateBgmUI();
resizeCanvas();
window.addEventListener('resize', resizeCanvas);
setMode('title');

let lastTs = performance.now();
function loop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;
  if (mode === 'title') {
    worldTime += dt;
    stepFxSet(seaFxSet, dt, true);
    stepFxSet(topFxSet, dt, true);
  } else if (mode === 'playing') {
    if (hitFreeze > 0) {
      hitFreeze -= dt;
    } else {
      updateSimulation(dt);
      stepFxSet(seaFxSet, dt, true);
      stepFxSet(topFxSet, dt, true);
      syncHUD();
    }
  } else if (mode !== 'paused') {
    // Keep celebratory UI ribbons & fireworks animating smoothly over Dialog / Port / Victory!
    stepFxSet(topFxSet, dt, true);
  }
  if (mode !== 'paused') stepFxSet(uiFxSet, dt, false);
  renderWorld();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Clean test hook for automated verification
window.__temasek = {
  getMode: () => mode,
  getState: () => state,
  PORTS, DISCOVERIES, GOODS,
  isWaterXY, updateSimulation, renderWorld,
  enterPort, undockPort, setMode, startNewVoyage,
  setWaypoint: (x, y) => { waypoint = { x, y }; },
  pressKey: (k, down) => { if (down) keys.add(k); else keys.delete(k); },
  toggleBgm, setBgm, getBgmEnabled: () => bgmEnabled,
  getFxCounts: () => ({ sea: seaFxSet.size, top: topFxSet.size, ui: uiFxSet.size, stars: discoveryStarMap.size }),
  stepFx: dt => { stepFxSet(seaFxSet, dt, true); stepFxSet(topFxSet, dt, true); stepFxSet(uiFxSet, dt, false); },
  npcs, shots,
  setCombatTarget: t => { combatTarget = t; },
  getCombatState: () => ({ autoFire, hasTarget: !!combatTarget, nearest: nearestHostile ? nearestHostile.id : null, shots: shots.length, steerPointerId }),
  setSquall: on => { isSquall = on; squallAlpha = on ? 1 : 0; },
  REGIONS, switchRegion,
  getRegion: () => currentRegionId,
  getPorts: () => PORTS,
  getDiscoveries: () => DISCOVERIES,
};
