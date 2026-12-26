const OFFSETS = {1: 2, 2: 6, 3: 8, 4: 4, 5: 0};
const CYCLE = [
  {t: 'off', code: 'Вых', lbl: 'Вых. 1', full: 'Выходной (после 16–24)', h: 0, nh: 0},
  {t: 'day', code: '08–16', lbl: 'День 1', full: '08:00–16:00 (1-й день)', h: 8, nh: 0},
  {t: 'day', code: '08–16', lbl: 'День 2', full: '08:00–16:00 (2-й день)', h: 8, nh: 0},
  {t: 'off', code: 'Вых', lbl: 'Вых.', full: 'Выходной (после 08–16, перед ночью)', h: 0, nh: 0},
  {t: 'night', code: '00–08', lbl: 'Ночь 1', full: '00:00–08:00 (1-я ночь)', h: 8, nh: 8},
  {t: 'night', code: '00–08', lbl: 'Ночь 2', full: '00:00–08:00 (2-я ночь)', h: 8, nh: 8},
  {t: 'off', code: 'Вых', lbl: 'Вых. 1', full: 'Выходной (1-й после ночи)', h: 0, nh: 0},
  {t: 'off', code: 'Вых', lbl: 'Вых. 2', full: 'Выходной (2-й после ночи)', h: 0, nh: 0},
  {t: 'eve', code: '16–24', lbl: 'Вечер 1', full: '16:00–24:00 (1-й вечер)', h: 8, nh: 2},
  {t: 'eve', code: '16–24', lbl: 'Вечер 2', full: '16:00–24:00 (2-й вечер)', h: 8, nh: 2}
];

const SWAPS = {
  day: {t: 'day', code: '08–16', lbl: 'Подм. день', full: '08:00–16:00 (Подмена)', h: 8, nh: 0},
  eve: {t: 'eve', code: '16–24', lbl: 'Подм. веч.', full: '16:00–24:00 (Подмена)', h: 8, nh: 2},
  night: {t: 'night', code: '00–08', lbl: 'Подм. ночь', full: '00:00–08:00 (Подмена)', h: 8, nh: 8},
  off: {t: 'off', code: 'Вых', lbl: 'Отгул', full: 'Выходной (Подмена)', h: 0, nh: 0}
};

const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const MONTHS_L = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const MONTHS_G = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const BASE_UTC = Date.UTC(2027, 0, 1);

function pad2(n) { return n < 10 ? '0' + n : '' + n; }
function dStr(y, m, d) { return `${y}-${pad2(m + 1)}-${pad2(d)}`; }
function fmtShort(y, m, d) { return `${pad2(d)}.${pad2(m + 1)}`; }

let myB = 2;
try {
  const sb = parseInt(localStorage.getItem('sc_my_b') || localStorage.getItem('sc_b') || '2', 10);
  if (sb >= 1 && sb <= 5) myB = sb;
} catch (e) {}

let marks = {};
try {
  const raw = JSON.parse(localStorage.getItem('sc_marks_v4') || '{}');
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    marks = {...raw};
  }
  const old = JSON.parse(localStorage.getItem('sc_marks') || '{}');
  if (old && typeof old === 'object' && !Array.isArray(old)) {
    const byB = {1: {}, 2: {}, 3: {}, 4: {}, 5: {}};
    Object.keys(old).forEach(k => {
      const parts = k.split(':');
      if (parts.length === 2) {
        const b = parseInt(parts[0], 10);
        if (byB[b]) byB[b][parts[1]] = old[k];
      }
    });
    const pref = Object.keys(byB[myB]).length ? myB : [2, 1, 3, 4, 5].find(b => Object.keys(byB[b]).length > 0);
    if (pref && !localStorage.getItem('sc_migrated_v41')) {
      Object.keys(byB[pref]).forEach(dt => {
        if (!marks[dt]) marks[dt] = byB[pref][dt];
      });
      localStorage.setItem('sc_migrated_v41', '1');
      localStorage.setItem('sc_marks_v4', JSON.stringify(marks));
    }
  }
} catch (e) {}

function saveMarks() {
  try { localStorage.setItem('sc_marks_v4', JSON.stringify(marks)); } catch (e) {}
}

