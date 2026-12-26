let curB = '2';
try {
  const savedB = localStorage.getItem('sc_b');
  if (savedB && ['1','2','3','4','5','all'].includes(savedB)) curB = savedB;
  else curB = String(myB);
} catch(e) { curB = String(myB); }

let vY = 2026, vM = 11, selD = new Date(2026, 11, 26);
try {
  const sy = parseInt(localStorage.getItem('sc_vy'), 10);
  const sm = parseInt(localStorage.getItem('sc_vm'), 10);
  if (!isNaN(sy) && sy >= 2020 && sy <= 2040 && !isNaN(sm) && sm >= 0 && sm <= 11) {
    vY = sy; vM = sm;
    selD = new Date(vY, vM, 1);
  }
} catch(e) {}

const nowD = new Date();
if (nowD.getFullYear() === vY && nowD.getMonth() === vM) selD = new Date(vY, vM, nowD.getDate());

let rngStart = null;
let isAnim = false;
let deferredPrompt = null;

function saveNav() {
  try {
    localStorage.setItem('sc_b', curB);
    localStorage.setItem('sc_vy', String(vY));
    localStorage.setItem('sc_vm', String(vM));
  } catch(e) {}
}

function getBNum() {
  const n = parseInt(curB, 10);
  return isNaN(n) ? null : n;
}

function renderTabs() {
  document.querySelectorAll('#bTabs .tab').forEach(btn => {
    const b = btn.dataset.b;
    btn.classList.toggle('act', b === curB);
    btn.classList.toggle('mine', b === String(myB));
  });
  const mbBtn = document.getElementById('bMyBrig');
  if (mbBtn) mbBtn.textContent = 'Моя: Бр. ' + myB + ' ▾';
}

function renderVacBadge() {
  const el = document.getElementById('vacPill');
  if (!el) return;
  const txt = getVacCountdown();
  if (!txt) {
    el.style.display = 'none';
    return;
  }
  el.style.display = 'inline-flex';
  el.textContent = txt;
}

function buildGrid(el, y, m, isCurr) {
  if (!el) return;
  const isAll = (curB === 'all');
  el.className = 'grid' + (isAll ? ' all' : '');
  const firstDay = new Date(y, m, 1).getDay();
  const offset = (firstDay === 0) ? 6 : firstDay - 1;
  const daysInM = new Date(y, m + 1, 0).getDate();
  const bNum = getBNum();

  let html = '';
  for (let i = 0; i < offset; i++) {
    html += '<div class="cell empty"></div>';
  }

  for (let d = 1; d <= daysInM; d++) {
    const dow = new Date(y, m, d).getDay();
    const isWknd = (dow === 0 || dow === 6);
    const isToday = (y === nowD.getFullYear() && m === nowD.getMonth() && d === nowD.getDate());
    const isSel = isCurr && selD && (y === selD.getFullYear() && m === selD.getMonth() && d === selD.getDate());
    const hol = getHoliday(y, m, d);

    let inRng = false;
    if (isCurr && rngStart && selD && !rngStart.justSet) {
      const t = new Date(y, m, d).getTime();
      const t1 = rngStart.date.getTime();
      const t2 = selD.getTime();
      inRng = (t >= Math.min(t1, t2) && t <= Math.max(t1, t2));
    }

    if (isAll) {
      let rows = '';
      for (let b = 1; b <= 5; b++) {
        const s = baseShift(b, y, m, d);
        if (s.h > 0) {
          rows += `<div class="m-row ${s.t}"><span>Б${b}</span><span>${s.code}</span></div>`;
        }
      }
      html += `<div class="cell${isWknd?' wknd':''}${isSel?' sel':''}" data-d="${d}">
        <div class="c-top"><span class="c-num">${d}</span><div class="badges">${hol?'<span class="b-hol">★</span>':''}${isToday?'<span class="b-tod">сег</span>':''}</div></div>
        <div class="mini-list">${rows}</div>
      </div>`;
    } else {
      const s = effShift(bNum, y, m, d);
      const hasNote = Boolean(s.mk && s.mk.note);
      const isPair = Boolean(s.mk && s.mk.st === 'swap' && SWAPS[s.mk.sw]);
      html += `<div class="cell ${s.t}${isWknd?' wknd':''}${isSel?' sel':''}${inRng?' rng':''}" data-d="${d}">
        <div class="c-top"><span class="c-num">${d}</span><div class="badges">${hol?'<span class="b-hol">★</span>':''}${isPair?'<span class="b-sw">⇄</span>':''}${hasNote?'<span class="b-nt"></span>':''}${isToday?'<span class="b-tod">сег</span>':''}</div></div>
        <div class="c-mid"><div class="c-code">${s.code}</div><div class="c-lbl">${s.lbl}</div></div>
      </div>`;
    }
  }

  const totalCells = offset + daysInM;
  const rem = (7 - (totalCells % 7)) % 7;
  for (let i = 1; i <= rem; i++) {
    html += '<div class="cell empty"></div>';
  }
  el.innerHTML = html;
}

