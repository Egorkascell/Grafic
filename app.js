const gridEl = document.getElementById('grid');
const mTitle = document.getElementById('mTitle');
const statBox = document.getElementById('statBox');
const normBadge = document.getElementById('normBadge');
const mSelect = document.getElementById('mSelect');
const mGrid = document.getElementById('mGrid');
const yLbl = document.getElementById('yLbl');
const selTitle = document.getElementById('selTitle');
const noteInp = document.getElementById('noteInp');
const rosterList = document.getElementById('rosterList');
const rosterTitle = document.getElementById('rosterTitle');
const swapBox = document.getElementById('swapBox');
const swapList = document.getElementById('swapList');
const pairRow = document.getElementById('pairRow');
const pairTxt = document.getElementById('pairTxt');
const rangeBanner = document.getElementById('rangeBanner');
const vacBadge = document.getElementById('vacBadge');
const myBBtn = document.getElementById('myBBtn');
const myBModal = document.getElementById('myBModal');
const myBGrid = document.getElementById('myBGrid');
const partPanel = document.getElementById('partPanel');
const partInp = document.getElementById('partInp');

const now = new Date();
let curB = myB;
let curY = now.getFullYear(), curM = now.getMonth(), pickY = curY;
let selD = {y: curY, m: curM, d: now.getDate()};
let rangeMode = false;

function updateMyBBtn() {
  myBBtn.textContent = `Моя: Бр. ${myB} ▾`;
}

if (localStorage.getItem('sc_theme') === 'dark') {
  document.documentElement.classList.add('dark');
  document.getElementById('themeBtn').textContent = '☀';
}

document.getElementById('themeBtn').onclick = () => {
  const isD = document.documentElement.classList.toggle('dark');
  localStorage.setItem('sc_theme', isD ? 'dark' : 'light');
  document.getElementById('themeBtn').textContent = isD ? '☀' : '☾';
};

let deferredPrompt = null;
const instBtn = document.getElementById('instBtn');
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  instBtn.classList.remove('hide');
});
instBtn.onclick = async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  instBtn.classList.add('hide');
};

function openMyBModal() {
  myBGrid.innerHTML = '';
  for (let b = 1; b <= 5; b++) {
    const btn = document.createElement('button');
    btn.className = 'mb-opt' + (b === myB ? ' active' : '');
    btn.innerHTML = `<span>Бригада ${b}</span><span>${b === myB ? 'Текущая ✓' : 'Выбрать'}</span>`;
    btn.onclick = () => {
      setMyBrigade(b);
      curB = b;
      updateMyBBtn();
      document.querySelectorAll('.b-tabs button').forEach(x => x.classList.toggle('active', x.dataset.b === String(b)));
      myBModal.classList.remove('open');
      render();
    };
    myBGrid.appendChild(btn);
  }
  myBModal.classList.add('open');
}

myBBtn.onclick = openMyBModal;
document.getElementById('myBClose').onclick = () => myBModal.classList.remove('open');
myBModal.onclick = (e) => { if (e.target === myBModal) myBModal.classList.remove('open'); };

document.querySelectorAll('.b-tabs button').forEach(btn => {
  btn.classList.toggle('active', btn.dataset.b === String(curB));
  btn.onclick = () => {
    document.querySelectorAll('.b-tabs button').forEach(x => x.classList.remove('active'));
    btn.classList.add('active');
    curB = btn.dataset.b === 'all' ? 'all' : parseInt(btn.dataset.b, 10);
    rangeMode = false;
    partPanel.classList.add('hide');
    render();
  };
});

document.getElementById('prevM').onclick = () => { curM--; if (curM < 0) { curM = 11; curY--; } render(); };
document.getElementById('nextM').onclick = () => { curM++; if (curM > 11) { curM = 0; curY++; } render(); };
document.getElementById('todayBtn').onclick = () => {
  const t = new Date();
  curY = t.getFullYear(); curM = t.getMonth();
  selD = {y: curY, m: curM, d: t.getDate()};
  rangeMode = false;
  partPanel.classList.add('hide');
  render();
};