function setMyBrigade(newB) {
  myB = newB;
  try { localStorage.setItem('sc_my_b', String(myB)); } catch (e) {}
}

function baseShift(b, y, m, d) {
  const diff = Math.round((Date.UTC(y, m, d) - BASE_UTC) / 86400000);
  const idx = (((1 + OFFSETS[b] + diff) % 10) + 10) % 10;
  return CYCLE[idx];
}

function effShift(b, y, m, d) {
  const base = baseShift(b, y, m, d);
  const mk = (b === myB) ? marks[dStr(y, m, d)] : null;
  if (!mk) return {...base, cust: false, mk: null};
  if (mk.st === 'vac') return {t: 'vac', code: 'Отп', lbl: 'Отпуск', full: 'Отпуск', h: 0, nh: 0, cust: true, mk};
  if (mk.st === 'sick') return {t: 'sick', code: 'Бол', lbl: 'Больничн.', full: 'Больничный', h: 0, nh: 0, cust: true, mk};
  if (mk.st === 'swap' && SWAPS[mk.sw]) {
    const sw = SWAPS[mk.sw];
    const lbl = mk.pair ? `За Бр.${mk.pair.b} (${fmtShort(mk.pair.y, mk.pair.m, mk.pair.d)})` : sw.lbl;
    return {...sw, lbl, cust: true, mk};
  }
  return {...base, cust: false, mk};
}

function getRadunitsa(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, dd = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - dd - g + 15) % 30;
  const i = Math.floor(c / 4), kk = c % 4, l = (32 + 2 * e + 2 * i - h - kk) % 7;
  const mm = Math.floor((a + 11 * h + 22 * l) / 451);
  const mo = Math.floor((h + l - 7 * mm + 114) / 31), dy = ((h + l - 7 * mm + 114) % 31) + 1;
  return new Date(Date.UTC(y, mo - 1, dy + 13 + 9));
}

function isStateHolidayRB(y, m, d) {
  const k = `${m + 1}-${d}`;
  const stateFix = {'1-1': 1, '1-2': 1, '1-7': 1, '3-8': 1, '5-1': 1, '5-9': 1, '7-3': 1, '11-7': 1, '12-25': 1};
  if (stateFix[k]) return true;
  const rad = getRadunitsa(y);
  return rad.getUTCFullYear() === y && rad.getUTCMonth() === m && rad.getUTCDate() === d;
}

function getHoliday(y, m, d) {
  const k = `${m + 1}-${d}`;
  const fix = {
    '1-1': 'Новый год',
    '1-2': 'Новый год',
    '1-7': 'Рождество Христово',
    '2-9': 'День рождения завода',
    '3-8': 'День женщин',
    '5-1': 'Праздник труда',
    '5-9': 'День Победы',
    '7-3': 'День Независимости РБ',
    '11-7': 'День Октябрьской революции',
    '12-25': 'Рождество Христово'
  };
  if (fix[k]) return fix[k];
  if (m === 8 && new Date(y, m, d).getDay() === 0 && d <= 7) return 'День нефтепереработчика';
  const rad = getRadunitsa(y);
  if (rad.getUTCFullYear() === y && rad.getUTCMonth() === m && rad.getUTCDate() === d) return 'Радуница';
  return null;
}

function getMonthNorm35(y, m) {
  const days = new Date(y, m + 1, 0).getDate();
  let norm = 0;
  for (let d = 1; d <= days; d++) {
    const dt = new Date(Date.UTC(y, m, d));
    const dow = dt.getUTCDay();
    if (dow === 0 || dow === 6) continue;
    if (isStateHolidayRB(y, m, d)) continue;
    const nxt = new Date(Date.UTC(y, m, d + 1));
    const isPreHol = isStateHolidayRB(nxt.getUTCFullYear(), nxt.getUTCMonth(), nxt.getUTCDate());
    norm += isPreHol ? 6 : 7;
  }
  return norm;
}

