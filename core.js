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

const NORM_BY = {
  2026: [159, 160, 176, 167, 160, 176, 184, 168, 176, 176, 160, 175],
  2027: [152, 160, 176, 168, 160, 176, 176, 176, 176, 168, 168, 176]
};

const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const BASE_UTC = Date.UTC(2027, 0, 1);

function pad2(n) { return n < 10 ? '0' + n : '' + n; }
function dStr(y, m, d) { return `${y}-${pad2(m + 1)}-${pad2(d)}`; }
function fmtShort(y, m, d) { return `${pad2(d)}.${pad2(m + 1)}`; }

function baseShift(b, y, m, d) {
  const diff = Math.round((Date.UTC(y, m, d) - BASE_UTC) / 86400000);
  const idx = (((1 + OFFSETS[b] + diff) % 10) + 10) % 10;
  return CYCLE[idx];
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
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, dd = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - dd - g + 15) % 30;
  const i = Math.floor(c / 4), kk = c % 4, l = (32 + 2 * e + 2 * i - h - kk) % 7;
  const mm = Math.floor((a + 11 * h + 22 * l) / 451);
  const mo = Math.floor((h + l - 7 * mm + 114) / 31), dy = ((h + l - 7 * mm + 114) % 31) + 1;
  const rad = new Date(y, mo - 1, dy + 13 + 9);
  if (rad.getFullYear() === y && rad.getMonth() === m && rad.getDate() === d) return 'Радуница';
  return null;
}

function loadMarks() {
  try {
    const raw = JSON.parse(localStorage.getItem('sc_marks_v4') || '{}');
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
    const old = JSON.parse(localStorage.getItem('sc_marks') || '{}');
    const migrated = {};
    if (old && typeof old === 'object') {
      const myB = parseInt(localStorage.getItem('sc_my_b') || localStorage.getItem('sc_b') || '1', 10) || 1;
      Object.keys(old).forEach(k => {
        const parts = k.split(':');
        if (parts.length === 2 && parseInt(parts[0], 10) === myB) migrated[parts[1]] = old[k];
      });
    }
    return migrated;
  } catch (e) { return {}; }
}

function saveMarks(marks) {
  try { localStorage.setItem('sc_marks_v4', JSON.stringify(marks)); } catch (e) {}
}

function getEffShift(b, myB, marks, y, m, d) {
  const base = baseShift(b, y, m, d);
  const mk = b === myB ? marks[dStr(y, m, d)] : null;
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

function getVacCountdown(marks) {
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  let activeEnd = null, nextStart = null;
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
      activeEnd = end + 1;
      break;
    }
    if (i > 0 && isVac) { nextStart = i; break; }
  }
  if (activeEnd !== null) return `Сейчас отпуск (осталось ${activeEnd} дн.)`;
  if (nextStart !== null) return `До отпуска: ${nextStart} дн.`;
  return '';
}