const calCard = document.getElementById('calCard');
let touchX = 0, touchY = 0;
calCard.addEventListener('touchstart', e => {
  touchX = e.changedTouches[0].screenX;
  touchY = e.changedTouches[0].screenY;
}, {passive: true});
calCard.addEventListener('touchend', e => {
  const dx = e.changedTouches[0].screenX - touchX;
  const dy = e.changedTouches[0].screenY - touchY;
  if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
    if (dx < 0) { curM++; if (curM > 11) { curM = 0; curY++; } }
    else { curM--; if (curM < 0) { curM = 11; curY--; } }
    render();
  }
}, {passive: true});

document.getElementById('mPickBtn').onclick = () => { pickY = curY; renderPicker(); mSelect.classList.add('open'); };
document.getElementById('mClose').onclick = () => mSelect.classList.remove('open');
mSelect.onclick = e => { if (e.target === mSelect) mSelect.classList.remove('open'); };
document.getElementById('prevY').onclick = () => { pickY--; renderPicker(); };
document.getElementById('nextY').onclick = () => { pickY++; renderPicker(); };

function renderPicker() {
  yLbl.textContent = pickY;
  mGrid.innerHTML = '';
  MONTHS.forEach((name, idx) => {
    const b = document.createElement('button');
    b.textContent = name;
    if (pickY === curY && idx === curM) b.classList.add('active');
    b.onclick = () => { curY = pickY; curM = idx; mSelect.classList.remove('open'); render(); };
    mGrid.appendChild(b);
  });
}

const whatsNew = document.getElementById('whatsNew');
if (localStorage.getItem('sc_seen_v47') !== '1') {
  whatsNew.classList.add('open');
}
document.getElementById('wnClose').onclick = () => {
  localStorage.setItem('sc_seen_v47', '1');
  whatsNew.classList.remove('open');
};

function applyRange(type, endD) {
  const s1 = Date.UTC(selD.y, selD.m, selD.d);
  const s2 = Date.UTC(endD.y, endD.m, endD.d);
  const from = Math.min(s1, s2), to = Math.max(s1, s2);
  for (let t = from; t <= to && (t - from) / 86400000 <= 62; t += 86400000) {
    const dt = new Date(t);
    const yy = dt.getUTCFullYear(), mm = dt.getUTCMonth(), dd = dt.getUTCDate();
    clearPairIfAny(yy, mm, dd);
    const k = dStr(yy, mm, dd);
    const oldNote = marks[k] && marks[k].note;
    marks[k] = {st: type};
    if (oldNote) marks[k].note = oldNote;
  }
  saveMarks();
  rangeMode = false;
  selD = endD;
  render();
}

function setSingleMark(st, extra) {
  clearPairIfAny(selD.y, selD.m, selD.d);
  const k = dStr(selD.y, selD.m, selD.d);
  const oldNote = marks[k] && marks[k].note;
  marks[k] = Object.assign({st}, extra || {});
  if (oldNote) marks[k].note = oldNote;
  saveMarks();
  rangeMode = false;
  partPanel.classList.add('hide');
  render();
}

function applyPartHours(hrs) {
  const val = parseFloat(String(hrs).replace(',', '.'));
  if (isNaN(val) || val < 0 || val > 12) return;
  const base = baseShift(myB, selD.y, selD.m, selD.d);
  const cur = effShift(myB, selD.y, selD.m, selD.d);
  if (base.h === 0 && cur.h === 0) return;
  setSingleMark('part', {ph: Math.round(val * 10) / 10});
}

document.querySelectorAll('[data-act]').forEach(btn => {
  btn.onclick = () => {
    const act = btn.dataset.act;
    if (act === 'range') {
      rangeMode = !rangeMode;
      partPanel.classList.add('hide');
      render();
      return;
    }
    if (act === 'part') {
      const base = baseShift(myB, selD.y, selD.m, selD.d);
      const cur = effShift(myB, selD.y, selD.m, selD.d);
      if (base.h === 0 && cur.h === 0) return;
      rangeMode = false;
      partPanel.classList.toggle('hide');
      if (!partPanel.classList.contains('hide')) {
        const mk = marks[dStr(selD.y, selD.m, selD.d)];
        partInp.value = (mk && mk.st === 'part') ? mk.ph : '4';
      }
      return;
    }
    if (act === 'reset') {
      clearPairIfAny(selD.y, selD.m, selD.d);
      delete marks[dStr(selD.y, selD.m, selD.d)];
      saveMarks();
      rangeMode = false;
      partPanel.classList.add('hide');
      render();
      return;
    }
    if (act === 'vac' || act === 'sick') {
      setSingleMark(act);
    } else {
      const swMap = {s_day: 'day', s_eve: 'eve', s_night: 'night', s_off: 'off'};
      setSingleMark('swap', {sw: swMap[act]});
    }
  };
});

