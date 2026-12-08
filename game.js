'use strict';

/* =========================================================
   Chip Shack (working title: PC Parts Tycoon) — run a PC parts store as a character.
   Move with the touch joystick, restock shelves from the
   stockroom, and check shoppers out at the register.
   ========================================================= */

const SAVE_KEY = 'pcPartsTycoon_store_v2';
const W_MAIN = 600, W_FULL = 1000, H = 1020;   // store size; the expansion wing adds x 600..1000
function worldW() { return state.expanded ? W_FULL : W_MAIN; }
const VIEW_UNITS = 488;              // how many world units fit across the screen (zoomed in so the camera follows you)
const MILESTONES = [10, 25, 50, 100];
const MAX_STOCKROOM_LV = 6;

// ---------- Store layout ("Racetrack Loop") ----------
// Stockroom across the top, wall shelves left & right, a center island with
// two back-to-back shelves, and a one-way loop: in bottom-left, out bottom-right.
// Crates sit near the back wall so a clear walkway runs in front of them (y 108–144) where nothing gets picked up
const CRATE_Y = 72;
const SECTIONS = [
  { id: 'acc', name: 'Accessories', item: 'Mouse', items: 'mice', icon: '🖱️', color: '#4fb3ff', price: 8, unlock: 0,
    shelf: { x: 26, y: 270, w: 40, h: 330 }, crate: { x: 90, y: CRATE_Y }, stockSpot: { x: 94, y: 435 }, pad: { x: 120, y: 435 } },
  { id: 'case', name: 'PC Cases', item: 'PC Case', items: 'PC cases', icon: '🗄️', color: '#a77bff', price: 25, unlock: 120,
    shelf: { x: 534, y: 270, w: 40, h: 330 }, crate: { x: 205, y: CRATE_Y }, stockSpot: { x: 506, y: 435 }, pad: { x: 478, y: 435 } },
  { id: 'mon', name: 'Monitors', item: 'Monitor', items: 'monitors', icon: '🖥️', color: '#2ecc8f', price: 60, unlock: 600,
    shelf: { x: 200, y: 345, w: 200, h: 42 }, crate: { x: 320, y: CRATE_Y }, stockSpot: { x: 300, y: 321 }, pad: { x: 300, y: 313 } },
  { id: 'gpu', name: 'Graphics Cards', item: 'GPU', items: 'GPUs', icon: '🎮', color: '#ff9f43', price: 140, unlock: 1500,
    shelf: { x: 200, y: 465, w: 200, h: 42 }, crate: { x: 435, y: CRATE_Y }, stockSpot: { x: 300, y: 533 }, pad: { x: 300, y: 548 } },
  { id: 'svc', name: 'Service Station', item: 'Custom PC', items: 'custom PCs', icon: '🛠️', color: '#ff6b9a', price: 400, unlock: 10000,
    bench: { x: 210, y: 200, w: 180, h: 40 }, pad: { x: 300, y: 272 } },
  // ----- Expansion wing -----
  { id: 'cpu', name: 'CPUs', item: 'CPU', items: 'CPUs', icon: '🧠', color: '#3bb5b5', price: 220, unlock: 30000, wing: true,
    shelf: { x: 660, y: 300, w: 200, h: 42 }, crate: { x: 690, y: CRATE_Y }, stockSpot: { x: 760, y: 276 }, pad: { x: 760, y: 372 } },
  { id: 'ram', name: 'RAM & Storage', item: 'RAM Kit', items: 'RAM kits', icon: '💾', color: '#e05fb0', price: 350, unlock: 75000, wing: true,
    shelf: { x: 660, y: 470, w: 200, h: 42 }, crate: { x: 805, y: CRATE_Y }, stockSpot: { x: 760, y: 446 }, pad: { x: 760, y: 542 } },
  { id: 'chair', name: 'Gaming Chairs', item: 'Gaming Chair', items: 'gaming chairs', icon: '🪑', color: '#e5484d', price: 600, unlock: 150000, wing: true,
    shelf: { x: 660, y: 640, w: 200, h: 42 }, crate: { x: 920, y: CRATE_Y }, stockSpot: { x: 760, y: 616 }, pad: { x: 760, y: 712 } },
];
// Knocking down the right wall opens the wing
const EXPANSION = { cost: 25000, pad: { x: 540, y: 690 } };
const DIVIDER_OPEN = [{ x: 588, y: 260, w: 24, h: 350 }, { x: 588, y: 780, w: 24, h: 224 }];
const DIVIDER_CLOSED = [{ x: 588, y: 0, w: 24, h: H }];
const SEC = Object.fromEntries(SECTIONS.map(s => [s.id, s]));
const PARTS = SECTIONS.filter(s => s.shelf);
SEC.svc.custSpot = { x: 348, y: 272 };          // where the build customer waits
SEC.svc.workPad = { x: 252, y: 274 };           // where you stand to assemble
const STOCKROOM_H = 140;                        // stockroom band: y 16..156
const CRATE_W = 84, CRATE_H = 64;

// Rough clockwise order shoppers visit sections in (they wander freely between stops)
const LOOP = [{ x: 105, y: 1000 }, { x: 130, y: 680 }, { x: 130, y: 300 }, { x: 470, y: 300 }, { x: 470, y: 700 }];
const LOOP_CUM = [0];
for (let i = 1; i < LOOP.length; i++) LOOP_CUM.push(LOOP_CUM[i - 1] + Math.hypot(LOOP[i].x - LOOP[i - 1].x, LOOP[i].y - LOOP[i - 1].y));
const ENTRANCE = { x: 40, w: 130 }, EXIT = { x: 430, w: 130 };
// Open-floor spots where shoppers stop to look around
const WANDER_SPOTS = [
  { x: 160, y: 255 }, { x: 440, y: 255 }, { x: 230, y: 426 }, { x: 300, y: 426 }, { x: 370, y: 426 },
  { x: 130, y: 450 }, { x: 470, y: 450 }, { x: 200, y: 630 }, { x: 300, y: 610 }, { x: 420, y: 640 },
  { x: 250, y: 700 }, { x: 160, y: 800 },
  { x: 920, y: 300 }, { x: 920, y: 560 }, { x: 760, y: 800 }, { x: 700, y: 210 },
];
const EXIT_PATH = [{ x: 540, y: 720 }, { x: 540, y: 960 }, { x: 495, y: H + 30 }];

// Two checkout lanes. Shoppers line up on the left of each counter; the clerk stands on the right.
const COUNTERS = [{ x: 300, y: 770, w: 36, h: 90 }, { x: 440, y: 770, w: 36, h: 90 }];
const REG = [{ x: 362, y: 815 }, { x: 502, y: 815 }];   // stand here to check people out
const LANE_X = [278, 418];
function queueSlot(lane, i) {
  const col = Math.floor(i / 6), row = i % 6;
  return { x: LANE_X[lane] - col * 40, y: REG[lane].y - row * 44 };
}
const REG_RADIUS = 30;
// Cash from sales stacks up here until you walk over and collect it
const PILE_SPOTS = [{ x: 318, y: 850 }, { x: 458, y: 850 }];
const BENCH_PILE = { x: 416, y: 232 };

// ---------- Staff & player upgrades ----------
const STAFF = {
  cashier: { name: 'Cashier Cass', icon: '🧑‍💼', cost: 500, desc: 'Runs checkout Lane 2' },
  cashier2: { name: 'Cashier Cody', icon: '👨‍💼', cost: 3000, desc: 'Runs checkout Lane 1, so you can keep restocking' },
  stocker: { name: 'Stocker Stan', icon: '🧑‍🔧', cost: 1500, desc: 'Carries stock to empty shelves' },
  tech: { name: 'Tech Tara', icon: '👩‍💻', cost: 8000, desc: 'Assembles PCs at the Service Station' },
};
const MAX_PLAYER_LV = 8;
// Upgrades for hired staff
const STAFF_UPGRADES = [
  { id: 'cashierSpeed', staff: 'cashier', icon: '⚡', title: 'Faster Scanning', base: 400, growth: 1.9, max: 8,
    desc: () => `Both cashiers scan an item every ${cashierScanTime().toFixed(2)}s` },
  { id: 'stockerSpeed', staff: 'stocker', icon: '👟', title: 'Stocker Shoes', base: 600, growth: 1.9, max: 8,
    desc: () => `Walks ${Math.round(stockerSpeed() / 125 * 100)}% speed` },
  { id: 'stockerCarry', staff: 'stocker', icon: '📦', title: 'Hand Truck', base: 800, growth: 2, max: 6,
    desc: () => `Carries ${stockerCarry()} boxes per trip` },
  { id: 'techSpeed', staff: 'tech', icon: '🔧', title: 'Power Tools', base: 4000, growth: 1.9, max: 8,
    desc: () => `Repairs in ${(3 * techFactor()).toFixed(1)}s, full builds in ${(6 * techFactor()).toFixed(1)}s` },
];
const STAFF_UP = Object.fromEntries(STAFF_UPGRADES.map(u => [u.id, u]));
// Store upgrades: big late-game purchases, available once the store is expanded
const STORE_UPGRADES = [
  { id: 'ads', icon: '📣', title: 'Advertising', base: 40000, max: 5,
    desc: l => `Up to ${10 + l} shoppers at once${l ? `, arriving ${10 * l}% faster` : ''}${l < 5 ? ` → ${11 + l}, ${10 * (l + 1)}% faster` : ''}` },
  { id: 'displays', icon: '✨', title: 'Premium Displays', base: 60000, max: 5,
    desc: l => `${l ? `Every price +${6 * l}%` : 'Raise every price'}${l < 5 ? ` → +${6 * (l + 1)}%` : ''}` },
  { id: 'tools', icon: '🧰', title: 'Pro Repair Kits', base: 30000, max: 5,
    desc: l => `Service Station jobs pay ${l ? `+${15 * l}%` : 'more'}${l < 5 ? ` → +${15 * (l + 1)}%` : ''}` },
];
const STORE_UP = Object.fromEntries(STORE_UPGRADES.map(u => [u.id, u]));
// Staff Break Room: built on a pad in the wing's bottom-right corner, then upgraded. Every level makes all staff 5% faster.
const BREAK_ROOM = { cost: 60000, max: 5, pad: { x: 664, y: 876 }, room: { x: 716, y: 776, w: 268, h: 228 },
  levels: ['Coffee Bar', 'Comfy Couch', 'Snack Machine', 'Break Table', 'Game Corner'] };
// its walls, with a doorway on the left; pathfinding always keeps out of the room
const BREAK_WALLS = [{ x: 710, y: 770, w: 274, h: 14 }, { x: 710, y: 770, w: 14, h: 66 }, { x: 710, y: 916, w: 14, h: 88 }];
// furniture inside, by the level that adds it
const BREAK_FURNITURE = [{ lv: 1, x: 900, y: 794, w: 68, h: 40 }, { lv: 2, x: 742, y: 792, w: 116, h: 36 }, { lv: 3, x: 940, y: 848, w: 32, h: 78 }, { lv: 4, x: 806, y: 884, w: 88, h: 32 }];
function breakLv() { return state.breakRoom || 0; }
function breakUpCost() { return Math.round(50000 * Math.pow(2, breakLv() - 1)); }
function staffBoost() { return 1 + 0.05 * breakLv(); }
function storeLv(id) { return (state.storeUp && state.storeUp[id]) || 0; }
function storeUpCost(id) { return Math.round(STORE_UP[id].base * Math.pow(2, storeLv(id))); }
function staffLv(id) { return state.staffLv[id] || 0; }
function staffUpCost(id) { const u = STAFF_UP[id]; return Math.round(u.base * Math.pow(u.growth, staffLv(id))); }
function cashierScanTime() { return 0.6 * Math.pow(0.84, staffLv('cashierSpeed')) / staffBoost(); }
function stockerSpeed() { return 125 * (1 + 0.18 * staffLv('stockerSpeed')) * staffBoost(); }
function stockerHandTime() { return Math.pow(0.85, staffLv('stockerSpeed')) / staffBoost(); }
function stockerCarry() { return 4 + 2 * staffLv('stockerCarry'); }
function techBuildTime() { return 8 * Math.pow(0.85, staffLv('techSpeed')) / staffBoost(); }
// How much longer the tech takes than you (2x at first, faster with Power Tools)
function techFactor() { return techBuildTime() / 4; }
// Floor pads where you hire staff by standing on them
const HIRE_PADS = {
  cashier: { x: 222, y: 900, label: 'CASHIER' },
  cashier2: { x: 222, y: 900, label: 'CASHIER 2' },
  stocker: { x: 530, y: 90, label: 'STOCKER' },
};

// ---------- State ----------
function freshState(keep = {}) {
  const sec = {};
  for (const s of SECTIONS) sec[s.id] = { unlocked: s.unlock === 0, level: 1, stock: s.unlock === 0 ? 4 : 0, paid: 0 };
  return {
    money: 0,
    // kept when you franchise
    lifetime: keep.lifetime || 0, served: keep.served || 0, built: keep.built || 0,
    restocked: keep.restocked || 0, sold: keep.sold || {},
    stars: keep.stars || 0, starsClaimed: keep.starsClaimed || 0, franchises: keep.franchises || 0,
    achDone: keep.achDone || [], achClaimed: keep.achClaimed || [], daily: keep.daily || null,
    starPerks: keep.starPerks || {},
    // the daily login calendar (next day to claim, weeks finished, dates claimed and shown), the 2× Income boost
    // (seconds left, and ads watched today), Remove Ads, and total play time (full-screen ads wait 10 minutes)
    login: keep.login || { day: 0, week: 0, last: '', shown: '' },
    boost: keep.boost || { left: 0, day: '', watched: 0, streak: 0, seen: '' },
    noAds: !!keep.noAds, playTime: keep.playTime || 0,
    reviewAt: keep.reviewAt || 0,   // when Apple's rating box was last asked for (ms)
    // VIP shoppers: seconds of play until the next one, VIPs served, and perfect visits (everything on their list)
    vipIn: keep.vipIn || 900, vipServed: keep.vipServed || 0, vipPerfect: keep.vipPerfect || 0, vipIntro: !!keep.vipIntro,
    storeName: keep.storeName || 'Chip Shack',
    sound: keep.sound !== undefined ? keep.sound : true,
    haptics: keep.haptics !== undefined ? keep.haptics : true,
    sec, speedLv: 0, carryLv: 0,
    expanded: false, expandPaid: 0,
    crates: Object.fromEntries(SECTIONS.filter(x => x.shelf).map(x => [x.id, 24])),
    deliveryLv: 0, truckLv: 0,
    // late-game Store upgrades and Store goals: these belong to this store and reset on Franchise
    storeUp: { ads: 0, displays: 0, tools: 0 }, decorSeen: null, goalsDone: [], goalsClaimed: [], storeServed: 0, storeBuilt: 0,
    breakRoom: 0, breakPaid: 0,
    // the first-time tutorial (-1: welcome not shown yet; TUT_STEPS.length: finished) and the one-time tips already shown;
    // saves from before the tutorial count as finished
    tut: keep.tut || { step: keep.lifetime ? 99 : -1 }, tipsSeen: keep.tipsSeen || null,
    piles: [0, 0], benchPile: 0,
    staff: { cashier: false, cashier2: false, stocker: false, tech: false },
    staffPaid: { cashier: 0, cashier2: 0, stocker: 0 },
    staffLv: {},
    admin: keep.admin || { unlimited: false, speed: 1, savedMoney: 0 },
    player: { x: 300, y: 640 },
    carry: [],
    rate: 0, rateBase: 0,   // $/second, with and without the 2× boost
    lastSeen: Date.now(),
  };
}
// ---------- Saving ----------
// Saves are protected three ways:
//  1. A backup copy, refreshed once a minute, so a bad save can't wipe progress.
//  2. A save is only written if it checks out, and a save that won't load is kept aside, never overwritten.
//  3. In the iPhone app, every save is also mirrored to the app's own storage (Capacitor Preferences),
//     which iOS doesn't clear the way it can clear a web view's storage.
const BACKUP_KEY = SAVE_KEY + '_backup', DAMAGED_KEY = SAVE_KEY + '_damaged';
const BACKUP_EVERY = 60 * 1000;
let lastBackup = 0;
function nativePrefs() {
  try { return (window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Preferences) || null; } catch (e) { return null; }
}
function lsGet(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
function lsSet(key, value) { try { localStorage.setItem(key, value); return true; } catch (e) { return false; } }
// A save is usable if it parses and has the basics a store needs
function parseSave(raw) {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw);
    return s && typeof s === 'object' && s.sec && typeof s.sec === 'object' && Number.isFinite(s.money) ? s : null;
  } catch (e) { return null; }
}
function mergeSave(s) {
  const base = freshState(s);
  const base0 = freshState(s);
  const merged = Object.assign(base, s);
  for (const sc of SECTIONS) merged.sec[sc.id] = Object.assign(base.sec[sc.id], (s.sec || {})[sc.id] || {});
  merged.staff = Object.assign(freshState().staff, s.staff || {});
  merged.staffPaid = Object.assign(freshState().staffPaid, s.staffPaid || {});
  merged.staffLv = Object.assign({}, s.staffLv || {});
  merged.crates = Object.assign(base0.crates, s.crates || {});
  merged.piles = Array.isArray(s.piles) ? s.piles : [0, 0];
  merged.storeUp = Object.assign({ ads: 0, displays: 0, tools: 0 }, s.storeUp || {});
  merged.login = Object.assign({ day: 0, week: 0, last: '', shown: '' }, s.login || {});
  merged.boost = Object.assign({ left: 0, day: '', watched: 0, streak: 0, seen: '' }, s.boost || {});
  return merged;
}
function load() {
  const raw = lsGet(SAVE_KEY);
  const main = parseSave(raw), backup = parseSave(lsGet(BACKUP_KEY));
  // keep a save that won't load aside instead of letting a new game overwrite it
  if (raw && !main && !lsGet(DAMAGED_KEY)) lsSet(DAMAGED_KEY, raw);
  const best = [main, backup].filter(Boolean).sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0))[0];
  if (!best) return null;
  try { return mergeSave(best); } catch (e) { return null; }
}
function save(forceBackup = false) {
  state.lastSeen = Date.now();
  let json;
  try { json = JSON.stringify(state); } catch (e) { return; }
  if (!parseSave(json)) return;   // never replace a good save with a broken one
  lsSet(SAVE_KEY, json);
  if (forceBackup || Date.now() - lastBackup > BACKUP_EVERY) { lsSet(BACKUP_KEY, json); lastBackup = Date.now(); }
  const prefs = nativePrefs();
  if (prefs) prefs.set({ key: SAVE_KEY, value: json }).catch(() => {});
}
// In the iPhone app: if the app's own storage has a newer save (the web view's storage was cleared), restore it
function restoreFromNative() {
  const prefs = nativePrefs();
  if (!prefs) return;
  prefs.get({ key: SAVE_KEY }).then(r => {
    const n = parseSave(r && r.value);
    if (!n || (loaded && (n.lastSeen || 0) <= (state.lastSeen || 0))) return;
    if (lsGet(SAVE_KEY + '_restoring') === String(n.lastSeen)) return;   // already tried once: don't loop
    if (lsSet(SAVE_KEY, r.value) && lsSet(SAVE_KEY + '_restoring', String(n.lastSeen))) location.reload();
  }).catch(() => {});
}
// Ask the browser not to clear the game's storage (helps when it's added to the Home Screen)
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* not supported */ }
const loaded = load();
const isNewPlayer = !loaded;
let state = loaded || freshState();
state.money = Math.floor(state.money);
for (const id in state.sec) state.sec[id].paid = Math.floor(state.sec[id].paid || 0);
for (const k in state.staffPaid) state.staffPaid[k] = Math.floor(state.staffPaid[k] || 0);
if (loaded) lsSet(BACKUP_KEY, JSON.stringify(state));   // the save that just loaded fine becomes the backup
lastBackup = Date.now();
restoreFromNative();

// Runtime-only world objects
let customers = [];
let queues = [[], []];
const serveTimers = [0, 0];
let awayFromLane1 = 0;
let fx = [];
let spawnTimer = 2;
let pickTimer = 0, dropTimer = 0;
let buildProgress = 0;
const npcs = {};

// ---------- Economy ----------
function price(id) {
  const L = state.sec[id].level;
  return Math.round(SEC[id].price * (1 + 0.25 * (L - 1)) * Math.pow(2, MILESTONES.filter(m => L >= m).length) * starMult() * (1 + 0.06 * storeLv('displays')));
}
function levelCost(id) { return Math.round(SEC[id].price * 12 * Math.pow(1.32, state.sec[id].level - 1)); }
function shelfCap(id) { return Math.min(20, 6 + 2 * Math.floor((state.sec[id].level - 1) / 5)); }
function playerSpeed() { return (165 + 20 * state.speedLv) * (1 + 0.08 * perkLv('quickHands')); }
function carryCap() { return 4 + 2 * state.carryLv; }
function speedCost() { return Math.round(80 * Math.pow(2, state.speedLv)); }
function carryCost() { return Math.round(120 * Math.pow(2.1, state.carryLv)); }
function unlockedParts() { return PARTS.filter(s => state.sec[s.id].unlocked); }

let rateBucket = 0;
function earn(amount, x, y, style) {
  amount = Math.round(amount);
  if (amount <= 0) return;
  rateBucket += amount;
  if (rushEvent) eventEarned += amount;
  bank(amount, x, y, style);
}
// Put money in your pocket (sales already counted when they happened)
// style 'bills' shows the bill flurry instead of the coin burst
function bank(amount, x, y, style) {
  amount = Math.round(amount);
  if (amount <= 0) return;
  state.money += amount;
  if (state.admin && state.admin.unlimited) state.admin.savedMoney += amount;   // real earnings are kept
  state.lifetime += amount;
  track('earn', null, amount);
  if (x !== undefined) (style === 'bills' ? cashFlurry : celebrate)(amount, x, y);
  else bumpMoney();
}
// ---------- Feedback effects ----------
const reducedMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
let shake = 0, flash = 0;
const popAt = {};       // the newest item on each shelf pops in
const signPopAt = {};   // a shelf's price sign pops when its price changes
// "Cha-ching": coins burst out, fly up to your money, and the amount bounces up
function celebrate(amount, x, y) {
  const big = amount >= Math.max(300, state.rate * 15);
  const n = big ? 18 : 9, fly = big ? 7 : 4;
  for (let i = 0; i < n; i++) fx.push({ type: 'burst', x, y, vx: (Math.random() - 0.5) * 220, vy: -140 - Math.random() * 150, t: 0, life: 0.85 });
  for (let i = 0; i < fly; i++) fx.push({ type: 'fly', x, y, t: -0.25 - i * 0.06, life: 0.55, last: i === fly - 1 });
  fx.push({ type: 'text', text: '+' + money$(amount) + (big ? '!' : ''), x, y, t: 0, life: 1.3, big });
  if (big) { if (!reducedMotion) shake = 1; flash = 1; sfx.big(); } else sfx.ching();
}
// Cash you collect: bills peel off one by one and flip through the air into your hands, you bounce as
// each lands, then the total pops up over you and the money counter rolls up with a glow.
let moneyHoldUntil = 0, playerBounceAt = -1;
const BILL_FLY = 0.45, BILL_GAP = 0.07;
function cashFlurry(amount, x, y) {
  const big = amount >= Math.max(300, state.rate * 15);
  const n = big ? 12 : amount >= 50 ? 8 : 5;
  for (let i = 0; i < n; i++) fx.push({ type: 'bill', x: x + (Math.random() - 0.5) * 10, y, t: -i * BILL_GAP, life: BILL_FLY, side: (i % 2 ? 1 : -1) * (12 + i * 3), first: i === 0, last: i === n - 1, big });
  const land = BILL_FLY + (n - 1) * BILL_GAP;
  fx.push({ type: 'text', follow: true, text: '+' + money$(amount) + (big ? '!' : ''), x, y, t: -land, life: 1.3, big: true });
  moneyHoldUntil = time + land;
}
// Where the money counter is, in world units (coins fly there)
function moneyTarget() {
  const cr = canvas.getBoundingClientRect(), m = document.getElementById('money').getBoundingClientRect();
  const sx = m.left + m.width * 0.3 - cr.left, sy = m.top + m.height / 2 - cr.top;
  return { x: cam.x + (sx - cssW / 2) / zoom, y: cam.y + (sy - cssH / 2) / zoom };
}
// Where item i sits on a shelf (matches drawShelf)
function itemPos(s, i) {
  const r = s.shelf, vert = r.h > r.w, per = Math.min(10, shelfCap(s.id)), len = vert ? r.h : r.w;
  const step = (len - 24) / (per - 1 || 1), col = i % per, row = Math.floor(i / per);
  return vert ? { x: r.x + r.w / 2 + row * 6, y: r.y + 12 + col * step } : { x: r.x + 12 + col * step, y: r.y + r.h / 2 - row * 8 };
}
function popScale(t) {
  if (t < 0) return 0;
  if (t >= 0.35) return 1;
  const k = t / 0.35, e = q => 1 - Math.pow(1 - q, 3);
  return k < 0.6 ? e(k / 0.6) * 1.3 : 1.3 - 0.3 * e((k - 0.6) / 0.4);
}
// A box flies onto the shelf, the item pops in with a puff (and "+1" when you placed it)
function shelfPlaced(s, from, byPlayer) {
  const i = state.sec[s.id].stock - 1, p = itemPos(s, i), delay = 0.22;
  fx.push({ type: 'box', x: from.x, y: from.y, tx: p.x, ty: p.y, t: 0, life: delay, color: s.color, carried: true });
  popAt[s.id] = { i, t: time + delay };
  fx.push({ type: 'puff', x: p.x, y: p.y + 4, t: -delay, life: 0.4 });
  if (byPlayer) { fx.push({ type: 'plus', x: p.x, y: p.y - 16, t: -delay, life: 0.8, color: s.color }); later(delay * 1000, sfx.pop); }
}
// Level-up: a gold ring around the shelf, confetti, a banner and a fanfare
function celebrateLevel(id, milestone) {
  signPopAt[id] = time;
  if (holdingBuy && !milestone) { sfx.tick(); return; }
  const r = SEC[id].shelf || SEC[id].bench;
  fx.push({ type: 'ring', r, t: 0, life: 0.8 });
  const cols = ['#ffc83d', '#2ecc71', '#ff5a5f', '#7fd4ff', '#c3a6ff', '#ff8fb1'];
  for (let i = 0; i < 36; i++) fx.push({ type: 'confetti', x: r.x + r.w / 2 + (Math.random() - 0.5) * r.w * 0.6, y: r.y, vx: (Math.random() - 0.5) * 260, vy: -120 - Math.random() * 200, spin: (Math.random() - 0.5) * 16, c: cols[i % 6], t: 0, life: 1.6 });
  const L = state.sec[id].level;
  showLevelBanner(milestone ? `🏆 Lv ${L}! ${SEC[id].name} prices x2` : `⬆️ Lv ${L}: ${SEC[id].item} now ${money$(price(id))}`);
  sfx.fanfare();
}
function showLevelBanner(words) {
  const b = document.getElementById('levelBanner');
  b.innerHTML = withProductArt(escapeHtml(words));
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
}