function getVacCountdown() {
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  for (let i = 0; i <= 60; i++) {
    const dt = new Date(todayUtc + i * 86400000);
    const k = dStr(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
    const isVac = marks[k] && marks[k].st === 'vac';
    if (i === 0 && isVac) {
      let end = 0;
      for (let j = 1; j <= 45; j++) {
        const dt2 = new Date(todayUtc + j * 86400000);
        const k2 = dStr(dt2.getUTCFullYear(), dt2.getUTCMonth(), dt2.getUTCDate());
        if (marks[k2] && marks[k2].st === 'vac') end = j; else break;
      }
      return {type: 'active', days: end + 1};
    }
    if (i > 0 && isVac) return {type: 'next', days: i};
  }
  return null;
}

function isPastDate(y, m, d) {
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Date.UTC(y, m, d) < todayUtc;
}

function shiftRange(y, m, d, t) {
  const base = Date.UTC(y, m, d);
  if (t === 'day') return [base + 8 * 3600000, base + 16 * 3600000];
  if (t === 'eve') return [base + 16 * 3600000, base + 24 * 3600000];
  if (t === 'night') return [base, base + 8 * 3600000];
  return null;
}

function hasRest16(b, y, m, d, candT) {
  const curR = shiftRange(y, m, d, candT);
  if (!curR) return true;
  const prevD = new Date(Date.UTC(y, m, d - 1));
  const prevS = effShift(b, prevD.getUTCFullYear(), prevD.getUTCMonth(), prevD.getUTCDate());
  const prevR = shiftRange(prevD.getUTCFullYear(), prevD.getUTCMonth(), prevD.getUTCDate(), prevS.t);
  if (prevR && (curR[0] - prevR[1]) < 16 * 3600000) return false;
  const nextD = new Date(Date.UTC(y, m, d + 1));
  const nextS = effShift(b, nextD.getUTCFullYear(), nextD.getUTCMonth(), nextD.getUTCDate());
  const nextR = shiftRange(nextD.getUTCFullYear(), nextD.getUTCMonth(), nextD.getUTCDate(), nextS.t);
  if (nextR && (nextR[0] - curR[1]) < 16 * 3600000) return false;
  return true;
}

function findSwaps(b, y, m, d) {
  if (isPastDate(y, m, d)) return [];
  const myS = effShift(b, y, m, d);
  if (myS.h === 0 || (myS.mk && myS.mk.pair)) return [];
  const res = [];
  const daysInM = new Date(y, m + 1, 0).getDate();
  for (let ob = 1; ob <= 5; ob++) {
    if (ob === b) continue;
    if (baseShift(ob, y, m, d).h !== 0) continue;
    for (let od = 1; od <= daysInM; od++) {
      if (od === d || isPastDate(y, m, od)) continue;
      if (effShift(b, y, m, od).h !== 0) continue;
      const oS = baseShift(ob, y, m, od);
      if (oS.h === 0) continue;
      if (hasRest16(b, y, m, od, oS.t)) {
        res.push({ob, od, oShift: oS});
        break;
      }
    }
  }
  return res;
}

function clearPairIfAny(y, m, d) {
  const k = dStr(y, m, d);
  const mk = marks[k];
  if (!mk || !mk.pair) return;
  const pk = dStr(mk.pair.y, mk.pair.m, mk.pair.d);
  const pmk = marks[pk];
  if (pmk && pmk.pair && pmk.pair.y === y && pmk.pair.m === m && pmk.pair.d === d) {
    if (pmk.note) marks[pk] = {note: pmk.note};
    else delete marks[pk];
  }
}

function applyPair(y, m, d, ob, od) {
  clearPairIfAny(y, m, d);
  clearPairIfAny(y, m, od);
  const oShift = baseShift(ob, y, m, od);
  const k1 = dStr(y, m, d);
  const k2 = dStr(y, m, od);
  const n1 = marks[k1] && marks[k1].note;
  const n2 = marks[k2] && marks[k2].note;
  marks[k1] = {st: 'swap', sw: 'off', pair: {b: ob, y, m, d: od}};
  if (n1) marks[k1].note = n1;
  marks[k2] = {st: 'swap', sw: oShift.t, pair: {b: ob, y, m, d}};
  if (n2) marks[k2].note = n2;
  saveMarks();
}