document.querySelectorAll('[data-ph]').forEach(btn => {
  btn.onclick = () => applyPartHours(btn.dataset.ph);
});
document.getElementById('partOkBtn').onclick = () => applyPartHours(partInp.value);

document.getElementById('unpairBtn').onclick = () => {
  clearPairIfAny(selD.y, selD.m, selD.d);
  delete marks[dStr(selD.y, selD.m, selD.d)];
  saveMarks();
  render();
};

noteInp.oninput = () => {
  const k = dStr(selD.y, selD.m, selD.d);
  const val = noteInp.value.trim();
  if (!marks[k]) marks[k] = {};
  if (val) marks[k].note = val; else delete marks[k].note;
  if (Object.keys(marks[k]).length === 0) delete marks[k];
  saveMarks();
  renderGridOnly();
};

function renderGridOnly() {
  const firstDow = (new Date(curY, curM, 1).getDay() + 6) % 7;
  const daysInM = new Date(curY, curM + 1, 0).getDate();
  const tNow = new Date();
  gridEl.innerHTML = '';

  for (let i = 0; i < firstDow; i++) {
    const empty = document.createElement('div');
    empty.className = 'cell empty';
    gridEl.appendChild(empty);
  }

  for (let d = 1; d <= daysInM; d++) {
    const dow = (firstDow + d - 1) % 7;
    const isHol = Boolean(getHoliday(curY, curM, d));
    const cell = document.createElement('div');
    cell.className = 'cell' + (dow >= 5 || isHol ? ' wknd' : '');
    if (tNow.getFullYear() === curY && tNow.getMonth() === curM && tNow.getDate() === d) cell.classList.add('today');
    if (selD.y === curY && selD.m === curM && selD.d === d) cell.classList.add('selected');

    let topBadges = '';
    if (isHol) topBadges += '<span class="hol-star">★</span>';
    if (marks[dStr(curY, curM, d)] && marks[dStr(curY, curM, d)].note) topBadges += '<span class="note-dot"></span>';

    if (curB === 'all') {
      cell.classList.add('all-mode');
      let listHtml = '';
      for (let b = 1; b <= 5; b++) {
        const s = effShift(b, curY, curM, d);
        if (s.t === 'day' || s.t === 'eve' || s.t === 'night') {
          const startH = s.code.slice(0, 2);
          listHtml += `<div class="mini ${s.t}"><span class="mb">Б${b}</span><span>${startH}</span></div>`;
        }
      }
      cell.innerHTML = `<div class="c-top"><span class="d-num">${d}</span><span>${topBadges}</span></div><div class="mini-list">${listHtml}</div>`;
    } else {
      const s = effShift(curB, curY, curM, d);
      cell.classList.add(s.t);
      if (s.cust && curB === myB) topBadges = `<span class="tag-cust">${s.t === 'part' ? 'ув' : 'изм'}</span>` + topBadges;
      const subHtml = s.lbl ? `<div class="s-sub">${s.lbl}</div>` : '';
      cell.innerHTML = `<div class="c-top"><span class="d-num">${d}</span><span>${topBadges}</span></div><div class="s-code">${s.code}</div>${subHtml}`;
    }

    cell.onclick = () => {
      const clicked = {y: curY, m: curM, d};
      if (rangeMode) {
        applyRange('vac', clicked);
      } else {
        selD = clicked;
        partPanel.classList.add('hide');
        render();
      }
    };
    gridEl.appendChild(cell);
  }
}