function renderAllSlides() {
  const prevD = new Date(vY, vM - 1, 1);
  const nextD = new Date(vY, vM + 1, 1);
  buildGrid(document.getElementById('gPrev'), prevD.getFullYear(), prevD.getMonth(), false);
  buildGrid(document.getElementById('gCurr'), vY, vM, true);
  buildGrid(document.getElementById('gNext'), nextD.getFullYear(), nextD.getMonth(), false);
  const ml = document.getElementById('mLabel');
  if (ml) ml.textContent = MONTHS[vM] + ' ' + vY + ' ▾';
}

function renderStats() {
  const stCard = document.getElementById('statsCard');
  const bNum = getBNum();
  if (!bNum) {
    if (stCard) stCard.style.display = 'none';
    return;
  }
  if (stCard) stCard.style.display = '';

  const daysInM = new Date(vY, vM + 1, 0).getDate();
  let totH = 0, workD = 0, nightH = 0, offD = 0;
  for (let d = 1; d <= daysInM; d++) {
    const s = effShift(bNum, vY, vM, d);
    totH += s.h;
    nightH += s.nh;
    if (s.h > 0) workD++; else offD++;
  }

  const stTitle = document.getElementById('statsTitle');
  if (stTitle) {
    stTitle.className = 'sec-h';
    const norm = getMonthNorm35(vY, vM);
    let normHtml = '';
    if (norm) {
      const diff = totH - norm;
      const cls = diff > 0 ? 'norm-plus' : (diff < 0 ? 'norm-minus' : '');
      normHtml = `<span class="norm-pill ${cls}">Норма: ${norm} ч (${diff > 0 ? '+' : ''}${diff} ч)</span>`;
    }
    stTitle.innerHTML = `<span>Итоги: ${MONTHS_L[vM]} ${vY} (Бр. ${bNum})</span>${normHtml}`;
  }

  const sg = document.getElementById('statsGrid');
  if (sg) {
    sg.innerHTML = `
      <div class="st-box"><div class="st-val">${workD}</div><div class="st-lbl">Смен</div></div>
      <div class="st-box"><div class="st-val">${totH} ч</div><div class="st-lbl">Всего часов</div></div>
      <div class="st-box dark"><div class="st-val">${nightH} ч</div><div class="st-lbl">Ночных</div></div>
      <div class="st-box"><div class="st-val">${offD}</div><div class="st-lbl">Вых/Отп/Бол</div></div>
    `;
  }
}