// ---------- Formatting ----------
const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi'];
function fmt(n) {
  if (n < 1000) return String(Math.floor(n));
  const tier = Math.min(SUFFIX.length - 1, Math.floor(Math.log10(n) / 3));
  const v = n / Math.pow(1000, tier);
  return (v >= 100 ? v.toFixed(0) : v.toFixed(1)) + SUFFIX[tier];
}
const money$ = n => '$' + fmt(n);
function fmtTime(sec) {
  if (sec < 60) return Math.ceil(sec) + 's';
  const m = Math.floor(sec / 60);
  return m < 60 ? `${m}m ${Math.floor(sec % 60)}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

// ---------- Sound ----------
let audioCtx = null;
// Start the sound system on the first touch, so the first sound doesn't hitch while it starts up.
// iOS only lets it start from a touch; a silent blip finishes unlocking it.
function unlockAudio() {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const g = audioCtx.createGain(); g.gain.value = 0;
      const o = audioCtx.createOscillator(); o.connect(g).connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + 0.01);
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch (e) { /* no audio */ }
}
window.addEventListener('pointerdown', unlockAudio, { capture: true, passive: true });
window.addEventListener('keydown', unlockAudio, { capture: true, passive: true });
function beep(freq = 880, dur = 0.07, type = 'sine', vol = 0.05) {
  if (!state.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* no audio */ }
}
let lastChing = 0;
const later = (ms, fn) => setTimeout(fn, ms);
const sfx = {
  pick: () => beep(700, 0.04, 'triangle', 0.025),
  drop: () => beep(520, 0.04, 'triangle', 0.025),
  scan: () => beep(1500, 0.04, 'square', 0.015),
  // a plain register sound, skipped when a "cha-ching" just played
  cash: () => { if (performance.now() - lastChing < 250) return; beep(1320, 0.06, 'triangle', 0.04); later(60, () => beep(1760, 0.08, 'triangle', 0.04)); },
  pop: () => { beep(520, 0.06, 'triangle', 0.05); later(40, () => beep(880, 0.08, 'triangle', 0.04)); },
  ching: () => {
    lastChing = performance.now();
    beep(1568, 0.12, 'triangle', 0.05); later(80, () => beep(2093, 0.25, 'triangle', 0.05));
    for (let i = 0; i < 6; i++) later(120 + i * 30, () => beep(2600 + i * 180, 0.05, 'sine', 0.015));
  },
  big: () => { sfx.ching(); later(50, () => beep(523, 0.18, 'square', 0.03)); later(150, () => beep(784, 0.25, 'square', 0.03)); },
  fanfare: () => [523, 659, 784, 1047, 1319].forEach((f, i) => later(i * 90, () => beep(f, i === 4 ? 0.4 : 0.14, 'triangle', 0.05))),
  tick: () => beep(990, 0.03, 'triangle', 0.02),
  unlock: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.12, 'triangle', 0.05), i * 90)),
  sad: () => beep(180, 0.2, 'sawtooth', 0.03),
};

// ---------- Haptics ----------
// In the iPhone app (Capacitor) this uses the Taptic Engine; in browsers that allow it, the vibration
// motor. iPhone browsers don't allow vibration, so there's nothing to feel in Safari or the preview.
const HAPTIC_RANK = { selection: 0, light: 1, medium: 2, heavy: 3, success: 4 };
let lastBuzzAt = 0, lastBuzzRank = -1;
function buzz(kind) {
  if (!state.haptics) return;
  const now = performance.now(), rank = HAPTIC_RANK[kind];
  if (now - lastBuzzAt < 70 && rank <= lastBuzzRank) return;   // don't stack buzzes; a stronger one may override
  lastBuzzAt = now; lastBuzzRank = rank;
  try {
    const H = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Haptics;
    if (H) {
      if (kind === 'selection') H.selectionChanged();
      else if (kind === 'success') H.notification({ type: 'SUCCESS' });
      else H.impact({ style: kind.toUpperCase() });
    } else if (navigator.vibrate) {
      navigator.vibrate({ selection: 5, light: 10, medium: 20, heavy: 35, success: [15, 40, 25] }[kind]);
    }
  } catch (e) { /* haptics unavailable */ }
}
// Each sound effect also gives a matching tap
for (const [name, kind] of Object.entries({ pick: 'light', drop: 'light', pop: 'light', ching: 'medium', big: 'heavy', fanfare: 'success', unlock: 'success', tick: 'selection' })) {
  const play = sfx[name];
  sfx[name] = (...a) => { const r = play(...a); buzz(kind); return r; };
}

// ---------- Geometry ----------
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const inRect = (p, r, pad = 0) => p.x > r.x - pad && p.x < r.x + r.w + pad && p.y > r.y - pad && p.y < r.y + r.h + pad;
function crateRect(s) { return { x: s.crate.x - CRATE_W / 2, y: s.crate.y - CRATE_H / 2, w: CRATE_W, h: CRATE_H }; }
function padRect(p, w = 96, h = 56) { return { x: p.x - w / 2, y: p.y - h / 2, w, h }; }

function obstacles() {
  const list = [...COUNTERS, ...decorRectsOn(), ...stockWallRects(), ...(state.expanded ? DIVIDER_OPEN : [])];
  for (const s of PARTS) if (state.sec[s.id].unlocked) list.push(s.shelf);
  if (state.sec.svc.unlocked) list.push(SEC.svc.bench);
  if (breakLv()) { list.push(...BREAK_WALLS); for (const f of BREAK_FURNITURE) if (breakLv() >= f.lv) list.push(f); }
  return list;
}
let FURNITURE = [];
// Frosted-glass wall between the stockroom and the store, with sliding-door openings
const STOCK_WALL_Y = 144, STOCK_WALL_H = 16;
const STOCK_DOORS = [{ x: 113, w: 70 }, { x: 343, w: 70 }, { x: 713, w: 70, wing: true }];
const STOCK_WALL_SEGS = [[16, 113], [183, 343], [413, 588]];
const STOCK_WALL_SEGS_EXPANDED = [[16, 113], [183, 343], [413, 713], [783, 984]];
function stockWallRects() {
  return (state.expanded ? STOCK_WALL_SEGS_EXPANDED : STOCK_WALL_SEGS).map(([a, b]) => ({ x: a, y: STOCK_WALL_Y, w: b - a, h: STOCK_WALL_H }));
}
function stockDoors() { return STOCK_DOORS.filter(d => !d.wing || state.expanded); }
// Automatic sliding doors: 0 = shut, 1 = fully open. They open when you or the stocker come near.
const doorOpen = STOCK_DOORS.map(() => 0);
function updateDoors(dt) {
  STOCK_DOORS.forEach((d, i) => {
    const c = { x: d.x + d.w / 2, y: STOCK_WALL_Y + STOCK_WALL_H / 2 };
    const near = [state.player, npcs.stocker].some(o => o && Math.abs(o.x - c.x) < d.w / 2 + 30 && Math.abs(o.y - c.y) < 70);
    doorOpen[i] = Math.max(0, Math.min(1, doorOpen[i] + (near ? 5 : -2.5) * dt));
  });
}
// Decorations: a "gamer showroom" set that fills the store as you progress (see DECOR_ITEMS).
// Each has a spot, a scale, an unlock test and, if people walk around it, a solid footprint.
const DECOR_ITEMS = [
  { id: 'planter1', name: 'Modern Planter', x: 46, y: 640, s: 0.8, rect: { x: 34, y: 624, w: 24, h: 22 }, on: () => true },
  { id: 'planter2', name: 'Modern Planter', x: 196, y: 990, s: 0.8, rect: { x: 184, y: 974, w: 24, h: 22 }, on: () => true },
  { id: 'planter3', name: 'Modern Planter', x: 412, y: 990, s: 0.8, rect: { x: 400, y: 974, w: 24, h: 22 }, on: () => true },
  { id: 'planter4', name: 'Modern Planter', x: 578, y: 990, s: 0.8, rect: { x: 566, y: 974, w: 24, h: 22 }, on: () => true },
  { id: 'showcase', name: 'RGB Showcase PC', x: 130, y: 866, s: 1, rect: { x: 98, y: 860, w: 64, h: 38 }, on: () => state.sec.case.unlocked },
  { id: 'videowall', name: 'Video Wall', x: 60, y: 196, s: 0.68, rect: { x: 22, y: 168, w: 76, h: 48 }, on: () => state.sec.mon.unlocked },
  { id: 'thanks', name: '"Thank You!" Neon', x: 300, y: 978, s: 0.8, on: () => state.staff.cashier },
  { id: 'gpusign', name: 'Giant GPU Display', x: 168, y: 538, s: 0.52, rect: { x: 142, y: 530, w: 52, h: 26 }, on: () => state.sec.gpu.unlocked },
  { id: 'boxes', name: 'Box Pyramid', x: 545, y: 66, s: 0.85, rect: { x: 505, y: 40, w: 80, h: 56 }, on: () => state.staff.stocker },
  { id: 'toolwall', name: 'Tool Wall', x: 500, y: 188, s: 0.8, rect: { x: 457, y: 166, w: 86, h: 42 }, on: () => state.sec.svc.unlocked },
  { id: 'repairsign', name: '"PC Repair" Neon', x: 262, y: 152, s: 0.8, on: () => state.staff.tech },
  { id: 'arcade', name: 'Arcade Cabinet', x: 955, y: 432, s: 0.9, rect: { x: 935, y: 410, w: 40, h: 54 }, on: () => state.expanded },
  // these three live in the Staff Break Room
  { id: 'chiprug', name: 'CPU Chip Rug', x: 850, y: 900, s: 0.9, on: () => breakLv() >= 4 },
  { id: 'simrig', name: 'Racing Sim Rig', x: 790, y: 962, s: 0.9, rect: { x: 745, y: 944, w: 90, h: 34 }, on: () => breakLv() >= 5 },
  { id: 'balloons', name: 'Balloon Arch', x: 105, y: 972, s: 1.15, on: () => storeLv('ads') >= 1 },
  { id: 'spotlights', name: 'Spotlights', on: () => storeLv('displays') >= 1 },
  { id: 'trophy', name: 'Trophy Case', x: 912, y: 970, s: 0.85, rect: { x: 873, y: 948, w: 78, h: 44 }, on: () => allSecLv(10) && breakLv() >= 1 },
];
// pathfinding plans around every decoration's spot; you only bump into the ones that are out
const DECOR_RECTS = DECOR_ITEMS.filter(d => d.rect).map(d => d.rect);
function decorOn(d) { try { return !!d.on(); } catch (e) { return false; } }
function decorRectsOn() { return DECOR_ITEMS.filter(d => d.rect && decorOn(d)).map(d => d.rect); }
// New decorations pop in with a little celebration (they belong to this store and reset with a Franchise)
function checkDecor(silent = false) {
  if (!state.decorSeen) { state.decorSeen = DECOR_ITEMS.filter(decorOn).map(d => d.id); return; }
  for (const d of DECOR_ITEMS) {
    if (state.decorSeen.includes(d.id) || !decorOn(d)) continue;
    state.decorSeen.push(d.id);
    if (d.rect) pushOut(state.player, d.rect);
    if (silent) continue;
    const r = d.rect || { x: (d.x || 300) - 30, y: (d.y || 500) - 20, w: 60, h: 40 };
    fx.push({ type: 'ring', r, t: 0, life: 0.8 });
    const cols = ['#ffc83d', '#2ecc71', '#ff5a5f', '#7fd4ff', '#c3a6ff', '#ff8fb1'];
    for (let i = 0; i < 24; i++) fx.push({ type: 'confetti', x: r.x + r.w / 2, y: r.y, vx: (Math.random() - 0.5) * 240, vy: -120 - Math.random() * 180, spin: (Math.random() - 0.5) * 16, c: cols[i % 6], t: 0, life: 1.4 });
    toast(`🎨 New decoration: ${d.name}!`);
  }
}
// ---------- Store layouts: each new store (Franchise) gets its own floor plan ----------
// Shelves are [x, y, w, h]. faces: the sides of a shelf people stand at (n, s, e, w); the first is where
// the stocker restocks and where its unlock pad goes (unless pads gives a spot). The Service Station,
// checkout, queues, piles and pads are placed from these. The stockroom and doors are the same everywhere.
const LAYOUTS = [
  { name: 'The Loop',
    shelves: { acc: [26, 270, 40, 330], case: [534, 270, 40, 330], mon: [200, 345, 200, 42], gpu: [200, 465, 200, 42], cpu: [660, 300, 200, 42], ram: [660, 470, 200, 42], chair: [660, 640, 200, 42] },
    faces: { acc: 'e', case: 'w', mon: 'ns', gpu: 'sn', cpu: 'ns', ram: 'ns', chair: 'ns' },
    pads: { acc: [120, 435], case: [478, 435], mon: [300, 313], gpu: [300, 548], cpu: [760, 372], ram: [760, 542], chair: [760, 712] },
    bench: [210, 200, 180, 40], checkout: [300, 440, 770], cashierPad: [222, 900], expansionPad: [540, 690],
    div: [[588, 260, 24, 350], [588, 780, 24, 224]], rug: [208, 581], planks: [236, 736, 350, 268],
    loop: [[105, 1000], [130, 680], [130, 300], [470, 300], [470, 700]],
    wander: [[160, 255], [440, 255], [230, 426], [300, 426], [370, 426], [130, 450], [470, 450], [200, 630], [300, 610], [420, 640], [250, 700], [160, 800], [920, 300], [920, 560], [790, 740], [700, 210]],
    decor: {} },
  { name: 'Twin Aisles',
    shelves: { acc: [26, 270, 40, 330], case: [534, 270, 40, 330], mon: [190, 320, 40, 250], gpu: [370, 320, 40, 250], cpu: [680, 270, 40, 290], ram: [860, 270, 40, 290], chair: [670, 660, 240, 42] },
    faces: { acc: 'e', case: 'w', mon: 'we', gpu: 'ew', cpu: 'ew', ram: 'we', chair: 'ns' },
    pads: {},
    bench: [210, 200, 180, 40], checkout: [300, 440, 770], cashierPad: [222, 900], expansionPad: [540, 690],
    div: [[588, 260, 24, 350], [588, 780, 24, 224]], rug: [208, 620], planks: [236, 736, 350, 268],
    loop: [[105, 1000], [120, 640], [120, 250], [300, 250], [300, 600], [480, 600], [480, 250]],
    decor: { arcade: [955, 712], gpusign: [110, 690] } },
  { name: 'Wall Displays',
    shelves: { acc: [26, 250, 40, 350], case: [534, 250, 40, 350], mon: [130, 320, 340, 42], gpu: [190, 470, 220, 80], cpu: [650, 240, 290, 42], ram: [934, 320, 40, 300], chair: [670, 450, 190, 80] },
    faces: { acc: 'e', case: 'w', mon: 'sn', gpu: 'ns', cpu: 'sn', ram: 'w', chair: 'ns' },
    pads: { ram: [880, 380] },
    bench: [210, 200, 180, 40], checkout: [230, 370, 770], cashierPad: [500, 900], expansionPad: [540, 690],
    div: [[588, 260, 24, 350], [588, 780, 24, 224]], rug: [208, 590], planks: [186, 736, 350, 268],
    loop: [[105, 1000], [130, 680], [130, 300], [470, 300], [470, 700]],
    decor: { arcade: [955, 700], gpusign: [110, 690] } },
  { name: 'Long Rows',
    shelves: { case: [26, 300, 40, 330], acc: [140, 330, 390, 36], mon: [140, 435, 390, 36], gpu: [140, 540, 390, 36], cpu: [650, 330, 300, 36], ram: [650, 435, 300, 36], chair: [650, 540, 300, 36] },
    faces: { case: 'e', acc: 'ns', mon: 'ns', gpu: 'ns', cpu: 'ns', ram: 'ns', chair: 'ns' },
    pads: { case: [120, 690] },
    bench: [210, 200, 180, 40], checkout: [300, 440, 770], cashierPad: [222, 900], expansionPad: [540, 690],
    div: [[588, 160, 24, 150], [588, 640, 24, 364]], rug: [208, 630], planks: [236, 736, 350, 268],
    loop: [[105, 1000], [100, 680], [100, 300], [560, 300], [560, 700]],
    decor: { arcade: [955, 720], gpusign: [100, 745], planter1: [46, 660] } },
  { name: 'Build Bar Centre',
    shelves: { acc: [26, 270, 40, 330], case: [534, 270, 40, 330], mon: [130, 250, 340, 42], gpu: [130, 495, 340, 42], cpu: [660, 250, 280, 42], ram: [660, 400, 280, 42], chair: [660, 640, 280, 42] },
    faces: { acc: 'e', case: 'w', mon: 'sn', gpu: 's', cpu: 'sn', ram: 'sn', chair: 'sn' },
    pads: {},
    bench: [210, 385, 180, 40], checkout: [300, 440, 770], cashierPad: [222, 900], expansionPad: [540, 690],
    div: [[588, 230, 24, 330], [588, 780, 24, 224]], rug: [208, 600], planks: [236, 736, 350, 268],
    loop: [[105, 1000], [130, 680], [130, 300], [470, 300], [470, 700]],
    decor: { arcade: [962, 540], gpusign: [110, 690] } },
];
// The decorations' spots in the first layout, so other layouts can move them
for (const d of DECOR_ITEMS) { d.home = { x: d.x, y: d.y }; if (d.rect) d.rectHome = { ...d.rect }; }
let appliedLayout = -1;
function layoutTier() { return Math.min(state.franchises, LAYOUTS.length - 1); }
function curLayout() { return LAYOUTS[Math.max(0, appliedLayout)]; }
// A spot beside a shelf: on side f, k of the way along it, d units out from it
function faceSpot(r, f, k, d) {
  if (f === 'n') return { x: r.x + r.w * k, y: r.y - d };
  if (f === 's') return { x: r.x + r.w * k, y: r.y + r.h + d };
  if (f === 'w') return { x: r.x - d, y: r.y + r.h * k };
  return { x: r.x + r.w + d, y: r.y + r.h * k };
}
function setXY(o, x, y) { o.x = x; o.y = y; }
function applyLayout(t) {
  const L = LAYOUTS[t];
  for (const s of PARTS) {
    const [x, y, w, h] = L.shelves[s.id];
    Object.assign(s.shelf, { x, y, w, h });
    s.faces = L.faces[s.id].split('');
    s.stockSpot = faceSpot(s.shelf, s.faces[0], 0.5, 26);
    const f = s.faces[0], pd = L.pads[s.id];
    s.pad = pd ? { x: pd[0], y: pd[1] } : faceSpot(s.shelf, f, 0.5, f === 'e' || f === 'w' ? 54 : 40);
  }
  const b = SEC.svc.bench;
  [b.x, b.y, b.w, b.h] = L.bench;
  setXY(SEC.svc.workPad, b.x + 42, b.y + 74);
  setXY(SEC.svc.custSpot, b.x + 138, b.y + 72);
  SEC.svc.pad = { x: b.x + 90, y: b.y + 72 };
  setXY(BENCH_PILE, b.x + b.w + 26, b.y + 32);
  const [c0, c1, cy] = L.checkout;
  [c0, c1].forEach((cx, l) => {
    setXY(COUNTERS[l], cx, cy);
    setXY(REG[l], cx + 62, cy + 45);
    LANE_X[l] = cx - 22;
    setXY(PILE_SPOTS[l], cx + 18, cy + 80);
  });
  for (const k of ['cashier', 'cashier2']) setXY(HIRE_PADS[k], L.cashierPad[0], L.cashierPad[1]);
  setXY(EXPANSION.pad, L.expansionPad[0], L.expansionPad[1]);
  DIVIDER_OPEN.length = 0;
  for (const [x, y, w, h] of L.div) DIVIDER_OPEN.push({ x, y, w, h });
  LOOP.length = 0; LOOP_CUM.length = 0; LOOP_CUM.push(0);
  for (const [x, y] of L.loop) LOOP.push({ x, y });
  for (let i = 1; i < LOOP.length; i++) LOOP_CUM.push(LOOP_CUM[i - 1] + dist(LOOP[i], LOOP[i - 1]));
  for (const d of DECOR_ITEMS) {
    if (!d.home || d.home.x === undefined) continue;
    const to = L.decor[d.id] || [d.home.x, d.home.y], dx = to[0] - d.home.x, dy = to[1] - d.home.y;
    setXY(d, to[0], to[1]);
    if (d.rect) setXY(d.rect, d.rectHome.x + dx, d.rectHome.y + dy);
  }
  WANDER_SPOTS.length = 0;
  for (const [x, y] of L.wander || autoWander(L)) WANDER_SPOTS.push({ x, y });
  appliedLayout = t;
}
// Open-floor spots for shoppers to stop and look around: clear of furniture and the checkout lines
function autoWander(L) {
  const solid = [...PARTS.map(s => s.shelf), SEC.svc.bench, ...COUNTERS, ...DIVIDER_OPEN, ...DECOR_RECTS, BREAK_ROOM.room];
  const [c0, c1, cy] = L.checkout;
  const out = [];
  for (let y = 210; y <= 900; y += 70) for (let x = 80; x <= 940; x += 70) {
    const p = { x, y };
    if (x > 560 && x < 640) continue;
    if (x > c0 - 90 && x < c1 + 100 && y > cy - 230) continue;
    if (solid.some(r => inRect(p, r, 36))) continue;
    out.push([x, y]);
  }
  return out.filter((_, i) => i % 2 === 0);
}
// For shoppers & staff: is a straight walk blocked by furniture?
function segmentBlocked(a, b) {
  const steps = Math.ceil(dist(a, b) / 8);
  for (let i = 1; i < steps; i++) {
    const p = { x: a.x + (b.x - a.x) * i / steps, y: a.y + (b.y - a.y) * i / steps };
    if (FURNITURE.some(r => inRect(p, r, 16))) return true;
  }
  return false;
}
// Small grid A* so staff can find their way around the furniture
const CELL = 20, GW = Math.ceil(W_FULL / CELL), GH = Math.ceil(H / CELL);
const blockedCell = new Uint8Array(GW * GH);
function rebuildGrid() {
  if (layoutTier() !== appliedLayout) applyLayout(layoutTier());
  FURNITURE = [...COUNTERS, ...DECOR_RECTS, ...stockWallRects(), SEC.svc.bench, ...PARTS.map(s => s.shelf), ...(state.expanded ? DIVIDER_OPEN : DIVIDER_CLOSED), BREAK_ROOM.room];
  const ww = worldW();
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
    const p = { x: gx * CELL + CELL / 2, y: gy * CELL + CELL / 2 };
    blockedCell[gy * GW + gx] = (p.x < 30 || p.x > ww - 30 || p.y < 30 || FURNITURE.some(r => inRect(p, r, 14))) ? 1 : 0;
  }
}
rebuildGrid();
// a save from before this store's layout might have you standing inside a shelf
if (loaded && obstacles().some(r => inRect(state.player, r, 4))) state.player = { x: 300, y: 640 };
function gridPath(from, to) {
  const cl = v => Math.max(0, Math.min(v, 1e9));
  const sx = Math.min(GW - 1, Math.floor(cl(from.x) / CELL)), sy = Math.min(GH - 1, Math.floor(cl(from.y) / CELL));
  const tx = Math.min(GW - 1, Math.floor(cl(to.x) / CELL)), ty = Math.min(GH - 1, Math.floor(cl(to.y) / CELL));
  const start = sy * GW + sx, goal = ty * GW + tx;
  const g = new Float32Array(GW * GH).fill(Infinity), came = new Int32Array(GW * GH).fill(-1), closed = new Uint8Array(GW * GH);
  g[start] = 0;
  const open = [start];
  const h = i => Math.hypot(i % GW - tx, Math.floor(i / GW) - ty);
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (g[open[i]] + h(open[i]) < g[open[bi]] + h(open[bi])) bi = i;
    const cur = open.splice(bi, 1)[0];
    if (cur === goal) break;
    closed[cur] = 1;
    const cx = cur % GW, cy = Math.floor(cur / GW);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const n = ny * GW + nx;
      if (closed[n] || (blockedCell[n] && n !== goal)) continue;
      if (dx && dy && (blockedCell[cy * GW + nx] || blockedCell[ny * GW + cx])) continue;
      const ng = g[cur] + (dx && dy ? 1.414 : 1);
      if (ng < g[n]) { g[n] = ng; came[n] = cur; if (!open.includes(n)) open.push(n); }
    }
  }
  if (came[goal] === -1 && goal !== start) return [{ x: to.x, y: to.y }];
  const cells = [];
  for (let c = goal; c !== -1 && c !== start; c = came[c]) cells.unshift({ x: (c % GW) * CELL + CELL / 2, y: Math.floor(c / GW) * CELL + CELL / 2 });
  cells[cells.length - 1] = { x: to.x, y: to.y };
  // String-pull: skip corners that have a clear straight line
  const out = [];
  let anchor = from;
  for (let i = 0; i < cells.length; i++) {
    if (i === cells.length - 1 || segmentBlocked(anchor, cells[i + 1])) { out.push(cells[i]); anchor = cells[i]; }
  }
  return out;
}
function route(from, to) {
  if (!segmentBlocked(from, to)) return [{ x: to.x, y: to.y }];
  return gridPath(from, to);
}
// Position along the shopper loop
function loopS(p) {
  let best = Infinity, bestS = 0;
  for (let i = 1; i < LOOP.length; i++) {
    const a = LOOP[i - 1], b = LOOP[i];
    const vx = b.x - a.x, vy = b.y - a.y, len2 = vx * vx + vy * vy;
    const k = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2));
    const d = Math.hypot(a.x + vx * k - p.x, a.y + vy * k - p.y);
    if (d < best) { best = d; bestS = LOOP_CUM[i - 1] + k * Math.sqrt(len2); }
  }
  return bestS;
}
function walk(o, dt) {
  if (!o.path.length) return true;
  const tgt = o.path[0];
  const dx = tgt.x - o.x, dy = tgt.y - o.y, d = Math.hypot(dx, dy);
  const step = o.speed * dt;
  if (d <= step) { o.x = tgt.x; o.y = tgt.y; o.path.shift(); if (tgt.pause) o.pauseT = tgt.pause; }
  else { o.x += dx / d * step; o.y += dy / d * step; o.face = dx < 0 ? -1 : 1; }
  o.moving = true;
  return !o.path.length;
}

// ---------- Customers ----------
const SHIRTS = ['#ff6b6b', '#ffd166', '#06d6a0', '#118ab2', '#ef476f', '#8338ec', '#fb8500', '#3a86ff'];
const SKINS = ['#f5d0a9', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
const HAIR = ['#2b1d0e', '#6b3e1b', '#e8c170', '#111', '#b5542b', '#999'];
const PANTS = ['#2b2350', '#3d5a80', '#5c4033', '#4a4e69', '#264653', '#6d597a'];
// Where a shopper stands to grab something from a section
function makeStop(id) {
  const s = SEC[id];
  let spot;
  if (s.shelf) {
    // any side of the shelf people can reach, somewhere along it
    const r = s.shelf, f = s.faces[Math.floor(Math.random() * s.faces.length)];
    const len = f === 'e' || f === 'w' ? r.h : r.w, edge = f === 'e' || f === 'w' ? 20 : 15;
    spot = faceSpot(r, f, (edge + Math.random() * (len - 2 * edge)) / len, 25);
  } else spot = { ...SEC.svc.custSpot };
  return { id, spot, s: loopS(spot) };
}
// Walk to a target, sometimes stopping somewhere on the floor to look around first
function wanderTo(c, target, chance = 0.45) {
  if (Math.random() < chance) {
    const options = WANDER_SPOTS.filter(w => w.x < worldW() - 30 && dist(w, c) > 60 && dist(w, target) > 60);
    const w = options[Math.floor(Math.random() * options.length)];
    if (w) {
      const look = { x: w.x + (Math.random() * 30 - 15), y: w.y + (Math.random() * 20 - 10) };
      const first = route(c, look);
      first[first.length - 1].pause = 0.8 + Math.random() * 1.8;
      return [...first, ...route(look, target)];
    }
  }
  return route(c, target);
}
function spawnCustomer() {
  const parts = unlockedParts();
  const svcActive = customers.some(c => c.build && c.state !== 'leave');
  const wantsBuild = state.sec.svc.unlocked && !svcActive && Math.random() < eventBuildChance();
  const x = ENTRANCE.x + ENTRANCE.w / 2 + (Math.random() * 30 - 15);
  const c = {
    x, y: H + 10, path: [{ x, y: 960 }], speed: 75 + Math.random() * 35, pauseT: 0,
    shirt: SHIRTS[Math.floor(Math.random() * SHIRTS.length)],
    skin: SKINS[Math.floor(Math.random() * SKINS.length)],
    hair: HAIR[Math.floor(Math.random() * HAIR.length)],
    pants: PANTS[Math.floor(Math.random() * PANTS.length)], style: Math.floor(Math.random() * 4),
    wants: [], stops: [], cart: [], idx: 0, going: -1, phase: 'walk',
    timer: 0, patience: 14, state: 'shop', scanned: 0, mood: null, face: 1,
  };
  if (wantsBuild) {
    c.build = true;
    c.job = makeJob();
    c.patience = 70;
    c.stops = [makeStop('svc')];
  } else {
    const pool = parts.map(p => p.id).sort(() => Math.random() - 0.5);
    const n = 1 + Math.floor(Math.random() * Math.min(3, pool.length));
    const picks = pool.slice(0, n);
    if (rushEvent && rushEvent.want && state.sec[rushEvent.want].unlocked && !picks.includes(rushEvent.want)) picks[0] = rushEvent.want;
    c.stops = picks.map(makeStop).sort((a, b) => a.s - b.s);
  }
  c.wants = c.stops.map(st => st.id);
  customers.push(c);
}
// ---------- VIP shoppers ----------
// Every 15 minutes of play (less with the VIP Lounge perk), once Monitors are open, a VIP walks in, never
// during a rush or the tutorial, one at a time. They want 4-6 items, leaning toward the priciest sections,
// wait up to 45 s at an empty shelf, pay 3× prices and tip 50% more if they got everything.
// Their look changes with each store tier.
const VIP_EVERY = [900, 720, 600, 480], VIP_PATIENCE = 45, VIP_PRICE = 3, VIP_TIP = 0.5;
const VIP_LOOKS = [
  { name: 'Big Spender' },
  { name: 'Tech Reviewer', hand: '🎥' },
  { name: 'Pro Gamer', phones: true },
  { name: 'Tech Mogul', hat: '🎩' },
  { name: 'Gamer Streamer', phones: true, hand: '📱' },
];
let vipBannerUntil = 0, vipBannerHtml = '';
function currentVip() { return customers.find(c => c.vip && c.state !== 'leave'); }
function updateVip(dt) {
  if (tutActive() || state.tut.step < 0 || !state.sec.mon.unlocked) return;
  state.vipIn = Math.min(state.vipIn, VIP_EVERY[perkLv('vipLounge')]) - dt;
  if (state.vipIn > 0 || rushEvent || customers.some(c => c.vip)) return;
  spawnVip();
}
function spawnVip() {
  state.vipIn = VIP_EVERY[perkLv('vipLounge')];
  const parts = unlockedParts().sort((a, b) => price(b.id) - price(a.id));
  const weight = parts.map((_, k) => Math.max(1, 3 - k)), total = weight.reduce((a, b) => a + b, 0);
  const picks = [];
  for (let n = 4 + Math.floor(Math.random() * 3); picks.length < n;) {
    let r = Math.random() * total, k = 0;
    while (r >= weight[k]) { r -= weight[k]; k++; }
    picks.push(parts[k].id);
  }
  const x = ENTRANCE.x + ENTRANCE.w / 2;
  const look = VIP_LOOKS[Math.min(state.franchises, VIP_LOOKS.length - 1)];
  const c = {
    x, y: H + 10, path: [{ x, y: 960 }], speed: 95, pauseT: 0,
    shirt: '#ffc83d', skin: SKINS[Math.floor(Math.random() * SKINS.length)], hair: HAIR[Math.floor(Math.random() * HAIR.length)],
    pants: '#2b2350', style: look.hat ? 0 : Math.floor(Math.random() * 4),
    wants: [], stops: picks.map(makeStop).sort((a, b) => a.s - b.s), cart: [], idx: 0, going: -1, phase: 'walk',
    timer: 0, patience: VIP_PATIENCE, state: 'shop', scanned: 0, mood: null, face: 1,
    vip: true, vipMissed: false, look, arrivedAt: time,
  };
  c.wants = c.stops.map(st => st.id);
  customers.push(c);
  vipBannerUntil = time + 6;
  vipBannerHtml = `<b>⭐ A VIP is here: ${look.name}!</b>Wants ${c.wants.map(id => SEC[id].icon).join('')} · pays 3× · keep them stocked`;
  sfx.fanfare(); buzz('success');
}
// The first VIP gets a card of its own, ahead of any other tip, with a portrait of them drawn by the game
function vipIntroOpen() { return !$('#modal').classList.contains('hidden') && $('#modalCard').dataset.panel === 'vipIntro'; }
function vipPortrait(v) {
  const pc = document.createElement('canvas'); pc.width = 240; pc.height = 200;
  const keep = ctx;
  try {
    ctx = pc.getContext('2d'); ctx.scale(2, 2);
    const g = ctx.createRadialGradient(60, 60, 5, 60, 60, 70);
    g.addColorStop(0, '#fff6d6'); g.addColorStop(1, '#ffe9a8');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 120, 100);
    drawPerson({ ...v, x: 60, y: 82, path: [], moving: false, cart: [], mood: null }, 'cust');
  } finally { ctx = keep; }
  return pc.toDataURL();
}
function checkVipIntro() {
  if (state.vipIntro || adPlaying || !$('#modal').classList.contains('hidden')) return;
  const v = currentVip();
  if (!v) return;
  state.vipIntro = true;
  showModal(`<div class="vip-hero"><img src="${vipPortrait(v)}" alt=""></div>
    <h2>Your first VIP shopper!</h2>
    <p>A <b>${v.look.name}</b> just walked in. VIPs are rare, big-spending shoppers. Look for the gold stars!</p>
    <ul class="tip-list">
      <li><span>💰</span><span><b>Why they matter:</b> they pay <b>3× prices</b>, plus a <b>50% tip</b> if they get everything on their list.</span></li>
      <li><span>📋</span><span><b>What they want:</b> the gold bubble over them lists 4–6 items. Green ✓ is on the shelf, red ! is out.</span></li>
      <li><span>⏱️</span><span><b>Keep them stocked:</b> they wait ${VIP_PATIENCE} seconds at an empty shelf. Follow the arrow to grab what they need.</span></li>
      <li><span>🤩</span><span><b>Red Carpet:</b> give 10 VIPs everything they want to earn a ⭐ Star.</span></li>
    </ul>
    <button class="btn green" data-act="close">Let's look after them! ⭐</button>`);
  $('#modalCard').dataset.panel = 'vipIntro';
  save();
}
// At checkout (the sale itself is worked out in updateRegister)
function vipPaid(tip, at) {
  state.vipServed++;
  if (tip) {
    state.vipPerfect++;
    maybeAskReview();
    fx.push({ type: 'text', text: `⭐ VIP TIP +${money$(tip)}`, x: at.x, y: at.y - 110, t: 0, life: 2, big: true });
    sfx.fanfare(); confetti();
  } else toast('⭐ The VIP paid, but missed some items. No tip this time');
}
// The arrow helps you look after a VIP: first it points at them, then at whatever they're waiting for
function vipNeedsYou() { const v = currentVip(); return !!(v && v.state === 'shop' && (time - v.arrivedAt < 5 || v.waiting)); }
function vipObjective() {
  const v = currentVip();
  if (!v || v.state !== 'shop') return null;
  if (time - v.arrivedAt < 5) return { pt: v, text: '⭐ A VIP shopper is here! Keep their items in stock' };
  const need = v.waiting && v.wants[v.idx];
  if (!need) return null;
  const s = SEC[need];
  if (state.carry.includes(need)) return { pt: s.stockSpot, text: `The VIP is waiting! Put the ${s.items} on the shelf` };
  if (state.crates[need] > 0) return { pt: s.crate, text: `The VIP is waiting for ${s.items}: grab some from the stockroom` };
  return { pt: { x: DOCK_X, y: 60 }, text: `The VIP wants ${s.items}, but the stockroom is out. ${truckStatus()}` };
}
// Look A: a gold glow and a ring pulsing from their feet, and small stars shooting out all around them
function drawVipGlow(o) {
  const x = o.x, y = o.y, pulse = 0.5 + 0.5 * Math.sin(time * Math.PI);
  const g = ctx.createRadialGradient(x, y, 2, x, y, 32);
  g.addColorStop(0, `rgba(255,214,80,${0.5 + 0.2 * pulse})`); g.addColorStop(1, 'rgba(255,214,80,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, 32, 12, 0, 0, Math.PI * 2); ctx.fill();
  if (reducedMotion) return;
  const k = (time / 2) % 1;
  ctx.beginPath(); ctx.ellipse(x, y, 16 + k * 30, 6 + k * 11, 0, 0, Math.PI * 2);
  ctx.lineWidth = 2.5; ctx.strokeStyle = `rgba(255,200,61,${1 - k})`; ctx.stroke();
}
function vipStar(cx, cy, r, rot, fill, a) {
  ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy); ctx.rotate(rot); ctx.beginPath();
  for (let i = 0; i < 10; i++) { const rad = i % 2 ? r * 0.45 : r, an = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(an) * rad, Math.sin(an) * rad); }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(122,75,0,.7)'; ctx.stroke(); ctx.restore();
}
function drawVipFront(o, hy, ex) {
  const x = o.x, y = o.y, look = o.look || VIP_LOOKS[0];
  // sunglasses
  ctx.fillStyle = '#1d1640';
  rr(x - 7.5 + ex, hy - 2, 6.5, 4, 1.5); ctx.fill(); rr(x + 1 + ex, hy - 2, 6.5, 4, 1.5); ctx.fill();
  ctx.fillRect(x - 1.5 + ex, hy - 1, 3, 1.4);
  if (look.phones) {   // headphones
    ctx.strokeStyle = '#2b2350'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, hy - 1, 12.5, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    ctx.fillStyle = '#ff4fd8'; rr(x - 15, hy - 3, 5, 9, 2); ctx.fill(); rr(x + 10, hy - 3, 5, 9, 2); ctx.fill();
  }
  if (look.hat) drawEmoji(look.hat, x, hy - 14, 18);
  if (look.hand) drawEmoji(look.hand, x - 15, y - 16, 13);
  for (let i = 0; i < 10; i++) {   // small stars shooting out all around
    const k = reducedMotion ? i / 10 : (time / 2 + i / 10) % 1, an = i * 2.399, d = 14 + k * 44;
    vipStar(x + Math.cos(an) * d, y - 26 + Math.sin(an) * d * 0.8, 2 + (1 - k) * 3, an + k * 3, i % 3 ? '#ffd64a' : '#fff3b0', Math.min(1, (1 - k) * 1.6));
  }
  outlinedText('VIP', x, y + 14, 10, '#ffd64a', '#6b4200');
}
// The VIP's shopping list: what's left, each item green when the shelf has it, red ! when it's out
function drawVipList(c) {
  const items = c.wants.slice(c.idx);
  if (!items.length) return;
  const w = items.length * 24 + 12, top = c.y - 100, x = Math.max(w / 2 + 4, Math.min(worldW() - w / 2 - 4, c.x));
  rr(x - w / 2, top, w, 34, 10); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffc83d'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(c.x - 6, top + 34); ctx.lineTo(c.x, top + 42); ctx.lineTo(c.x + 6, top + 34); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill();
  const seen = {};
  items.forEach((id, i) => {
    const ix = x - w / 2 + 18 + i * 24;
    seen[id] = (seen[id] || 0) + 1;
    const ok = state.sec[id].stock >= seen[id];
    drawEmoji(SEC[id].icon, ix, top + 15, 16);
    ctx.beginPath(); ctx.arc(ix + 7, top + 26, 5.5, 0, Math.PI * 2); ctx.fillStyle = ok ? '#2ecc71' : '#ff5a5f'; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    text(ok ? '✓' : '!', ix + 7, top + 29.5, 8, '#fff');
  });
}

function leave(c, mood) {
  const wasQueued = c.state === 'queue';
  c.state = 'leave';
  c.mood = mood;
  c.moodT = 0;
  c.pauseT = 0;
  const ex = EXIT.x + EXIT.w / 2;
  if (wasQueued) c.path = [{ x: c.x, y: COUNTERS[0].y + 130 }, { x: ex, y: 960 }, { x: ex, y: H + 30 }];
  else c.path = [...route(c, EXIT_PATH[0]), ...EXIT_PATH.slice(1).map(p => ({ ...p }))];
  if (mood === 'sad') sfx.sad();
}
function joinQueue(c) {
  let lane = 0;
  if (state.staff.cashier) lane = queues[1].length <= queues[0].length ? 1 : 0;   // shortest open line
  c.state = 'queue';
  c.lane = lane;
  queues[lane].push(c);
}
function updateCustomer(c, dt) {
  c.moving = false;
  if (c.mood) c.moodT += dt;
  if (c.pauseT > 0) { c.pauseT -= dt; return; }
  const arrived = walk(c, dt);
  if (!arrived) return;

  if (c.state === 'shop') {
    if (c.phase === 'browse') {
      const stop = c.stops[c.idx];
      if (stop.id === 'svc') { c.state = 'svc'; return; }
      c.timer += dt;
      if (c.timer < 0.6) return;
      const st = state.sec[stop.id];
      let done = false;
      if (st.stock > 0) { st.stock--; c.cart.push(stop.id); done = true; c.waiting = false; if (c.vip) c.patience = VIP_PATIENCE; }
      else {
        c.waiting = true;
        if (!(c.vip && vipIntroOpen())) c.patience -= dt;   // a VIP's wait starts once you've read the card
        if (c.patience <= 0) {
          done = true; c.waiting = false; c.patience = c.vip ? VIP_PATIENCE : 10;
          if (c.vip) { c.vipMissed = true; toast(`⭐ The VIP gave up on the ${SEC[stop.id].item}. No tip this time`); }
        }
      }
      if (done) { c.idx++; c.phase = 'walk'; }
      return;
    }
    if (c.idx < c.stops.length) {
      const stop = c.stops[c.idx];
      if (c.going !== c.idx) { c.going = c.idx; c.path = wanderTo(c, stop.spot, c.idx === 0 ? 0.3 : 0.45); return; }
      c.phase = 'browse'; c.timer = 0;
      return;
    }
    if (c.cart.length) joinQueue(c); else leave(c, 'sad');
  } else if (c.state === 'queue') {
    const q = queues[c.lane];
    const slot = queueSlot(c.lane, q.indexOf(c));
    if (dist(c, slot) > 2) c.path = route(c, slot);
  } else if (c.state === 'svc') {
    c.waiting = true;
    c.patience -= dt;
    if (c.patience <= 0 && buildProgress < 0.05 && !(c.job && c.job.got.length)) { c.waiting = false; leave(c, 'sad'); buildProgress = 0; }
  } else if (c.state === 'leave') {
    if (c.y > H + 20) c.remove = true;
  }
}

// Checkout: lane 1 is yours, lane 2 is the cashier's
function laneServer(l) {
  if (dist(state.player, REG[l]) < REG_RADIUS) return 0.28;
  if (l === 1 && state.staff.cashier) return cashierScanTime();
  if (l === 0 && state.staff.cashier2) return cashierScanTime();
  return 0;
}
function updateRegister(dt) {
  // If you walk away from lane 1, waiting shoppers move to the cashier's lane
  if (state.staff.cashier && !state.staff.cashier2 && dist(state.player, REG[0]) >= REG_RADIUS) awayFromLane1 += dt; else awayFromLane1 = 0;
  if (awayFromLane1 > 2.5) {
    const moving = queues[0].filter(c => c.scanned === 0);
    queues[0] = queues[0].filter(c => c.scanned > 0);
    for (const c of moving) { c.lane = 1; queues[1].push(c); }
  }
  for (let l = 0; l < 2; l++) {
    const front = queues[l][0];
    const scanTime = laneServer(l);
    if (!front || !scanTime || dist(front, queueSlot(l, 0)) > 4) { serveTimers[l] = 0; continue; }
    serveTimers[l] += dt;
    if (serveTimers[l] < scanTime) continue;
    serveTimers[l] = 0;
    front.scanned++;
    sfx.scan();
    if (front.scanned >= front.cart.length) {
      const lucky = Math.random() < 0.03 * perkLv('luckyCustomers');
      const sale = Math.round(front.cart.reduce((sum, id) => sum + price(id), 0) * eventPriceMult() * boostMult() * (front.vip ? VIP_PRICE : 1) * (lucky ? 2 : 1));
      const tip = front.vip && !front.vipMissed ? Math.round(sale * VIP_TIP) : 0;   // a VIP who got everything tips
      const total = sale + tip;
      if (front.vip) vipPaid(tip, REG[l]);
      if (lucky) fx.push({ type: 'text', text: '🍀 LUCKY x2', x: REG[l].x, y: REG[l].y - 70, t: 0, life: 1.3, big: true });
      // Cash goes on the counter; if you're the one at the register it goes straight in your pocket
      if (dist(state.player, REG[l]) < REG_RADIUS) earn(total, REG[l].x, REG[l].y - 40, 'bills');
      else { state.piles[l] += total; rateBucket += total; if (rushEvent) eventEarned += total; }
      track('serve', null, 1);
      for (const id of front.cart) track('sell', id, 1);
      sfx.cash();
      state.served++; state.storeServed++;
      queues[l].shift();
      leave(front, 'happy');
    }
  }
}