function render() {
  updateMyBBtn();
  mTitle.textContent = `${MONTHS[curM]} ${curY}`;
  const vTxt = getVacCountdown();
  if (vTxt) { vacBadge.textContent = vTxt; vacBadge.classList.remove('hide'); }
  else { vacBadge.classList.add('hide'); }

  renderGridOnly();

  const statB = curB === 'all' ? myB : curB;
  const daysInM = new Date(curY, curM + 1, 0).getDate();
  let shifts = 0, hrs = 0, nHrs = 0, rest = 0;
  for (let d = 1; d <= daysInM; d++) {
    const s = effShift(statB, curY, curM, d);
    if (s.h > 0) { shifts++; hrs += s.h; nHrs += s.nh; }
    else if (s.t === 'part' && s.h === 0) { rest++; }
    else { rest++; }
  }
  hrs = Math.round(hrs * 10) / 10;
  nHrs = Math.round(nHrs * 10) / 10;

  document.getElementById('statTitle').textContent = `Итоги: ${MONTHS_L[curM]} ${curY} (Бр. ${statB})`;
  const norm = getMonthNorm35(curY, curM);
  const diff = Math.round((hrs - norm) * 10) / 10;
  normBadge.textContent = `Норма: ${norm} ч (${diff >= 0 ? '+' + diff : diff} ч)`;
  statBox.innerHTML = `
    <div class="stat"><div class="v">${shifts}</div><div class="l">Смен</div></div>
    <div class="stat"><div class="v">${hrs} ч</div><div class="l">Всего часов</div></div>
    <div class="stat dark-pill"><div class="v">${nHrs} ч</div><div class="l">Ночных</div></div>
    <div class="stat"><div class="v">${rest}</div><div class="l">Вых/Отп/Бол</div></div>
  `;

  const holName = getHoliday(selD.y, selD.m, selD.d);
  selTitle.textContent = `Отметка: ${selD.d} ${MONTHS_G[selD.m]} ${selD.y} (Бригада ${myB})${holName ? ' · ★ ' + holName : ''}`;
  rosterTitle.textContent = `Штатная расстановка — ${selD.d} ${MONTHS_G[selD.m]} ${selD.y}${holName ? ' (★ ' + holName + ')' : ''}`;

  rangeBanner.classList.toggle('hide', !rangeMode);
  document.getElementById('rangeBtn').classList.toggle('active-mode', rangeMode);
  if (rangeMode) {
    document.getElementById('rVacBtn').onclick = () => applyRange('vac', selD);
    document.getElementById('rSickBtn').onclick = () => applyRange('sick', selD);
  }

  const curMk = marks[dStr(selD.y, selD.m, selD.d)];
  noteInp.value = (curMk && curMk.note) ? curMk.note : '';

  if (curMk && curMk.pair) {
    pairRow.classList.remove('hide');
    pairTxt.textContent = `Связанная подмена с Бр.${curMk.pair.b} (${fmtShort(curMk.pair.y, curMk.pair.m, curMk.pair.d)})`;
  } else {
    pairRow.classList.add('hide');
  }

  const sws = findSwaps(myB, selD.y, selD.m, selD.d);
  if (sws.length > 0) {
    swapBox.classList.remove('hide');
    swapList.innerHTML = '';
    sws.forEach(item => {
      const row = document.createElement('div');
      row.className = 'swap-item';
      const myCur = effShift(myB, selD.y, selD.m, selD.d);
      row.innerHTML = `<div><b>Бригада ${item.ob} · отработка ${item.od} ${MONTHS_G[selD.m]}</b><span>Вы в ${item.oShift.code} (${item.oShift.lbl}), коллега закроет ${myCur.code}</span></div><button class="btn-pick">Выбрать</button>`;
      row.querySelector('button').onclick = () => {
        applyPair(selD.y, selD.m, selD.d, item.ob, item.od);
        render();
      };
      swapList.appendChild(row);
    });
  } else {
    swapBox.classList.add('hide');
  }

  rosterList.innerHTML = '';
  for (let b = 1; b <= 5; b++) {
    const s = effShift(b, selD.y, selD.m, selD.d);
    const row = document.createElement('div');
    row.className = 'r-row ' + s.t;
    row.innerHTML = `<span>Бригада ${b}${b === myB ? ' (Вы)' : ''}: ${s.full}</span><span>${s.cust ? 'изм.' : ''}</span>`;
    rosterList.appendChild(row);
  }
}

if ('serviceWorker' in navigator) {
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });
  navigator.serviceWorker.register('./sw.js', {updateViaCache: 'none'}).then(reg => {
    reg.update();
  }).catch(() => {});
}

render();