function renderMarks() {
  const mCard = document.getElementById('markCard');
  const sCard = document.getElementById('swapCard');
  const bNum = getBNum();
  if (!bNum || !selD) {
    if (mCard) mCard.style.display = 'none';
    if (sCard) sCard.style.display = 'none';
    return;
  }

  const y = selD.getFullYear(), m = selD.getMonth(), d = selD.getDate();
  const isMy = (bNum === myB);
  if (!isMy) {
    if (mCard) mCard.style.display = 'none';
    if (sCard) sCard.style.display = 'none';
    return;
  }

  if (mCard) mCard.style.display = '';

  const s = effShift(bNum, y, m, d);
  const mk = s.mk || {};

  const mt = document.getElementById('markTitle');
  if (mt) {
    mt.className = 'sec-h';
    mt.textContent = `Отметка: ${d} ${MONTHS_G[m]} ${y} (Бригада ${bNum})`;
  }

  const isPair = Boolean(mk.st === 'swap' && mk.pair);
  const pBanner = document.getElementById('pairBanner');
  if (pBanner) {
    pBanner.className = 'pair-ban' + (isPair ? ' open' : '');
    if (isPair) {
      const pt = document.getElementById('pairText');
      if (pt) pt.textContent = `Связанная подмена (${mk.pair.d} ${MONTHS_G[mk.pair.m]})`;
    }
  }

  const mb = document.getElementById('mainBtns');
  if (mb) mb.className = 'act-grid';
  document.querySelectorAll('#mainBtns .m-btn').forEach(b => b.classList.add('act-btn'));

  document.getElementById('bVac').classList.toggle('on', mk.st === 'vac');
  document.getElementById('bSick').classList.toggle('on', mk.st === 'sick');

  const bSwap = document.getElementById('bSwap');
  const swPick = document.getElementById('swPick');
  if (bSwap) {
    bSwap.style.display = isPair ? 'none' : '';
    bSwap.classList.toggle('on', mk.st === 'swap' && !isPair);
  }
  if (swPick && isPair) swPick.classList.remove('open');

  document.getElementById('bRng').classList.toggle('on', Boolean(rngStart));
  const rh = document.getElementById('rngHint');
  if (rh) rh.className = 'rng-tip' + (rngStart ? ' open' : '');

  document.querySelectorAll('#swPick .sw-opt').forEach(btn => {
    btn.classList.add('act-btn');
    btn.classList.toggle('on', mk.st === 'swap' && mk.sw === btn.dataset.sw);
  });

  const noteInp = document.getElementById('noteInp');
  if (noteInp) {
    if (noteInp.parentElement) noteInp.parentElement.className = 'note-row';
    if (document.activeElement !== noteInp) noteInp.value = mk.note || '';
  }

  const todayUtc = Date.UTC(nowD.getFullYear(), nowD.getMonth(), nowD.getDate());
  const targetUtc = Date.UTC(y, m, d);
  if (targetUtc < todayUtc) {
    if (sCard) sCard.style.display = 'none';
    return;
  }
  if (sCard) sCard.style.display = '';

  const stTitle = document.getElementById('swapTitle');
  if (stTitle) stTitle.className = 'sec-h';

  const swList = document.getElementById('swapList');
  if (swList) {
    swList.className = 'swap-box';
    if (isPair) {
      swList.innerHTML = 'На этот день уже оформлена связанная подмена.';
    } else {
      const opts = findSwaps(bNum, y, m, d);
      if (!opts.length) {
        swList.innerHTML = (s.h === 0) ? 'В этот день у вас нет рабочей смены.' : 'Подходящих дней для обмена в этом месяце не найдено.';
      } else {
        swList.innerHTML = '<div class="sw-list" style="max-height:240px;overflow-y:auto">' + opts.map(o => `<div class="sw-item">
          <div><div style="font-weight:800;font-size:12.5px">Бригада ${o.ob} · отработка ${o.od} ${MONTHS_G[m]}</div><div style="font-size:11px;color:var(--muted)">Вы в ${o.oShift.code} (${o.oShift.lbl}), коллега закроет ${s.code}</div></div>
          <button class="sw-btn" data-ob="${o.ob}" data-od="${o.od}">Выбрать</button>
        </div>`).join('') + '</div>';
      }
    }
  }
}

function renderDet() {
  if (!selD) return;
  const y = selD.getFullYear(), m = selD.getMonth(), d = selD.getDate();
  const hol = getHoliday(y, m, d);
  const dt = document.getElementById('detTitle');
  if (dt) {
    dt.className = 'sec-h';
    dt.textContent = `Штатная расстановка — ${d} ${MONTHS_G[m]} ${y}` + (hol ? ` · ★ ${hol}` : '');
  }

  let html = '';
  for (let b = 1; b <= 5; b++) {
    const s = effShift(b, y, m, d);
    const desc = s.cust ? `${s.code} (${s.lbl})` : s.full;
    const noteStr = (s.mk && s.mk.note) ? ` · 📝 ${s.mk.note}` : '';
    html += `<div class="det-row ${s.t}"><span>Бригада ${b}: ${desc}${noteStr}</span></div>`;
  }
  const dl = document.getElementById('detList');
  if (dl) dl.innerHTML = html;
}