// ---------- Service Station jobs ----------
const JOBS = {
  repair: { name: 'Repair', icon: '🔧', time: 3, pay: 0.5 },
  upgrade: { name: 'Upgrade', icon: '⬆️', time: 4, pay: 1.2 },
  build: { name: 'Full Build', icon: '🖥️', time: 6, pay: 2.5 },
};
function makeJob() {
  const has = id => state.sec[id] && state.sec[id].unlocked;
  const r = Math.random();
  if (r < 0.4) return { type: 'repair', parts: [], got: [] };
  if (r < 0.75) {
    const opts = ['gpu', 'ram', 'cpu'].filter(has);
    return { type: 'upgrade', parts: [opts[Math.floor(Math.random() * opts.length)] || 'gpu'], got: [] };
  }
  return { type: 'build', parts: ['case', 'gpu', ...['cpu', 'ram'].filter(has)], got: [] };
}
function missingParts(job) {
  const need = [...job.parts];
  for (const g of job.got) { const i = need.indexOf(g); if (i >= 0) need.splice(i, 1); }
  return need;
}
function jobPay(job) {
  return Math.round((price('svc') * JOBS[job.type].pay + job.parts.reduce((a, id) => a + price(id), 0)) * eventBuildPay() * boostMult() * (1 + 0.15 * storeLv('tools')));
}
function currentJobCustomer() { return customers.find(x => x.state === 'svc' && !x.path.length); }
let handTimer = 0, techPullTimer = 0, partPullTimer = 0;
// A part is in stock if its shelf or its stockroom crate has one
function partInStock(id) { return state.sec[id].stock > 0 || state.crates[id] > 0; }
function updateService(dt) {
  if (!state.sec.svc.unlocked) return;
  const c = currentJobCustomer();
  if (!c) return;
  const job = c.job || (c.job = makeJob());
  const p = state.player;
  let missing = missingParts(job);
  // You hand over parts you're carrying
  handTimer += dt;
  if (missing.length && inRect(p, SEC.svc.bench, 40) && handTimer > 0.15) {
    const idx = state.carry.findIndex(id => missing.includes(id));
    if (idx >= 0) { job.got.push(state.carry[idx]); state.carry.splice(idx, 1); handTimer = 0; sfx.drop(); missing = missingParts(job); }
  }
  // Standing in the work circle, you pull the parts it needs from stock: the shelf first, then the stockroom
  const playerHere = dist(p, SEC.svc.workPad) < 34;
  if (missing.length && playerHere) {
    partPullTimer += dt;
    if (partPullTimer > 0.3) {
      partPullTimer = 0;
      const id = missing.find(partInStock);
      if (id) {
        if (state.sec[id].stock > 0) state.sec[id].stock--; else state.crates[id]--;
        job.got.push(id); missing = missingParts(job); sfx.drop();
      }
    }
  } else partPullTimer = 0;
  // The tech grabs parts off the shelves
  if (missing.length && state.staff.tech) {
    techPullTimer += dt;
    if (techPullTimer > 1.2) {
      techPullTimer = 0;
      const id = missing.find(x => state.sec[x].stock > 0);
      if (id) { state.sec[id].stock--; job.got.push(id); missing = missingParts(job); }
    }
  }
  if (missing.length) return;
  const t = JOBS[job.type].time;
  const rate = Math.max(playerHere ? 1 / t : 0, state.staff.tech ? 1 / (t * techFactor()) : 0);
  if (!rate) return;
  buildProgress += rate * dt;
  if (Math.random() < dt * 6) fx.push({ type: 'spark', x: SEC.svc.bench.x + 30 + Math.random() * 120, y: SEC.svc.bench.y + 10, t: 0 });
  if (buildProgress >= 1) completeJob(c, job, playerHere);
}
// A finished job pays into your pocket if you're working it (or watched an ad to finish it), else onto the bench
function completeJob(c, job, toPocket) {
  buildProgress = 0;
  state.built++; state.storeBuilt++;
  const pay = jobPay(job);
  if (toPocket) earn(pay, SEC.svc.custSpot.x, SEC.svc.custSpot.y - 40);
  else { state.benchPile += pay; rateBucket += pay; if (rushEvent) eventEarned += pay; }
  track('build', job.type, 1);
  sfx.cash();
  c.carryPC = job.type !== 'repair';
  leave(c, 'happy');
}

// ---------- Hooks filled in by later features ----------
// ---------- Franchise (prestige) ----------
const STAR_BONUS = 0.05;   // +5% profit per Star
// Each new store is a step up: floor, walls, shelves and checkout counters get fancier.
// floor: vinyl | tile | bigtile | marble | showroom (concrete is unused); walls: plain | block | brick | trim | neon
// counter: plywood | wood | laminate | glass | black; shelf: wood | paint | gloss | metal | glow
const THEMES = [
  { name: 'Small Store', floor: 'vinyl', a: '#eef0f2', b: '#c9ced6', wall: '#4f6b8a', walls: 'plain', counter: 'plywood', shelf: 'wood', planks: null },
  { name: 'Strip Mall', floor: 'tile', a: '#f4f1ff', b: '#e9e4fb', wall: '#3b2a7a', walls: 'brick', counter: 'wood', shelf: 'paint' },
  { name: 'Shopping Mall', floor: 'bigtile', a: '#fff7ec', b: '#f5e9d6', wall: '#7a3f2a', walls: 'trim', trim: '#f0c987', counter: 'laminate', shelf: 'gloss' },
  { name: 'Megastore', floor: 'marble', a: '#f4f5f8', b: '#e9ebf0', wall: '#24324a', walls: 'trim', trim: '#d9b45a', counter: 'glass', shelf: 'metal', planks: ['#8f5d3b', '#9a6642'], plankInk: '#ffe9cf' },
  { name: 'Flagship Store', floor: 'showroom', a: '#3b3e55', b: '#35384d', wall: '#16131f', walls: 'neon', trim: '#3ee8ff', counter: 'black', shelf: 'glow', planks: ['#6e4630', '#77503a'], plankInk: '#ffe9cf', ink: '#d6d0f0' },
];
// stores after the Flagship keep its look with a new neon colour
const FLAGSHIP_ACCENTS = ['#3ee8ff', '#ff4fd8', '#ffc83d', '#5cff9d', '#a07bff', '#ff7a45'];
function themeFor(n) {
  const T = THEMES[Math.min(n, THEMES.length - 1)];
  if (n < THEMES.length) return T;
  return { ...T, name: 'Flagship Store', trim: FLAGSHIP_ACCENTS[(n - THEMES.length + 1) % FLAGSHIP_ACCENTS.length] };
}
function theme() { return themeFor(state.franchises); }
function starMult() { return 1 + STAR_BONUS * state.stars; }
function starsEarned() { return Math.floor(5 * Math.sqrt(state.lifetime / 50000)); }
function claimableStars() { return Math.max(0, starsEarned() - state.starsClaimed); }
// Opening a new store is the end goal for each store: every section open, plus a fee that grows x6 each time
const FRANCHISE_BASE = 750000, FRANCHISE_GROWTH = 6;
function franchiseCost() { return FRANCHISE_BASE * Math.pow(FRANCHISE_GROWTH, state.franchises); }
function allSectionsOpen() { return SECTIONS.every(s => state.sec[s.id].unlocked); }
// The Flagship Store is the last store for now: its Franchise button says "Coming soon"
function atLastStore() { return state.franchises >= THEMES.length - 1; }
function canFranchise() { return !atLastStore() && claimableStars() > 0 && allSectionsOpen() && state.money >= franchiseCost(); }
function franchiseBlock() {
  if (atLastStore()) return 'Bigger stores are coming soon!';
  if (!allSectionsOpen()) return `Unlock all ${SECTIONS.length} sections first (${countUnlocked(SECTIONS.map(s => s.id))}/${SECTIONS.length} open)`;
  if (claimableStars() <= 0) return `Earn your next Star first (at ${money$(nextStarAt())} lifetime earnings)`;
  if (state.money < franchiseCost()) return `You need ${money$(franchiseCost())} (you have ${money$(Math.floor(state.money))})`;
  return '';
}
function nextStarAt() { const n = starsEarned() + 1; return Math.ceil(Math.pow(n / 5, 2) * 50000); }
// ---------- Star Shop: permanent perks bought with Stars ----------
const HEAD_START = [0, 500, 5000, 50000];
const NIGHT_SHIFT = [{ rate: 0.5, hours: 2 }, { rate: 0.65, hours: 3 }, { rate: 0.8, hours: 4 }, { rate: 1, hours: 6 }];
const STAR_PERKS = [
  { id: 'headStart', icon: '💵', name: 'Head Start', costs: [2, 5, 10], desc: l => `New stores start with ${money$(HEAD_START[l])}` },
  { id: 'veteranStaff', icon: '👥', name: 'Veteran Staff', costs: [4, 8], desc: l => ['New stores start with no staff', 'New stores start with a cashier hired', 'New stores start with a cashier and a stocker'][l] },
  { id: 'biggerCrates', icon: '📦', name: 'Bigger Crates', costs: [2, 3, 5, 8], desc: l => `Crates hold +${25 * l}%` },
  { id: 'expressDelivery', icon: '🚚', name: 'Express Delivery', costs: [2, 4, 6], desc: l => `Trucks arrive ${10 * l}% sooner` },
  { id: 'quickHands', icon: '👟', name: 'Quick Hands', costs: [1, 2, 3, 5, 8], desc: l => `You walk +${8 * l}% faster and handle boxes +${15 * l}% faster` },
  { id: 'rushHour', icon: '🎉', name: 'Rush Hour', costs: [3, 5, 8], desc: l => `Rush events +${25 * l}% more often, +${20 * l}% longer` },
  { id: 'luckyCustomers', icon: '🍀', name: 'Lucky Customers', costs: [2, 3, 5, 8, 12], desc: l => `${3 * l}% of sales pay double` },
  { id: 'vipLounge', icon: '🥂', name: 'VIP Lounge', costs: [3, 5, 8], desc: l => `A VIP shopper about every ${VIP_EVERY[l] / 60} minutes` },
  { id: 'nightShift', icon: '🌙', name: 'Night Shift', costs: [2, 4, 7], desc: l => `Offline: ${Math.round(NIGHT_SHIFT[l].rate * 100)}% earnings for up to ${NIGHT_SHIFT[l].hours}h` },
];
const STAR_PERK = Object.fromEntries(STAR_PERKS.map(p => [p.id, p]));
function perkLv(id) { return (state.starPerks && state.starPerks[id]) || 0; }
function perkCost(id) { return STAR_PERK[id].costs[perkLv(id)]; }
function anyPerkAffordable() { return STAR_PERKS.some(p => perkLv(p.id) < p.costs.length && state.stars >= perkCost(p.id)); }
function showStarShop() {
  let html = `<div class="sheet-head"><h2>⭐ Star Shop</h2><button class="icon-btn small" data-act="close" aria-label="Close">✕</button></div>
    <div class="star-balance"><b>${state.stars} ⭐</b> to spend<span>Perks are permanent and stay through every Franchise. Each Star you keep adds +${STAR_BONUS * 100}% to your prices (now x${starMult().toFixed(2)}).</span></div>`;
  for (const p of STAR_PERKS) {
    const lv = perkLv(p.id), max = p.costs.length, done = lv >= max;
    html += `<div class="item"><div class="avatar" style="--c:#fff1b8">${p.icon}</div>
      <div class="info"><div class="title">${p.name} <small>Lv ${lv}/${max}</small></div>
      <div class="desc">${lv ? 'Now: ' + p.desc(lv) : 'Not bought yet'}${done ? '' : `<br><b>Next: ${p.desc(lv + 1)}</b>`}</div></div>
      ${done ? '<button class="btn owned" disabled>MAX</button>' : `<button class="btn ${state.stars >= perkCost(p.id) ? 'green' : 'disabled'}" data-act="starPerk" data-id="${p.id}">Buy<small>${perkCost(p.id)} ⭐</small></button>`}</div>`;
  }
  showModal(html, true);
}
function buyPerk(id) {
  const p = STAR_PERK[id];
  if (!p || perkLv(id) >= p.costs.length || state.stars < perkCost(id)) return;
  state.stars -= perkCost(id);
  state.starPerks[id] = perkLv(id) + 1;
  if (id === 'expressDelivery') truckTimer = Math.min(truckTimer, truckInterval());
  sfx.unlock(); confetti();
  toast(`${p.icon} ${p.name} Lv ${perkLv(id)}!`);
  save(); showStarShop();
}
function franchiseHtml() {
  if (atLastStore()) return `<div class="group">Franchise <span>Start over in a bigger location</span></div>
    <div class="item franchise"><div class="avatar" style="--c:#fff1b8">⭐</div>
      <div class="info"><div class="title">${state.stars} Stars <small>profit x${starMult().toFixed(2)}</small></div>
      <div class="desc">Now: ${theme().name}, the biggest location yet. Bigger stores are on the way!</div></div>
      <button class="btn owned" disabled>Coming<small>soon</small></button></div>`;
  const gain = claimableStars();
  const next = themeFor(state.franchises + 1);
  return `<div class="group">Franchise <span>Start over in a bigger location</span></div>
    <div class="item franchise"><div class="avatar" style="--c:#fff1b8">⭐</div>
      <div class="info"><div class="title">${state.stars} Stars <small>profit x${starMult().toFixed(2)}</small></div>
      <div class="desc">Now: ${theme().name}. Pay <b>${money$(franchiseCost())}</b> and open a ${next.name} for <b>+${gain} ⭐</b>. Needs all ${SECTIONS.length} sections open. Next Star at ${money$(nextStarAt())} lifetime earnings. Resets cash, sections, staff and upgrades.${canFranchise() ? '' : `<br><b>${franchiseBlock()}</b>`}</div></div>
      <button class="btn ${canFranchise() ? 'green' : 'disabled'}" data-act="franchise">Franchise<small>${money$(franchiseCost())}</small></button></div>`;
}
function doFranchise() {
  const gain = claimableStars();
  if (!canFranchise()) return;
  const keep = {
    storeName: state.storeName, sound: state.sound, haptics: state.haptics, lifetime: state.lifetime, served: state.served, built: state.built,
    restocked: state.restocked, sold: state.sold, stars: state.stars + gain, starsClaimed: state.starsClaimed + gain,
    franchises: state.franchises + 1, achDone: state.achDone, achClaimed: state.achClaimed, daily: state.daily,
    starPerks: state.starPerks, tut: state.tut, tipsSeen: state.tipsSeen,
    login: state.login, boost: state.boost, noAds: state.noAds, playTime: state.playTime, reviewAt: state.reviewAt,
    vipIn: state.vipIn, vipServed: state.vipServed, vipPerfect: state.vipPerfect, vipIntro: state.vipIntro,
    admin: { ...state.admin, savedMoney: 0 },
  };
  state = freshState(keep);
  state.money = HEAD_START[perkLv('headStart')];
  if (perkLv('veteranStaff') >= 1) { state.staff.cashier = true; state.staffPaid.cashier = STAFF.cashier.cost; }
  if (perkLv('veteranStaff') >= 2) { state.staff.stocker = true; state.staffPaid.stocker = STAFF.stocker.cost; }
  customers = []; queues = [[], []]; fx = []; buildProgress = 0;
  for (const k in npcs) delete npcs[k];
  truck.phase = 'away'; truckTimer = 30; rushEvent = null; pendingRush = null;
  rebuildGrid();
  save(true); closeModal(); confetti(); sfx.unlock();
  toast(`⭐ Welcome to your new ${theme().name}! Profit x${starMult().toFixed(2)}`);
  if (!(state.franchises === 1 && maybeAskReview())) later(1500, maybeInterstitial);   // the first Franchise asks for a rating instead
}

// ---------- Missions & achievements ----------
function track(kind, id, n) {
  tutEvent(kind);
  if (kind === 'restock') state.restocked += n;
  if (kind === 'sell') state.sold[id] = (state.sold[id] || 0) + n;
  if (state.daily) for (const m of state.daily.list) {
    if (!m.claimed && m.kind === kind && (!m.id || m.id === id)) m.progress = Math.min(m.target, m.progress + n);
  }
}
function todayKey() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
function niceRound(n) { const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1)); return Math.max(p, Math.round(n / p) * p); }
function makeDaily() {
  const parts = unlockedParts();
  const reward = niceRound(Math.max(200, state.rate * 150));
  const pick = parts[Math.floor(Math.random() * parts.length)];
  const pool = [
    { kind: 'serve', target: 20 + 10 * parts.length },
    { kind: 'sell', id: pick.id, target: 8 + 2 * parts.length },
    { kind: 'restock', target: 30 + 10 * parts.length },
    { kind: 'earn', target: niceRound(Math.max(500, state.rate * 600)) },
  ];
  if (state.sec.svc.unlocked) pool.push({ kind: 'build', target: 3 });
  pool.sort(() => Math.random() - 0.5);
  state.daily = { day: todayKey(), list: pool.slice(0, 3).map((m, i) => ({ ...m, progress: 0, claimed: false, reward: reward * (i + 1) })) };
}
function missionText(m) {
  if (m.kind === 'serve') return `Check out ${m.target} shoppers`;
  if (m.kind === 'sell') return `Sell ${m.target} ${SEC[m.id].items}`;
  if (m.kind === 'restock') return `Restock ${m.target} boxes yourself`;
  if (m.kind === 'build') return `Finish ${m.target} Service Station jobs`;
  return `Earn ${money$(m.target)}`;
}
const MISSION_ICON = { serve: '🛒', sell: '🏷️', restock: '📦', build: '🛠️', earn: '💰' };
const countUnlocked = ids => ids.filter(id => state.sec[id].unlocked).length;
const ACHIEVEMENTS = [
  { id: 'serve1', icon: '🛒', name: 'First Sale', desc: 'Check out your first shopper', goal: 1, value: () => state.served },
  { id: 'serve100', icon: '🛒', name: 'Regulars', desc: 'Check out 100 shoppers', goal: 100, value: () => state.served },
  { id: 'serve1000', icon: '🛒', name: 'Crowd Pleaser', desc: 'Check out 1,000 shoppers', goal: 1000, value: () => state.served },
  { id: 'serve5000', icon: '🏆', name: 'Retail Legend', desc: 'Check out 5,000 shoppers', goal: 5000, value: () => state.served },
  { id: 'restock250', icon: '📦', name: 'Stock Star', desc: 'Restock 250 boxes yourself', goal: 250, value: () => state.restocked },
  { id: 'build1', icon: '🛠️', name: 'Handy', desc: 'Finish a Service Station job', goal: 1, value: () => state.built },
  { id: 'build50', icon: '🖥️', name: 'Master Builder', desc: 'Finish 50 Service Station jobs', goal: 50, value: () => state.built },
  { id: 'store5', icon: '🏪', name: 'Full Store', desc: 'Unlock the Service Station', goal: 1, value: () => state.sec.svc.unlocked ? 1 : 0 },
  { id: 'expand', icon: '🧱', name: 'Growing Up', desc: 'Expand your store', goal: 1, value: () => state.expanded ? 1 : 0 },
  { id: 'store8', icon: '🏬', name: 'Megastore', desc: 'Unlock all 8 sections', goal: 8, value: () => countUnlocked(SECTIONS.map(x => x.id)) },
  { id: 'staff', icon: '👥', name: 'Dream Team', desc: 'Hire all 4 staff', goal: 4, value: () => Object.values(state.staff).filter(Boolean).length },
  { id: 'earn10k', icon: '💵', name: 'Ten Grand', desc: 'Earn $10K in total', goal: 1e4, value: () => state.lifetime },
  { id: 'earn100k', icon: '💰', name: 'Big Business', desc: 'Earn $100K in total', goal: 1e5, value: () => state.lifetime },
  { id: 'earn1m', icon: '🤑', name: 'Millionaire', desc: 'Earn $1M in total', goal: 1e6, value: () => state.lifetime },
  { id: 'earn10m', icon: '💎', name: 'Tycoon', desc: 'Earn $10M in total', goal: 1e7, value: () => state.lifetime },
  { id: 'franchise1', icon: '⭐', name: 'Franchise Owner', desc: 'Open a second store', goal: 1, value: () => state.franchises },
  { id: 'shelf25', icon: '🏷️', name: 'Shelf Master', desc: 'Get a section to Lv 25', goal: 25, value: () => Math.max(...SECTIONS.map(s => state.sec[s.id].level)) },
  { id: 'earn100m', icon: '🏦', name: 'Mogul', desc: 'Earn $100M in total', goal: 1e8, value: () => state.lifetime },
  { id: 'franchise3', icon: '🌟', name: 'Store Chain', desc: 'Open 3 new stores', goal: 3, value: () => state.franchises },
  { id: 'vip10', icon: '🤩', name: 'Red Carpet', desc: 'Give 10 VIPs everything on their list', goal: 10, value: () => state.vipPerfect },
];
// Store goals: cash rewards for finishing up a store; they reset with each Franchise and pay more in later stores
const allSecLv = n => SECTIONS.every(s => state.sec[s.id].unlocked && state.sec[s.id].level >= n);
const GOALS = [
  { id: 'lv10', icon: '📈', name: 'Every section open and at Lv 10', reward: 20000, goal: 8, value: () => SECTIONS.filter(s => state.sec[s.id].unlocked && state.sec[s.id].level >= 10).length },
  { id: 'serve1000', icon: '🛒', name: 'Check out 1,000 shoppers in this store', reward: 40000, goal: 1000, value: () => state.storeServed },
  { id: 'stockMax', icon: '🚚', name: 'Max out both Stockroom upgrades', reward: 50000, goal: 2 * MAX_STOCKROOM_LV, value: () => state.deliveryLv + state.truckLv },
  { id: 'build100', icon: '🛠️', name: 'Finish 100 Service jobs in this store', reward: 60000, goal: 100, value: () => state.storeBuilt },
  { id: 'staffMax', icon: '👥', name: 'Max out every staff upgrade', reward: 100000, goal: STAFF_UPGRADES.reduce((a, u) => a + u.max, 0), value: () => STAFF_UPGRADES.reduce((a, u) => a + staffLv(u.id), 0) },
  { id: 'lv20', icon: '🚀', name: 'Every section at Lv 20', reward: 150000, goal: 8, value: () => SECTIONS.filter(s => state.sec[s.id].unlocked && state.sec[s.id].level >= 20).length },
  { id: 'storeMax', icon: '🏆', name: 'Max out every Store upgrade', reward: 250000, goal: STORE_UPGRADES.reduce((a, u) => a + u.max, 0), value: () => STORE_UPGRADES.reduce((a, u) => a + storeLv(u.id), 0) },
];
const GOAL = Object.fromEntries(GOALS.map(x => [x.id, x]));
function goalReward(gl) { return gl.reward * (1 + state.franchises); }
function updateMissions() {
  if (!state.daily || state.daily.day !== todayKey()) makeDaily();
  for (const a of ACHIEVEMENTS) if (!state.achDone.includes(a.id) && a.value() >= a.goal) {
    state.achDone.push(a.id);
    toast(`🏆 Achievement: ${a.name}! Claim your ⭐ in Missions`);
  }
  for (const gl of GOALS) if (!state.goalsDone.includes(gl.id) && gl.value() >= gl.goal) {
    state.goalsDone.push(gl.id);
    toast(`🎯 Store goal done: claim ${money$(goalReward(gl))} in Missions`);
  }
}
function anyClaimable() {
  if (state.daily && state.daily.list.some(m => !m.claimed && m.progress >= m.target)) return true;
  if (state.goalsDone.some(id => !state.goalsClaimed.includes(id))) return true;
  return state.achDone.some(id => !state.achClaimed.includes(id));
}
function showMissions() {
  const msLeft = new Date(new Date().setHours(24, 0, 0, 0)) - Date.now();
  let html = `<div class="sheet-head"><h2>Missions</h2><button class="icon-btn small" data-act="close" aria-label="Close">✕</button></div>`;
  html += `<div class="group">Daily missions <span>New ones in ${fmtTime(msLeft / 1000)}</span></div>`;
  state.daily.list.forEach((m, i) => {
    const done = m.progress >= m.target;
    html += `<div class="item ${m.claimed ? 'done' : ''}"><div class="avatar" style="--c:#e6f7ff">${MISSION_ICON[m.kind]}</div>
      <div class="info"><div class="title">${missionText(m)}</div>
      <div class="meter"><i style="width:${Math.round(100 * m.progress / m.target)}%"></i></div>
      <div class="desc">${m.kind === 'earn' ? money$(m.progress) + ' / ' + money$(m.target) : m.progress + ' / ' + m.target} · reward ${money$(m.reward)}</div></div>
      ${m.claimed ? '<button class="btn owned" disabled>Done ✓</button>' : `<button class="btn ${done ? 'green' : 'disabled'}" data-act="claimDaily" data-id="${i}">Claim<small>${money$(m.reward)}</small></button>`}</div>`;
  });
  html += `<div class="group">Store goals <span>Cash rewards for this store</span></div>`;
  for (const gl of GOALS) {
    const done = state.goalsDone.includes(gl.id), claimed = state.goalsClaimed.includes(gl.id);
    const v = Math.min(gl.goal, gl.value()), r = goalReward(gl);
    html += `<div class="item ${claimed ? 'done' : ''}"><div class="avatar" style="--c:${done ? '#dff7e8' : '#ece8fb'}">${gl.icon}</div>
      <div class="info"><div class="title">${gl.name}</div>
      ${done ? '' : `<div class="meter"><i style="width:${Math.round(100 * v / gl.goal)}%"></i></div>`}
      <div class="desc">${done ? '' : `${v} / ${gl.goal} · `}reward ${money$(r)}</div></div>
      ${claimed ? '<button class="btn owned" disabled>Done ✓</button>' : `<button class="btn ${done ? 'green' : 'disabled'}" data-act="claimGoal" data-id="${gl.id}">Claim<small>${money$(r)}</small></button>`}</div>`;
  }
  html += `<div class="group">Achievements <span>Each one is worth a ⭐ Star</span></div>`;
  for (const a of ACHIEVEMENTS) {
    const done = state.achDone.includes(a.id), claimed = state.achClaimed.includes(a.id);
    const v = Math.min(a.goal, a.value());
    html += `<div class="item ${claimed ? 'done' : ''}"><div class="avatar" style="--c:${done ? '#fff1b8' : '#ece8fb'}">${a.icon}</div>
      <div class="info"><div class="title">${a.name}</div><div class="desc">${a.desc}${done ? '' : ` · ${a.goal >= 1e4 ? money$(v) + ' / ' + money$(a.goal) : v + ' / ' + a.goal}`}</div></div>
      ${claimed ? '<button class="btn owned" disabled>⭐ ✓</button>' : done ? `<button class="btn green" data-act="claimAch" data-id="${a.id}">Claim<small>+1 ⭐</small></button>` : ''}</div>`;
  }
  showModal(html, true);
}

// ---------- Rush events ----------
const EVENTS = [
  { id: 'gpu', icon: '🎮', name: 'GPU Launch Day!', desc: 'Everyone wants a graphics card', dur: 60, ok: () => state.sec.gpu.unlocked, spawn: 2, want: 'gpu' },
  { id: 'black', icon: '🛍️', name: 'Black Friday!', desc: 'Twice the shoppers, double prices', dur: 60, ok: () => unlockedParts().length >= 3, spawn: 2, priceMult: 2 },
  { id: 'build', icon: '🛠️', name: 'Build Season!', desc: 'Service Station jobs pay double', dur: 75, ok: () => state.sec.svc.unlocked, buildChance: 0.85, buildPay: 2 },
  { id: 'school', icon: '🎒', name: 'Back to School!', desc: 'Students rush in for accessories', dur: 45, ok: () => state.sec.case.unlocked, spawn: 2.5, want: 'acc' },
];
let rushEvent = null, eventLeft = 0, nextEventIn = 240;
let eventEarned = 0, pendingRush = null;   // what the rush made, offered to double when it ends
function updateEvents(dt) {
  if (rushEvent) {
    eventLeft -= dt;
    if (eventLeft <= 0) {
      if (eventEarned >= 1) pendingRush = { ev: rushEvent, amount: Math.round(eventEarned), at: time };
      else toast(`${rushEvent.icon} ${rushEvent.name.replace('!', '')} is over`);
      rushEvent = null; eventEarned = 0; nextEventIn = (150 + Math.random() * 120) / (1 + 0.25 * perkLv('rushHour'));
    }
    return;
  }
  if (!state.sec.mon.unlocked) return;   // rushes start once the store has a few sections
  nextEventIn -= dt;
  if (nextEventIn <= 0 && !currentVip()) {
    const opts = EVENTS.filter(e => e.ok());
    rushEvent = opts[Math.floor(Math.random() * opts.length)];
    eventLeft = rushEvent.dur * (1 + 0.2 * perkLv('rushHour')); eventEarned = 0;
    sfx.unlock(); confetti();
    toast(`${rushEvent.icon} ${rushEvent.name} ${rushEvent.desc}`);
  }
}
function eventPriceMult() { return (rushEvent && rushEvent.priceMult) || 1; }
function eventBuildChance() { return (rushEvent && rushEvent.buildChance) || 0.3; }
function eventBuildPay() { return (rushEvent && rushEvent.buildPay) || 1; }

// ---------- Player ----------
const input = { x: 0, y: 0 };
const PLAYER_R = 14;
function updatePlayer(dt) {
  const p = state.player;
  let ix = input.x, iy = input.y;
  if (keys.size) {
    ix = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
    iy = (keys.has('ArrowDown') || keys.has('s') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('w') ? 1 : 0);
    const m = Math.hypot(ix, iy) || 1; ix /= m; iy /= m;
  }
  p.moving = Math.hypot(ix, iy) > 0.1;
  if (p.moving) {
    p.face = ix < -0.1 ? -1 : ix > 0.1 ? 1 : p.face || 1;
    const sp = playerSpeed() * dt;
    moveAxis(p, ix * sp, 0);
    moveAxis(p, 0, iy * sp);
  }
  // Cash piles at the registers and the Service Station
  for (let l = 0; l < 2; l++) if (state.piles[l] >= 1 && (dist(p, PILE_SPOTS[l]) < 70 || dist(p, REG[l]) < REG_RADIUS + 10)) collectPile(PILE_SPOTS[l], state.piles[l], () => { state.piles[l] = 0; });
  if (state.benchPile >= 1 && dist(p, BENCH_PILE) < 70) collectPile(BENCH_PILE, state.benchPile, () => { state.benchPile = 0; });
  // Stockroom crates: pick up boxes
  pickTimer += dt; dropTimer += dt;
  let returning = null;
  for (const s of unlockedParts()) {
    if (!inRect(p, crateRect(s))) continue;
    if (!boxUsable(s.id) && state.carry.includes(s.id)) returning = s;
    if (pickTimer <= 0.13 / (1 + 0.15 * perkLv('quickHands'))) continue;
    if (!boxUsable(s.id)) {
      // shelf is full and no job needs one: after a short wait, boxes of this type go back into the crate
      const i = state.carry.lastIndexOf(s.id);
      if (i >= 0 && returnWait >= RETURN_DELAY) {
        state.carry.splice(i, 1); pickTimer = 0;
        if (state.crates[s.id] < crateMax()) {
          state.crates[s.id]++; sfx.drop();
          fx.push({ type: 'box', x: p.x, y: p.y - 60, tx: s.crate.x, ty: s.crate.y, t: 0, life: 0.22, color: s.color, carried: true });
        } else {
          // crate is full: the box goes back to the supplier for a small restocking fee
          const fee = Math.min(state.money, restockFee(s.id));
          state.money -= fee;
          beep(330, 0.08, 'triangle', 0.035);
          fx.push({ type: 'box', x: p.x, y: p.y - 60, tx: DOCK_X, ty: 4, t: 0, life: 0.45, color: s.color, carried: true });
          if (fee > 0) fx.push({ type: 'text', text: '-' + money$(fee), x: p.x + 18, y: p.y - 70, t: 0, life: 1.1, bad: true });
        }
      }
    } else if (state.carry.length < carryCap() && state.crates[s.id] > 0) {
      state.carry.push(s.id); state.crates[s.id]--; pickTimer = 0; sfx.pick();
    }
  }
  if (returning && returning === returnCrate) returnWait += dt;
  else { returnWait = 0; returnCrate = returning; }
  // Shelves: drop matching boxes
  for (const s of unlockedParts()) {
    const st = state.sec[s.id];
    const i = state.carry.lastIndexOf(s.id);
    if (i >= 0 && st.stock < shelfCap(s.id) && inRect(p, s.shelf, 34) && dropTimer > 0.1 / (1 + 0.15 * perkLv('quickHands'))) {
      state.carry.splice(i, 1); st.stock++; dropTimer = 0; track('restock', s.id, 1);
      shelfPlaced(s, { x: p.x, y: p.y - 60 }, true);
    }
  }
  // Unlock pads: money flows in while you stand on them
  for (const s of SECTIONS) {
    const st = state.sec[s.id];
    if (st.unlocked || !canUnlockNext(s.id)) continue;
    if (inRect(p, padRect(s.pad)) && state.money >= 1) {
      const amt = Math.min(state.money, s.unlock - st.paid, (state.admin.unlimited ? Infinity : Math.max(1, Math.round(Math.max(25, s.unlock / 1.6) * dt))));
      state.money -= amt; st.paid += amt;
      if (Math.random() < dt * 20) fx.push({ type: 'coin', x: p.x, y: p.y - 30, tx: s.pad.x, ty: s.pad.y, t: 0 });
      if (st.paid >= s.unlock) unlockSection(s.id);
    }
  }
  // Expansion pad
  if (!state.expanded && state.sec.svc.unlocked && inRect(p, padRect(EXPANSION.pad, 110, 60)) && state.money >= 1) {
    const amt = Math.min(state.money, EXPANSION.cost - state.expandPaid, (state.admin.unlimited ? Infinity : Math.max(1, Math.round(EXPANSION.cost / 1.6 * dt))));
    state.money -= amt; state.expandPaid += amt;
    if (Math.random() < dt * 20) fx.push({ type: 'coin', x: p.x, y: p.y - 30, tx: EXPANSION.pad.x, ty: EXPANSION.pad.y, t: 0 });
    if (state.expandPaid >= EXPANSION.cost) expandStore();
  }
  // Staff Break Room pad
  if (state.expanded && !breakLv() && inRect(p, padRect(BREAK_ROOM.pad)) && state.money >= 1) {
    const amt = Math.min(state.money, BREAK_ROOM.cost - state.breakPaid, (state.admin.unlimited ? Infinity : Math.max(1, Math.round(BREAK_ROOM.cost / 1.6 * dt))));
    state.money -= amt; state.breakPaid += amt;
    if (Math.random() < dt * 20) fx.push({ type: 'coin', x: p.x, y: p.y - 30, tx: BREAK_ROOM.pad.x, ty: BREAK_ROOM.pad.y, t: 0 });
    if (state.breakPaid >= BREAK_ROOM.cost) buildBreakRoom();
  }
  // Hire pads: money flows in while you stand on them. Both cashier pads share one spot, so after a hire
  // the next pad there waits until you step off (otherwise hiring Cass would roll straight into Cody).
  if (hireHold && !inRect(p, hireHold)) hireHold = null;
  for (const k in HIRE_PADS) {
    if (state.staff[k] || !staffAvailable(k)) continue;
    const pad = HIRE_PADS[k], cost = STAFF[k].cost;
    if (!hireHold && inRect(p, padRect(pad)) && state.money >= 1) {
      const amt = Math.min(state.money, cost - state.staffPaid[k], (state.admin.unlimited ? Infinity : Math.max(1, Math.round(Math.max(25, cost / 1.6) * dt))));
      state.money -= amt; state.staffPaid[k] += amt;
      if (Math.random() < dt * 20) fx.push({ type: 'coin', x: p.x, y: p.y - 30, tx: pad.x, ty: pad.y, t: 0 });
      if (state.staffPaid[k] >= cost) { hireStaff(k); hireHold = padRect(pad); }
    }
  }
}
let hireHold = null;   // the pad you just hired on
function collectPile(spot, amount, clear) {
  clear();
  bank(amount, spot.x, spot.y - 6, 'bills');
}
// Stand on the crate this long before boxes start going back (so you don't return them by accident)
const RETURN_DELAY = 1;
// Returning a box when its crate is full costs 10% of its shelf price (at least $1)
function restockFee(id) { return Math.max(1, Math.round(price(id) * 0.1)); }
let returnWait = 0, returnCrate = null;
// Is there anywhere to put a box of this type right now: shelf space, or a Service Station job that needs it?
function boxUsable(id) {
  if (state.sec[id].stock < shelfCap(id)) return true;
  const c = currentJobCustomer();
  return !!(c && c.job && missingParts(c.job).includes(id));
}
function hireStaff(k) {
  if (state.staff[k]) return;
  state.staff[k] = true;
  if (state.staffPaid[k] !== undefined) state.staffPaid[k] = STAFF[k].cost;
  sfx.unlock(); confetti();
  toast(`${STAFF[k].icon} ${STAFF[k].name} joined your team!`);
  save();
}
function moveAxis(p, dx, dy) {
  const nx = Math.max(16 + PLAYER_R, Math.min(worldW() - 16 - PLAYER_R, p.x + dx));
  const ny = Math.max(16 + PLAYER_R, Math.min(H - 30, p.y + dy));
  const probe = { x: nx, y: ny };
  if (obstacles().some(r => inRect(probe, r, PLAYER_R - 2))) return;
  p.x = nx; p.y = ny;
}
function expandStore() {
  state.expanded = true;
  state.expandPaid = EXPANSION.cost;
  rebuildGrid();
  sfx.unlock(); confetti();
  toast('🧱 The wall is down! A new wing is open to the right');
  save();
}
function buildBreakRoom() {
  state.breakRoom = 1; state.breakPaid = BREAK_ROOM.cost;
  for (const r of BREAK_WALLS) pushOut(state.player, r);
  for (const f of BREAK_FURNITURE) pushOut(state.player, f);
  const r = BREAK_ROOM.room;
  fx.push({ type: 'ring', r, t: 0, life: 0.8 });
  sfx.unlock(); confetti();
  toast('☕ Staff Break Room open! Staff work 5% faster');
  save();
}
function upgradeBreakRoom() {
  if (!breakLv() || breakLv() >= BREAK_ROOM.max || !spend(breakUpCost())) return;
  state.breakRoom++;
  for (const f of BREAK_FURNITURE) if (f.lv === breakLv()) pushOut(state.player, f);
  sfx.unlock(); confetti();
  toast(`☕ ${BREAK_ROOM.levels[breakLv() - 1]} added! Staff work ${Math.round((staffBoost() - 1) * 100)}% faster`);
}
// Nudge someone out of a piece of furniture (e.g. a shelf that just appeared)
function pushOut(p, r) {
  if (!r || !inRect(p, r, PLAYER_R)) return;
  const opts = [
    { x: r.x - PLAYER_R - 4, y: p.y }, { x: r.x + r.w + PLAYER_R + 4, y: p.y },
    { x: p.x, y: r.y - PLAYER_R - 4 }, { x: p.x, y: r.y + r.h + PLAYER_R + 4 },
  ].filter(o => o.x > 30 && o.x < worldW() - 30);
  const best = opts.sort((a, b) => dist(a, p) - dist(b, p))[0];
  p.x = best.x; p.y = best.y;
}
// Sections unlock in order
function canUnlockNext(id) {
  if (SEC[id].wing && !state.expanded) return false;
  const i = SECTIONS.findIndex(s => s.id === id);
  return SECTIONS.slice(0, i).every(s => state.sec[s.id].unlocked);
}
function unlockSection(id) {
  const st = state.sec[id];
  st.unlocked = true; st.paid = SEC[id].unlock;
  if (SEC[id].shelf) { st.stock = 3; state.crates[id] = crateMax(); }
  sfx.unlock(); confetti();
  toast(`${SEC[id].icon} ${SEC[id].name} unlocked!`);
  if (id === 'gpu') maybeAskReview();
  pushOut(state.player, SEC[id].shelf || SEC[id].bench);
  save();
}