function refreshUI() {
  renderTabs();
  renderVacBadge();
  renderAllSlides();
  renderStats();
  renderMarks();
  renderDet();
}

function goMo(delta) {
  if (isAnim) return;
  isAnim = true;
  const track = document.getElementById('track');
  track.style.transition = 'transform .24s cubic-bezier(.22,.61,.36,1)';
  track.style.transform = delta > 0 ? 'translateX(-66.6667%)' : 'translateX(0%)';
  setTimeout(() => {
    vM += delta;
    if (vM > 11) { vM = 0; vY++; }
    if (vM < 0) { vM = 11; vY--; }
    const maxD = new Date(vY, vM + 1, 0).getDate();
    const curDay = selD ? selD.getDate() : 1;
    selD = new Date(vY, vM, Math.min(curDay, maxD));
    if (rngStart) rngStart.justSet = true;
    saveNav();
    track.style.transition = 'none';
    track.style.transform = 'translateX(-33.3333%)';
    refreshUI();
    isAnim = false;
  }, 245);
}

// Вкладки бригад
document.getElementById('bTabs').onclick = e => {
  const btn = e.target.closest('.tab');
  if (!btn) return;
  curB = btn.dataset.b;
  rngStart = null;
  saveNav();
  refreshUI();
};

// Модалка Моя бригада
const mbModal = document.getElementById('myBrigModal');
document.getElementById('bMyBrig').onclick = () => {
  document.querySelectorAll('#mbGrid .mb-opt').forEach(btn => {
    btn.classList.add('mo-cell');
    btn.classList.toggle('act', parseInt(btn.dataset.mb, 10) === myB);
  });
  mbModal.classList.add('open');
};
document.getElementById('closeMb').onclick = () => mbModal.classList.remove('open');
mbModal.onclick = e => { if (e.target === mbModal) mbModal.classList.remove('open'); };
document.getElementById('mbGrid').onclick = e => {
  const btn = e.target.closest('.mb-opt');
  if (!btn) return;
  const nextB = parseInt(btn.dataset.mb, 10);
  if (nextB !== myB) {
    setMyBrigade(nextB);
    curB = String(nextB);
    saveNav();
    refreshUI();
  }
  mbModal.classList.remove('open');
};

// Тема
const thBtn = document.getElementById('bTheme');
function applyTheme(dark) {
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  thBtn.textContent = dark ? '☀' : '☾';
  const meta = document.getElementById('metaTheme');
  if (meta) meta.content = dark ? '#0f1419' : '#f8f9fa';
}
try {
  if (localStorage.getItem('sc_dark') === '1') applyTheme(true);
} catch(e) {}
thBtn.onclick = () => {
  const dark = !document.documentElement.getAttribute('data-theme') !== 'dark';
  applyTheme(dark);
  try { localStorage.setItem('sc_dark', dark ? '1' : '0'); } catch(e) {}
};

// Сегодня
document.getElementById('bToday').onclick = () => {
  vY = nowD.getFullYear();
  vM = nowD.getMonth();
  selD = new Date(vY, vM, nowD.getDate());
  rngStart = null;
  saveNav();
  refreshUI();
};

// Навигация и свайпы
document.getElementById('bPrev').onclick = () => goMo(-1);
document.getElementById('bNext').onclick = () => goMo(1);

let sx = 0, sy = 0, horiz = null, dragged = false;
const vp = document.getElementById('vp');
const track = document.getElementById('track');

vp.addEventListener('touchstart', e => {
  if (isAnim || e.touches.length !== 1) return;
  sx = e.touches[0].clientX;
  sy = e.touches[0].clientY;
  horiz = null;
  dragged = false;
  track.style.transition = 'none';
}, {passive: true});

vp.addEventListener('touchmove', e => {
  if (isAnim || e.touches.length !== 1) return;
  const dx = e.touches[0].clientX - sx;
  const dy = e.touches[0].clientY - sy;
  if (horiz === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
    horiz = Math.abs(dx) > Math.abs(dy);
  }
  if (horiz) {
    dragged = true;
    const pct = -33.3333 + (dx / vp.offsetWidth) * 33.3333;
    track.style.transform = `translateX(${pct}%)`;
  }
}, {passive: true});

vp.addEventListener('touchend', e => {
  if (!horiz) return;
  const dx = e.changedTouches[0].clientX - sx;
  if (Math.abs(dx) > vp.offsetWidth * 0.2) {
    goMo(dx < 0 ? 1 : -1);
  } else {
    track.style.transition = 'transform .2s ease';
    track.style.transform = 'translateX(-33.3333%)';
  }
  horiz = null;
});

// Выбор дня
document.getElementById('gCurr').onclick = e => {
  if (dragged) { dragged = false; return; }
  const cell = e.target.closest('.cell[data-d]');
  if (!cell) return;
  const d = parseInt(cell.dataset.d, 10);
  selD = new Date(vY, vM, d);
  if (rngStart) rngStart.justSet = false;
  refreshUI();
};

// Отметки
function toggleStatus(st) {
  if (!selD) return;
  const y = selD.getFullYear(), m = selD.getMonth(), d = selD.getDate();
  if (rngStart) {
    const t1 = Math.min(rngStart.date.getTime(), selD.getTime());
    const t2 = Math.max(rngStart.date.getTime(), selD.getTime());
    let hasPair = false;
    for (let t = t1; t <= t2; t += 86400000) {
      const dt = new Date(t);
      const mk = marks[dStr(dt.getFullYear(), dt.getMonth(), dt.getDate())];
      if (mk && mk.pair) { hasPair = true; break; }
    }
    if (hasPair && !confirm('Внутри выбранного периода есть парная подмена. Перезаписать её?')) return;
    for (let t = t1; t <= t2; t += 86400000) {
      const dt = new Date(t);
      clearPairIfAny(dt.getFullYear(), dt.getMonth(), dt.getDate());
      const k = dStr(dt.getFullYear(), dt.getMonth(), dt.getDate());
      const prevNote = (marks[k] && marks[k].note) ? marks[k].note : '';
      marks[k] = prevNote ? {st, note: prevNote} : {st};
    }
    rngStart = null;
    saveMarks();
    refreshUI();
    return;
  }

  const k = dStr(y, m, d);
  const cur = marks[k] || {};
  if (cur.pair && !confirm('На этот день оформлена связанная подмена. Отменить пару?')) return;
  clearPairIfAny(y, m, d);

  if (cur.st === st) {
    if (cur.note) marks[k] = {note: cur.note};
    else delete marks[k];
  } else {
    marks[k] = cur.note ? {st, note: cur.note} : {st};
  }
  saveMarks();
  refreshUI();
}

document.getElementById('bVac').onclick = () => toggleStatus('vac');
document.getElementById('bSick').onclick = () => toggleStatus('sick');

document.getElementById('bRng').onclick = () => {
  if (rngStart) rngStart = null;
  else if (selD) rngStart = {date: new Date(selD.getFullYear(), selD.getMonth(), selD.getDate()), justSet: true};
  refreshUI();
};

document.getElementById('bSwap').onclick = () => {
  document.getElementById('swPick').classList.toggle('open');
};

document.getElementById('swPick').onclick = e => {
  const btn = e.target.closest('.sw-opt');
  if (!btn || !selD) return;
  const sw = btn.dataset.sw;
  const y = selD.getFullYear(), m = selD.getMonth(), d = selD.getDate();
  const k = dStr(y, m, d);
  const cur = marks[k] || {};
  clearPairIfAny(y, m, d);
  marks[k] = cur.note ? {st: 'swap', sw, note: cur.note} : {st: 'swap', sw};
  saveMarks();
  refreshUI();
};

document.getElementById('bUnpair').onclick = () => {
  if (!selD) return;
  clearPairIfAny(selD.getFullYear(), selD.getMonth(), selD.getDate());
  saveMarks();
  refreshUI();
};