// ---------- Delivery truck ----------
function crateMax() { return Math.round((24 + 8 * state.deliveryLv) * (1 + 0.25 * perkLv('biggerCrates'))); }
function truckInterval() { return Math.round(Math.max(15, 40 - 5 * state.truckLv) * (1 - 0.1 * perkLv('expressDelivery'))); }
function deliveryCost() { return Math.round(300 * Math.pow(2, state.deliveryLv)); }
function truckCost() { return Math.round(500 * Math.pow(2, state.truckLv)); }
const DOCK_X = 300, ROAD_Y = -48;
let truckTimer = 30;
// The truck parks with its rear door (TRUCK_DOOR units behind its centre) at the dock
const TRUCK_DOOR = 88;
const truck = { phase: 'away', x: -220, t: 0, drop: 0, puffs: [] };
function updateTruck(dt) {
  // exhaust puffs: steady while driving, the odd one while parked
  const moving = truck.phase === 'arriving' || truck.phase === 'leaving';
  if (truck.phase !== 'away' && Math.random() < (moving ? 18 : 3) * dt) truck.puffs.push({ x: truck.x - 84, y: ROAD_Y + 14, t: 0 });
  for (const p of truck.puffs) p.t += dt;
  truck.puffs = truck.puffs.filter(p => p.t < 0.9);
  if (truck.phase === 'away') {
    truckTimer -= dt;
    if (truckTimer <= 0) { truck.phase = 'arriving'; truck.x = -220; }
  } else if (truck.phase === 'arriving') {
    truck.x += 280 * dt;
    if (truck.x >= DOCK_X + TRUCK_DOOR) { truck.x = DOCK_X + TRUCK_DOOR; truck.phase = 'unloading'; truck.t = 0; beep(440, 0.15, 'square', 0.03); }
  } else if (truck.phase === 'unloading') {
    truck.t += dt; truck.drop += dt;
    const parts = unlockedParts();
    if (truck.drop > 0.12 && parts.length) {
      truck.drop = 0;
      const s = parts[Math.floor(Math.random() * parts.length)];
      fx.push({ type: 'box', x: DOCK_X, y: ROAD_Y - 4, tx: s.crate.x, ty: s.crate.y, t: 0, color: s.color });
    }
    if (truck.t >= 2.2) {
      for (const s of parts) state.crates[s.id] = crateMax();
      truck.phase = 'leaving';
      toast('🚚 Delivery! Stockroom crates are full');
    }
  } else if (truck.phase === 'leaving') {
    truck.x += 280 * dt;
    if (truck.x > worldW() + 220) { truck.phase = 'away'; truckTimer = truckInterval(); }
  }
}
function truckStatus() {
  if (truck.phase === 'away') return `🚚 Next delivery in ${Math.ceil(truckTimer)}s`;
  if (truck.phase === 'arriving') return '🚚 Delivery truck arriving…';
  if (truck.phase === 'unloading') return '🚚 Unloading…';
  return '🚚 Delivered!';
}

// ---------- Staff NPCs ----------
function ensureNpcs() {
  if (state.staff.cashier2 && !npcs.cashier2) npcs.cashier2 = { x: REG[0].x + 8, y: REG[0].y, path: [], speed: 0, shirt: '#118ab2', skin: '#8d5524', hair: '#2b1d0e', cap: '#ffc83d', face: 1 };
  if (state.staff.cashier && !npcs.cashier) npcs.cashier = { x: REG[1].x + 8, y: REG[1].y, path: [], speed: 0, shirt: '#2b2350', skin: '#e0ac69', hair: '#111', cap: '#ffc83d', face: 1 };
  if (state.staff.tech && !npcs.tech) npcs.tech = { x: SEC.svc.bench.x - 52, y: SEC.svc.bench.y + 30, path: [], speed: 0, shirt: '#ff6b9a', skin: '#c68642', hair: '#2b1d0e', cap: '#2b2350', face: 1 };
  if (state.staff.stocker && !npcs.stocker) npcs.stocker = { x: 300, y: 178, path: [], speed: 125, shirt: '#06d6a0', skin: '#f5d0a9', hair: '#b5542b', cap: '#2b2350', carry: [], job: 'idle', timer: 0, face: 1 };
}
function updateStocker(dt) {
  const n = npcs.stocker;
  if (!n) return;
  n.moving = false;
  n.speed = stockerSpeed();
  if (!walk(n, dt)) return;
  n.timer += dt;
  if (n.job === 'idle') {
    if (n.timer < 0.5) return;
    n.timer = 0;
    const need = unlockedParts()
      .filter(s => state.crates[s.id] > 0)
      .map(s => ({ s, ratio: state.sec[s.id].stock / shelfCap(s.id) }))
      .filter(o => o.ratio < 0.6)
      .sort((a, b) => a.ratio - b.ratio)[0];
    if (!need) { if (dist(n, { x: 300, y: 178 }) > 4) n.path = route(n, { x: 300, y: 178 }); return; }
    n.target = need.s.id; n.job = 'load';
    n.path = route(n, need.s.crate);
  } else if (n.job === 'load') {
    const st = state.sec[n.target];
    const want = Math.min(stockerCarry(), shelfCap(n.target) - st.stock);
    const crateEmpty = state.crates[n.target] <= 0;
    if (n.carry.length < want && !crateEmpty && n.timer > 0.3 * stockerHandTime()) { n.carry.push(n.target); state.crates[n.target]--; n.timer = 0; }
    if (crateEmpty && !n.carry.length) { n.job = 'idle'; n.timer = 0; return; }
    if (n.carry.length >= want || crateEmpty) {
      n.job = 'unload'; n.timer = 0;
      const sh = SEC[n.target].shelf, face = SEC[n.target].faces[0];
      const len = face === 'e' || face === 'w' ? sh.h : sh.w, spread = Math.min(80, len * 0.3);
      n.path = route(n, faceSpot(sh, face, 0.5 + (Math.random() * 2 - 1) * spread / len, 26));
    }
  } else if (n.job === 'unload') {
    const st = state.sec[n.target];
    if (n.timer > 0.25 * stockerHandTime()) {
      n.timer = 0;
      if (n.carry.length && st.stock < shelfCap(n.target)) { n.carry.pop(); st.stock++; shelfPlaced(SEC[n.target], { x: n.x, y: n.y - 60 }, false); }
      else { n.carry = []; n.job = 'idle'; }
    }
  }
}

// ---------- Main update ----------
function update(dt, movePlayer = true) {
  if (movePlayer) updatePlayer(dt);
  ensureNpcs();
  updateStocker(dt);
  updateTruck(dt);
  updateDoors(dt);
  updateEvents(dt);
  updateVip(dt);

  spawnTimer -= dt;
  const maxShoppers = Math.min((rushEvent ? 16 : 10) + storeLv('ads'), 2 + unlockedParts().length * 2 + (rushEvent ? 6 : 0) + storeLv('ads'));
  if (spawnTimer <= 0) {
    if (customers.length < maxShoppers) spawnCustomer();
    spawnTimer = Math.max(1.4, 4.5 - 0.7 * (unlockedParts().length - 1)) * (0.7 + Math.random() * 0.6) / ((rushEvent && rushEvent.spawn) || 1) / (1 + 0.1 * storeLv('ads'));
  }
  for (const c of customers) updateCustomer(c, dt);
  customers = customers.filter(c => !c.remove);
  updateRegister(dt);
  updateService(dt);

  for (const f of fx) f.t += dt;
  for (const f of fx) if (f.type === 'fly' && f.last && !f.done && f.t >= f.life) { f.done = true; bumpMoney(); }
  for (const f of fx) if (f.type === 'bill' && !f.done && f.t >= f.life) {
    f.done = true; playerBounceAt = time;
    fx.push({ type: 'tick', x: state.player.x + (f.side > 0 ? 14 : -14), y: state.player.y - 30, t: 0, life: 0.3 });
    if (f.first) { if (f.big) sfx.big(); else sfx.ching(); }
    if (f.last) { cashGlow(); if (f.big) { if (!reducedMotion) shake = 1; flash = 1; } }
  }
  fx = fx.filter(f => f.t < (f.life || (f.type === 'text' ? 1.2 : 0.6)));
  shake = Math.max(0, shake - dt * 3); flash = Math.max(0, flash - dt * 2.5);
}

// ---------- Rendering ----------
const canvas = document.getElementById('game');
let ctx = canvas.getContext('2d');
let DPR = 1, zoom = 1, cssW = 0, cssH = 0, cam = { x: 300, y: 600 };
function resize() {
  const r = canvas.getBoundingClientRect();
  cssW = r.width; cssH = r.height;
  DPR = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(cssW * DPR);
  canvas.height = Math.round(cssH * DPR);
  zoom = Math.min(cssW / VIEW_UNITS, cssH / 700);
  for (const k in emojiCache) delete emojiCache[k];
  warmEmoji();
}
window.addEventListener('resize', resize);

const emojiCache = {};
// Products are drawn as pictures of the real thing. Each product's emoji in SECTIONS is the
// marker that gets swapped for its picture, on the canvas and in menus and pop-ups.
const GPU_ICON = '🎮';
function artCanvas(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const r = (x, y, ww, hh, rad) => { g.beginPath(); g.moveTo(x + rad, y); g.arcTo(x + ww, y, x + ww, y + hh, rad); g.arcTo(x + ww, y + hh, x, y + hh, rad); g.arcTo(x, y + hh, x, y, rad); g.arcTo(x, y, x + ww, y, rad); g.closePath(); };
  paint(g, r);
  return c;
}
const gpuArt = artCanvas(160, 80, (g, r) => {
  // metal bracket
  r(4, 8, 14, 62, 3); g.fillStyle = '#c8ccd6'; g.fill(); g.strokeStyle = '#7d8394'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#7d8394'; for (let i = 0; i < 3; i++) { r(8, 16 + i * 14, 6, 8, 2); g.fill(); }
  // circuit board and gold connector pins
  r(16, 54, 136, 12, 3); g.fillStyle = '#1f6f4a'; g.fill();
  g.fillStyle = '#f2c14e'; for (let i = 0; i < 10; i++) g.fillRect(44 + i * 8, 65, 5, 9);
  // cooler shroud with an orange accent
  r(16, 8, 138, 50, 10); g.fillStyle = '#2b2d3a'; g.fill(); g.strokeStyle = '#14151d'; g.lineWidth = 2.5; g.stroke();
  r(24, 12, 122, 5, 2.5); g.fillStyle = '#ff9f43'; g.fill();
  for (const fx of [56, 114]) {
    g.beginPath(); g.arc(fx, 35, 18, 0, Math.PI * 2); g.fillStyle = '#14151d'; g.fill();
    g.fillStyle = '#6a7083';
    for (let k = 0; k < 7; k++) { const a = k * Math.PI * 2 / 7; g.beginPath(); g.ellipse(fx + Math.cos(a) * 9, 35 + Math.sin(a) * 9, 8, 3.2, a + 0.6, 0, Math.PI * 2); g.fill(); }
    g.beginPath(); g.arc(fx, 35, 5, 0, Math.PI * 2); g.fillStyle = '#ff9f43'; g.fill();
    g.beginPath(); g.arc(fx, 35, 18, 0, Math.PI * 2); g.strokeStyle = '#454a5a'; g.lineWidth = 2; g.stroke();
  }
});
// Gaming mouse, seen from above, with an RGB stripe
const mouseArt = artCanvas(110, 160, (g) => {
  g.beginPath(); g.moveTo(55, 6); g.bezierCurveTo(98, 6, 104, 60, 100, 100); g.bezierCurveTo(96, 142, 78, 156, 55, 156); g.bezierCurveTo(32, 156, 14, 142, 10, 100); g.bezierCurveTo(6, 60, 12, 6, 55, 6); g.closePath();
  const body = g.createLinearGradient(0, 0, 110, 0); body.addColorStop(0, '#3a3d4d'); body.addColorStop(0.5, '#2b2d3a'); body.addColorStop(1, '#1d1f29');
  g.fillStyle = body; g.fill(); g.strokeStyle = '#14151d'; g.lineWidth = 3; g.stroke();
  g.strokeStyle = '#14151d'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(55, 8); g.lineTo(55, 66); g.moveTo(14, 66); g.quadraticCurveTo(55, 76, 96, 66); g.stroke();   // buttons
  g.fillStyle = '#5a6075'; g.beginPath(); g.ellipse(55, 34, 6, 13, 0, 0, Math.PI * 2); g.fill();                                                                         // scroll wheel
  const rgb = g.createLinearGradient(20, 0, 90, 0); rgb.addColorStop(0, '#ff4fa3'); rgb.addColorStop(0.5, '#7fd4ff'); rgb.addColorStop(1, '#7ef0a8');
  g.strokeStyle = rgb; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(28, 128); g.quadraticCurveTo(55, 142, 82, 128); g.stroke();                          // RGB stripe
  g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.ellipse(36, 50, 9, 26, -0.15, 0, Math.PI * 2); g.fill();                                                        // shine
});
// PC tower with a glass side panel and RGB fans
const caseArt = artCanvas(120, 160, (g, r) => {
  r(6, 4, 108, 146, 8); g.fillStyle = '#23252f'; g.fill(); g.strokeStyle = '#0f1016'; g.lineWidth = 3; g.stroke();
  r(16, 14, 88, 126, 5); g.fillStyle = '#141620'; g.fill();
  const glass = g.createLinearGradient(16, 14, 104, 140); glass.addColorStop(0, 'rgba(140,190,255,.30)'); glass.addColorStop(1, 'rgba(90,60,200,.25)');
  r(16, 14, 88, 126, 5); g.fillStyle = glass; g.fill();
  const fan = (x, y, c) => { g.beginPath(); g.arc(x, y, 15, 0, Math.PI * 2); g.strokeStyle = c; g.lineWidth = 4; g.stroke(); g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fillStyle = '#2f3240'; g.fill(); g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fillStyle = c; g.fill(); };
  fan(38, 38, '#ff4fa3'); fan(38, 78, '#7fd4ff'); fan(80, 112, '#c3a6ff');
  r(58, 60, 40, 10, 2); g.fillStyle = '#3a3d4d'; g.fill(); r(58, 60, 40, 3, 1.5); g.fillStyle = '#ff9f43'; g.fill();     // graphics card inside
  r(62, 22, 30, 26, 3); g.fillStyle = '#3a3d4d'; g.fill();                                                                 // CPU cooler
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(26, 132); g.lineTo(94, 24); g.stroke();   // glass glare
  g.fillStyle = '#0f1016'; r(14, 150, 22, 8, 3); g.fill(); r(84, 150, 22, 8, 3); g.fill();                                  // feet
});
// Slim gaming monitor on a stand
const monitorArt = artCanvas(200, 150, (g, r) => {
  r(84, 100, 32, 30, 3); g.fillStyle = '#2b2d3a'; g.fill();                                          // neck
  r(54, 126, 92, 14, 7); g.fillStyle = '#23252f'; g.fill(); g.strokeStyle = '#0f1016'; g.lineWidth = 2; g.stroke();   // base
  r(6, 6, 188, 106, 8); g.fillStyle = '#1d1f29'; g.fill(); g.strokeStyle = '#0f1016'; g.lineWidth = 3; g.stroke();    // bezel
  const scr = g.createLinearGradient(12, 12, 188, 104); scr.addColorStop(0, '#3a86ff'); scr.addColorStop(0.55, '#8338ec'); scr.addColorStop(1, '#ff4fa3');
  r(13, 12, 174, 92, 4); g.fillStyle = scr; g.fill();
  g.fillStyle = 'rgba(255,255,255,.85)'; r(26, 72, 50, 6, 3); g.fill(); r(26, 84, 32, 6, 3); g.fill();                  // a bit of on-screen UI
  g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 6; g.beginPath(); g.moveTo(120, 14); g.lineTo(80, 102); g.stroke();   // glare
  g.fillStyle = '#7ef0a8'; g.beginPath(); g.arc(178, 108, 2.5, 0, Math.PI * 2); g.fill();                                // power light
});
// CPU: silver heat spreader on a green board with gold contacts
const cpuArt = artCanvas(150, 150, (g, r) => {
  r(8, 8, 134, 134, 8); g.fillStyle = '#1f6f4a'; g.fill(); g.strokeStyle = '#124a30'; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#f2c14e';
  for (let i = 0; i < 12; i++) { const p = 20 + i * 10; g.fillRect(p, 12, 4, 6); g.fillRect(p, 132, 4, 6); g.fillRect(12, p, 6, 4); g.fillRect(132, p, 6, 4); }
  const ihs = g.createLinearGradient(30, 30, 120, 120); ihs.addColorStop(0, '#f3f5f9'); ihs.addColorStop(0.5, '#c9ced8'); ihs.addColorStop(1, '#9aa1b0');
  r(30, 30, 90, 90, 6); g.fillStyle = ihs; g.fill(); g.strokeStyle = '#7d8394'; g.lineWidth = 2.5; g.stroke();
  g.fillStyle = 'rgba(80,88,104,.55)'; r(44, 58, 62, 6, 3); g.fill(); r(44, 72, 46, 6, 3); g.fill(); r(44, 86, 54, 5, 2.5); g.fill();   // etched markings
  g.fillStyle = '#f2c14e'; g.beginPath(); g.moveTo(14, 14); g.lineTo(30, 14); g.lineTo(14, 30); g.closePath(); g.fill();                  // corner marker
});
// 2.5-inch SSD with a coloured label
const ssdArt = artCanvas(200, 130, (g, r) => {
  r(6, 6, 188, 118, 10); g.fillStyle = '#2b2d3a'; g.fill(); g.strokeStyle = '#0f1016'; g.lineWidth = 3; g.stroke();
  const lab = g.createLinearGradient(20, 20, 180, 110); lab.addColorStop(0, '#e05fb0'); lab.addColorStop(1, '#8338ec');
  r(20, 20, 160, 90, 6); g.fillStyle = lab; g.fill();
  g.font = '700 38px Fredoka, ui-rounded, system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('SSD', 34, 54);
  g.fillStyle = 'rgba(255,255,255,.8)'; r(34, 80, 70, 7, 3.5); g.fill(); r(34, 92, 44, 6, 3); g.fill();
  g.fillStyle = '#c8ccd6'; r(150, 42, 22, 46, 3); g.fill();                                            // connector
  g.fillStyle = '#7d8394'; for (let i = 0; i < 5; i++) g.fillRect(155, 47 + i * 8, 12, 3);
  g.fillStyle = '#c8ccd6'; for (const [x, y] of [[14, 14], [186, 14], [14, 116], [186, 116]]) { g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill(); }   // screws
});
// Gaming chair: tall bucket seat with side bolsters, headrest pillow and a 5-star base
const chairArt = artCanvas(130, 175, (g, r) => {
  const dark = '#1d1f29', accent = '#e5484d';
  // base and wheels
  g.strokeStyle = '#3a3d4d'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath();
  for (const [x, y] of [[20, 160], [42, 168], [88, 168], [110, 160]]) { g.moveTo(65, 150); g.lineTo(x, y); }
  g.stroke();
  g.fillStyle = '#14151d'; for (const [x, y] of [[20, 162], [42, 170], [88, 170], [110, 162]]) { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); }
  r(60, 120, 10, 32, 3); g.fillStyle = '#7d8394'; g.fill();                                            // gas lift
  // armrests
  r(8, 92, 18, 10, 4); g.fillStyle = '#2b2d3a'; g.fill(); r(14, 100, 6, 22, 2); g.fill();
  r(104, 92, 18, 10, 4); g.fill(); r(110, 100, 6, 22, 2); g.fill();
  // backrest with bolsters
  g.beginPath(); g.moveTo(30, 18); g.quadraticCurveTo(65, 2, 100, 18); g.lineTo(104, 96); g.lineTo(26, 96); g.closePath();
  g.fillStyle = dark; g.fill(); g.strokeStyle = '#0f1016'; g.lineWidth = 3; g.stroke();
  g.fillStyle = accent; g.beginPath(); g.moveTo(30, 18); g.lineTo(42, 14); g.lineTo(40, 96); g.lineTo(26, 96); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(100, 18); g.lineTo(88, 14); g.lineTo(90, 96); g.lineTo(104, 96); g.closePath(); g.fill();
  r(46, 22, 38, 14, 6); g.fillStyle = accent; g.fill();                                                  // headrest pillow
  r(52, 46, 26, 34, 5); g.fillStyle = '#2b2d3a'; g.fill();                                               // lumbar stitching panel
  // seat
  r(22, 94, 86, 28, 10); g.fillStyle = '#2b2d3a'; g.fill(); g.strokeStyle = '#0f1016'; g.lineWidth = 3; g.stroke();
  r(30, 98, 70, 8, 4); g.fillStyle = accent; g.fill();
});
// marker → { art, width as a multiple of the drawn size }
const PRODUCT_ART = {
  '🎮': { art: gpuArt, wm: 1.55, name: 'graphics card' },
  '🖱️': { art: mouseArt, wm: 0.8, name: 'gaming mouse' },
  '🗄️': { art: caseArt, wm: 0.95, name: 'PC case' },
  '🖥️': { art: monitorArt, wm: 1.35, name: 'monitor' },
  '🧠': { art: cpuArt, wm: 1.05, name: 'CPU' },
  '💾': { art: ssdArt, wm: 1.35, name: 'SSD' },
  '🪑': { art: chairArt, wm: 0.95, name: 'gaming chair' },
};
const ART_PAD = 14;
for (const k in PRODUCT_ART) {
  const a = PRODUCT_ART[k];
  // the same picture with a soft drop shadow baked in (used on shelves)
  a.shadow = (() => {
    const c = document.createElement('canvas');
    c.width = a.art.width + ART_PAD * 2; c.height = a.art.height + ART_PAD * 2;
    const g = c.getContext('2d');
    g.shadowColor = 'rgba(20,10,50,.6)'; g.shadowBlur = 7; g.shadowOffsetX = 6; g.shadowOffsetY = 11;
    g.drawImage(a.art, ART_PAD, ART_PAD);
    return c;
  })();
  a.img = `<img class="prod-icon" src="${a.art.toDataURL()}" alt="${a.name}">`;
}
function withProductArt(html) {
  for (const k in PRODUCT_ART) html = html.split(k).join(PRODUCT_ART[k].img);
  return html;
}
function escapeHtml(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
// shadow = true adds a soft drop shadow (used for products on shelves)
function drawEmoji(ch, x, y, size, shadow = false) {
  const pa = PRODUCT_ART[ch];
  if (pa) {
    const w = size * pa.wm, h = w * pa.art.height / pa.art.width;
    if (!shadow) { ctx.drawImage(pa.art, x - w / 2, y - h / 2, w, h); return; }
    const k = w / pa.art.width;
    ctx.drawImage(pa.shadow, x - w / 2 - ART_PAD * k, y - h / 2 - ART_PAD * k, pa.shadow.width * k, pa.shadow.height * k);
    return;
  }
  const box = shadow ? 1.7 : 1.4;
  const c = emojiSprite(ch, size, shadow);
  ctx.drawImage(c, x - size * box / 2, y - size * box / 2, size * box, size * box);
}
function emojiSprite(ch, size, shadow) {
  const px = Math.max(4, Math.round(size * zoom * DPR));
  const key = ch + px + (shadow ? 's' : '');
  const box = shadow ? 1.7 : 1.4;
  let c = emojiCache[key];
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = Math.ceil(px * box);
    const g = c.getContext('2d');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${px}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    if (shadow) { g.shadowColor = 'rgba(20,10,50,.6)'; g.shadowBlur = px * 0.12; g.shadowOffsetX = px * 0.1; g.shadowOffsetY = px * 0.17; }
    g.fillText(ch, c.width / 2, c.height / 2 + px * 0.06);
    emojiCache[key] = c;
  }
  return c;
}
// Pre-draw the emoji that show up during play (thought bubbles, pads, signs, coins), so the first
// time each appears doesn't cost a frame. Run at load and after a resize, which clears the cache.
function warmEmoji() {
  const icons = [...SECTIONS.map(s => s.icon), ...Object.values(STAFF).map(s => s.icon), ...Object.values(JOBS).map(j => j.icon)];
  const sets = [
    [16, ['😄', '😠', '💳', '🛠️', '🖥️', ...icons]], [18, ['🧱', '☕', '🧰', '🔧', ...icons]], [13, icons], [24, ['🔒', ...icons]],
    [14, ['🛍️', '🪙', '☕']], [13, ['🎥', '📱']], [18, ['🎩']], [12, ['✨', '🍕']], [11, ['🥤']], [22, ['🧰']],
  ];
  for (const [size, list] of sets) for (const ch of list) if (!PRODUCT_ART[ch]) emojiSprite(ch, size, false);
}
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(str, x, y, size, color, weight = 700, align = 'center') {
  ctx.font = `${weight} ${size}px Fredoka, ui-rounded, system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function outlinedText(str, x, y, size, color, stroke = '#2b2350') {
  ctx.font = `700 ${size}px Fredoka, ui-rounded, system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = size / 4; ctx.strokeStyle = stroke; ctx.lineJoin = 'round';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}

let time = 0;
function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#1d1147';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Camera follows the player, clamped to the store
  const vw = cssW / zoom, vh = cssH / zoom;
  const WW = worldW();
  const tx = vw >= WW ? WW / 2 : Math.max(vw / 2, Math.min(WW - vw / 2, state.player.x));
  // The view always reaches up to the road, which shows through the see-through top bar
  const top = ROAD_Y - 52, bottom = H + 170;   // room below the store so you stay clear of the money bar and hint
  const ty = vh >= bottom - top ? (top + bottom) / 2 : Math.max(top + vh / 2, Math.min(bottom - vh / 2, state.player.y));
  cam.x += (tx - cam.x) * 0.15; cam.y += (ty - cam.y) * 0.15;
  const shx = shake > 0 ? (Math.random() - 0.5) * shake * 10 : 0, shy = shake > 0 ? (Math.random() - 0.5) * shake * 10 : 0;
  ctx.setTransform(zoom * DPR, 0, 0, zoom * DPR, (cssW / 2 - cam.x * zoom + shx) * DPR, (cssH / 2 - cam.y * zoom + shy) * DPR);

  drawRoad();
  drawFloor();
  drawTruck();
  drawStockroom();
  drawWalls();
  drawCheckout();
  for (const s of PARTS) drawShelf(s);
  drawService();
  drawUnlockPads();
  drawExpansionPad();
  drawBreakPad();
  drawHirePads();
  drawBreakRoom();
  drawDecor();
  drawBreakFurniture();

  // Characters, sorted by depth
  const people = [...customers.map(c => ({ o: c, kind: 'cust' })), { o: state.player, kind: 'player' }];
  for (const k in npcs) people.push({ o: npcs[k], kind: 'staff' });
  for (const b of BREAK_LOUNGERS) if (breakLv() >= b.lv) people.push({ o: b, kind: 'staff' });
  people.sort((a, b) => a.o.y - b.o.y);
  for (const p of people) {
    // the player bounces a little as each collected bill lands
    const a = p.kind === 'player' ? time - playerBounceAt : 1;
    if (a >= 0 && a < 0.18) {
      const sq = Math.sin(a / 0.18 * Math.PI) * 0.12, o = p.o;
      ctx.save(); ctx.translate(o.x, o.y); ctx.scale(1 + sq, 1 - sq); ctx.translate(-o.x, -o.y);
      drawPerson(o, p.kind); ctx.restore();
    } else drawPerson(p.o, p.kind);
  }
  for (const c of customers) drawBubble(c);

  drawFx();
  drawReturnTimer();
  drawObjective();
  drawVignette();
  if (flash > 0) { ctx.fillStyle = `rgba(255,214,90,${flash * 0.3})`; ctx.fillRect(0, 0, canvas.width, canvas.height); }
}