document.getElementById('swapList').onclick = e => {
  const btn = e.target.closest('.sw-btn');
  if (!btn || !selD) return;
  const ob = parseInt(btn.dataset.ob, 10);
  const od = parseInt(btn.dataset.od, 10);
  const y = selD.getFullYear(), m = selD.getMonth(), d = selD.getDate();
  const exist = marks[dStr(y, m, od)];
  if (exist && (exist.st === 'vac' || exist.st === 'sick' || exist.pair)) {
    if (!confirm(`На ${od} ${MONTHS_G[m]} у вас уже стоит отметка. Перезаписать её?`)) return;
  }
  applyPair(y, m, d, ob, od);
  refreshUI();
};

document.getElementById('noteInp').oninput = e => {
  if (!selD) return;
  const val = e.target.value.trim();
  const k = dStr(selD.getFullYear(), selD.getMonth(), selD.getDate());
  const cur = marks[k] || {};
  if (val) marks[k] = {...cur, note: val};
  else {
    delete cur.note;
    if (Object.keys(cur).length) marks[k] = cur;
    else delete marks[k];
  }
  saveMarks();
  renderAllSlides();
  renderDet();
};

document.getElementById('bClr').onclick = () => {
  if (!selD) return;
  const y = selD.getFullYear(), m = selD.getMonth(), d = selD.getDate();
  clearPairIfAny(y, m, d);
  delete marks[dStr(y, m, d)];
  rngStart = null;
  saveMarks();
  refreshUI();
};

// Модалка выбора месяца
let mYear = vY;
const pickModal = document.getElementById('pickerModal');
document.getElementById('bPick').onclick = () => {
  mYear = vY;
  renderMoModal();
  pickModal.classList.add('open');
};
document.getElementById('yPrev').onclick = () => { mYear--; renderMoModal(); };
document.getElementById('yNext').onclick = () => { mYear++; renderMoModal(); };
document.getElementById('closePick').onclick = () => pickModal.classList.remove('open');
pickModal.onclick = e => { if (e.target === pickModal) pickModal.classList.remove('open'); };

function renderMoModal() {
  document.getElementById('yLbl').textContent = mYear;
  document.getElementById('moGrid').innerHTML = MONTHS.map((name, idx) =>
    `<button class="mo-cell${(mYear === vY && idx === vM) ? ' act' : ''}" data-m="${idx}">${name.slice(0, 3)}</button>`
  ).join('');
}
document.getElementById('moGrid').onclick = e => {
  const btn = e.target.closest('.mo-cell');
  if (!btn) return;
  vY = mYear;
  vM = parseInt(btn.dataset.m, 10);
  const maxD = new Date(vY, vM + 1, 0).getDate();
  selD = new Date(vY, vM, Math.min(selD ? selD.getDate() : 1, maxD));
  if (rngStart) rngStart.justSet = true;
  pickModal.classList.remove('open');
  saveNav();
  refreshUI();
};

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    pickModal.classList.remove('open');
    mbModal.classList.remove('open');
    const wn = document.getElementById('whatsNewModal');
    if (wn) wn.classList.remove('open');
  }
});

// Что нового (v4.1)
try {
  if (localStorage.getItem('sc_ver') !== '4.1') {
    const wn = document.getElementById('whatsNewModal');
    if (wn) wn.classList.add('open');
    const cwn = document.getElementById('closeWn');
    if (cwn) cwn.onclick = () => {
      wn.classList.remove('open');
      try { localStorage.setItem('sc_ver', '4.1'); } catch(e) {}
    };
  }
} catch(e) {}

// Установка PWA и умное автообновление
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  const bi = document.getElementById('bInstall');
  if (bi) bi.style.display = 'inline-flex';
});
const bi = document.getElementById('bInstall');
if (bi) {
  bi.onclick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    bi.style.display = 'none';
  };
}
if ('serviceWorker' in navigator) {
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!refreshing) {
      refreshing = true;
      window.location.reload();
    }
  });
  navigator.serviceWorker.register('./sw.js', {updateViaCache: 'none'}).then(reg => {
    reg.update().catch(() => {});
  }).catch(() => {});
}

refreshUI();