// A soft drop shadow under furniture (light comes from the top left)
function softShadow(r, radius = 10) {
  for (let i = 0; i < 4; i++) {
    rr(r.x + 3 - i * 2, r.y + 7 - i, r.w + i * 4, r.h + i * 2 + 2, radius + i * 2);
    ctx.fillStyle = 'rgba(20,10,50,.055)'; ctx.fill();
  }
}
const LIGHTS = [{ x: 150, y: 330 }, { x: 450, y: 330 }, { x: 300, y: 560 }, { x: 150, y: 800 }, { x: 450, y: 800 }, { x: 760, y: 330 }, { x: 760, y: 640 }, { x: 900, y: 860 }];
// The floor, wall trim and light pools only change when the store does (theme, name, expansion,
// zoom), so they're drawn once into an image and reused every frame. Furniture shadows are drawn
// live in drawFloor, so unlocks don't rebuild it.
let floorCache = null, floorKey = '';
function buildFloor() {
  const sc = Math.min(2, Math.max(0.5, zoom * DPR));
  const c = document.createElement('canvas');
  c.width = Math.ceil(W_FULL * sc); c.height = Math.ceil(H * sc);
  const main = ctx;
  ctx = c.getContext('2d');
  ctx.scale(sc, sc);
  const T = theme();
  // walls with a light top edge
  rr(0, 0, W_FULL, H, 18); ctx.fillStyle = T.wall; ctx.fill();
  rr(4, 4, W_FULL - 8, H - 8, 15); ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 3; ctx.stroke();
  drawWallFace(T);
  ctx.save();
  rr(16, 16, W_FULL - 32, H - 32, 10); ctx.clip();
  drawFloorSurface(T);
  // warm pools of light under the ceiling lights
  const dark = T.floor === 'showroom';
  for (const l of LIGHTS) {
    const g = ctx.createRadialGradient(l.x, l.y, 10, l.x, l.y, 190);
    g.addColorStop(0, dark ? 'rgba(255,248,225,.16)' : 'rgba(255,248,225,.45)'); g.addColorStop(1, 'rgba(255,248,225,0)');
    ctx.fillStyle = g; ctx.fillRect(l.x - 190, l.y - 190, 380, 380);
  }
  // shading where the floor meets the walls
  const edge = (x0, y0, x1, y1, w, h) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(43,35,80,.16)'); g.addColorStop(1, 'rgba(43,35,80,0)');
    ctx.fillStyle = g; ctx.fillRect(Math.min(x0, x1), Math.min(y0, y1), w, h);
  };
  edge(0, 16, 0, 48, W_FULL, 32);
  edge(0, H - 16, 0, H - 48, W_FULL, 32);
  edge(16, 0, 48, 0, 32, H);
  edge(W_FULL - 16, 0, W_FULL - 48, 0, 32, H);
  // wooden plank floor in the checkout area (the Small Store has none)
  const LY = curLayout();
  if (T.planks !== null) drawPlanks(...LY.planks, T.planks);
  // store-logo rug in the open floor
  drawStoreRug(...LY.rug);
  ctx.restore();
  // crisp baseboard line
  rr(16, 16, W_FULL - 32, H - 32, 10); ctx.strokeStyle = 'rgba(20,10,50,.22)'; ctx.lineWidth = 2; ctx.stroke();
  if (T.trim) wallTrim(() => rr(12, 12, W_FULL - 24, H - 24, 12), T);
  // doors and the entrance mat
  ctx.fillStyle = '#8fd3ff';
  ctx.fillRect(ENTRANCE.x, H - 18, ENTRANCE.w, 18);
  ctx.fillRect(EXIT.x, H - 18, EXIT.w, 18);
  text('ENTRANCE', ENTRANCE.x + ENTRANCE.w / 2, H - 9, 11, '#1d4e74');
  text('EXIT', EXIT.x + EXIT.w / 2, H - 9, 11, '#1d4e74');
  // welcome mat
  rr(ENTRANCE.x + 12, H - 68, ENTRANCE.w - 24, 46, 9); ctx.fillStyle = '#3b2a7a'; ctx.fill();
  rr(ENTRANCE.x + 18, H - 62, ENTRANCE.w - 36, 34, 6); ctx.fillStyle = '#5b3fc0'; ctx.fill();
  text('WELCOME', ENTRANCE.x + ENTRANCE.w / 2, H - 45, 13, '#ffc83d');
  ctx = main;
  floorCache = c;
}
// The store-name rug: navy weave, gold diamond border, fringe on the ends and a monitor badge
function drawStoreRug(x, y) {
  const W = 184, H2 = 68;
  ctx.strokeStyle = '#e9dcc0'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath();
  for (let k = y + 5; k < y + H2 - 3; k += 4) { ctx.moveTo(x + 1, k); ctx.lineTo(x - 7, k + 0.8); ctx.moveTo(x + W - 1, k); ctx.lineTo(x + W + 7, k + 0.8); }
  ctx.stroke(); ctx.lineCap = 'butt';
  rr(x, y + 3, W, H2, 4); ctx.fillStyle = 'rgba(20,10,50,.18)'; ctx.fill();
  rr(x, y, W, H2, 4); ctx.fillStyle = '#1f2f5c'; ctx.fill();
  // woven texture
  ctx.save(); rr(x, y, W, H2, 4); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,.045)'; for (let k = y + 1; k < y + H2; k += 3) ctx.fillRect(x, k, W, 1);
  ctx.fillStyle = 'rgba(0,0,0,.08)'; for (let k = x + 2; k < x + W; k += 6) ctx.fillRect(k, y, 1, H2);
  const rnd = seeded(3); ctx.fillStyle = 'rgba(255,255,255,.06)';
  for (let i = 0; i < 220; i++) ctx.fillRect(x + rnd() * W, y + rnd() * H2, 1.5, 1.5);
  ctx.restore();
  // gold border band with little diamonds
  rr(x + 5, y + 5, W - 10, H2 - 10, 3); ctx.strokeStyle = '#d9a93a'; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = '#1f2f5c';
  const dia = (cx, cy) => { ctx.beginPath(); ctx.moveTo(cx, cy - 1.8); ctx.lineTo(cx + 1.8, cy); ctx.lineTo(cx, cy + 1.8); ctx.lineTo(cx - 1.8, cy); ctx.fill(); };
  for (let k = x + 12; k < x + W - 8; k += 8) { dia(k, y + 5); dia(k, y + H2 - 5); }
  for (let k = y + 13; k < y + H2 - 8; k += 8) { dia(x + 5, k); dia(x + W - 5, k); }
  rr(x + 11, y + 11, W - 22, H2 - 22, 2); ctx.strokeStyle = 'rgba(217,169,58,.5)'; ctx.lineWidth = 1; ctx.stroke();
  // monitor badge
  ctx.beginPath(); ctx.arc(x + 36, y + H2 / 2, 15, 0, Math.PI * 2); ctx.fillStyle = '#d9a93a'; ctx.fill();
  rr(x + 27, y + 26, 18, 12, 2); ctx.fillStyle = '#1f2f5c'; ctx.fill();
  rr(x + 29, y + 28, 14, 8, 1); ctx.fillStyle = '#3ee8ff'; ctx.fill();
  ctx.fillStyle = '#1f2f5c'; ctx.fillRect(x + 34.5, y + 38, 3, 3); ctx.fillRect(x + 31, y + 41, 10, 2);
  // the name shrinks to fit between the badge and the border
  const nm = state.storeName.toUpperCase().slice(0, 14);
  ctx.font = '700 14px Fredoka, ui-rounded, system-ui, sans-serif';
  const size = Math.max(8, Math.min(14, 14 * 110 / Math.max(1, ctx.measureText(nm).width)));
  text(nm, x + 112, y + H2 / 2 + 1, size, '#f4ead2');
}
// The outer wall: cinder blocks, bricks, or a smooth painted wall
function drawWallFace(T) {
  ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.lineWidth = 1; ctx.beginPath();
  if (T.walls === 'block') {
    for (let y = 20, row = 0; y < H - 8; y += 14, row++) {
      ctx.moveTo(2, y); ctx.lineTo(15, y); ctx.moveTo(W_FULL - 15, y); ctx.lineTo(W_FULL - 2, y);
      const bx = row % 2 ? 4 : 11; ctx.moveTo(bx, y); ctx.lineTo(bx, y + 14); ctx.moveTo(W_FULL - bx, y); ctx.lineTo(W_FULL - bx, y + 14);
    }
    for (let x = 20, col = 0; x < W_FULL - 8; x += 22, col++) {
      ctx.moveTo(x, 2); ctx.lineTo(x, 15); ctx.moveTo(x, H - 15); ctx.lineTo(x, H - 2);
    }
  } else if (T.walls === 'brick') {
    for (let y = 20, row = 0; y < H - 8; y += 8, row++) {
      ctx.moveTo(2, y); ctx.lineTo(15, y); ctx.moveTo(W_FULL - 15, y); ctx.lineTo(W_FULL - 2, y);
      const bx = row % 2 ? 6 : 11; ctx.moveTo(bx, y); ctx.lineTo(bx, y + 8); ctx.moveTo(W_FULL - bx, y); ctx.lineTo(W_FULL - bx, y + 8);
    }
  }
  ctx.stroke();
}
// A trim line along a wall: gold-ish paint, or a glowing neon strip in the Flagship
function wallTrim(path, T) {
  if (T.walls === 'neon') {
    for (const [w, a] of [[7, 0.18], [4, 0.35]]) { path(); ctx.globalAlpha = a; ctx.strokeStyle = T.trim; ctx.lineWidth = w; ctx.stroke(); }
    ctx.globalAlpha = 1; path(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke();
  } else { path(); ctx.strokeStyle = T.trim; ctx.lineWidth = 2; ctx.stroke(); }
}
// A little seeded random number, so the floor looks the same every time it's drawn
function seeded(seed) { let h = seed & 0x7fffffff; return () => (h = (h * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; }
// The shop floor for each store tier
function drawFloorSurface(T) {
  if (T.floor === 'concrete') {
    ctx.fillStyle = T.a; ctx.fillRect(16, 16, W_FULL, H);
    const rnd = seeded(7);
    // patchy colour and oil stains
    for (let k = 0; k < 70; k++) {
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.12)' : 'rgba(70,60,50,.05)';
      ctx.beginPath(); ctx.ellipse(16 + rnd() * W_FULL, 16 + rnd() * H, 20 + rnd() * 50, 12 + rnd() * 30, rnd() * 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(60,55,50,.07)';
    for (let k = 0; k < 12; k++) { ctx.beginPath(); ctx.ellipse(16 + rnd() * W_FULL, 180 + rnd() * (H - 200), 8 + rnd() * 14, 5 + rnd() * 9, rnd() * 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(43,35,80,.05)';
    for (let k = 0; k < 900; k++) ctx.fillRect(16 + rnd() * W_FULL, 16 + rnd() * H, 1.5, 1.5);
    // saw-cut slab joints and a few hairline cracks
    ctx.strokeStyle = 'rgba(60,55,50,.18)'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let x = 16; x <= W_FULL; x += 160) { ctx.moveTo(x, 16); ctx.lineTo(x, H); }
    for (let y = 16; y <= H; y += 160) { ctx.moveTo(16, y); ctx.lineTo(W_FULL, y); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(60,55,50,.14)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let k = 0; k < 9; k++) {
      let x = 16 + rnd() * W_FULL, y = 180 + rnd() * (H - 200); ctx.moveTo(x, y);
      for (let j = 0; j < 4; j++) { x += (rnd() - 0.3) * 26; y += (rnd() - 0.5) * 26; ctx.lineTo(x, y); }
    }
    ctx.stroke();
    return;
  }
  if (T.floor === 'vinyl') {
    // small vinyl checker tiles with a few scuffs
    for (let y = 16; y < H; y += 30) for (let x = 16; x < W_FULL; x += 30) { ctx.fillStyle = ((x + y) / 30) % 2 === 0 ? T.a : T.b; ctx.fillRect(x, y, 30, 30); }
    const rnd = seeded(5);
    ctx.strokeStyle = 'rgba(60,60,70,.10)'; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let k = 0; k < 60; k++) { const x = 16 + rnd() * W_FULL, y = 16 + rnd() * H; ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 6, y - 4, x + 10 + rnd() * 14, y + (rnd() - 0.5) * 6); }
    ctx.stroke();
    return;
  }
  const size = T.floor === 'tile' ? 40 : 80;
  const rnd = seeded(11);
  for (let y = 16; y < H; y += size) for (let x = 16; x < W_FULL; x += size) {
    ctx.fillStyle = T.floor === 'marble' ? (rnd() < 0.5 ? T.a : T.b) : (((x + y) / size) % 2 === 0 ? T.a : T.b);
    ctx.fillRect(x, y, size, size);
    if (T.floor === 'tile') {
      let h = (x * 73856093) ^ (y * 19349663);
      ctx.fillStyle = 'rgba(43,35,80,.05)';
      for (let k = 0; k < 3; k++) { h = (h * 1103515245 + 12345) & 0x7fffffff; ctx.fillRect(x + (h % 36) + 2, y + ((h >> 8) % 36) + 2, 2, 2); }
    }
  }
  if (T.floor === 'marble') {
    // soft grey veins running across the stone
    ctx.lineCap = 'round';
    for (let k = 0; k < 46; k++) {
      let x = 16 + rnd() * W_FULL, y = 16 + rnd() * H;
      ctx.strokeStyle = `rgba(120,125,145,${0.10 + rnd() * 0.12})`; ctx.lineWidth = 0.8 + rnd() * 1.4;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let j = 0; j < 3; j++) { const nx = x + 20 + rnd() * 50, ny = y + (rnd() - 0.5) * 50; ctx.quadraticCurveTo((x + nx) / 2 + (rnd() - 0.5) * 30, (y + ny) / 2 + (rnd() - 0.5) * 30, nx, ny); x = nx; y = ny; }
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  // grout lines
  const dark = T.floor === 'showroom';
  ctx.strokeStyle = dark ? 'rgba(0,0,0,.35)' : T.floor === 'tile' ? 'rgba(43,35,80,.07)' : 'rgba(43,35,80,.10)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 16; x <= W_FULL; x += size) { ctx.moveTo(x, 16); ctx.lineTo(x, H); }
  for (let y = 16; y <= H; y += size) { ctx.moveTo(16, y); ctx.lineTo(W_FULL, y); }
  ctx.stroke();
  if (dark) {
    ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.beginPath();
    for (let x = 17; x <= W_FULL; x += size) { ctx.moveTo(x, 16); ctx.lineTo(x, H); }
    ctx.stroke();
  }
  // polished floors: diagonal shine streaks
  if (T.floor !== 'tile') {
    ctx.fillStyle = dark ? 'rgba(255,255,255,.045)' : 'rgba(255,255,255,.35)';
    for (let k = 0; k < 9; k++) {
      const x = 40 + k * 120 + rnd() * 40, w = 18 + rnd() * 26;
      ctx.beginPath(); ctx.moveTo(x, 16); ctx.lineTo(x + w, 16); ctx.lineTo(x + w - 260, H); ctx.lineTo(x - 260, H); ctx.fill();
    }
  }
}
function drawFloor() {
  const key = [state.storeName, theme().name, theme().trim, state.expanded, Math.round(zoom * DPR * 100)].join(',');
  if (key !== floorKey || !floorCache) { buildFloor(); floorKey = key; }
  ctx.drawImage(floorCache, 0, 0, W_FULL, H);
  // shadows under the furniture that's in the store, drawn live (they're cheap) so an unlock
  // doesn't rebuild the whole floor image
  ctx.save();
  rr(16, 16, W_FULL - 32, H - 32, 10); ctx.clip();
  for (const r of COUNTERS) softShadow(r, 9);
  for (const s of PARTS) if (state.sec[s.id].unlocked) softShadow(s.shelf);
  if (state.sec.svc.unlocked) softShadow(SEC.svc.bench);
  ctx.restore();
}
// A gentle darkening around the screen edges
let vignette = null, vignetteKey = '';
function drawVignette() {
  const key = canvas.width + 'x' + canvas.height;
  if (key !== vignetteKey) {
    const w = canvas.width, h = canvas.height;
    vignette = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    vignette.addColorStop(0, 'rgba(20,8,60,0)'); vignette.addColorStop(1, 'rgba(20,8,60,.32)');
    vignetteKey = key;
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = vignette; ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawRoad() {
  ctx.fillStyle = '#4b4566'; ctx.fillRect(-200, -100, W_FULL + 400, 100);
  ctx.strokeStyle = '#f4d35e'; ctx.lineWidth = 3; ctx.setLineDash([18, 14]);
  ctx.beginPath(); ctx.moveTo(-200, -50); ctx.lineTo(W_FULL + 200, -50); ctx.stroke(); ctx.setLineDash([]);
}
// The delivery truck: a purple box truck in the store's livery (GPU logo, neon stripe) with a yellow cab.
// Wheels spin as it drives, the brake lights come on as it parks, and the back door rolls up to unload.
function drawTruck() {
  if (truck.phase === 'away') return;
  const moving = truck.phase === 'arriving' || truck.phase === 'leaving';
  const x = truck.x, y = ROAD_Y + (moving && !reducedMotion ? Math.sin(time * 30) * 0.8 : 0), rot = truck.x / 9;
  // shadow and exhaust
  ctx.fillStyle = 'rgba(15,8,40,.35)'; ctx.beginPath(); ctx.ellipse(x - 10, ROAD_Y + 28, 92, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d8d3ea';
  for (const p of truck.puffs) { const k = p.t / 0.9; ctx.globalAlpha = 0.55 * (1 - k); ctx.beginPath(); ctx.arc(p.x - k * 22, p.y - k * 10, 3 + k * 6, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
  // box body
  const gr = ctx.createLinearGradient(0, y - 38, 0, y + 18); gr.addColorStop(0, '#7b4bf0'); gr.addColorStop(1, '#4a22b0');
  rr(x - 86, y - 38, 118, 56, 7); ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = '#2d1470'; ctx.lineWidth = 2; ctx.stroke();
  rr(x - 82, y - 35, 110, 6, 3); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fill();
  // neon stripe
  ctx.fillStyle = 'rgba(127,212,255,.35)'; ctx.fillRect(x - 84, y + 6, 114, 7);
  ctx.fillStyle = '#7fd4ff'; ctx.fillRect(x - 84, y + 8, 114, 3);
  // logo: a little graphics card and the name
  rr(x - 66, y - 22, 26, 15, 3); ctx.fillStyle = '#1b1040'; ctx.fill();
  for (const fx2 of [x - 59, x - 47]) {
    ctx.beginPath(); ctx.arc(fx2, y - 14.5, 5, 0, Math.PI * 2); ctx.fillStyle = '#7fd4ff'; ctx.fill();
    ctx.beginPath(); ctx.arc(fx2, y - 14.5, 1.6, 0, Math.PI * 2); ctx.fillStyle = '#1b1040'; ctx.fill();
  }
  text('PC PARTS', x - 4, y - 16, 13, '#fff');
  text('TYCOON SUPPLY', x - 4, y - 3, 7.5, '#ffd76a', 600);
  // roll-up rear door
  const open = truck.phase === 'unloading' ? Math.max(0, Math.min(1, truck.t * 3, (2.2 - truck.t) * 3)) : 0;
  rr(x - 92, y - 34, 9, 48, 3); ctx.fillStyle = '#20124f'; ctx.fill();
  ctx.fillStyle = '#c9c3e3';
  for (let k = 0; k < 48 * (1 - open) - 1; k += 4) ctx.fillRect(x - 92, y - 34 + k, 9, 3);
  // brake lights
  const brake = truck.phase === 'unloading' || (truck.phase === 'arriving' && truck.x > DOCK_X + TRUCK_DOOR - 80);
  ctx.fillStyle = brake ? '#ff3b4a' : '#8a2a3a'; ctx.fillRect(x - 93, y + 12, 5, 6);
  if (brake) { ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(x - 92, y + 15, 9, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
  // cab
  ctx.beginPath(); ctx.moveTo(x + 34, y + 18); ctx.lineTo(x + 34, y - 22); ctx.lineTo(x + 56, y - 22);
  ctx.quadraticCurveTo(x + 74, y - 20, x + 76, y - 2); ctx.lineTo(x + 78, y + 18); ctx.closePath();
  ctx.fillStyle = '#ffc83d'; ctx.fill(); ctx.strokeStyle = '#b27d00'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 52, y - 18); ctx.lineTo(x + 58, y - 18); ctx.quadraticCurveTo(x + 70, y - 16, x + 72, y - 3); ctx.lineTo(x + 52, y - 3); ctx.closePath();
  ctx.fillStyle = '#bfe9ff'; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x + 55, y - 15, 3, 9);
  ctx.fillStyle = '#2b2350'; ctx.fillRect(x + 44, y - 16, 3, 10);
  rr(x + 72, y + 12, 10, 6, 2); ctx.fillStyle = '#9aa0b5'; ctx.fill();
  // headlight and its beam
  ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.arc(x + 77, y + 5, 3.2, 0, Math.PI * 2); ctx.fill();
  const lg = ctx.createRadialGradient(x + 80, y + 5, 2, x + 92, y + 5, 26);
  lg.addColorStop(0, 'rgba(255,240,170,.45)'); lg.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(x + 79, y + 4); ctx.lineTo(x + 112, y - 8); ctx.lineTo(x + 112, y + 18); ctx.closePath(); ctx.fill();
  // wheels with spinning hubcaps
  for (const wx of [x - 64, x - 38, x + 58]) {
    ctx.beginPath(); ctx.arc(wx, y + 22, 10, 0, Math.PI * 2); ctx.fillStyle = '#211a3d'; ctx.fill();
    ctx.beginPath(); ctx.arc(wx, y + 22, 5, 0, Math.PI * 2); ctx.fillStyle = '#c9c3e3'; ctx.fill();
    ctx.strokeStyle = '#6e6790'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let a = 0; a < 3; a++) { const an = rot + a * Math.PI * 2 / 3; ctx.moveTo(wx, y + 22); ctx.lineTo(wx + Math.cos(an) * 5, y + 22 + Math.sin(an) * 5); }
    ctx.stroke();
  }
}
function drawWalls() {
  for (const r of (state.expanded ? DIVIDER_OPEN : DIVIDER_CLOSED)) {
    softShadow(r, 6);
    rr(r.x, r.y, r.w, r.h, 6); ctx.fillStyle = theme().wall; ctx.fill();
    rr(r.x + 3, r.y + 3, r.w - 6, Math.max(0, r.h - 6), 4); ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 2; ctx.stroke();
    if (theme().trim) wallTrim(() => { ctx.beginPath(); ctx.moveTo(r.x + r.w / 2, r.y + 4); ctx.lineTo(r.x + r.w / 2, r.y + r.h - 4); }, theme());
  }
  if (!state.expanded) {
    // what's behind the wall
    ctx.fillStyle = '#2a1f5c'; ctx.fillRect(612, 0, W_FULL - 612, H);
    text('🔒 EXPANSION', 800, 500, 22, '#8f80d6');
  }
  drawStockWall();
}
function drawStockWall() {
  const Y = STOCK_WALL_Y + 6;
  for (const r of stockWallRects()) {
    rr(r.x, Y + 10, r.w, 6, 3); ctx.fillStyle = 'rgba(20,10,50,.12)'; ctx.fill();
    const g = ctx.createLinearGradient(0, Y - 6, 0, Y + 10);
    g.addColorStop(0, 'rgba(240,245,255,.85)'); g.addColorStop(1, 'rgba(200,215,240,.75)');
    rr(r.x, Y - 6, r.w, 16, 3); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = '#2b2350'; ctx.lineWidth = 2; ctx.stroke();
  }
  for (const d of stockDoors()) {
    // two glass panels meet in the middle when shut and slide into the wall when open
    const o = doorOpen[STOCK_DOORS.indexOf(d)], k = o * o * (3 - 2 * o), hw = d.w / 2;
    for (const side of [-1, 1]) {
      const x0 = side < 0 ? d.x - k * (hw - 4) : d.x + hw + k * (hw - 4);
      rr(x0, Y - 4, hw, 12, 2); ctx.fillStyle = 'rgba(160,215,255,.6)'; ctx.fill();
      ctx.strokeStyle = '#2b2350'; ctx.lineWidth = 1.5; ctx.stroke();
      // handle bar near the meeting edge
      ctx.fillStyle = 'rgba(43,35,80,.55)'; ctx.fillRect(side < 0 ? x0 + hw - 6 : x0 + 4, Y - 1, 2, 6);
    }
    // caution stripe on the floor in the doorway
    ctx.save(); rr(d.x, Y + 14, d.w, 8, 2); ctx.clip();
    for (let x = d.x - 10; x < d.x + d.w + 10; x += 12) {
      ctx.fillStyle = ((x - d.x + 10) / 12 | 0) % 2 ? '#2b2350' : '#ffc83d';
      ctx.beginPath(); ctx.moveTo(x, Y + 22); ctx.lineTo(x + 6, Y + 14); ctx.lineTo(x + 12, Y + 14); ctx.lineTo(x + 6, Y + 22); ctx.fill();
    }
    ctx.restore();
  }
}
// The hint arrow leads through the nearest stockroom doorway when you're on the other side of the glass
function viaDoor(p, pt) {
  const top = STOCK_WALL_Y, bot = STOCK_WALL_Y + STOCK_WALL_H;
  const inside = q => q.y < top, outside = q => q.y > bot;
  if (!((inside(pt) && outside(p)) || (outside(pt) && inside(p)))) return pt;
  const doors = stockDoors();
  if (doors.some(d => p.x > d.x + 12 && p.x < d.x + d.w - 12)) return pt;
  const d = doors.reduce((a, b) => Math.abs(b.x + b.w / 2 - p.x) < Math.abs(a.x + a.w / 2 - p.x) ? b : a);
  return { x: d.x + d.w / 2, y: inside(p) ? top - 10 : bot + 14 };
}
function drawExpansionPad() {
  if (state.expanded || !state.sec.svc.unlocked) return;
  const p = EXPANSION.pad, r = padRect(p, 110, 60), pct = state.expandPaid / EXPANSION.cost;
  const pulse = 1 + 0.04 * Math.sin(time * 5);
  ctx.save();
  ctx.translate(p.x, p.y); ctx.scale(pulse, pulse); ctx.translate(-p.x, -p.y);
  rr(r.x, r.y + 5, r.w, r.h, 12); ctx.fillStyle = '#8a3b12'; ctx.fill();
  rr(r.x, r.y, r.w, r.h, 12); ctx.fillStyle = '#ffb36b'; ctx.fill();
  ctx.save(); rr(r.x, r.y, r.w, r.h, 12); ctx.clip();
  ctx.fillStyle = '#2ecc71'; ctx.fillRect(r.x, r.y, r.w * pct, r.h); ctx.restore();
  drawEmoji('🧱', r.x + 18, r.y + r.h / 2, 18);
  text('EXPAND STORE', r.x + r.w / 2 + 10, r.y + 19, 10, '#5a2a00');
  text(money$(Math.ceil(EXPANSION.cost - state.expandPaid)), r.x + r.w / 2 + 10, r.y + 39, 15, '#5a2a00');
  ctx.restore();
}

function drawBreakPad() {
  if (!state.expanded || breakLv()) return;
  const R = BREAK_ROOM.room;
  ctx.setLineDash([8, 6]); ctx.lineWidth = 3; ctx.strokeStyle = '#b8aee0';
  rr(R.x, R.y, R.w, R.h, 10); ctx.stroke(); ctx.setLineDash([]);
  text('Staff Break Room', R.x + R.w / 2, R.y + R.h / 2, 15, '#a59bd0');
  const p = BREAK_ROOM.pad, r = padRect(p), pct = state.breakPaid / BREAK_ROOM.cost;
  const pulse = state.money >= BREAK_ROOM.cost - state.breakPaid ? 1 + 0.04 * Math.sin(time * 5) : 1;
  ctx.save();
  ctx.translate(p.x, p.y); ctx.scale(pulse, pulse); ctx.translate(-p.x, -p.y);
  rr(r.x, r.y + 5, r.w, r.h, 12); ctx.fillStyle = '#d99a00'; ctx.fill();
  rr(r.x, r.y, r.w, r.h, 12); ctx.fillStyle = '#ffc83d'; ctx.fill();
  ctx.save(); rr(r.x, r.y, r.w, r.h, 12); ctx.clip();
  ctx.fillStyle = '#2ecc71'; ctx.fillRect(r.x, r.y, r.w * pct, r.h); ctx.restore();
  drawEmoji('☕', r.x + 16, r.y + r.h / 2, 18);
  text('BREAK ROOM', r.x + r.w / 2 + 10, r.y + 18, 9, '#6b4200');
  text(money$(Math.ceil(BREAK_ROOM.cost - state.breakPaid)), r.x + r.w / 2 + 10, r.y + 36, 15, '#6b4200');
  ctx.restore();
}
// The room's floor and walls (its decorations are drawn with the others, on top)
function drawBreakRoom() {
  const lv = breakLv();
  if (!lv) return;
  const T = theme(), R = BREAK_ROOM.room;
  ctx.save(); rr(R.x, R.y, R.w, R.h, 8); ctx.clip();
  for (let y = R.y, row = 0; y < R.y + R.h; y += 16, row++) {
    ctx.fillStyle = row % 2 ? '#c9a27a' : '#d2ad85'; ctx.fillRect(R.x, y, R.w, 16);
    ctx.fillStyle = 'rgba(110,70,30,.18)'; ctx.fillRect(R.x, y + 15, R.w, 1);
  }
  ctx.restore();
  for (const w of BREAK_WALLS) { softShadow(w, 5); rr(w.x, w.y, w.w, w.h, 5); ctx.fillStyle = T.wall; ctx.fill(); }
  if (T.trim) { ctx.strokeStyle = T.trim; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(R.x + 8, R.y + 1); ctx.lineTo(R.x + R.w, R.y + 1); ctx.stroke(); }
  rr(800, R.y - 15, 104, 18, 6); ctx.fillStyle = '#2b2350'; ctx.fill(); text('☕ STAFF ROOM', 852, R.y - 6, 10, '#ffc83d');
}
// The furniture in the room, added level by level
function drawBreakFurniture() {
  const lv = breakLv();
  if (!lv) return;
  dShadow(934, 838, 34, 6); dBlock(900, 794, 68, 34, 6, '#e9e4fb', '#b8aee0');
  dRR(912, 784, 22, 26, 4, '#2b2350'); dRR(916, 790, 14, 8, 2, '#ff6b6b'); drawEmoji('☕', 948, 804, 14);
  if (lv >= 2) {
    dShadow(800, 830, 60, 7); dRR(742, 792, 116, 36, 10, '#5b3fc0'); dRR(748, 806, 104, 20, 8, '#7b5fe0');
    dRR(742, 792, 14, 36, 6, '#4a2f9e'); dRR(844, 792, 14, 36, 6, '#4a2f9e');
  }
  if (lv >= 3) {
    dShadow(956, 924, 18, 5); dBlock(940, 848, 32, 72, 6, '#ff5a5f', '#c23b40');
    dRR(944, 856, 20, 44, 3, '#bfe9ff');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) dRR(946 + j * 9, 859 + i * 10, 7, 6, 1, ['#ffc83d', '#2ecc71', '#7fd4ff', '#ff8fb1'][(i + j) % 4]);
  }
  if (lv >= 4) {
    dShadow(850, 912, 30, 6); dBlock(824, 884, 52, 26, 5, '#e9d3b4', '#a88a5c'); drawEmoji('🍕', 840, 893, 12); drawEmoji('🥤', 862, 892, 11);
    dRR(806, 890, 12, 14, 4, '#4a2f9e'); dRR(882, 890, 12, 14, 4, '#4a2f9e');
  }
}
// Off-duty staff relaxing in the room (more of them as it gets nicer)
const BREAK_LOUNGERS = [
  { lv: 2, x: 778, y: 822, face: 1, shirt: '#ffd166', skin: '#f5d0a9', hair: '#b5542b', cap: '#2b2350' },
  { lv: 4, x: 900, y: 905, face: -1, shirt: '#8338ec', skin: '#e0ac69', hair: '#111', cap: '#ffc83d' },
];
function drawStockroom() {
  rr(16, 16, W_FULL - 32, STOCKROOM_H, 10); ctx.fillStyle = '#d9cfa8'; ctx.fill();
  ctx.strokeStyle = '#b9ab78'; ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.moveTo(16, 16 + STOCKROOM_H); ctx.lineTo(W_FULL - 16, 16 + STOCKROOM_H); ctx.stroke(); ctx.setLineDash([]);
  // loading dock door in the top wall
  ctx.fillStyle = truck.phase === 'unloading' ? '#7ef0a8' : '#8fd3ff'; ctx.fillRect(DOCK_X - 45, 0, 90, 16);
  text('DOCK', DOCK_X, 8, 10, '#1d4e74');
  ctx.fillStyle = 'rgba(120,100,60,.12)';
  for (const [sx, sy, rad] of [[150, 40, 18], [330, 130, 24], [470, 50, 14], [260, 70, 10], [760, 120, 20], [900, 45, 14]]) { ctx.beginPath(); ctx.ellipse(sx, sy, rad, rad * 0.6, 0.4, 0, Math.PI * 2); ctx.fill(); }
  // the walkway in front of the crates: walk along it to reach a crate without stepping on the others
  const laneY = CRATE_Y + CRATE_H / 2 + 6, laneH = STOCK_WALL_Y - laneY;
  ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(16, laneY, W_FULL - 32, laneH);
  ctx.strokeStyle = 'rgba(255,200,61,.9)'; ctx.lineWidth = 2.5; ctx.setLineDash([12, 9]);
  ctx.beginPath(); ctx.moveTo(22, laneY); ctx.lineTo(W_FULL - 22, laneY); ctx.stroke(); ctx.setLineDash([]);
  ctx.save(); rr(16, 150, W_FULL - 32, 10, 3); ctx.clip();
  for (let x = 0; x < W_FULL; x += 20) { ctx.fillStyle = (x / 20) % 2 ? '#2b2350' : '#ffc83d'; ctx.beginPath(); ctx.moveTo(x, 160); ctx.lineTo(x + 10, 150); ctx.lineTo(x + 20, 150); ctx.lineTo(x + 10, 160); ctx.fill(); }
  ctx.restore();
  text('STOCKROOM  ·  ' + truckStatus(), 300, 30, 12, '#7a6a35');
  for (const s of PARTS) {
    const r = crateRect(s);
    softShadow(r);
    const on = state.sec[s.id].unlocked;
    ctx.globalAlpha = on ? 1 : 0.3;
    rr(r.x, r.y + 6, r.w, r.h, 10); ctx.fillStyle = '#8a6a2f'; ctx.fill();
    rr(r.x, r.y, r.w, r.h, 10); ctx.fillStyle = '#c99a4a'; ctx.fill();
    ctx.strokeStyle = '#a77c34'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(r.x + 6, r.y + r.h / 2); ctx.lineTo(r.x + r.w - 6, r.y + r.h / 2); ctx.stroke();
    // a small bar in the section's colour on the front of the crate
    rr(s.crate.x - 12, r.y + r.h + 0.5, 24, 4.5, 2); ctx.fillStyle = s.color; ctx.fill();
    const left = state.crates[s.id] || 0;
    if (on && left <= 0) ctx.globalAlpha = 0.45;
    drawEmoji(on ? s.icon : '🔒', s.crate.x, s.crate.y - 4, 24);
    ctx.globalAlpha = on ? 1 : 0.3;
    if (on && left <= 0) outlinedText('EMPTY', s.crate.x, s.crate.y + 16, 11, '#ff5a5f', '#fff');
    text(s.items[0].toUpperCase() + s.items.slice(1) + (on ? `  ${left}/${crateMax()}` : ''), s.crate.x, r.y + r.h + 14, 11, on && left <= 0 ? '#d63d42' : '#7a6a35');
    ctx.globalAlpha = 1;
  }
}

// A shelf in its section's colour, with a fine grain and speckle for texture
function shelfBody(r, color) {
  const k = theme().shelf;
  if (k === 'wood') {
    // plain plywood shelving with a strip of the section's colour along the front
    rr(r.x, r.y + 8, r.w, r.h, 4); ctx.fillStyle = '#8f7146'; ctx.fill();
    rr(r.x, r.y, r.w, r.h, 4); ctx.fillStyle = '#d2b07a'; ctx.fill();
    rr(r.x + 4, r.y + 4, r.w - 8, r.h - 8, 3); ctx.fillStyle = '#c29f69'; ctx.fill();
    ctx.strokeStyle = 'rgba(110,80,40,.25)'; ctx.lineWidth = 1; ctx.beginPath();
    if (r.h > r.w) for (let x = r.x + 9; x < r.x + r.w - 4; x += 9) { ctx.moveTo(x, r.y + 5); ctx.lineTo(x, r.y + r.h - 5); }
    else for (let y = r.y + 9; y < r.y + r.h - 4; y += 9) { ctx.moveTo(r.x + 5, y); ctx.lineTo(r.x + r.w - 5, y); }
    ctx.stroke();
    if (r.h > r.w) rr(r.x < W_MAIN / 2 ? r.x + r.w - 5 : r.x + 1, r.y + 6, 4, r.h - 12, 2);
    else rr(r.x + 6, r.y + r.h - 5, r.w - 12, 4, 2);
    ctx.fillStyle = color; ctx.fill();
    return;
  }
  if (k === 'glow') {
    rr(r.x, r.y + 8, r.w, r.h, 10); ctx.fillStyle = '#0b0912'; ctx.fill();
    rr(r.x, r.y, r.w, r.h, 10); ctx.fillStyle = '#221e34'; ctx.fill();
    rr(r.x + 5, r.y + 5, r.w - 10, r.h - 10, 7); ctx.fillStyle = shade(color, -0.45); ctx.fill();
    for (const [w, a] of [[7, 0.18], [3.5, 0.4]]) { rr(r.x, r.y, r.w, r.h, 10); ctx.globalAlpha = a; ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(); }
    ctx.globalAlpha = 1; rr(r.x, r.y, r.w, r.h, 10); ctx.strokeStyle = shade(color, 0.45); ctx.lineWidth = 1.2; ctx.stroke();
    return;
  }
  rr(r.x, r.y + 8, r.w, r.h, 10); ctx.fillStyle = shade(color, -0.35); ctx.fill();
  rr(r.x, r.y, r.w, r.h, 10); ctx.fillStyle = shade(color, 0.12); ctx.fill();
  const ix = r.x + 5, iy = r.y + 5, iw = r.w - 10, ih = r.h - 10;
  rr(ix, iy, iw, ih, 7); ctx.fillStyle = shade(color, -0.14); ctx.fill();
  ctx.save();
  rr(ix, iy, iw, ih, 7); ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,.09)'; ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let d = -ih; d < iw; d += 7) { ctx.moveTo(ix + d, iy + ih); ctx.lineTo(ix + d + ih, iy); }
  ctx.stroke();
  let h = (r.x * 73856093) ^ (r.y * 19349663);
  ctx.fillStyle = 'rgba(0,0,0,.08)';
  for (let k = 0, n = Math.floor(iw * ih / 120); k < n; k++) {
    h = (h * 1103515245 + 12345) & 0x7fffffff;
    ctx.fillRect(ix + (h % iw), iy + ((h >> 8) % ih), 1.5, 1.5);
  }
  ctx.restore();
  rr(r.x + 8, r.y + 2, r.w - 16, 3, 1.5); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
  if (k === 'gloss') {
    // a chrome rim and a stronger shine
    rr(r.x + 1, r.y + 1, r.w - 2, r.h - 2, 9); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2; ctx.stroke();
    rr(r.x + 8, r.y + 2, r.w - 16, 3, 1.5); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fill();
  } else if (k === 'metal') {
    // a brushed-steel frame and a glass front
    rr(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3, 9); ctx.strokeStyle = '#d5dbe4'; ctx.lineWidth = 3.5; ctx.stroke();
    rr(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3, 9); ctx.strokeStyle = '#7d8798'; ctx.lineWidth = 1; ctx.stroke();
    ctx.save(); rr(r.x + 5, r.y + 5, r.w - 10, r.h - 10, 7); ctx.clip();
    ctx.fillStyle = 'rgba(200,235,255,.16)'; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = 'rgba(255,255,255,.22)';
    ctx.beginPath(); ctx.moveTo(r.x, r.y + r.h * 0.6); ctx.lineTo(r.x + r.w * 0.6, r.y); ctx.lineTo(r.x + r.w * 0.6 + 10, r.y); ctx.lineTo(r.x + 10, r.y + r.h * 0.6); ctx.fill();
    ctx.restore();
  }
}
function drawShelf(s) {
  const st = state.sec[s.id];
  const r = s.shelf;
  const vert = r.h > r.w;
  if (!st.unlocked) {
    ctx.setLineDash([8, 6]); ctx.lineWidth = 3; ctx.strokeStyle = '#b8aee0';
    rr(r.x, r.y, r.w, r.h, 10); ctx.stroke(); ctx.setLineDash([]);
    if (vert) { ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.rotate(-Math.PI / 2); text(s.name, 0, 0, 14, '#a59bd0'); ctx.restore(); }
    else text(s.name, r.x + r.w / 2, r.y + r.h / 2, 14, '#a59bd0');
    return;
  }
  // drop zone hint when carrying this item
  if (state.carry.includes(s.id)) {
    ctx.globalAlpha = 0.25 + 0.15 * Math.sin(time * 6);
    rr(r.x - 30, r.y - 30, r.w + 60, r.h + 60, 18); ctx.fillStyle = s.color; ctx.fill();
    ctx.globalAlpha = 1;
  }
  shelfBody(r, s.color);
  // items on the shelf
  const cap = shelfCap(s.id);
  const per = Math.min(10, cap);
  const len = vert ? r.h : r.w;
  const step = (len - 24) / (per - 1 || 1);
  for (let i = 0; i < st.stock; i++) {
    const col = i % per, row = Math.floor(i / per);
    const pop = popAt[s.id], sc = pop && pop.i === i ? popScale(time - pop.t) : 1;
    if (sc <= 0) continue;
    if (vert) drawEmoji(s.icon, r.x + r.w / 2 + row * 6, r.y + 12 + col * step, 17 * sc, true);
    else drawEmoji(s.icon, r.x + 12 + col * step, r.y + r.h / 2 - row * 8, 17 * sc, true);
  }
  // sign
  const label = `${s.name} · ${money$(price(s.id))}`;
  ctx.font = '700 11px Fredoka, ui-rounded, system-ui, sans-serif';
  const lw = ctx.measureText(label).width + 20;
  const lx = Math.max(20 + lw / 2, Math.min(W_FULL - 20 - lw / 2, r.x + r.w / 2));
  const ly = !vert && s.faces && s.faces[0] === 's' ? r.y + r.h + 22 : r.y - 14;   // the sign goes on the side people shop from
  const sp = signPopAt[s.id] !== undefined ? time - signPopAt[s.id] : 9;
  const ss = sp < 0.4 ? 1 + 0.25 * Math.sin(sp / 0.4 * Math.PI) : 1;
  ctx.save(); ctx.translate(lx, ly); ctx.scale(ss, ss); ctx.translate(-lx, -ly);
  rr(lx - lw / 2, ly - 10, lw, 20, 8); ctx.fillStyle = s.color; ctx.fill();
  text(label, lx, ly, 11, '#fff');
  ctx.restore();
  const cx = vert ? (r.x < W_MAIN / 2 ? r.x + r.w + 6 : r.x - 6) : r.x + r.w + 8;
  const cy = vert ? r.y + r.h + 14 : r.y + r.h / 2;
  text(`${st.stock}/${cap}`, cx, cy, 11, st.stock ? (theme().ink || '#6b6390') : '#ff5a5f', 700, vert ? (r.x < W_MAIN / 2 ? 'left' : 'right') : 'left');
  if (!st.stock) {
    if (vert) { ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.rotate(-Math.PI / 2); outlinedText('EMPTY!', 0, 0, 15, '#ff5a5f', '#fff'); ctx.restore(); }
    else outlinedText('EMPTY!', r.x + r.w / 2, r.y + r.h / 2, 15, '#ff5a5f', '#fff');
  }
}

function drawCashPile(spot, amount) {
  if (amount < 1) return;
  const n = Math.min(10, 1 + Math.floor(Math.log2(amount / 20 + 1)));
  // soft pulsing gold glow so waiting cash is easy to spot
  const pulse = 0.5 + 0.5 * Math.sin(time * 4 + spot.x);
  const cy = spot.y + 6 - n * 2, rad = 30 + pulse * 6;
  const glow = ctx.createRadialGradient(spot.x, cy, 4, spot.x, cy, rad);
  glow.addColorStop(0, `rgba(255,214,90,${0.45 + 0.2 * pulse})`); glow.addColorStop(1, 'rgba(255,214,90,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(spot.x, cy, rad, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < n; i++) {
    rr(spot.x - 12 + (i % 2) * 3, spot.y - i * 4, 24, 12, 2); ctx.fillStyle = i % 2 ? '#2ecc71' : '#27ae60'; ctx.fill();
    ctx.strokeStyle = '#1e7a45'; ctx.lineWidth = 1; ctx.stroke();
  }
  // a light edge on the top bill and a little twinkle
  const top = spot.y - (n - 1) * 4;
  ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(spot.x - 9 + ((n - 1) % 2) * 3, top + 1.5); ctx.lineTo(spot.x + 9 + ((n - 1) % 2) * 3, top + 1.5); ctx.stroke();
  const tw = (Math.sin(time * 5 + spot.y) + 1) / 2, sx = spot.x + 14, sy = top - 3, sr = 2.5 + 2.5 * tw;
  ctx.globalAlpha = 0.35 + 0.65 * tw; ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(sx, sy - sr); ctx.lineTo(sx + sr * 0.3, sy - sr * 0.3); ctx.lineTo(sx + sr, sy); ctx.lineTo(sx + sr * 0.3, sy + sr * 0.3);
  ctx.lineTo(sx, sy + sr); ctx.lineTo(sx - sr * 0.3, sy + sr * 0.3); ctx.lineTo(sx - sr, sy); ctx.lineTo(sx - sr * 0.3, sy - sr * 0.3); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
  outlinedText(money$(amount), spot.x, spot.y - n * 4 - 12, 12, '#7ef0a8', '#1e5e36');
}
function drawCheckout() {
  const T = theme(), ink = T.plankInk || '#7a4b1e';
  text('CHECKOUT', COUNTERS[0].x + 90, COUNTERS[0].y + 122, 13, ink);
  for (let l = 0; l < 2; l++) {
    const r = COUNTERS[l], reg = REG[l];
    const here = dist(state.player, reg) < REG_RADIUS;
    const staffed = (l === 1 && state.staff.cashier) || (l === 0 && state.staff.cashier2);
    // register spot
    ctx.beginPath(); ctx.arc(reg.x, reg.y, 24, 0, Math.PI * 2);
    ctx.fillStyle = here ? 'rgba(46,204,113,.45)' : 'rgba(255,200,61,.45)'; ctx.fill();
    ctx.setLineDash([6, 5]); ctx.lineWidth = 3; ctx.strokeStyle = here ? '#1e9e55' : '#d99a00'; ctx.stroke(); ctx.setLineDash([]);
    // counter
    counterBody(r, T);
    rr(r.x + 6, r.y + 30, r.w - 12, 26, 5); ctx.fillStyle = '#2b2350'; ctx.fill();
    rr(r.x + 9, r.y + 34, r.w - 18, 10, 3); ctx.fillStyle = '#7ef0a8'; ctx.fill();
    text(l === 0 ? 'LANE 1' : 'LANE 2', r.x + r.w / 2, r.y - 10, 10, ink);
    // queue markers
    for (let i = 0; i < 4; i++) {
      const q = queueSlot(l, i);
      ctx.beginPath(); ctx.arc(q.x, q.y + 10, 5, 0, Math.PI * 2); ctx.fillStyle = '#d8d0f5'; ctx.fill();
    }
    const f = queues[l][0];
    if (f && f.cart.length && (here || staffed)) {
      const pct = f.scanned / f.cart.length;
      rr(r.x - 8, r.y + r.h + 14, 52, 7, 3); ctx.fillStyle = '#ddd6f7'; ctx.fill();
      rr(r.x - 8, r.y + r.h + 14, 52 * pct, 7, 3); ctx.fillStyle = '#2ecc71'; ctx.fill();
    }
    if (queues[l].length && !here && !staffed) outlinedText('Customers waiting!', reg.x, reg.y + 42, 11, '#ffc83d');
  }
  for (let l = 0; l < 2; l++) drawCashPile(PILE_SPOTS[l], state.piles[l]);
}

// A checkout counter in this store's style
function counterBody(r, T) {
  const k = T.counter;
  if (k === 'plywood') {
    rr(r.x, r.y + 7, r.w, r.h, 4); ctx.fillStyle = '#9c7f52'; ctx.fill();
    rr(r.x, r.y, r.w, r.h, 4); ctx.fillStyle = '#d8bd8e'; ctx.fill();
    ctx.strokeStyle = 'rgba(120,90,50,.25)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let y = r.y + 8; y < r.y + r.h; y += 11) { ctx.moveTo(r.x + 3, y); ctx.lineTo(r.x + r.w - 3, y + 2); }
    ctx.stroke();
    ctx.fillStyle = '#8a7a66';
    for (const [x, y] of [[r.x + 4, r.y + 4], [r.x + r.w - 6, r.y + 4], [r.x + 4, r.y + r.h - 6], [r.x + r.w - 6, r.y + r.h - 6]]) ctx.fillRect(x, y, 2, 2);
  } else if (k === 'wood') {
    rr(r.x, r.y + 7, r.w, r.h, 9); ctx.fillStyle = '#7a4b1e'; ctx.fill();
    rr(r.x, r.y, r.w, r.h, 9); ctx.fillStyle = '#b8743a'; ctx.fill();
  } else if (k === 'laminate') {
    rr(r.x, r.y + 7, r.w, r.h, 9); ctx.fillStyle = '#8f97aa'; ctx.fill();
    rr(r.x, r.y, r.w, r.h, 9); ctx.fillStyle = '#b8743a'; ctx.fill();
    rr(r.x + 3, r.y + 3, r.w - 6, r.h - 6, 7); ctx.fillStyle = '#f6f3ee'; ctx.fill();
    rr(r.x + 6, r.y + 5, r.w - 12, 3, 1.5); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill();
  } else if (k === 'glass') {
    rr(r.x, r.y + 7, r.w, r.h, 9); ctx.fillStyle = '#4c5870'; ctx.fill();
    rr(r.x, r.y, r.w, r.h, 9); ctx.fillStyle = '#c7d0db'; ctx.fill();
    rr(r.x + 4, r.y + 4, r.w - 8, r.h - 8, 6); ctx.fillStyle = 'rgba(150,205,245,.75)'; ctx.fill();
    ctx.save(); rr(r.x + 4, r.y + 4, r.w - 8, r.h - 8, 6); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.beginPath(); ctx.moveTo(r.x, r.y + 20); ctx.lineTo(r.x + r.w, r.y + 4); ctx.lineTo(r.x + r.w, r.y + 12); ctx.lineTo(r.x, r.y + 28); ctx.fill();
    ctx.restore();
  } else {
    rr(r.x, r.y + 7, r.w, r.h, 9); ctx.fillStyle = '#07060c'; ctx.fill();
    rr(r.x, r.y, r.w, r.h, 9); ctx.fillStyle = '#211d33'; ctx.fill();
    for (const [w, a] of [[6, 0.2], [3, 0.45]]) { rr(r.x, r.y, r.w, r.h, 9); ctx.globalAlpha = a; ctx.strokeStyle = T.trim; ctx.lineWidth = w; ctx.stroke(); }
    ctx.globalAlpha = 1; rr(r.x, r.y, r.w, r.h, 9); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
  }
}
function drawService() {
  const s = SEC.svc, st = state.sec.svc, r = s.bench;
  if (!st.unlocked) {
    ctx.setLineDash([8, 6]); ctx.lineWidth = 3; ctx.strokeStyle = '#b8aee0';
    rr(r.x, r.y, r.w, r.h, 10); ctx.stroke(); ctx.setLineDash([]);
    text('Service Station', r.x + r.w / 2, r.y + r.h / 2, 14, '#a59bd0');
    return;
  }
  const here = dist(state.player, s.workPad) < 34;
  ctx.beginPath(); ctx.arc(s.workPad.x, s.workPad.y, 22, 0, Math.PI * 2);
  ctx.fillStyle = here ? 'rgba(46,204,113,.45)' : 'rgba(255,107,154,.35)'; ctx.fill();
  ctx.setLineDash([6, 5]); ctx.lineWidth = 3; ctx.strokeStyle = here ? '#1e9e55' : '#ff6b9a'; ctx.stroke(); ctx.setLineDash([]);
  benchBody(r);
  const c = currentJobCustomer();
  const job = c && c.job;
  if (!job) {
    drawEmoji('🧰', r.x + 60, r.y + r.h / 2, 22);
    drawEmoji('🔧', r.x + 120, r.y + r.h / 2, 18);
  } else {
    const J = JOBS[job.type];
    const missing = missingParts(job);
    // highlight the bench when you're carrying a part this job needs
    if (missing.some(id => state.carry.includes(id))) {
      ctx.globalAlpha = 0.3 + 0.15 * Math.sin(time * 6);
      rr(r.x - 24, r.y - 24, r.w + 48, r.h + 48, 16); ctx.fillStyle = s.color; ctx.fill();
      ctx.globalAlpha = 1;
      benchBody(r);
    }
    drawEmoji(J.icon, r.x + 16, r.y + r.h / 2, 18);
    text(J.name, r.x + 30, r.y + 12, 10, '#2b2350', 700, 'left');
    text(money$(jobPay(job)), r.x + 30, r.y + 28, 11, '#0f5530', 700, 'left');
    // part slots
    const got = [...job.got];
    job.parts.forEach((id, i) => {
      const x = r.x + 100 + i * 22, y = r.y + r.h / 2;
      const gi = got.indexOf(id);
      const have = gi >= 0; if (have) got.splice(gi, 1);
      ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fillStyle = have ? '#c8f5da' : '#fff'; ctx.fill();
      ctx.globalAlpha = have ? 1 : 0.4; drawEmoji(SEC[id].icon, x, y, 13); ctx.globalAlpha = 1;
      if (have) text('✓', x + 8, y - 8, 10, '#1e9e55');
    });
    if (!job.parts.length) text('no parts needed', r.x + 100, r.y + r.h / 2, 9, '#2b2350', 600, 'left');
    rr(r.x + 15, r.y + r.h + 6, 150, 8, 4); ctx.fillStyle = '#ddd6f7'; ctx.fill();
    rr(r.x + 15, r.y + r.h + 6, 150 * buildProgress, 8, 4); ctx.fillStyle = '#ff6b9a'; ctx.fill();
    if (!here && !state.staff.tech && missing.every(partInStock)) outlinedText(`${J.name} ready to work on!`, s.workPad.x - 30, s.workPad.y + 34, 12, '#ffc83d');
  }
  benchGear(r, st.level);
  // the sign goes last so the lamp sits behind it
  rr(r.x + r.w / 2 - 84, r.y - 24, 168, 20, 8); ctx.fillStyle = s.color; ctx.fill();
  text('Service Station · repairs & builds', r.x + r.w / 2, r.y - 14, 11, '#fff');
  drawCashPile(BENCH_PILE, state.benchPile);
}
// The Service Station's workbench: a charcoal frame with a light grey top (black with the neon edge in the Flagship),
// plus an anti-static mat from Lv 10
function benchBody(r) {
  const T = theme(), flagship = T.counter === 'black';
  rr(r.x, r.y + 8, r.w, r.h, 9); ctx.fillStyle = flagship ? '#07060c' : '#14121c'; ctx.fill();
  rr(r.x, r.y, r.w, r.h, 9); ctx.fillStyle = flagship ? '#211d33' : '#2a2738'; ctx.fill();
  if (flagship) {
    for (const [w, a] of [[6, 0.2], [3, 0.45]]) { rr(r.x, r.y, r.w, r.h, 9); ctx.globalAlpha = a; ctx.strokeStyle = T.trim; ctx.lineWidth = w; ctx.stroke(); }
    ctx.globalAlpha = 1; rr(r.x, r.y, r.w, r.h, 9); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
  }
  rr(r.x + 4, r.y + 4, r.w - 8, r.h - 8, 6); ctx.fillStyle = '#c3c7cf'; ctx.fill();
  if (state.sec.svc.level >= 10) {
    rr(r.x + 6, r.y + 5, r.w - 12, r.h - 10, 4); ctx.fillStyle = '#b0b5be'; ctx.fill();
    ctx.strokeStyle = 'rgba(60,65,80,.18)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = r.x + 16; x < r.x + r.w - 6; x += 10) { ctx.moveTo(x, r.y + 5); ctx.lineTo(x, r.y + r.h - 5); }
    ctx.stroke();
    ctx.fillStyle = '#ffc83d'; ctx.fillRect(r.x + 8, r.y + r.h - 10, 4, 4);   // ground-strap clip
  }
}
// Gear the bench gains at the Service Station's milestones: a magnifier lamp (Lv 50) and a test-bench PC (Lv 100)
function benchGear(r, lv) {
  if (lv >= 50) {
    ctx.globalAlpha = 0.22; ctx.beginPath(); ctx.ellipse(r.x + r.w - 52, r.y + 20, 30, 14, 0, 0, Math.PI * 2); ctx.fillStyle = '#fff4b0'; ctx.fill(); ctx.globalAlpha = 1;
    dRR(r.x + r.w - 16, r.y + 26, 12, 8, 3, '#2b2350');
    ctx.strokeStyle = '#2b2350'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(r.x + r.w - 10, r.y + 28); ctx.lineTo(r.x + r.w - 18, r.y - 14); ctx.lineTo(r.x + r.w - 44, r.y - 4); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.ellipse(r.x + r.w - 48, r.y - 2, 9, 6, 0, 0, Math.PI * 2); ctx.fillStyle = '#bfe9ff'; ctx.fill(); ctx.strokeStyle = '#2b2350'; ctx.lineWidth = 2; ctx.stroke();
  }
  if (lv >= 100) {
    const tx = r.x - 30, ty = r.y - 4, hue = (time * 60) % 360;
    dShadow(tx + 11, ty + 46, 14, 4); dBlock(tx, ty, 22, 42, 5, '#2b2d3a', '#14151d');
    rr(tx + 3, ty + 4, 16, 34, 3); ctx.fillStyle = 'rgba(140,190,255,.25)'; ctx.fill();
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(tx + 11, ty + 10 + i * 11, 4.5, 0, Math.PI * 2); ctx.strokeStyle = `hsl(${(hue + i * 60) % 360},100%,62%)`; ctx.lineWidth = 2; ctx.stroke(); }
  }
}

function drawUnlockPads() {
  for (const s of SECTIONS) {
    const st = state.sec[s.id];
    if (st.unlocked || !canUnlockNext(s.id)) continue;
    const r = padRect(s.pad);
    const pct = st.paid / s.unlock;
    const pulse = 1 + 0.04 * Math.sin(time * 5);
    ctx.save();
    ctx.translate(s.pad.x, s.pad.y); ctx.scale(pulse, pulse); ctx.translate(-s.pad.x, -s.pad.y);
    rr(r.x, r.y + 5, r.w, r.h, 12); ctx.fillStyle = '#d99a00'; ctx.fill();
    rr(r.x, r.y, r.w, r.h, 12); ctx.fillStyle = '#ffe17a'; ctx.fill();
    ctx.save(); rr(r.x, r.y, r.w, r.h, 12); ctx.clip();
    ctx.fillStyle = '#2ecc71'; ctx.fillRect(r.x, r.y, r.w * pct, r.h); ctx.restore();
    drawEmoji(s.icon, r.x + 18, r.y + r.h / 2, 18);
    text('UNLOCK', r.x + r.w / 2 + 10, r.y + 18, 11, '#6b4200');
    text(money$(Math.ceil(s.unlock - st.paid)), r.x + r.w / 2 + 10, r.y + 36, 15, '#6b4200');
    ctx.restore();
  }
}

function drawPlanks(x0, y0, w, h, cols = ['#d6b48a', '#ddbd94']) {
  ctx.save(); rr(x0, y0, w, h, 12); ctx.clip();
  for (let y = y0, row = 0; y < y0 + h; y += 18, row++) {
    ctx.fillStyle = row % 2 ? cols[0] : cols[1]; ctx.fillRect(x0, y, w, 18);
    ctx.fillStyle = 'rgba(110,70,30,.25)'; ctx.fillRect(x0, y + 17, w, 1.2);
    for (let x = x0 + (row % 3) * 37; x < x0 + w; x += 110) ctx.fillRect(x, y, 1.2, 18);
    ctx.strokeStyle = 'rgba(140,90,40,.12)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x0, y + 7); ctx.bezierCurveTo(x0 + w * .3, y + 4, x0 + w * .6, y + 11, x0 + w, y + 7); ctx.stroke();
  }
  ctx.restore();
  rr(x0, y0, w, h, 12); ctx.strokeStyle = 'rgba(110,70,30,.35)'; ctx.lineWidth = 2; ctx.stroke();
}
// ---------- Decorations ("gamer showroom" set) ----------
const decoHue = o => `hsl(${(time * 60 + o) % 360},95%,60%)`;
function dRR(x, y, w, h, r, c) { rr(x, y, w, h, r); ctx.fillStyle = c; ctx.fill(); }
function dShadow(x, y, w, h) { ctx.beginPath(); ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(20,10,50,.22)'; ctx.fill(); }
// a soft glow: a few see-through circles (cheaper than a blur or a gradient every frame)
function dGlow(x, y, r, c, a = 0.12) { ctx.fillStyle = c; for (let i = 0; i < 3; i++) { ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(x, y, r * (1 - i * 0.28), 0, Math.PI * 2); ctx.fill(); } ctx.globalAlpha = 1; }
// a glossy block: top face, darker front face and a shine
function dBlock(x, y, w, h, d, top, front) { dRR(x, y + d, w, h, 6, front); dRR(x, y, w, h, 6, top); ctx.globalAlpha = 0.35; dRR(x + 3, y + 2, w - 6, 3, 2, '#fff'); ctx.globalAlpha = 1; }
function dNeon(str, x, y, size, color) {
  ctx.font = `700 ${size}px Fredoka, ui-rounded, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.strokeStyle = color; ctx.globalAlpha = 0.25; ctx.lineWidth = size * 0.55; ctx.strokeText(str, x, y);
  ctx.globalAlpha = 1; ctx.lineWidth = size * 0.16; ctx.strokeText(str, x, y); ctx.fillStyle = '#fff'; ctx.fillText(str, x, y);
}
const DECOR_DRAW = {
  planter() {
    dShadow(0, 18, 18, 6); dBlock(-13, -4, 26, 18, 6, '#f4f1ff', '#c9c2e8');
    const sway = Math.sin(time * 1.5) * 0.04;
    for (const [a, l, c] of [[-0.35, 34, '#2f8f5b'], [0.3, 38, '#3ba86b'], [0, 44, '#2a7d50'], [-0.12, 30, '#47bf7c']]) {
      ctx.save(); ctx.translate(0, -2); ctx.rotate(a + sway); ctx.beginPath(); ctx.moveTo(-4, 0); ctx.quadraticCurveTo(-6, -l / 2, 0, -l); ctx.quadraticCurveTo(6, -l / 2, 4, 0);
      ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = '#d8f2b0'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
    }
  },
  showcase() {
    dShadow(0, 30, 34, 8); dGlow(0, -10, 50, decoHue(0)); dBlock(-30, 8, 60, 16, 8, '#e9e6f6', '#a59bd0');
    dRR(-18, -40, 36, 50, 5, '#1d1a2b'); ctx.strokeStyle = decoHue(0); ctx.lineWidth = 2; rr(-18, -40, 36, 50, 5); ctx.stroke();
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, -30 + i * 14, 5, 0, Math.PI * 2); ctx.strokeStyle = decoHue(i * 60); ctx.lineWidth = 2.5; ctx.stroke(); }
    ctx.globalAlpha = 0.25; dRR(-22, -44, 44, 58, 6, '#bfe9ff'); ctx.globalAlpha = 0.6; ctx.fillStyle = '#fff'; ctx.fillRect(-18, -42, 3, 50); ctx.globalAlpha = 1;
  },
  videowall() {
    dShadow(0, 34, 54, 7); dGlow(0, -5, 66, decoHue(200), 0.08); dRR(-56, -40, 112, 70, 6, '#141225');
    for (let i = 0; i < 4; i++) { ctx.fillStyle = decoHue(i * 40); ctx.fillRect(-52 + (i % 2) * 53, -36 + Math.floor(i / 2) * 32, 51, 30); }
    ctx.globalAlpha = 0.3; ctx.fillStyle = '#fff'; ctx.fillRect(-52, -36, 104, 10); ctx.globalAlpha = 1;
    text('4K · 240Hz', 0, -4, 15, 'rgba(255,255,255,.9)'); dRR(-8, 30, 16, 6, 2, '#2b2350');
  },
  thanks() { dNeon('Thank You!', 0, 0, 20, '#ff4fa3'); },
  repairsign() { dRR(-56, -13, 112, 26, 8, 'rgba(29,26,43,.85)'); dNeon('PC REPAIR', 0, 1, 15, '#3fd1ff'); },
  gpusign() {
    dShadow(0, 34, 44, 7); ctx.strokeStyle = '#6b6390'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-30, 32); ctx.lineTo(-30, 12); ctx.moveTo(30, 32); ctx.lineTo(30, 12); ctx.stroke();
    dRR(-50, -30, 100, 44, 8, '#2b2a33'); dRR(-50, 10, 100, 6, 3, '#18171f'); ctx.fillStyle = decoHue(30); ctx.fillRect(-46, -30, 92, 3);
    for (const dx of [-24, 24]) {
      ctx.beginPath(); ctx.arc(dx, -8, 17, 0, Math.PI * 2); ctx.fillStyle = '#121118'; ctx.fill();
      ctx.save(); ctx.translate(dx, -8); ctx.rotate(time * 6);
      for (let k = 0; k < 7; k++) { ctx.rotate(Math.PI * 2 / 7); ctx.beginPath(); ctx.ellipse(7, 0, 8, 3.2, 0.5, 0, Math.PI * 2); ctx.fillStyle = '#4a4860'; ctx.fill(); }
      ctx.restore(); ctx.beginPath(); ctx.arc(dx, -8, 4, 0, Math.PI * 2); ctx.fillStyle = decoHue(30); ctx.fill();
    }
  },
  boxes() {
    dShadow(0, 30, 46, 8); const c = ['#c99a4a', '#d6a95a', '#b88a3e'];
    for (const [dx, dy, i] of [[-30, 10, 0], [0, 10, 1], [30, 10, 2], [-15, -14, 1], [15, -14, 0], [0, -38, 2]]) {
      dBlock(dx - 14, dy - 6, 28, 18, 6, c[i], '#8a6a2f'); ctx.fillStyle = '#e9d3a6'; ctx.fillRect(dx - 2, dy - 6, 4, 18); ctx.fillStyle = decoHue(i * 90); ctx.fillRect(dx - 10, dy + 13, 20, 3);
    }
  },
  toolwall() {
    dRR(-54, -34, 108, 62, 6, '#e8d7b8'); ctx.fillStyle = '#c9b48f';
    for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) { ctx.beginPath(); ctx.arc(-46 + i * 11.5, -26 + j * 12, 1.4, 0, Math.PI * 2); ctx.fill(); }
    ctx.lineCap = 'round'; ctx.strokeStyle = '#ff6b9a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-38, -22); ctx.lineTo(-38, 14); ctx.stroke(); dRR(-44, -26, 12, 8, 2, '#8d8aa0');
    ctx.strokeStyle = '#3fd1ff'; ctx.beginPath(); ctx.moveTo(-16, -20); ctx.lineTo(-16, 16); ctx.stroke(); ctx.beginPath(); ctx.arc(-16, -22, 5, 0, Math.PI * 2); ctx.strokeStyle = '#8d8aa0'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = '#ffc83d'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(6, -20); ctx.lineTo(6, 14); ctx.stroke(); ctx.lineCap = 'butt';
    dRR(22, -22, 26, 30, 4, '#2b2350'); ctx.fillStyle = '#2ecc71'; ctx.fillRect(26, -18, 18, 10);
  },
  arcade() {
    dShadow(0, 34, 26, 7); dRR(-22, -42, 44, 74, 6, '#5b2bd1'); dRR(-22, -42, 44, 14, 6, decoHue(280)); text('ARCADE', 0, -35, 8, '#fff');
    dRR(-16, -24, 32, 24, 3, '#0d0b18'); ctx.fillStyle = decoHue(100); ctx.fillRect(-10, -16, 6, 6); ctx.fillStyle = decoHue(220); ctx.fillRect(2, -12, 8, 4); dRR(-20, 2, 40, 10, 3, '#3b1f8f');
    for (const [bx, by, r, c] of [[-9, 4, 3, '#ff5a5f'], [4, 6, 2.5, '#ffc83d'], [11, 6, 2.5, '#2ecc71']]) { ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill(); }
  },
  chiprug() {
    dRR(-42, -30, 84, 60, 6, '#2f7a6e'); ctx.fillStyle = '#d4b45a'; for (let i = 0; i < 7; i++) { ctx.fillRect(-33 + i * 10.5, -36, 4, 7); ctx.fillRect(-33 + i * 10.5, 29, 4, 7); }
    dRR(-24, -18, 48, 36, 4, '#3bb5b5'); dRR(-16, -11, 32, 22, 3, '#c7d0db'); text('CPU', 0, 1, 11, '#2b2350');
  },
  simrig() {
    dShadow(0, 30, 46, 8); dRR(-48, 6, 96, 18, 6, '#26242e'); ctx.strokeStyle = '#e5484d'; ctx.lineWidth = 3; rr(-48, 6, 96, 18, 6); ctx.stroke();
    dRR(10, -26, 30, 40, 10, '#e5484d'); dRR(14, -22, 22, 30, 8, '#b8323a'); dRR(-40, -34, 40, 24, 3, '#141225');
    ctx.fillStyle = decoHue(160); ctx.fillRect(-38, -32, 36, 20); ctx.beginPath(); ctx.arc(-12, 2, 9, 0, Math.PI * 2); ctx.strokeStyle = '#ddd'; ctx.lineWidth = 3; ctx.stroke();
  },
  balloons() {
    const cols = ['#ff5a5f', '#ffc83d', '#3fd1ff', '#a77bff', '#2ecc71'];
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI * (1 - i / 12), bx = Math.cos(a) * 46, by = 26 - Math.sin(a) * 50 + Math.sin(time * 2 + i) * 1.5;
      ctx.beginPath(); ctx.ellipse(bx, by, 8, 9.5, 0, 0, Math.PI * 2); ctx.fillStyle = cols[i % 5]; ctx.fill();
      ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(bx - 3, by - 3, 2.5, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.globalAlpha = 1;
    }
  },
  trophy() {
    dShadow(0, 32, 44, 7); dBlock(-46, -30, 92, 54, 8, '#7a4b2a', '#5a3520'); dRR(-40, -26, 80, 44, 4, 'rgba(191,233,255,.55)');
    for (const [dx, c, s] of [[-24, '#ffc83d', 1], [0, '#ffd966', 1.25], [24, '#c0c4d6', 0.95]]) {
      ctx.save(); ctx.translate(dx, 2); ctx.scale(s, s); ctx.beginPath(); ctx.moveTo(-8, -16); ctx.lineTo(8, -16); ctx.quadraticCurveTo(8, -2, 0, 0); ctx.quadraticCurveTo(-8, -2, -8, -16);
      ctx.fillStyle = c; ctx.fill(); ctx.fillRect(-2, 0, 4, 7); ctx.fillRect(-6, 7, 12, 3); ctx.restore();
    }
    ctx.globalAlpha = 0.6; ctx.fillStyle = '#fff'; ctx.fillRect(-38, -24, 3, 40); ctx.globalAlpha = 1;
  },
};
// warm light pools on every open shelf, with a lamp above each
function drawSpotlights() {
  for (const s of PARTS) {
    if (!state.sec[s.id].unlocked) continue;
    const r = s.shelf, horiz = r.w > r.h;
    for (let i = 0; i < 3; i++) {
      const x = horiz ? r.x + r.w * (i + 0.5) / 3 : r.x + r.w / 2, y = horiz ? r.y + r.h / 2 : r.y + r.h * (i + 0.5) / 3;
      ctx.globalAlpha = 0.16 + 0.04 * Math.sin(time * 2 + i); ctx.beginPath(); ctx.ellipse(x, y, horiz ? 30 : 22, horiz ? 20 : 30, 0, 0, Math.PI * 2); ctx.fillStyle = '#fff4b0'; ctx.fill();
      ctx.globalAlpha = 1; dRR(x - 5, (horiz ? r.y : y) - 12, 10, 6, 3, '#2b2350'); ctx.fillStyle = '#ffe58a'; ctx.fillRect(x - 3, (horiz ? r.y : y) - 7, 6, 2);
    }
  }
}
function drawDecor() {
  // RGB light strips along the inside of the walls (always on)
  const hue = (time * 40) % 360, right = worldW() - 18;
  ctx.save(); ctx.lineCap = 'round';
  // glow = a wide faint line under a bright thin one (cheaper than a blur)
  const strip = (x1, y1, x2, y2, off) => {
    const c = `hsl(${(hue + off) % 360},100%,62%)`;
    ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.globalAlpha = 0.25; ctx.lineWidth = 12; ctx.stroke();
    ctx.globalAlpha = 1; ctx.lineWidth = 4; ctx.stroke();
  };
  strip(19, 172, 19, 1000, 0); strip(right + 1, 172, right + 1, 1000, 120); strip(180, 1001, 420, 1001, 240);
  ctx.restore();
  // flat ones first (rugs), then the rest
  const shown = DECOR_ITEMS.filter(decorOn);
  for (const flat of [true, false]) for (const d of shown) {
    if ((d.id === 'chiprug') !== flat) continue;
    if (d.id === 'spotlights') { drawSpotlights(); continue; }
    const fn = DECOR_DRAW[d.id.startsWith('planter') ? 'planter' : d.id];
    if (!fn) continue;
    ctx.save(); ctx.translate(d.x, d.y); ctx.scale(d.s, d.s); fn(); ctx.restore();
  }
}
function drawHirePads() {
  for (const k in HIRE_PADS) {
    if (state.staff[k] || !staffAvailable(k)) continue;
    const pad = HIRE_PADS[k], r = padRect(pad), cost = STAFF[k].cost;
    const pct = state.staffPaid[k] / cost;
    rr(r.x, r.y + 5, r.w, r.h, 12); ctx.fillStyle = '#1f6fb2'; ctx.fill();
    rr(r.x, r.y, r.w, r.h, 12); ctx.fillStyle = '#8fd3ff'; ctx.fill();
    ctx.save(); rr(r.x, r.y, r.w, r.h, 12); ctx.clip();
    ctx.fillStyle = '#2ecc71'; ctx.fillRect(r.x, r.y, r.w * pct, r.h); ctx.restore();
    drawEmoji(STAFF[k].icon, r.x + 18, r.y + r.h / 2, 18);
    text('HIRE ' + pad.label, r.x + r.w / 2 + 10, r.y + 18, 9, '#123a5c');
    text(money$(Math.ceil(cost - state.staffPaid[k])), r.x + r.w / 2 + 10, r.y + 36, 15, '#123a5c');
  }
}

// Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = v => Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
const OUTLINE = 'rgba(43,35,80,.6)';
// A cardboard box (centred on x, y) with packing tape and a sticker in the section's colour
function drawCardboard(x, y, w, h, color) {
  const x0 = x - w / 2, y0 = y - h / 2;
  rr(x0, y0, w, h, 2.5); ctx.fillStyle = '#c99556'; ctx.fill();
  ctx.fillStyle = '#a8763d'; ctx.fillRect(x0 + 1, y0 + h - 3, w - 2, 2);            // shaded front edge
  ctx.fillStyle = '#ddb27a'; ctx.fillRect(x0 + 1, y0 + 1, w - 2, 2);                // light top edge
  ctx.fillStyle = 'rgba(240,215,160,.9)'; ctx.fillRect(x - 2.5, y0, 5, h);          // packing tape
  ctx.strokeStyle = 'rgba(120,80,35,.35)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(x0 + 2, y0 + h * 0.45); ctx.lineTo(x - 3, y0 + h * 0.45); ctx.moveTo(x + 3, y0 + h * 0.45); ctx.lineTo(x0 + w - 2, y0 + h * 0.45); ctx.stroke();   // flap seam
  rr(x0 + w - 8, y0 + h - 7, 6, 4.5, 1); ctx.fillStyle = color; ctx.fill();          // section sticker
  rr(x0, y0, w, h, 2.5); ctx.strokeStyle = '#7a5226'; ctx.lineWidth = 1.2; ctx.stroke();
}
function drawPerson(o, kind) {
  const x = o.x, y = o.y, face = o.face || 1;
  const ph = time * 12 + (o.x * 0.7 + o.y * 0.3) * 0.05;
  const walk = o.moving ? Math.sin(ph) : 0;
  const bob = o.moving ? -Math.abs(Math.sin(ph)) * 2.5 : Math.sin(time * 2 + x * 0.01) * 0.6;
  const stack = kind === 'player' ? state.carry : (o.carry || []);
  const shirt = kind === 'player' ? '#3a86ff' : o.shirt;
  const pants = kind === 'cust' ? (o.pants || '#2b2350') : '#2b2350';
  const skin = o.skin || '#f5d0a9';
  const hair = o.hair || '#2b1d0e';
  if (o.vip) drawVipGlow(o);
  // soft shadow
  const sg = ctx.createRadialGradient(x, y + 2, 2, x, y + 2, 17);
  sg.addColorStop(0, 'rgba(20,10,50,.34)'); sg.addColorStop(1, 'rgba(20,10,50,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(x, y + 2, 17, 7, 0, 0, Math.PI * 2); ctx.fill();
  // legs + shoes (step in turn while walking)
  const liftL = Math.max(0, walk) * 3, liftR = Math.max(0, -walk) * 3;
  ctx.fillStyle = pants;
  rr(x - 7, y - 13 - liftL, 6, 12, 3); ctx.fill();
  rr(x + 1, y - 13 - liftR, 6, 12, 3); ctx.fill();
  ctx.fillStyle = '#1d1640';
  ctx.beginPath(); ctx.ellipse(x - 4 + face, y - 1 - liftL, 4.5, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 4 + face, y - 1 - liftR, 4.5, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  // arms: swing while walking, lifted when holding boxes
  const shY = y - 26 + bob;
  const handsUp = stack.length > 0;
  const hand = side => handsUp
    ? { x: x + side * 9, y: y - 47 + bob }
    : { x: x + side * 13 + side * walk * face * 4, y: y - 13 + bob - Math.abs(walk) };
  const arm = side => {
    const h = hand(side);
    ctx.strokeStyle = shade(shirt, -0.12); ctx.lineWidth = 5.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + side * 9, shY); ctx.lineTo(h.x, h.y); ctx.stroke();
    ctx.beginPath(); ctx.arc(h.x, h.y, 3, 0, Math.PI * 2); ctx.fillStyle = skin; ctx.fill();
  };
  // long hair falls behind the head
  const hy = y - 40 + bob;
  if (kind === 'cust' && o.style === 1) { rr(x - 12, hy - 4, 24, 20, 9); ctx.fillStyle = hair; ctx.fill(); }
  // body with soft two-tone shading
  const bg = ctx.createLinearGradient(x, y - 31 + bob, x, y - 10 + bob);
  bg.addColorStop(0, shade(shirt, 0.18)); bg.addColorStop(1, shade(shirt, -0.12));
  rr(x - 11, y - 31 + bob, 22, 21, 8); ctx.fillStyle = bg; ctx.fill();
  ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.5; ctx.stroke();
  if (kind === 'player') {
    rr(x - 7, y - 28 + bob, 14, 15, 4); ctx.fillStyle = '#ffc83d'; ctx.fill(); ctx.strokeStyle = 'rgba(122,75,0,.5)'; ctx.lineWidth = 1; ctx.stroke();
    rr(x - 4, y - 25 + bob, 8, 4, 1.5); ctx.fillStyle = '#fff'; ctx.fill();
  } else if (kind === 'staff') {
    rr(x + 2, y - 27 + bob, 6, 4, 1.5); ctx.fillStyle = '#fff'; ctx.fill();
  }
  arm(-1); arm(1);
  // head
  ctx.beginPath(); ctx.arc(x, hy, 10.5, 0, Math.PI * 2); ctx.fillStyle = skin; ctx.fill();
  ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.5; ctx.stroke();
  // cheeks, eyes, mouth
  const ex = face * 2;
  ctx.fillStyle = 'rgba(255,120,140,.35)';
  ctx.beginPath(); ctx.arc(x - 6 + ex, hy + 4, 2.2, 0, Math.PI * 2); ctx.arc(x + 6 + ex, hy + 4, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2350';
  ctx.beginPath(); ctx.arc(x - 3.5 + ex, hy + 0.5, 1.9, 0, Math.PI * 2); ctx.arc(x + 3.5 + ex, hy + 0.5, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x - 2.9 + ex, hy - 0.2, 0.7, 0, Math.PI * 2); ctx.arc(x + 4.1 + ex, hy - 0.2, 0.7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2b2350'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
  ctx.beginPath();
  if (o.mood === 'sad' && o.moodT < 1.5) ctx.arc(x + ex, hy + 7, 2.6, Math.PI * 1.15, Math.PI * 1.85);
  else ctx.arc(x + ex, hy + 3.6, 2.6, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  // hair, or a cap for you and the staff
  if (kind === 'cust') {
    ctx.fillStyle = hair;
    ctx.beginPath(); ctx.arc(x, hy - 1.5, 11, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x - face * 3, hy - 7, 7, 3.5, -face * 0.3, 0, Math.PI * 2); ctx.fill();   // fringe
    if (o.style === 2) { ctx.beginPath(); ctx.arc(x, hy - 13, 4.5, 0, Math.PI * 2); ctx.fill(); }          // bun
    if (o.style === 3) for (const dx of [-7, -2.5, 2.5, 7]) { ctx.beginPath(); ctx.arc(x + dx, hy - 9.5, 3.4, 0, Math.PI * 2); ctx.fill(); }   // curls
  } else {
    const cap = kind === 'player' ? '#ff5a5f' : (o.cap || hair);
    ctx.fillStyle = cap;
    ctx.beginPath(); ctx.arc(x, hy - 2, 11, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.2; ctx.stroke();
    rr(x + face * 5 - 7, hy - 5, 14, 4, 2); ctx.fillStyle = shade(cap.startsWith('#') ? cap : '#ff5a5f', -0.15); ctx.fill();   // brim
  }
  // carried boxes
  for (let i = 0; i < stack.length; i++) {
    const by = y - 60 + bob - i * 12;
    drawCardboard(x, by, 22, 13, SEC[stack[i]].color);
  }
  if (kind === 'player' && stack.length >= carryCap()) outlinedText('FULL', x, y - 68 - stack.length * 12, 11, '#fff');
  if (o.carryPC) drawEmoji('🖥️', x + 14, y - 20, 16);
  if (kind === 'cust' && o.cart.length && o.state !== 'shop') drawEmoji('🛍️', x + 15, y - 14 + bob, 14);
  if (kind === 'player') outlinedText('YOU', x, y + 14, 10, '#fff', '#3a86ff');
  if (o.vip) drawVipFront(o, hy, ex);
}

function drawBubble(c) {
  if (c.vip && c.state === 'shop' && !(c.mood && c.moodT < 1.5)) { drawVipList(c); return; }
  let icon = null, red = false;
  if (c.mood && c.moodT < 1.5) icon = c.mood === 'happy' ? '😄' : '😠';
  else if (c.state === 'shop' && c.idx < c.wants.length) { icon = SEC[c.wants[c.idx]].icon; red = c.waiting; }
  else if (c.state === 'svc') { if (!c.path.length) return; icon = c.job ? JOBS[c.job.type].icon : '🛠️'; }
  else if (c.state === 'queue') icon = '💳';
  if (!icon) return;
  const x = c.x + 16, y = c.y - 62;
  ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2);
  ctx.fillStyle = red ? '#ffe1e2' : '#fff'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = red ? '#ff5a5f' : '#d9d2f5'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 8, y + 10); ctx.lineTo(x - 14, y + 18); ctx.lineTo(x - 2, y + 13); ctx.fill();
  drawEmoji(icon, x, y, 16);
  if (red) outlinedText('!', x + 14, y - 12, 14, '#ff5a5f', '#fff');
}

// A small timer beside your box stack while you wait for boxes to go back in the crate
function drawReturnTimer() {
  if (!returnCrate || returnWait <= 0 || returnWait >= RETURN_DELAY) return;
  const p = state.player, k = returnWait / RETURN_DELAY;
  const x = p.x + 24, y = p.y - 62;
  ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.strokeStyle = '#2b2350'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, 8, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.closePath();
  ctx.fillStyle = '#ffc83d'; ctx.fill();
}
function drawFx() {
  let target = null;
  const ease = q => 1 - Math.pow(1 - q, 3);
  for (const f of fx) {
    if (f.t < 0 && f.type !== 'coin') continue;
    if (f.type === 'text') {
      const life = f.life || 1.2, k = f.t / life;
      const sc = f.big ? 1 + 0.35 * Math.max(0, 1 - k * 4) : 1 + 0.2 * Math.max(0, 1 - k * 5);
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, k - 0.55) / 0.45);
      const fx0 = f.follow ? state.player.x : f.x, fy0 = f.follow ? state.player.y - 58 : f.y;
      ctx.save(); ctx.translate(fx0, fy0 - k * 46); ctx.scale(sc, sc);
      outlinedText(f.text, 0, 0, f.big ? 26 : f.bad ? 15 : 18, f.bad ? '#ffb3b5' : f.big ? '#ffe17a' : '#7ef0a8', f.bad ? '#9b1c22' : f.big ? '#8a5a00' : '#1e5e36');
      ctx.restore();
    } else if (f.type === 'burst') {
      const x = f.x + f.vx * f.t, y = f.y + f.vy * f.t + 260 * f.t * f.t;
      ctx.globalAlpha = Math.min(1, 2 - 2 * f.t / f.life);
      ctx.beginPath(); ctx.ellipse(x, y, 6 * Math.abs(Math.cos(f.t * 12)) + 1.5, 6, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#ffc83d'; ctx.fill(); ctx.strokeStyle = '#d99a00'; ctx.lineWidth = 1.5; ctx.stroke();
    } else if (f.type === 'fly') {
      target = target || moneyTarget();
      const k = ease(Math.min(1, f.t / f.life));
      ctx.beginPath(); ctx.arc(f.x + (target.x - f.x) * k, f.y + (target.y - f.y) * k - Math.sin(k * Math.PI) * 30, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffc83d'; ctx.fill(); ctx.strokeStyle = '#d99a00'; ctx.lineWidth = 1.2; ctx.stroke();
    } else if (f.type === 'puff') {
      const k = f.t / f.life;
      ctx.globalAlpha = 1 - k; ctx.fillStyle = '#fff';
      for (let a = 0; a < 6; a++) { const ang = a / 6 * Math.PI * 2; ctx.beginPath(); ctx.arc(f.x + Math.cos(ang) * k * 18, f.y + Math.sin(ang) * k * 9, 3 + 4 * k, 0, Math.PI * 2); ctx.fill(); }
    } else if (f.type === 'plus') {
      const k = f.t / f.life;
      ctx.globalAlpha = 1 - Math.max(0, k - 0.5) / 0.5;
      outlinedText('+1', f.x, f.y - k * 22, 13, '#fff', shade(f.color, -0.35));
    } else if (f.type === 'ring') {
      const k = f.t / f.life, r = f.r;
      ctx.globalAlpha = 1 - k; ctx.lineWidth = 6; ctx.strokeStyle = '#ffc83d';
      rr(r.x - 22 * k, r.y - 22 * k, r.w + 44 * k, r.h + 44 * k, 14); ctx.stroke();
    } else if (f.type === 'confetti') {
      const x = f.x + f.vx * f.t, y = f.y + f.vy * f.t + 200 * f.t * f.t;
      ctx.globalAlpha = Math.min(1, 2.5 - 2.5 * f.t / f.life);
      ctx.save(); ctx.translate(x, y); ctx.rotate(f.t * f.spin); ctx.fillStyle = f.c; ctx.fillRect(-4, -2.5, 8, 5); ctx.restore();
    } else if (f.type === 'box') {
      const k = Math.min(1, f.t / (f.life || 0.6));
      const bx = f.x + (f.tx - f.x) * k, by = f.y + (f.ty - f.y) * k - Math.sin(k * Math.PI) * 40;
      if (f.carried) drawCardboard(bx, by, 20, 13, f.color);
      else { rr(bx - 9, by - 7, 18, 14, 3); ctx.fillStyle = f.color; ctx.fill(); }
    } else if (f.type === 'bill') {
      const k = Math.min(1, f.t / f.life), e = ease(k), arc = Math.sin(k * Math.PI);
      const tx = state.player.x, ty = state.player.y - 22;
      const bx = f.x + (tx - f.x) * e + f.side * arc, by = f.y + (ty - f.y) * e - arc * 50;
      ctx.save(); ctx.translate(bx, by); ctx.rotate(f.side * 0.02 + k * 2);
      const sc = 1 - 0.25 * k; ctx.scale(sc, sc * Math.cos(k * 14));
      rr(-11, -6, 22, 12, 2); ctx.fillStyle = '#2ecc71'; ctx.fill(); ctx.strokeStyle = '#1e7a45'; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fillStyle = '#c9f5da'; ctx.fill();
      ctx.restore();
    } else if (f.type === 'tick') {
      const k = f.t / f.life;
      ctx.globalAlpha = 1 - k;
      outlinedText('+', f.x, f.y - k * 40, 14, '#7ef0a8', '#1e5e36');
    } else if (f.type === 'coin') {
      if (f.t < 0) continue;
      const k = f.t / 0.6;
      drawEmoji('🪙', f.x + (f.tx - f.x) * k, f.y + (f.ty - f.y) * k - Math.sin(k * Math.PI) * 30, 14);
    } else if (f.type === 'spark') {
      ctx.globalAlpha = 1 - f.t / 0.6;
      drawEmoji('✨', f.x, f.y - f.t * 30, 12);
    }
    ctx.globalAlpha = 1;
  }
}

// ---------- First-time tutorial ----------
// A short checklist for new players. Each step points the arrow, pays a small reward and moves on.
const TUT_STEPS = [
  { icon: '🖱️', text: 'Walk to the stockroom and grab some mice', reward: 10, target: () => SEC.acc.crate, check: () => state.carry.includes('acc') },
  { icon: '📦', text: 'Put the mice on the Accessories shelf', reward: 10, target: () => SEC.acc.stockSpot, event: 'restock' },
  { icon: '🧾', text: 'Stand at the register to check out a shopper', reward: 20, target: () => REG[0], event: 'serve' },
  { icon: '💵', text: 'Keep stocking and checking out until you have $120', reward: 20, check: () => state.money >= 120 || state.sec.case.unlocked },
  { icon: '🗄️', text: 'Stand on the pad to unlock PC Cases', reward: 30, target: () => SEC.case.pad, check: () => state.sec.case.unlocked },
  { icon: '⬆️', text: 'Open Upgrades and level up a section', reward: 50, event: 'level', upgrades: true },
];
function tutActive() { return state.tut && state.tut.step >= 0 && state.tut.step < TUT_STEPS.length; }
function tutAdvance() {
  const st = TUT_STEPS[state.tut.step];
  state.tut.step++;
  bank(st.reward, state.player.x, state.player.y - 40);
  const done = $('#tutDone');
  done.textContent = `✅ Done! +${money$(st.reward)}`;
  done.classList.remove('show'); void done.offsetWidth; done.classList.add('show');
  if (state.tut.step >= TUT_STEPS.length) { later(900, () => { toast('🎉 Tutorial complete! Your store is all yours'); confetti(); }); }
  save();
}
function tutEvent(kind) {
  if (!tutActive()) return;
  if (TUT_STEPS[state.tut.step].event === kind) tutAdvance();
}
function updateTutorial() {
  const on = tutActive();
  document.body.classList.toggle('tut-on', on);
  const card = $('#tutCard');
  card.classList.toggle('show', on);
  const st = on && TUT_STEPS[state.tut.step];
  $('#tutBubble').classList.toggle('show', !!(st && st.upgrades && $('#modal').classList.contains('hidden')));
  $('#upgradeBtn').classList.toggle('tut-glow', !!(st && st.upgrades));
  if (!on) return;
  if (st.check && st.check()) { tutAdvance(); return updateTutorial(); }
  const n = state.tut.step + 1, html = `<div class="t-head"><span>Getting started</span><span>${n}/${TUT_STEPS.length}</span></div>
    <div class="t-step">${st.icon} ${st.text}</div><div class="t-bar"><i style="width:${(n - 1) / TUT_STEPS.length * 100}%"></i></div>
    <div class="t-reward">Reward: ${money$(st.reward)}</div><button class="t-skip" data-act="tutSkip">Skip</button>`;
  if (card.dataset.html !== html) { card.innerHTML = html; card.dataset.html = html; }
}
// The welcome card for a brand-new player: name the store, then start (or skip) the tutorial
function showWelcome() {
  showModal(`<div class="emoji small">🏪</div><h2>Welcome, new owner!</h2>
    <p>You just opened a small PC parts store. Stock the shelves, check out shoppers, and grow it into a megastore.</p>
    <div class="name-card"><div class="lbl">🏪 Name your store</div><div class="sub">You can change it later in Settings</div>
    <div class="name-field"><input id="nameInput" maxlength="14" value="${state.storeName.replace(/"/g, '&quot;')}"><span class="count" id="nameCount">${state.storeName.length}/14</span><span class="pen">✏️</span></div></div>
    <button class="btn green" data-act="tutStart">Open my store! 🎉</button>
    <button class="btn disabled" data-act="tutSkipWelcome">Skip the tutorial</button>`);
  const x = $('#modalCard .modal-x'); if (x) x.remove();
  const inp = $('#nameInput'), cnt = $('#nameCount');
  if (inp && cnt) inp.addEventListener('input', () => { cnt.textContent = `${inp.value.length}/14`; });
}
function welcomeName() { const v = (($('#nameInput') || {}).value || '').trim(); if (v) state.storeName = v.slice(0, 14); }

// ---------- One-time tips ----------
// A short card the first time each system shows up (after the tutorial, one at a time, never over another menu)
const TIPS = [
  { id: 'svc', when: () => state.sec.svc.unlocked, emoji: '🛠️', title: 'Service Station open!', lines: [
    ['👤', 'Some shoppers now ask for a repair, an upgrade or a full PC build.'],
    ['⭕', 'Stand in the pink circle to work on it. Parts come straight out of stock.'],
    ['💰', 'Builds pay the most. Hire a Tech to do them for you.']] },
  { id: 'cashier', when: () => state.staff.cashier, emoji: '🧑‍💼', title: 'Your first hire!', lines: [
    ['🧾', 'Cass checks out Lane 2, so you can keep restocking.'],
    ['💵', 'Staff sales stack up as cash on the counter. Walk over it to collect.'],
    ['⬆️', 'Upgrade your staff in the Upgrades menu.']] },
  { id: 'stockout', when: () => unlockedParts().some(s => state.crates[s.id] <= 0), emoji: '🚚', title: 'A crate ran empty', lines: [
    ['📦', 'The stockroom only holds so much. A truck brings more on a timer.'],
    ['⏱️', 'The stockroom sign shows when the next delivery comes.'],
    ['⬆️', 'Bigger Deliveries and Faster Trucks in Upgrades keep you stocked.']] },
  { id: 'expand', when: () => state.expanded, emoji: '🧱', title: 'Your store just got bigger!', lines: [
    ['🧠', 'The new wing has CPUs, RAM & Storage and Gaming Chairs to unlock.'],
    ['✨', 'Store upgrades in the Upgrades menu boost the whole store.'],
    ['☕', 'Build a Staff Break Room on the pad in the corner to speed up your staff.']] },
  { id: 'star', when: () => state.achDone.length > 0, emoji: '⭐', title: 'You earned a Star!', lines: [
    ['📋', 'Claim it in Missions. Achievements and goals are listed there.'],
    ['⭐', 'Stars add 5% to all your prices, forever.'],
    ['🛍️', 'Spend them on perks in the Star Shop (the ⭐ button).']] },
  { id: 'franchise', when: () => allSectionsOpen(), emoji: '🏬', title: 'Every section is open!', lines: [
    ['💰', 'Your next goal: Franchise into a bigger store (in Upgrades).'],
    ['⭐', 'You start over in a fancier store and keep your Stars.'],
    ['🚀', 'Stars boost every price, so each store grows faster.']] },
];
function checkTips() {
  if (!state.tipsSeen) { state.tipsSeen = TIPS.filter(t => t.when()).map(t => t.id); return; }   // don't explain what a player already has
  if (tutActive() || state.tut.step < 0 || !$('#modal').classList.contains('hidden')) return;
  const t = TIPS.find(x => !state.tipsSeen.includes(x.id) && x.when());
  if (!t) return;
  state.tipsSeen.push(t.id);
  showModal(`<div class="emoji">${t.emoji}</div><h2>${t.title}</h2>
    <ul class="tip-list">${t.lines.map(([i, l]) => `<li><span>${i}</span><span>${l}</span></li>`).join('')}</ul>
    <button class="btn green" data-act="close">Got it!</button>`);
  save();
}

// ---------- Objective arrow (tutorial help) ----------
function objective() {
  const ts = tutActive() && TUT_STEPS[state.tut.step];
  if (ts && ts.target) return { pt: ts.target(), text: '' };
  const vo = vipObjective();
  if (vo) return vo;
  const p = state.player;
  const atReg = dist(p, REG[0]) < REG_RADIUS || dist(p, REG[1]) < REG_RADIUS;
  const carried = state.carry[0];
  if (carried) {
    const s = SEC[carried];
    if (state.sec[carried].stock < shelfCap(carried)) return { pt: s.stockSpot, text: `Put the ${s.items} on the ${s.name} shelf` };
  }
  const leftover = state.carry.find(id => !boxUsable(id));
  if (leftover) { const s = SEC[leftover]; return { pt: s.crate, text: `${s.name} shelf is full: return the ${s.items} to the stockroom` }; }
  if (queues[0].length && !state.staff.cashier && !state.staff.cashier2) return atReg ? { pt: REG[0], text: 'Stay here to check out the line' } : { pt: REG[0], text: 'Go to the register to check out customers' };
  const piled = state.piles[0] + state.piles[1];
  if (piled >= Math.max(50, state.rate * 40)) {
    const l = state.piles[1] > state.piles[0] ? 1 : 0;
    if (dist(p, REG[l]) > REG_RADIUS) return { pt: REG[l], text: `Collect the ${money$(piled)} at the checkout` };
  }
  if (state.benchPile >= Math.max(50, state.rate * 40) && dist(p, BENCH_PILE) > 70) return { pt: BENCH_PILE, text: `Collect the ${money$(state.benchPile)} at the Service Station` };
  const jc = currentJobCustomer();
  if (jc && jc.job) {
    const J = JOBS[jc.job.type], missing = missingParts(jc.job);
    if (missing.length && !state.staff.tech) {
      const carrying = missing.find(id => state.carry.includes(id));
      if (carrying) return { pt: { x: SEC.svc.bench.x + SEC.svc.bench.w / 2, y: SEC.svc.bench.y + SEC.svc.bench.h + 8 }, text: `Bring the ${SEC[carrying].item} to the Service Station` };
      if (missing.some(partInStock)) { if (dist(p, SEC.svc.workPad) > 34) return { pt: SEC.svc.workPad, text: `A ${J.name.toLowerCase()} is waiting. Stand in the circle and the parts come out of stock` }; }
      else return { pt: SEC[missing[0]].crate, text: `${J.name} job needs a ${SEC[missing[0]].item}: wait for the next delivery` };
    } else if (!missing.length && !state.staff.tech && dist(p, SEC.svc.workPad) > 34) return { pt: SEC.svc.workPad, text: `A ${J.name.toLowerCase()} is ready. Go work on it!` };
  }
  const next = SECTIONS.find(s => !state.sec[s.id].unlocked);
  if (next && next.wing && !state.expanded) {
    if (state.money >= EXPANSION.cost - state.expandPaid) return { pt: EXPANSION.pad, text: 'Stand on the pad to expand your store' };
  } else if (next && state.money >= next.unlock - state.sec[next.id].paid) return { pt: next.pad, text: `Stand on the pad to unlock ${next.name}` };
  if (state.expanded && !breakLv() && state.money >= BREAK_ROOM.cost - state.breakPaid && !inRect(p, padRect(BREAK_ROOM.pad)) && Object.values(state.staff).some(Boolean))
    return { pt: BREAK_ROOM.pad, text: 'Stand on the pad to build a Staff Break Room' };
  for (const k in HIRE_PADS) {
    if (!state.staff[k] && staffAvailable(k) && state.money >= staffRemaining(k) && !inRect(p, padRect(HIRE_PADS[k])))
      return { pt: HIRE_PADS[k], text: k === 'cashier2' ? 'Stand on the pad to hire a second cashier' : `Stand on the pad to hire a ${HIRE_PADS[k].label.toLowerCase()}` };
  }
  const low = unlockedParts().find(s => state.sec[s.id].stock === 0) || (state.carry.length === 0 && unlockedParts().find(s => state.sec[s.id].stock < 2));
  if (low && state.carry.length < carryCap()) {
    if (state.crates[low.id] <= 0) return { pt: { x: DOCK_X, y: 60 }, text: `Out of ${low.items}! ${truckStatus()}` };
    return { pt: low.crate, text: `Grab ${low.items} from the stockroom` };
  }
  return null;
}
let currentObjective = null;
function drawObjective() {
  const o = currentObjective;
  if (!o) return;
  const p = state.player;
  const d = dist(p, o.pt);
  // pulsing ring on the target
  ctx.beginPath(); ctx.arc(o.pt.x, o.pt.y, 30 + 6 * Math.sin(time * 6), 0, Math.PI * 2);
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,200,61,.9)'; ctx.stroke();
  if (d < 50) return;
  const aim = viaDoor(p, o.pt);
  const a = Math.atan2(aim.y - p.y, aim.x - p.x);
  const ax = p.x + Math.cos(a) * 42, ay = p.y - 14 + Math.sin(a) * 42;
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(a);
  ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -11); ctx.lineTo(-3, 0); ctx.lineTo(-8, 11); ctx.closePath();
  ctx.fillStyle = '#ffc83d'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#6b4200'; ctx.stroke();
  ctx.restore();
}

// ---------- Joystick ----------
const joy = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
const JOY_R = 55;
canvas.addEventListener('pointerdown', e => {
  if (joy.active) return;
  joy.active = true; joy.id = e.pointerId;
  joy.ox = joy.x = e.clientX; joy.oy = joy.y = e.clientY;
  canvas.setPointerCapture(e.pointerId);
  moveJoy(e);
});
canvas.addEventListener('pointermove', e => { if (joy.active && e.pointerId === joy.id) moveJoy(e); });
function endJoy(e) {
  if (!joy.active || e.pointerId !== joy.id) return;
  joy.active = false; input.x = input.y = 0;
}
canvas.addEventListener('pointerup', endJoy);
canvas.addEventListener('pointercancel', endJoy);
function moveJoy(e) {
  let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy;
  const d = Math.hypot(dx, dy);
  if (d > JOY_R) { dx = dx / d * JOY_R; dy = dy / d * JOY_R; }
  const mag = Math.min(1, d / JOY_R);
  input.x = d > 6 ? dx / (Math.hypot(dx, dy) || 1) * mag : 0;
  input.y = d > 6 ? dy / (Math.hypot(dx, dy) || 1) * mag : 0;
}
const keys = new Set();
window.addEventListener('keydown', e => { keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key); });
window.addEventListener('keyup', e => { keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); });
window.addEventListener('blur', () => keys.clear());

// ---------- HUD ----------
const $ = sel => document.querySelector(sel);
let lastMoneyText = '';
let shownMoney = NaN;
function cashGlow() { const m = $('#money'); m.classList.remove('bump', 'cash-glow'); void m.offsetWidth; m.classList.add('bump', 'cash-glow'); }
function bumpMoney() { const m = $('#money'); m.classList.remove('bump'); void m.offsetWidth; m.classList.add('bump'); }
let hudTimer = 0;
function updateHud(dt) {
  boostStreak();   // opening the game counts toward the 2× Income login streak
  if (!(shownMoney <= state.money)) shownMoney = state.money;   // spending shows at once
  else if (shownMoney < state.money && time >= moneyHoldUntil) shownMoney = Math.min(state.money, shownMoney + Math.max(1, (state.money - shownMoney) * Math.min(1, dt * 6)));
  const mt = fmt(Math.floor(shownMoney));
  if (mt !== lastMoneyText) { $('#moneyVal').textContent = mt; lastMoneyText = mt; }
  hudTimer += dt;
  if (hudTimer < 0.25) return;
  hudTimer = 0;
  $('#incomeVal').textContent = money$(state.rate * 60);
  $('#storeName').textContent = (adminActive() ? `🛠️ ADMIN${adminSpeed() > 1 ? ' ' + adminSpeed() + 'x' : ''} · ` : '') + state.storeName;
  currentObjective = tutActive() || state.lifetime < 4000 || vipNeedsYou() || (queues[0].length && !state.staff.cashier) || state.carry.some(id => !boxUsable(id)) ? objective() : null;
  const hint = $('#hint');
  hint.textContent = currentObjective ? currentObjective.text : '';
  hint.classList.toggle('show', !!(currentObjective && currentObjective.text) && !tutActive());   // the tutorial card replaces the hint line
  updateTutorial();
  checkVipIntro();
  checkLogin();
  checkRushReward();
  checkTips();
  // 2× Income button, the daily gift button and the ad chips (none during the tutorial)
  const playing = !tutActive() && state.tut.step >= 0;
  const bb = $('#boostBtn'), b = state.boost;
  bb.classList.toggle('hidden', !playing);
  bb.classList.toggle('on', b.left > 0);
  const bt = b.left > 0 ? `⚡ 2× · ${fmtClock(b.left)}` : `${state.noAds ? '⚡' : '📺'} 2× Income`;
  if (bb.textContent !== bt) bb.textContent = bt;
  document.body.classList.toggle('boost-on', playing);
  const vipBanner = !rushEvent && time < vipBannerUntil;
  document.body.classList.toggle('event-on', !!rushEvent || vipBanner);
  $('#giftBtn').classList.toggle('hidden', !playing);
  $('#giftBtn').classList.toggle('alert', loginReady());
  updateChips();
  const bl = $('#boostLeft'), bar = $('#boostBar');
  if (bl) bl.textContent = b.left > 0 ? fmtClock(b.left) + ' left' : 'Not running';
  if (bar) bar.style.width = (b.left / BOOST_MAX * 100) + '%';
  $('#income').classList.toggle('boosted', b.left > 0);
  $('#upgradeBtn').classList.toggle('alert', anyAffordable() || canFranchise());
  updateMissions();
  checkDecor();
  $('#missionsBtn').classList.toggle('alert', anyClaimable());
  $('#starCount').textContent = state.stars;
  $('#starBtn').classList.toggle('alert', anyPerkAffordable());
  const eb = $('#eventBanner');
  eb.classList.toggle('show', !!rushEvent || vipBanner);
  eb.classList.toggle('vip', vipBanner);
  if (rushEvent) eb.innerHTML = withProductArt(`<b>${rushEvent.icon} ${rushEvent.name}</b> ${rushEvent.desc} · ${Math.ceil(eventLeft)}s`);
  else if (vipBanner && eb.dataset.vip !== vipBannerHtml) { eb.innerHTML = withProductArt(vipBannerHtml); eb.dataset.vip = vipBannerHtml; }
  if (!vipBanner) eb.dataset.vip = '';
  if (!$('#modal').classList.contains('hidden')) {
    document.querySelectorAll('#modalCard [data-cost]').forEach(b => b.classList.toggle('disabled', state.money < +b.dataset.cost));
  }
}
let rateTimer = 0;
function updateRate(dt) {
  rateTimer += dt;
  if (rateTimer >= 1) {
    state.rate = state.rate * 0.95 + (rateBucket / rateTimer) * 0.05;
    state.rateBase = (state.rateBase || state.rate) * 0.95 + (rateBucket / rateTimer / boostMult()) * 0.05;   // without the 2× boost
    rateBucket = 0; rateTimer = 0;
  }
}

// ---------- Upgrades panel ----------
function anyAffordable() {
  for (const s of SECTIONS) if (state.sec[s.id].unlocked && state.money >= levelCost(s.id)) return true;
  for (const k in STAFF) if (!state.staff[k] && staffAvailable(k) && state.money >= staffRemaining(k)) return true;
  if (state.speedLv < MAX_PLAYER_LV && state.money >= speedCost()) return true;
  if (state.carryLv < MAX_PLAYER_LV && state.money >= carryCost()) return true;
  if (state.deliveryLv < MAX_STOCKROOM_LV && state.money >= deliveryCost()) return true;
  if (state.truckLv < MAX_STOCKROOM_LV && state.money >= truckCost()) return true;
  for (const u of STAFF_UPGRADES) if (state.staff[u.staff] && staffLv(u.id) < u.max && state.money >= staffUpCost(u.id)) return true;
  if (state.expanded) for (const u of STORE_UPGRADES) if (storeLv(u.id) < u.max && state.money >= storeUpCost(u.id)) return true;
  if (breakLv() && breakLv() < BREAK_ROOM.max && state.money >= breakUpCost()) return true;
  return false;
}
function staffRemaining(k) { return STAFF[k].cost - (state.staffPaid[k] || 0); }
function staffAvailable(k) {
  if (k === 'tech') return state.sec.svc.unlocked;
  if (k === 'cashier2') return state.staff.cashier;
  return true;
}
function showUpgrades() {
  let html = `<div class="sheet-head"><h2>Upgrades</h2><button class="icon-btn small" data-act="close" aria-label="Close">✕</button></div>`;
  html += `<div class="group">Sections <span>Level up to raise prices</span></div>`;
  for (const s of SECTIONS) {
    const st = state.sec[s.id];
    if (!st.unlocked) {
      html += `<div class="item locked"><div class="avatar" style="--c:${s.color}">🔒</div><div class="info"><div class="title">${s.name}</div><div class="desc">${s.wing && !state.expanded ? 'Expand the store first, then unlock' : 'Unlock on the store floor'} for ${money$(s.unlock)}</div></div></div>`;
      continue;
    }
    const next = st.level + 1;
    const nm = MILESTONES.find(m => m > st.level);
    const cur = price(s.id);
    st.level++; const after = price(s.id); st.level--;
    html += `<div class="item"><div class="avatar" style="--c:${s.color}">${s.icon}</div>
      <div class="info"><div class="title">${s.name} <small>Lv ${st.level}</small></div>
      <div class="desc">${s.item}: ${money$(cur)} → <b>${money$(after)}</b>${nm ? ` · x2 at Lv ${nm}` : ''}${s.shelf ? ` · holds ${shelfCap(s.id)}` : ''}</div></div>
      <button class="btn green" data-act="level" data-id="${s.id}" data-cost="${levelCost(s.id)}">Lv ${next}<small>${money$(levelCost(s.id))}</small></button></div>`;
  }
  html += `<div class="group">Staff <span>They work while you play</span></div>`;
  for (const k in STAFF) {
    const s = STAFF[k];
    const avail = staffAvailable(k);
    html += `<div class="item ${state.staff[k] ? 'done' : ''}"><div class="avatar" style="--c:#ece8fb">${s.icon}</div>
      <div class="info"><div class="title">${s.name}</div><div class="desc">${avail ? s.desc + (HIRE_PADS[k] && !state.staff[k] ? ' · or hire on the store floor' : '') : k === 'cashier2' ? 'Hire Cashier Cass first' : 'Unlock the Service Station first'}</div></div>
      ${state.staff[k] ? '<button class="btn owned" disabled>Hired ✓</button>'
        : avail ? `<button class="btn green" data-act="hire" data-id="${k}" data-cost="${staffRemaining(k)}">Hire<small>${money$(staffRemaining(k))}</small></button>` : ''}</div>`;
    if (state.staff[k]) for (const u of STAFF_UPGRADES.filter(x => x.staff === k)) {
      const lv = staffLv(u.id);
      html += `<div class="item sub"><div class="avatar" style="--c:#fff4d1">${u.icon}</div>
        <div class="info"><div class="title">${u.title} <small>Lv ${lv}/${u.max}</small></div><div class="desc">${u.desc()}</div></div>
        ${lv >= u.max ? '<button class="btn owned" disabled>MAX</button>' : `<button class="btn green" data-act="staffUp" data-id="${u.id}" data-cost="${staffUpCost(u.id)}">Buy<small>${money$(staffUpCost(u.id))}</small></button>`}</div>`;
    }
  }
  html += `<div class="group">You</div>`;
  html += playerRow('speed', '👟', 'Running Shoes', `Walk speed Lv ${state.speedLv}/${MAX_PLAYER_LV}`, state.speedLv, speedCost());
  html += playerRow('carry', '📦', 'Bigger Arms', `Carry ${carryCap()} boxes${state.carryLv < MAX_PLAYER_LV ? ` → ${carryCap() + 2}` : ''}`, state.carryLv, carryCost());
  html += `<div class="group">Stockroom <span>Deliveries every ${truckInterval()}s</span></div>`;
  html += cappedRow('delivery', '📦', 'Bigger Deliveries', `Crates hold ${crateMax()}${state.deliveryLv < MAX_STOCKROOM_LV ? ` → ${crateMax() + 8}` : ''}`, state.deliveryLv, MAX_STOCKROOM_LV, deliveryCost());
  html += cappedRow('truck', '🚚', 'Faster Trucks', `A truck every ${truckInterval()}s${state.truckLv < MAX_STOCKROOM_LV ? ` → ${Math.max(15, truckInterval() - 5)}s` : ''}`, state.truckLv, MAX_STOCKROOM_LV, truckCost());
  html += `<div class="group">Store <span>Big upgrades for a finished store</span></div>`;
  {
    const lv = breakLv(), nextName = BREAK_ROOM.levels[lv];
    const desc = !state.expanded ? 'Expand the store first'
      : !lv ? `Build it on the pad in the new wing for ${money$(BREAK_ROOM.cost)}. Staff work 5% faster`
      : `Staff work ${Math.round((staffBoost() - 1) * 100)}% faster${lv < BREAK_ROOM.max ? ` → ${Math.round(staffBoost() * 100 - 95)}% with a ${nextName}` : ''}`;
    html += `<div class="item ${state.expanded ? '' : 'locked'}"><div class="avatar" style="--c:#fff1d6">${state.expanded ? '☕' : '🔒'}</div>
      <div class="info"><div class="title">Staff Break Room <small>Lv ${lv}/${BREAK_ROOM.max}</small></div><div class="desc">${desc}</div></div>
      ${!state.expanded || !lv ? '' : lv >= BREAK_ROOM.max ? '<button class="btn owned" disabled>MAX</button>' : `<button class="btn green" data-act="breakUp" data-cost="${breakUpCost()}">Buy<small>${money$(breakUpCost())}</small></button>`}</div>`;
  }
  for (const u of STORE_UPGRADES) {
    const lv = storeLv(u.id);
    html += `<div class="item ${state.expanded ? '' : 'locked'}"><div class="avatar" style="--c:#ffe9f2">${state.expanded ? u.icon : '🔒'}</div>
      <div class="info"><div class="title">${u.title} <small>Lv ${lv}/${u.max}</small></div><div class="desc">${state.expanded ? u.desc(lv) : 'Expand the store first'}</div></div>
      ${!state.expanded ? '' : lv >= u.max ? '<button class="btn owned" disabled>MAX</button>' : `<button class="btn green" data-act="storeUp" data-id="${u.id}" data-cost="${storeUpCost(u.id)}">Buy<small>${money$(storeUpCost(u.id))}</small></button>`}</div>`;
  }
  html += franchiseHtml();
  showModal(html, true);
  $('#modalCard').dataset.panel = 'upgrades';
  updateHud(1);
}
function cappedRow(act, icon, title, desc, lv, max, cost) {
  return `<div class="item"><div class="avatar" style="--c:#fff1d6">${icon}</div>
    <div class="info"><div class="title">${title} <small>Lv ${lv}/${max}</small></div><div class="desc">${desc}</div></div>
    ${lv >= max ? '<button class="btn owned" disabled>MAX</button>' : `<button class="btn green" data-act="${act}" data-cost="${cost}">Buy<small>${money$(cost)}</small></button>`}</div>`;
}
function playerRow(act, icon, title, desc, lv, cost) {
  return `<div class="item"><div class="avatar" style="--c:#dff1ff">${icon}</div>
    <div class="info"><div class="title">${title}</div><div class="desc">${desc}</div></div>
    ${lv >= MAX_PLAYER_LV ? '<button class="btn owned" disabled>MAX</button>' : `<button class="btn green" data-act="${act}" data-cost="${cost}">Buy<small>${money$(cost)}</small></button>`}</div>`;
}
function spend(amount) {
  if (state.money + 1e-9 < amount) return false;
  state.money = Math.max(0, state.money - amount);
  return true;
}

// ---------- FX & UI helpers ----------
function confetti() {
  const colors = ['#ffc83d', '#2ecc71', '#ff5a5f', '#7fd4ff', '#c3a6ff', '#ff8fb1'];
  for (let i = 0; i < 36; i++) {
    const c = document.createElement('div');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.top = -20 - Math.random() * 80 + 'px';
    c.style.background = colors[i % colors.length];
    c.style.animationDelay = Math.random() * 0.4 + 's';
    $('#fx').appendChild(c);
    setTimeout(() => c.remove(), 2000);
  }
}
function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = withProductArt(escapeHtml(msg));
  const box = $('#toasts');
  while (box.children.length >= 3) box.firstChild.remove();
  box.appendChild(el);
  setTimeout(() => el.remove(), 2700);
}
function showModal(html, sheet = false) {
  // pop-ups get a close button in the corner (full menus have one in their header)
  if (!sheet) html = '<button class="icon-btn small modal-x" data-act="close" aria-label="Close">✕</button>' + html;
  const card = $('#modalCard');
  const refreshing = sheet && !$('#modal').classList.contains('hidden') && card.classList.contains('sheet');
  const scroll = refreshing ? card.scrollTop : 0;
  card.innerHTML = withProductArt(html);
  card.dataset.panel = '';
  card.scrollTop = scroll;
  $('#modalCard').classList.toggle('sheet', sheet);
  $('#modal').classList.toggle('as-sheet', sheet);
  $('#modal').classList.remove('hidden');
  input.x = input.y = 0;
}
function closeModal() {
  const card = $('#modalCard'), was = !$('#modal').classList.contains('hidden') && card.dataset.panel;
  card.dataset.panel = '';
  $('#modal').classList.add('hidden');
  if (was === 'upgrades') maybeInterstitial();   // closing Upgrades is a natural break for a full-screen ad
}
function showSettings() {
  showModal(`
    <div class="emoji small">⚙️</div><h2>Settings</h2>
    <div class="name-card">
      <div class="lbl">🏪 Your store's name</div>
      <div class="sub">Shown on the rug in your store and at the top of the screen</div>
      <div class="name-field"><input id="nameInput" maxlength="14" value="${state.storeName.replace(/"/g, '&quot;')}"><span class="count" id="nameCount">${state.storeName.length}/14</span><span class="pen">✏️</span></div>
      <button class="btn green" data-act="saveName">Save name</button>
    </div>
    <div class="set-group">Game</div>
    <button class="btn" data-act="toggleSound">Sound: ${state.sound ? 'ON 🔊' : 'OFF 🔇'}</button>
    <button class="btn" data-act="toggleHaptics">Vibration: ${state.haptics ? 'ON 📳' : 'OFF 📴'}</button>
    <button class="btn" data-act="admin">🛠️ Admin tools (testing)</button>
    <div class="set-group">Help</div>
    <button class="btn" data-act="bugReport">🐞 Report a bug</button>
    <button class="btn danger" data-act="askReset">Reset all progress</button>
    <button class="btn disabled" data-act="close">Close</button>`);
  // the character count follows what you type
  const inp = $('#nameInput'), cnt = $('#nameCount');
  if (inp && cnt) inp.addEventListener('input', () => { cnt.textContent = `${inp.value.length}/14`; });
}

// ---------- Bug reports ----------
// "Report a bug" in Settings sends a short report to a Google Form, whose answers land in the owner's Google Sheet.
// Reports wait in a queue (its own localStorage key, so it survives Franchise and reset) until they send:
// offline, or before BUG_FORM.url is filled in, they stay queued and go out later (flushBugs on load, on
// reconnect and on returning to the app). At most BUG_LIMIT reports an hour. No name, email or account is sent.
const GAME_VERSION = 'v36';   // shown in bug reports; keep it in step with the sw.js cache name
const BUG_FORM = {
  url: '',   // placeholder: the form's https://docs.google.com/forms/d/e/<id>/formResponse address
  fields: { type: 'entry.0', text: 'entry.0', version: 'entry.0', device: 'entry.0', store: 'entry.0' },   // each question's entry id
};
const BUG_KEY = SAVE_KEY + '_bugs', BUG_LIMIT = 3, BUG_MAX = 500;
const BUG_TYPES = { broke: '💥 Something broke', lost: '💾 Lost progress', looks: '🎨 Looks wrong', other: '💬 Something else' };
function bugData() {
  try { const d = JSON.parse(lsGet(BUG_KEY) || '{}'); return { queue: Array.isArray(d.queue) ? d.queue : [], sent: Array.isArray(d.sent) ? d.sent : [] }; }
  catch (e) { return { queue: [], sent: [] }; }
}
function setBugData(d) { lsSet(BUG_KEY, JSON.stringify(d)); }
function bugDevice() {
  const ua = navigator.userAgent, os = (ua.match(/OS (\d+[_.]\d+)/) || [])[1];
  const kind = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : 'Other';
  return `${kind}${os ? ' iOS ' + os.replace('_', '.') : ''}, ${screen.width}x${screen.height}${window.Capacitor ? ', app' : ', web'}`;
}
function bugStore() {
  const open = SECTIONS.filter(s => state.sec[s.id] && state.sec[s.id].unlocked).length;
  return `${theme().name}, ${open} of ${SECTIONS.length} sections, ${money$(state.money)}, ${state.franchises} franchises, ${fmtTime(state.playTime)} played`;
}
function showBugReport() {
  showModal(`<div class="emoji small">🐞</div><h2>Report a bug</h2>
    <p class="sheet-p">Tell us what went wrong. It goes straight to the developer.</p>
    <div class="bug-lbl">What happened?</div>
    <div class="bug-cats">${Object.entries(BUG_TYPES).map(([k, t]) => `<button class="bug-cat" data-act="bugType" data-id="${k}">${t}</button>`).join('')}</div>
    <div class="bug-text"><textarea id="bugText" maxlength="${BUG_MAX}" placeholder="What were you doing when it happened?"></textarea><span class="count" id="bugCount">0/${BUG_MAX}</span></div>
    <div class="bug-info"><b>📎 Sent with your report</b><ul><li>Game version and iPhone model</li><li>Your store: ${bugStore().split(', ').slice(0, 3).join(', ')}</li></ul>No name, email or account.</div>
    <button class="btn green" data-act="sendBug">Send report 📨</button><button class="btn disabled" data-act="close">Cancel</button>`);
  const t = $('#bugText'), c = $('#bugCount');
  t.addEventListener('input', () => { c.textContent = `${t.value.length}/${BUG_MAX}`; });
}
function sendBug() {
  const t = $('#bugText'), text = (t && t.value || '').trim(), pick = $('.bug-cat.on');
  if (!pick) { toast('🐞 Pick what happened first'); return; }
  if (text.length < 5) { toast('🐞 Tell us a bit about what went wrong'); t && t.focus(); return; }
  const d = bugData(), now = Date.now();
  d.sent = d.sent.filter(at => now - at < 3600e3);
  if (d.sent.length >= BUG_LIMIT) { toast('🐞 Thanks! That\'s a lot of reports. Try again in a little while.'); return; }
  d.sent.push(now);
  d.queue.push({ type: BUG_TYPES[pick.dataset.id], text: text.slice(0, BUG_MAX), version: GAME_VERSION, device: bugDevice(), store: bugStore(), at: new Date(now).toISOString() });
  setBugData(d);
  if (BUG_FORM.url && navigator.onLine !== false) {
    showModal(`<div class="emoji">📨</div><h2>Thanks!</h2><p>Your report was sent. Every report helps make the game better.</p><button class="btn green" data-act="close">Back to my store</button>`);
  } else {
    showModal(`<div class="emoji">📶</div><h2>Saved for later</h2><p>${BUG_FORM.url ? 'You\'re offline right now. Your report' : 'Reports can\'t be sent yet in this test version. Yours is saved and'} will send by itself the next time you play with a connection.</p><button class="btn green" data-act="close">OK</button>`);
  }
  flushBugs();
}
let bugSending = false;
async function flushBugs() {
  if (bugSending || !BUG_FORM.url || navigator.onLine === false) return;
  bugSending = true;
  try {
    for (;;) {
      const d = bugData(), r = d.queue[0];
      if (!r) break;
      const body = new URLSearchParams();
      for (const [k, entry] of Object.entries(BUG_FORM.fields)) body.append(entry, k === 'text' ? `${r.text}\n(${r.at})` : r[k]);
      await fetch(BUG_FORM.url, { method: 'POST', mode: 'no-cors', body });   // Google Forms gives no readable reply; reaching it counts as sent
      const now = bugData(); now.queue.shift(); setBugData(now);
    }
  } catch (e) { /* offline or blocked: keep the queue for next time */ }
  bugSending = false;
}
window.addEventListener('online', flushBugs);

function handleAction(el, act, id) {
  switch (act) {
    case 'level':
      if (spend(levelCost(id))) {
        state.sec[id].level++;
        tutEvent('level');
        celebrateLevel(id, MILESTONES.includes(state.sec[id].level));
        showUpgrades();
      }
      break;
    case 'hire':
      if (!state.staff[id] && spend(staffRemaining(id))) { hireStaff(id); showUpgrades(); }
      break;
    case 'speed':
      if (state.speedLv < MAX_PLAYER_LV && spend(speedCost())) { state.speedLv++; sfx.unlock(); showUpgrades(); }
      break;
    case 'staffUp': {
      const u = STAFF_UP[id];
      if (u && state.staff[u.staff] && staffLv(id) < u.max && spend(staffUpCost(id))) {
        state.staffLv[id] = staffLv(id) + 1;
        sfx.unlock();
        if (!holdingBuy) toast(`${u.icon} ${u.title} Lv ${state.staffLv[id]}: ${u.desc()}`);
        showUpgrades();
      }
      break;
    }
    case 'starShop': showStarShop(); $('#modalCard').scrollTop = 0; break;
    case 'starPerk': buyPerk(id); break;
    case 'franchise':
      if (!canFranchise()) { toast(`⭐ ${franchiseBlock()}`); break; }
      showModal(`<div class="emoji">⭐</div><h2>Open a new store?</h2>
        <p>Pay <b>${money$(franchiseCost())}</b> to sell your ${theme().name} for <b>${claimableStars()} Stars</b> and open a ${themeFor(state.franchises + 1).name}. Every Star adds 5% to all your prices, forever.</p>
        <p>Your cash, sections, staff and upgrades start over. Stars, achievements and lifetime stats stay.</p>
        <button class="btn green" data-act="confirmFranchise">Franchise!</button><button class="btn disabled" data-act="close">Not yet</button>`);
      break;
    case 'confirmFranchise': doFranchise(); break;
    case 'claimDaily': {
      const m = state.daily && state.daily.list[+id];
      if (m && !m.claimed && m.progress >= m.target) { m.claimed = true; bank(m.reward); sfx.cash(); confetti(); toast(`📋 Mission done! +${money$(m.reward)}`); showMissions(); }
      break;
    }
    case 'claimAch': {
      if (state.achDone.includes(id) && !state.achClaimed.includes(id)) { state.achClaimed.push(id); state.stars++; sfx.unlock(); confetti(); toast(`⭐ +1 Star! Profit x${starMult().toFixed(2)}`); showMissions(); }
      break;
    }
    case 'breakUp': upgradeBreakRoom(); showUpgrades(); break;
    case 'tutStart': welcomeName(); state.tut.step = 0; closeModal(); toast('👆 Drag anywhere to move'); save(); break;
    case 'tutSkipWelcome': welcomeName(); state.tut.step = 99; closeModal(); toast('👆 Drag anywhere to move. Restock shelves and check out shoppers!'); save(); break;
    case 'tutSkip': state.tut.step = 99; save(); break;
    case 'storeUp': {
      const u = STORE_UP[id];
      if (u && state.expanded && storeLv(id) < u.max && spend(storeUpCost(id))) {
        state.storeUp[id] = storeLv(id) + 1; sfx.unlock(); confetti();
        toast(`${u.icon} ${u.title} Lv ${storeLv(id)}!`); showUpgrades();
      }
      break;
    }
    case 'claimGoal': {
      const gl = GOAL[id];
      if (gl && state.goalsDone.includes(id) && !state.goalsClaimed.includes(id)) {
        state.goalsClaimed.push(id); const r = goalReward(gl); bank(r); sfx.cash(); confetti();
        toast(`🎯 Goal done! +${money$(r)}`); showMissions();
      }
      break;
    }
    case 'delivery':
      if (state.deliveryLv < MAX_STOCKROOM_LV && spend(deliveryCost())) { state.deliveryLv++; sfx.unlock(); showUpgrades(); }
      break;
    case 'truck':
      if (state.truckLv < MAX_STOCKROOM_LV && spend(truckCost())) { state.truckLv++; truckTimer = Math.min(truckTimer, truckInterval()); sfx.unlock(); showUpgrades(); }
      break;
    case 'carry':
      if (state.carryLv < MAX_PLAYER_LV && spend(carryCost())) { state.carryLv++; sfx.unlock(); showUpgrades(); }
      break;
    case 'close': closeModal(); break;
    // ads and the daily calendar
    case 'boostAdd':
      if (boostCanAdd()) showRewardedAd(() => { const add = boostNextAdd(); boostToday().watched++; addBoost(add); sfx.unlock(); toast(`⚡ +${add / 60} min of 2× Income!`); showBoost(); });
      break;
    case 'truckAd':
      if (truckChipOn()) showRewardedAd(() => { if (truck.phase === 'away') truckTimer = 0; toast('🚚 The truck is on its way!'); });
      break;
    case 'jobAd':
      if (jobChipJob()) showRewardedAd(finishJobNow);
      break;
    case 'offlineDouble': {
      const g = offlineGain; offlineGain = 0; closeModal();
      if (g > 0) showRewardedAd(() => { bank(g, state.player.x, state.player.y - 40, 'bills'); toast(`🌙 Doubled! +${money$(g)}`); });
      break;
    }
    case 'rushDouble': {
      const g = rushOffer; rushOffer = 0; closeModal();
      if (g > 0) showRewardedAd(() => { bank(g, state.player.x, state.player.y - 40, 'bills'); toast(`🎉 Rush doubled! +${money$(g)}`); });
      break;
    }
    case 'loginClaim': claimLogin(false); break;
    case 'loginDouble': if (loginReady()) showRewardedAd(() => claimLogin(true)); break;
    case 'adminVip':
      if (!state.sec.mon.unlocked) toast('Unlock Monitors first');
      else if (currentVip()) toast('⭐ A VIP is already in the store');
      else { spawnVip(); closeModal(); }
      break;
    case 'adminLogin': state.login.last = ''; state.login.shown = ''; closeModal(); break;
    case 'adminNoAds': state.noAds = !state.noAds; toast(state.noAds ? '🚫 Remove Ads ON: no ads, free rewards' : '📺 Remove Ads OFF: ads are back'); showAdmin(); break;
    case 'saveName': {
      const v = ($('#nameInput').value || '').trim();
      if (v) state.storeName = v.slice(0, 14);
      save(); closeModal();
      break;
    }
    case 'toggleSound': state.sound = !state.sound; showSettings(); break;
    case 'toggleHaptics': state.haptics = !state.haptics; if (state.haptics) buzz('medium'); showSettings(); break;
    case 'admin': showAdmin(); break;
    case 'bugReport': showBugReport(); break;
    case 'bugType': document.querySelectorAll('.bug-cat').forEach(b => b.classList.toggle('on', b === el)); break;
    case 'sendBug': sendBug(); break;
    case 'adminMoney': adminSetUnlimited(!state.admin.unlimited); showAdmin(); break;
    case 'adminSpeed': state.admin.speed = +id; toast(`⏩ Game speed ${id}x`); showAdmin(); break;
    case 'adminUnlock': adminUnlockAll(); showAdmin(); break;
    case 'adminHire': adminHireAll(); showAdmin(); break;
    case 'adminFill': adminFill(); showAdmin(); break;
    case 'adminTruck': if (truck.phase === 'away') truckTimer = 0; toast('🚚 Truck is on its way'); closeModal(); break;
    case 'adminEvent': adminEvent(); closeModal(); break;
    case 'adminLifetime': state.lifetime += 1e6; toast('📈 +$1M lifetime earnings (for testing Franchise)'); showAdmin(); break;
    case 'adminMissions': if (state.daily) for (const m of state.daily.list) m.progress = m.target; toast('📋 Daily missions completed'); showAdmin(); break;
    case 'askReset':
      showModal(`<div class="emoji">⚠️</div><h2>Reset everything?</h2><p>This wipes all progress.</p>
        <button class="btn danger" data-act="confirmReset">Yes, reset</button><button class="btn disabled" data-act="close">Cancel</button>`);
      break;
    case 'confirmReset':
      state = freshState();
      customers = []; queues = [[], []]; fx = []; buildProgress = 0;
      for (const k in npcs) delete npcs[k];
      rebuildGrid();
      save(true); closeModal();
      break;
  }
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  if (holdFired) { holdFired = false; return; }   // the hold already did the buying
  handleAction(el, el.dataset.act, el.dataset.id);
});

// ---------- Hold a buy button to keep buying ----------
const HOLD_ACTS = new Set(['level', 'staffUp', 'speed', 'carry', 'delivery', 'truck']);
let holdTimer = null, holdFired = false, holdingBuy = false;
function stopHold() { clearTimeout(holdTimer); holdTimer = null; holdingBuy = false; }
$('#modalCard').addEventListener('pointerdown', e => {
  const el = e.target.closest('[data-act]');
  holdFired = false;
  if (!el || !HOLD_ACTS.has(el.dataset.act)) return;
  const { act, id } = el.dataset;
  stopHold();
  let delay = 220;
  const step = () => {
    holdingBuy = true;
    const before = state.money;
    handleAction(null, act, id);
    holdFired = true;
    if (state.money >= before) { stopHold(); return; }   // couldn't afford it, or it's maxed
    delay = Math.max(35, delay * 0.82);                    // speeds up the longer you hold
    holdTimer = setTimeout(step, delay);
  };
  holdTimer = setTimeout(step, 380);
});
['pointerup', 'pointercancel', 'blur'].forEach(ev => window.addEventListener(ev, stopHold));
$('#modalCard').addEventListener('scroll', stopHold, { passive: true });
$('#upgradeBtn').addEventListener('click', showUpgrades);
$('#settingsBtn').addEventListener('click', showSettings);
$('#missionsBtn').addEventListener('click', () => { updateMissions(); showMissions(); });
$('#starBtn').addEventListener('click', () => { showStarShop(); $('#modalCard').scrollTop = 0; });
$('#boostBtn').addEventListener('click', showBoost);
$('#giftBtn').addEventListener('click', showLogin);
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && state.tut.step >= 0) closeModal(); });   // the welcome card needs an answer

// ---------- Admin tools (for testing) ----------
const ADMIN_MONEY = 999e9;
function adminSpeed() { return (state.admin && state.admin.speed) || 1; }
function adminActive() { return state.admin.unlimited || adminSpeed() > 1; }
function adminSetUnlimited(on) {
  if (on === state.admin.unlimited) return;
  if (on) { state.admin.savedMoney = state.money; state.money = ADMIN_MONEY; toast('💸 Unlimited money ON'); }
  else { state.money = state.admin.savedMoney || 0; toast(`💸 Unlimited money OFF: back to ${money$(state.money)}`); }
  state.admin.unlimited = on;
}
// Keep the balance topped up; admin money never counts as earnings
function adminTick() { if (state.admin.unlimited && state.money < ADMIN_MONEY) state.money = ADMIN_MONEY; }
function adminUnlockAll() {
  state.expanded = true; state.expandPaid = EXPANSION.cost;
  for (const s of SECTIONS) {
    const st = state.sec[s.id];
    if (!st.unlocked) { st.unlocked = true; st.paid = s.unlock; if (s.shelf) { st.stock = shelfCap(s.id); state.crates[s.id] = crateMax(); } pushOut(state.player, s.shelf || s.bench); }
  }
  rebuildGrid(); confetti();
  toast('🔓 Every section unlocked and the store expanded');
}
function adminHireAll() {
  for (const k in STAFF) { state.staff[k] = true; if (state.staffPaid[k] !== undefined) state.staffPaid[k] = STAFF[k].cost; }
  toast('👥 All staff hired');
}
function adminFill() {
  for (const s of unlockedParts()) { state.sec[s.id].stock = shelfCap(s.id); state.crates[s.id] = crateMax(); }
  toast('📦 Shelves and crates full');
}
let adminEventIdx = 0;
function adminEvent() {
  const opts = EVENTS.filter(e => e.ok());
  if (!opts.length) { toast('Unlock PC Cases first to start events'); return; }
  rushEvent = opts[adminEventIdx++ % opts.length]; eventLeft = rushEvent.dur; eventEarned = 0;
  toast(`${rushEvent.icon} ${rushEvent.name} ${rushEvent.desc}`);
}
function showAdmin() {
  const a = state.admin;
  const row = (act, icon, title, desc, label, on) => `<div class="item"><div class="avatar" style="--c:#ffe1e2">${icon}</div>
    <div class="info"><div class="title">${title}</div><div class="desc">${desc}</div></div>
    <button class="btn ${on === false ? 'disabled' : 'green'}" data-act="${act}">${label}</button></div>`;
  let html = `<div class="sheet-head"><h2>Admin tools</h2><button class="icon-btn small" data-act="close" aria-label="Close">✕</button></div>
    <div class="group">For testing <span>Admin money never counts toward Stars or achievements</span></div>`;
  html += row('adminMoney', '💸', 'Unlimited money', a.unlimited ? `On. Your real balance (${money$(a.savedMoney)}) comes back when you turn it off.` : 'Your balance stays topped up so everything is free.', a.unlimited ? 'ON' : 'OFF', a.unlimited);
  html += `<div class="item"><div class="avatar" style="--c:#ffe1e2">⏩</div><div class="info"><div class="title">Game speed</div><div class="desc">Shoppers, staff, trucks and timers run faster. You walk at normal speed.</div>
    <div class="speed-row">${[1, 2, 5, 10].map(n => `<button class="btn ${a.speed === n ? 'green' : 'disabled'}" data-act="adminSpeed" data-id="${n}">${n}x</button>`).join('')}</div></div></div>`;
  html += row('adminUnlock', '🔓', 'Unlock everything', 'Expands the store and unlocks all 8 sections', 'Unlock');
  html += row('adminHire', '👥', 'Hire all staff', 'Both cashiers, the stocker and the tech', 'Hire');
  html += row('adminFill', '📦', 'Fill shelves & crates', 'Every unlocked shelf and crate to the top', 'Fill');
  html += row('adminTruck', '🚚', 'Call the truck now', truckStatus(), 'Call');
  html += row('adminEvent', '🎉', 'Start a rush event', rushEvent ? `Running: ${rushEvent.name}` : 'Cycles through the events you have unlocked', 'Start');
  html += row('adminLifetime', '📈', '+$1M lifetime earnings', `For testing Franchise. Claimable now: ${claimableStars()} ⭐`, 'Add');
  html += row('adminMissions', '📋', 'Finish daily missions', 'Fills today\'s 3 missions so you can claim them', 'Finish');
  html += row('adminNoAds', '🚫', 'Remove Ads (pretend bought)', 'Tests the $3.99 purchase: no full-screen ads, and every 📺 reward is free', state.noAds ? 'ON' : 'OFF', state.noAds);
  html += row('adminVip', '⭐', 'Send a VIP now', currentVip() ? 'A VIP is in the store' : state.sec.mon.unlocked ? `Next one in ${fmtTime(state.vipIn)} of play` : 'Unlock Monitors first', 'Send');
  html += row('adminLogin', '🎁', 'Next daily reward', 'Makes the next calendar day claimable now', 'Ready');
  showModal(html, true);
}

// ---------- Ads ----------
// Rewarded ads: the player chooses to watch one for a reward. Full-screen ads: only at natural breaks, rarely.
// Remove Ads (state.noAds, the $3.99 purchase) turns full-screen ads off and makes every rewarded bonus free.
// In the web version a 3-second stand-in plays instead of a real ad; AdMob replaces fakeAd() in the Capacitor app.
const INTER_GAP = 240, INTER_AFTER_REWARD = 180, INTER_GRACE = 600;   // seconds
let adPlaying = false, lastInterAt = performance.now(), lastRewardedAt = -1e9, offlineGain = 0;
function adLabel(text) { return `<span>${state.noAds ? '' : '<i class="ad-tag">📺 AD</i>'}${text}</span>`; }
function fakeAd(rewarded, done) {
  adPlaying = true; input.x = input.y = 0; joy.active = false;
  const cov = $('#adCover'), btn = $('#adClose');
  $('#adTitle').textContent = rewarded ? 'Watching an ad…' : 'Ad break';
  cov.classList.remove('hidden');
  let n = 3;
  const ready = () => !btn.classList.contains('disabled');
  const tick = () => {
    if (n > 0) { btn.textContent = rewarded ? `Reward in ${n}…` : `Close in ${n}…`; n--; later(1000, tick); return; }
    btn.classList.remove('disabled'); btn.textContent = rewarded ? 'Get my reward ✓' : 'Close ✕';
  };
  btn.classList.add('disabled'); tick();
  btn.onclick = () => {
    if (!ready()) return;
    btn.onclick = null; cov.classList.add('hidden'); adPlaying = false; last = performance.now();
    done();
  };
}
function showRewardedAd(onReward) {
  if (adPlaying) return;
  if (state.noAds) { onReward(); return; }
  fakeAd(true, () => { lastRewardedAt = performance.now(); onReward(); save(); });
}
// Never in the tutorial or the first 10 minutes of play, at most one every 4 minutes, none soon after a rewarded ad
function maybeInterstitial() {
  if (state.noAds || adPlaying || tutActive() || state.tut.step < 0 || state.playTime < INTER_GRACE) return;
  const now = performance.now();
  if (now - lastInterAt < INTER_GAP * 1000 || now - lastRewardedAt < INTER_AFTER_REWARD * 1000) return;
  lastInterAt = now;
  fakeAd(false, () => {});
}

// ---------- Rating prompt ----------
// Apple's own rating box (SKStoreReviewController, through the @capacitor-community/in-app-review plugin), asked for
// right after a happy moment: unlocking Graphics Cards, the first Franchise, a perfect VIP visit. Never in the tutorial,
// before 20 minutes of play, within 2 minutes of an ad, or within 30 days of the last ask. iOS itself shows it at most
// 3 times a year and may skip it. Does nothing outside the iPhone app.
const REVIEW_PLAY = 20 * 60, REVIEW_GAP = 30 * 86400000, REVIEW_AFTER_AD = 120000;
function reviewPlugin() {
  try { return (window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.InAppReview) || null; } catch (e) { return null; }
}
function maybeAskReview() {
  const R = reviewPlugin();
  if (!R || adPlaying || tutActive() || state.tut.step < 0 || state.playTime < REVIEW_PLAY) return false;
  if (Date.now() - (state.reviewAt || 0) < REVIEW_GAP) return false;
  const now = performance.now();
  if (now - lastRewardedAt < REVIEW_AFTER_AD || now - lastInterAt < REVIEW_AFTER_AD) return false;
  state.reviewAt = Date.now(); save();
  later(2000, () => { if (!adPlaying) try { R.requestReview().catch(() => {}); } catch (e) { /* not available */ } });
  return true;
}

// ---------- 2× Income boost ----------
// Each ad adds 5 minutes more than the last one today (5, 10, 15 … 40 min), stacking up to 4 hours, 8 ads a day.
// The steps start over each day. A login streak (days in a row the game is opened) adds 5 min to the first ad
// for each day, up to day 7 (35, 40 … 70 min); missing a day starts it over. The timer only runs while you play.
const BOOST_STREAK_MAX = 7, BOOST_STEP = 5 * 60, BOOST_MAX = 4 * 3600, BOOST_PER_DAY = 8;
function boostMult() { return state.boost.left > 0 ? 2 : 1; }
function baseRate() { return state.rateBase || state.rate; }
function boostToday() { const b = state.boost; if (b.day !== todayKey()) { b.day = todayKey(); b.watched = 0; } return b; }
function yesterdayKey() { const d = new Date(); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
// Days in a row the game has been opened (counted once a day), capped for the boost bonus
function boostStreak() {
  const b = state.boost, t = todayKey();
  if (b.seen !== t) { b.streak = b.seen === yesterdayKey() ? (b.streak || 0) + 1 : 1; b.seen = t; }
  return Math.min(BOOST_STREAK_MAX, b.streak);
}
function boostNextAdd() { return BOOST_STEP * (boostStreak() + Math.min(BOOST_PER_DAY - 1, boostToday().watched)); }
function boostCanAdd() { const b = boostToday(); return b.watched < BOOST_PER_DAY && b.left < BOOST_MAX - 60; }
function addBoost(sec) { state.boost.left = Math.min(BOOST_MAX, state.boost.left + sec); }
function fmtClock(s) {
  s = Math.max(0, Math.ceil(s));
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, p = n => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(x)}` : `${m}:${p(x)}`;
}
function tickBoost(dt) {
  if (state.boost.left <= 0) return;
  state.boost.left -= dt;
  if (state.boost.left <= 0) { state.boost.left = 0; toast('⚡ 2× Income has ended'); }
}
function showBoost() {
  const b = boostToday(), can = boostCanAdd();
  const sub = b.watched >= BOOST_PER_DAY ? "That's all for today. Come back tomorrow!"
    : b.left >= BOOST_MAX - 60 ? 'Your boost is full (4 hours max)' : `${b.watched} of ${BOOST_PER_DAY} used today`;
  showModal(`<div class="sheet-head"><h2>⚡ 2× Income</h2><button class="icon-btn small" data-act="close" aria-label="Close">✕</button></div>
    <p class="sheet-p">Everything you earn is doubled while the timer runs. It only counts down while you play.</p>
    <p class="sheet-p boost-streak">🔥 <b>Day ${state.boost.streak} in a row:</b> today's ads start at ${boostStreak() * BOOST_STEP / 60} min. ${boostStreak() < BOOST_STREAK_MAX ? `Come back tomorrow for +5 min (best at day ${BOOST_STREAK_MAX}).` : 'Top streak bonus!'}</p>
    <div class="boost-row"><b id="boostLeft">${b.left > 0 ? fmtClock(b.left) + ' left' : 'Not running'}</b><span>max 4:00:00</span></div>
    <div class="meter big"><i id="boostBar" style="width:${b.left / BOOST_MAX * 100}%"></i></div>
    <button class="btn ${can ? 'green' : 'disabled'}" data-act="boostAdd">${adLabel(`${state.noAds ? 'Add' : 'Watch for'} +${boostNextAdd() / 60} min`)}<small>${sub}</small></button>
    ${state.noAds ? '<div class="ad-note">🚫 You own Remove Ads, so boosts are free.</div>' : ''}`, true);
}

// ---------- Ad chips: instant truck and finish this job ----------
function truckChipOn() {
  return truck.phase === 'away' && truckTimer > 5 && unlockedParts().some(s => state.crates[s.id] <= 0);
}
function jobChipJob() {
  if (!state.sec.svc.unlocked) return null;
  const c = currentJobCustomer();
  return c && c.job && c.job.type !== 'repair' && dist(state.player, SEC.svc.workPad) < 220 ? c.job : null;
}
let chipsKey = '';
function updateChips() {
  const show = !tutActive() && state.tut.step >= 0 && !adPlaying;
  const job = show && jobChipJob(), tr = show && truckChipOn();
  const tag = state.noAds ? '' : '📺 ';
  const html = (tr ? `<button class="ad-chip" data-act="truckAd">🚚 Stockroom empty <b>${tag}Truck now</b></button>` : '')
    + (job ? `<button class="ad-chip" data-act="jobAd">${JOBS[job.type].icon} ${JOBS[job.type].name} <b>${tag}Finish now</b></button>` : '');
  if (html !== chipsKey) { $('#adChips').innerHTML = html; chipsKey = html; }
}
function finishJobNow() {
  const c = currentJobCustomer();
  if (!c || !c.job) return;
  c.job.got = [...c.job.parts];
  completeJob(c, c.job, true);
}

// ---------- Rush event: double what it made ----------
function checkRushReward() {
  if (!pendingRush || adPlaying || !$('#modal').classList.contains('hidden')) return;
  const r = pendingRush;
  pendingRush = null;
  if (time - r.at > 90) return;   // the player was busy in a menu for a long while: skip it
  rushOffer = r.amount;
  showModal(`<div class="emoji">${r.ev.icon}</div><h2>${r.ev.name.replace('!', '')} is over!</h2>
    <p>Your store made this much during the rush:</p><div class="big-cash">+${money$(r.amount)}</div>
    <button class="btn green" data-act="rushDouble">${adLabel('Double it!')}<small>+${money$(r.amount)} more</small></button>
    <button class="btn disabled" data-act="close">No thanks</button>`);
}
let rushOffer = 0;

// ---------- Daily login calendar ----------
// Rewards for days 1-7; cash is minutes of your $/min, and each new week is 25% bigger (up to double).
// A missed day doesn't restart the week. Kept through Franchise.
const LOGIN_DAYS = [
  { icon: '💵', cash: 10 }, { icon: '⚡', boost: 15 }, { icon: '💵', cash: 20 }, { icon: '🚚', truck: true },
  { icon: '⚡', boost: 30 }, { icon: '💰', cash: 50 }, { icon: '⭐', star: 1, cash: 75 },
];
function loginReady() { return !tutActive() && state.tut.step >= 0 && state.login.last !== todayKey(); }
function loginCash(d) { return d.cash ? niceRound(Math.max(0.5, baseRate()) * 60 * d.cash * (1 + 0.25 * Math.min(4, state.login.week))) : 0; }
function loginText(d, m = 1) {
  if (d.star) return `${d.star} Star + ${money$(loginCash(d) * m)}`;
  if (d.cash) return money$(loginCash(d) * m);
  if (d.boost) return `2× for ${d.boost * m} min`;
  return 'Free truck';
}
function checkLogin() {
  if (!loginReady() || state.login.shown === todayKey() || adPlaying || !$('#modal').classList.contains('hidden')) return;
  state.login.shown = todayKey();
  showLogin();
}
function showLogin() {
  const L = state.login, ready = loginReady();
  const days = LOGIN_DAYS.map((d, i) => {
    const cls = i < L.day ? 'got' : i === L.day ? (ready ? 'now' : 'next') : '';
    const short = d.star ? `⭐ + ${money$(loginCash(d))}` : d.cash ? money$(loginCash(d)) : d.boost ? `2× ${d.boost}m` : 'Free truck';
    return `<div class="day ${cls}${i === 6 ? ' d7' : ''}">Day ${i + 1}<i>${d.icon}</i><b>${short}</b></div>`;
  }).join('');
  const d = LOGIN_DAYS[L.day];
  const midnight = new Date(); midnight.setHours(24, 0, 0, 0);
  const btns = ready
    ? `<button class="btn green" data-act="loginClaim">Claim ${loginText(d)}</button>`
      + (d.truck ? '' : `<button class="btn" data-act="loginDouble">${adLabel('Claim double')}<small>${loginText(d, 2)}</small></button>`)
    : `<button class="btn disabled" data-act="close">Come back tomorrow for Day ${L.day + 1}!<small>in ${fmtTime((midnight - Date.now()) / 1000)}</small></button>`;
  showModal(`<div class="emoji small">🎁</div><h2>Daily reward</h2>
    <p>Come back each day for a bigger prize!${L.week ? ` <b>Week ${L.week + 1}</b>` : ''}</p>
    <div class="days">${days}</div>${btns}`);
}
function claimLogin(double) {
  if (!loginReady()) return;
  const L = state.login, n = L.day, d = LOGIN_DAYS[n], m = double ? 2 : 1;
  const what = loginText(d, d.truck ? 1 : m), cash = loginCash(d) * m;
  L.last = L.shown = todayKey();
  L.day++;
  if (L.day >= LOGIN_DAYS.length) { L.day = 0; L.week++; }
  closeModal();
  const p = state.player;
  if (cash) bank(cash, p.x, p.y - 40, 'bills');
  if (d.boost) addBoost(d.boost * 60 * m);
  if (d.truck && truck.phase === 'away') truckTimer = 0;
  if (d.star) { state.stars += d.star; confetti(); }
  sfx.unlock();
  toast(`🎁 Day ${n + 1} claimed: ${what}`);
  save();
}

// ---------- Offline earnings ----------
function applyOffline() {
  const away = Math.min(NIGHT_SHIFT[perkLv('nightShift')].hours * 3600, (Date.now() - (state.lastSeen || Date.now())) / 1000);
  state.lastSeen = Date.now();
  if (away < 30 || !state.staff.cashier || !state.staff.stocker) return;
  const earned = Math.round(baseRate() * away * NIGHT_SHIFT[perkLv('nightShift')].rate);
  if (earned < 1) return;
  earn(earned);
  offlineGain = earned;   // already in your pocket; the ad adds the same again
  showModal(`
    <div class="emoji">🌙</div>
    <h2>Welcome back!</h2>
    <p>Your staff kept the store open for ${fmtTime(away)}.</p>
    <div class="big-cash">+${money$(earned)}</div>
    <button class="btn green" data-act="offlineDouble">${adLabel('Double it!')}<small>Collect ${money$(earned * 2)}</small></button>
    <button class="btn disabled" data-act="close">Collect ${money$(earned)}</button>`);
}
// ---------- Pausing: in the background, and while the phone is sideways ----------
// The game plays in portrait only. Sideways on a phone, a "turn your phone" cover shows and the game pauses;
// the Capacitor app also locks portrait natively (Info.plist). In the background the game saves, stops
// the joystick (a drag cut off by the Home swipe never gets its pointerup) and silences sound.
const SIDEWAYS = matchMedia('(orientation: landscape) and (max-height: 500px)');
let appHidden = document.hidden;
const sideways = () => SIDEWAYS.matches;
const gamePaused = () => adPlaying || appHidden || sideways();
function stopInput() { joy.active = false; input.x = input.y = 0; }
function setHidden(hidden) {
  if (hidden === appHidden) return;
  appHidden = hidden;
  if (hidden) {
    stopInput(); save();
    if (audioCtx && audioCtx.state === 'running') audioCtx.suspend().catch(() => {});
  } else {
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    applyOffline(); last = performance.now(); flushBugs();
  }
}
document.addEventListener('visibilitychange', () => setHidden(document.hidden));
window.addEventListener('pagehide', save);
const capApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
if (capApp) capApp.addListener('appStateChange', s => setHidden(!s.isActive));
function updateSideways() {
  $('#rotateCover').classList.toggle('hidden', !sideways());
  if (sideways()) stopInput();
}
SIDEWAYS.addEventListener('change', updateSideways);
updateSideways();

// ---------- Loop ----------
let last = performance.now(), saveTimer = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const paused = gamePaused();
  const steps = paused ? 0 : adminSpeed();   // the game pauses while an ad plays, in the background and sideways
  for (let i = 0; i < steps; i++) {
    time += dt;
    update(dt, i === 0);   // you always move at normal speed
    updateRate(dt);
    adminTick();
  }
  if (!paused) { tickBoost(dt); state.playTime += dt; }
  updateHud(dt);
  render();
  saveTimer += dt;
  if (saveTimer > 5) { save(); saveTimer = 0; }
  requestAnimationFrame(frame);
}

// a save from before the stockroom wall may have you standing where it is now
for (const r of stockWallRects()) if (inRect(state.player, r, 12)) state.player.y = STOCK_WALL_Y + STOCK_WALL_H + 20;
resize();
cam.x = state.player.x; cam.y = state.player.y;
applyOffline();
requestAnimationFrame(t => { last = t; frame(t); });
// the launch screen stays up for at least 0.7 s (its loading bar fills), then fades once the store is drawn
function hideSplash() {
  const el = $('#splash');
  if (!el) return;
  later(Math.max(0, 700 - performance.now()), () => { el.classList.add('out'); later(500, () => el.remove()); });
}
requestAnimationFrame(hideSplash);
later(3000, flushBugs);   // send any bug reports still waiting from earlier
if (state.tut.step < 0) showWelcome();

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
