let curY, curM, selD;
let viewMode = String(myB);
let rangeStart = null;
let pendingPartHours = 4;

const $ = id => document.getElementById(id);

function initTheme() {
  const saved = localStorage.getItem('sc_theme');
  if (saved === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  updateThemeBtn();
}

function updateThemeBtn() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const btn = $('themeBtn');
  if (btn) btn.textContent = isDark ? '☀' : '☾';
}

function toggleTheme() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  if (isDark) {
    document.documentElement.removeAttribute('data-theme');
    localStorage.setItem('sc_theme', 'light');
  } else {
    document.documentElement.setAttribute('data-theme', 'dark');
    localStorage.setItem('sc_theme', 'dark');
  }
  updateThemeBtn();
}

function renderTabs() {
  const tabs = $('bTabs');
  if (!tabs) return;
  let html = '';
  for (let b = 1; b <= 5; b++) {
    const act = viewMode === String(b) ? ' active' : '';
    html += `<button class="btab${act}" data-v="${b}">Бр. ${b}</button>`;
  }
  const allAct = viewMode === 'all' ? ' active' : '';
  html += `<button class="btab${allAct}" data-v="all">Все</button>`;
  tabs.innerHTML = html;
  tabs.querySelectorAll('.btab').forEach(btn => {
    btn.onclick = () => {
      viewMode = btn.dataset.v;
      renderAll();
    };
  });
}

function updateMyBrigadeUI() {
  const lbl = $('myBLbl');
  if (lbl) lbl.textContent = `Моя: Бр. ${myB} ▾`;
  const list = $('mbList');
  if (list) {
    let h = '';
    for (let b = 1; b <= 5; b++) {
      h += `<button class="mb-opt${b === myB ? ' active' : ''}" data-b="${b}">Бригада ${b}</button>`;
    }
    list.innerHTML = h;
    list.querySelectorAll('.mb-opt').forEach(btn => {
      btn.onclick = () => {
        const nb = parseInt(btn.dataset.b, 10);
        const oldViewWasMy = (viewMode === String(myB));
        setMyBrigade(nb);
        if (oldViewWasMy) viewMode = String(myB);
        closeModal('mbModal');
        renderAll();
      };
    });
  }
}

function renderCalendar() {
  const moTitle = $('moTitle');
  if (moTitle) moTitle.textContent = `${MONTHS[curM]} ${curY} ▾`;

  const grid = $('calGrid');
  if (!grid) return;

  const firstDow = (new Date(curY, curM, 1).getDay() + 6) % 7;
  const daysInM = new Date(curY, curM + 1, 0).getDate();
  const now = new Date();
  const isCurMonth = now.getFullYear() === curY && now.getMonth() === curM;
  const todayD = now.getDate();

  let html = '';
  for (let i = 0; i < firstDow; i++) {
    html += '<div class="cell empty"></div>';
  }

  const rStart = rangeStart && rangeStart.y === curY && rangeStart.m === curM ? rangeStart.d : null;

  for (let d = 1; d <= daysInM; d++) {
    const dow = (firstDow + d - 1) % 7;
    const isWknd = dow >= 5;
    const hol = getHoliday(curY, curM, d);
    const isSel = d === selD;
    const isToday = isCurMonth && d === todayD;
    const isRng = rStart !== null && d >= Math.min(rStart, selD) && d <= Math.max(rStart, selD);

    let cls = 'cell';
    if (isSel) cls += ' sel';
    if (isToday) cls += ' today';
    if (isRng) cls += ' in-range';

    const topHtml = `<div class="c-top"><span class="c-num${isWknd ? ' wknd' : ''}">${d}</span>${hol ? '<span class="c-star" title="' + hol + '">★</span>' : ''}</div>`;

    if (viewMode === 'all') {
      cls += ' all-mode';
      let rows = '';
      for (let b = 1; b <= 5; b++) {
        const s = effShift(b, curY, curM, d);
        if (s.h > 0) {
          const hr = s.code.slice(0, 2);
          rows += `<div class="all-pill t-${s.t}">Б${b} ${hr}</div>`;
        }
      }
      html += `<div class="${cls}" data-d="${d}">${topHtml}<div class="all-list">${rows}</div></div>`;
    } else {
      const b = parseInt(viewMode, 10);
      const s = effShift(b, curY, curM, d);
      cls += ` t-${s.t}`;
      const mk = (b === myB) ? marks[dStr(curY, curM, d)] : null;
      const badge = mk && mk.note ? '<span class="c-dot"></span>' : '';
      let bodyHtml = '';
      if (s.t === 'off' && !s.cust) {
        bodyHtml = `<div class="c-code off-only">Вых</div>`;
      } else {
        bodyHtml = `<div class="c-code">${s.code}</div><div class="c-lbl">${s.lbl}</div>`;
      }
      html += `<div class="${cls}" data-d="${d}">${topHtml}${badge}${bodyHtml}</div>`;
    }
  }

  grid.innerHTML = html;
  grid.querySelectorAll('.cell[data-d]').forEach(el => {
    el.onclick = () => {
      selD = parseInt(el.dataset.d, 10);
      renderAll();
    };
  });
}

function renderStats() {
  const b = viewMode === 'all' ? myB : parseInt(viewMode, 10);
  const stTitle = $('stTitle');
  if (stTitle) stTitle.textContent = `Итоги: ${MONTHS_L[curM]} ${curY} (Бр. ${b})`;

  const daysInM = new Date(curY, curM + 1, 0).getDate();
  let shifts = 0, hours = 0, nightH = 0, offDays = 0;

  for (let d = 1; d <= daysInM; d++) {
    const s = effShift(b, curY, curM, d);
    if (s.h > 0) {
      shifts++;
      hours += s.h;
      nightH += s.nh;
    } else {
      offDays++;
    }
  }

  hours = Math.round(hours * 10) / 10;
  nightH = Math.round(nightH * 10) / 10;

  const norm = getMonthNorm35(curY, curM);
  const diff = Math.round((hours - norm) * 10) / 10;
  const diffStr = diff > 0 ? `+${diff} ч` : `${diff} ч`;

  const stNorm = $('stNorm');
  if (stNorm) stNorm.textContent = `Норма: ${norm} ч (${diffStr})`;
  if ($('stShifts')) $('stShifts').textContent = shifts;
  if ($('stHours')) $('stHours').textContent = `${hours} ч`;
  if ($('stNight')) $('stNight').textContent = `${nightH} ч`;
  if ($('stOff')) $('stOff').textContent = offDays;

  const vacEl = $('vacTimer');
  if (vacEl) {
    const vt = getVacCountdown();
    vacEl.textContent = vt;
    vacEl.style.display = vt ? 'block' : 'none';
  }
}

function renderSwaps() {
  const card = $('swapCard');
  const list = $('swapList');
  if (!card || !list) return;

  const b = viewMode === 'all' ? myB : parseInt(viewMode, 10);
  if (b !== myB) {
    card.style.display = 'none';
    return;
  }

  const cands = findSwaps(myB, curY, curM, selD);
  if (!cands.length) {
    card.style.display = 'none';
    return;
  }

  card.style.display = 'block';
  const myS = effShift(myB, curY, curM, selD);
  let html = '';
  cands.forEach(c => {
    html += `<div class="swap-item">
      <div class="swap-info">
        <div class="swap-main">Бригада ${c.ob} · отработка ${c.od} ${MONTHS_G[curM]}</div>
        <div class="swap-sub">Вы в ${c.oShift.code} (${c.oShift.lbl}), коллега закроет ${myS.code}</div>
      </div>
      <button class="btn-pick" data-ob="${c.ob}" data-od="${c.od}">Выбрать</button>
    </div>`;
  });
  list.innerHTML = html;
  list.querySelectorAll('.btn-pick').forEach(btn => {
    btn.onclick = () => {
      const ob = parseInt(btn.dataset.ob, 10);
      const od = parseInt(btn.dataset.od, 10);
      applyPair(curY, curM, selD, ob, od);
      renderAll();
    };
  });
}

function renderMarkCard() {
  const card = $('markCard');
  if (!card) return;
  const b = viewMode === 'all' ? myB : parseInt(viewMode, 10);
  if (b !== myB) {
    card.style.display = 'none';
    return;
  }
  card.style.display = 'block';

  const title = $('mkTitle');
  if (title) title.textContent = `Отметка: ${selD} ${MONTHS_G[curM]} (Бригада ${myB})`;

  const k = dStr(curY, curM, selD);
  const mk = marks[k];
  const base = baseShift(myB, curY, curM, selD);

  const pairRow = $('pairRow');
  const pairTxt = $('pairTxt');
  if (pairRow && pairTxt) {
    if (mk && mk.pair) {
      pairRow.style.display = 'flex';
      pairTxt.textContent = `Подмена с Бр. ${mk.pair.b} (${fmtShort(mk.pair.y, mk.pair.m, mk.pair.d)})`;
    } else {
      pairRow.style.display = 'none';
    }
  }

  const swapSub = $('swapSub');
  if (swapSub) swapSub.style.display = 'none';

  const partSub = $('partSub');
  if (partSub) {
    if (mk && mk.st === 'part') {
      partSub.style.display = 'block';
      pendingPartHours = mk.hours;
      if ($('partCustom')) $('partCustom').value = mk.hours;
    } else {
      partSub.style.display = 'none';
    }
  }
  updatePartBtns();

  const rngHint = $('rngHint');
  if (rngHint) {
    if (rangeStart) {
      rngHint.style.display = 'block';
      rngHint.textContent = `Начало периода: ${fmtShort(rangeStart.y, rangeStart.m, rangeStart.d)}. Выберите конечную дату и нажмите «Отпуск» или «Больничный»`;
    } else {
      rngHint.style.display = 'none';
    }
  }

  document.querySelectorAll('.mk-btn').forEach(btn => btn.classList.remove('active'));
  if (mk) {
    if (mk.st === 'vac' && $('btnVac')) $('btnVac').classList.add('active');
    if (mk.st === 'sick' && $('btnSick')) $('btnSick').classList.add('active');
    if (mk.st === 'swap' && $('btnSwap')) $('btnSwap').classList.add('active');
    if (mk.st === 'part' && $('btnPart')) $('btnPart').classList.add('active');
  }
  if (rangeStart && $('btnRange')) $('btnRange').classList.add('active');

  const btnPart = $('btnPart');
  if (btnPart) {
    btnPart.disabled = (base.h === 0 && !(mk && mk.st === 'swap' && mk.sw !== 'off'));
  }

  const noteInp = $('noteInp');
  if (noteInp) noteInp.value = (mk && mk.note) ? mk.note : '';
}

function updatePartBtns() {
  document.querySelectorAll('.part-opt').forEach(btn => {
    const val = parseFloat(btn.dataset.h);
    btn.classList.toggle('active', val === pendingPartHours);
  });
}

function renderRoster() {
  const title = $('rosTitle');
  if (title) title.textContent = `Штатная расстановка — ${selD} ${MONTHS_G[curM]}`;
  const hol = getHoliday(curY, curM, selD);
  const holEl = $('rosHol');
  if (holEl) {
    holEl.textContent = hol ? `★ ${hol}` : '';
    holEl.style.display = hol ? 'block' : 'none';
  }

  const list = $('rosList');
  if (!list) return;
  let html = '';
  for (let b = 1; b <= 5; b++) {
    const s = effShift(b, curY, curM, selD);
    html += `<div class="ros-row t-${s.t}">Бригада ${b}: ${s.full}</div>`;
  }
  list.innerHTML = html;
}

function renderAll() {
  const daysInM = new Date(curY, curM + 1, 0).getDate();
  if (selD > daysInM) selD = daysInM;
  updateMyBrigadeUI();
  renderTabs();
  renderCalendar();
  renderStats();
  renderSwaps();
  renderMarkCard();
  renderRoster();
}

function applyStatus(st) {
  if (rangeStart) {
    const d1 = Date.UTC(rangeStart.y, rangeStart.m, rangeStart.d);
    const d2 = Date.UTC(curY, curM, selD);
    const start = Math.min(d1, d2);
    const end = Math.max(d1, d2);
    for (let t = start; t <= end; t += 86400000) {
      const dt = new Date(t);
      const yy = dt.getUTCFullYear(), mm = dt.getUTCMonth(), dd = dt.getUTCDate();
      clearPairIfAny(yy, mm, dd);
      const k = dStr(yy, mm, dd);
      const note = marks[k] && marks[k].note;
      marks[k] = {st};
      if (note) marks[k].note = note;
    }
    rangeStart = null;
    saveMarks();
    renderAll();
    return;
  }

  const k = dStr(curY, curM, selD);
  const cur = marks[k];
  clearPairIfAny(curY, curM, selD);
  if (cur && cur.st === st) {
    if (cur.note) marks[k] = {note: cur.note};
    else delete marks[k];
  } else {
    const note = cur && cur.note;
    marks[k] = {st};
    if (note) marks[k].note = note;
  }
  saveMarks();
  renderAll();
}

function savePartHours(hrs) {
  const val = Math.round(hrs * 10) / 10;
  if (isNaN(val) || val < 0.5 || val > 12) return;
  const k = dStr(curY, curM, selD);
  const cur = marks[k];
  clearPairIfAny(curY, curM, selD);
  const note = cur && cur.note;
  marks[k] = {st: 'part', hours: val};
  if (note) marks[k].note = note;
  saveMarks();
  renderAll();
}

function openModal(id) {
  const el = $(id);
  if (el) el.classList.add('open');
}

function closeModal(id) {
  const el = $(id);
  if (el) el.classList.remove('open');
}

function setupControls() {
  if ($('myBBtn')) $('myBBtn').onclick = () => openModal('mbModal');
  if ($('mbClose')) $('mbClose').onclick = () => closeModal('mbModal');
  if ($('themeBtn')) $('themeBtn').onclick = toggleTheme;

  if ($('todayBtn')) {
    $('todayBtn').onclick = () => {
      const n = new Date();
      curY = n.getFullYear();
      curM = n.getMonth();
      selD = n.getDate();
      renderAll();
    };
  }

  if ($('prevMo')) {
    $('prevMo').onclick = () => {
      curM--;
      if (curM < 0) { curM = 11; curY--; }
      renderAll();
    };
  }

  if ($('nextMo')) {
    $('nextMo').onclick = () => {
      curM++;
      if (curM > 11) { curM = 0; curY++; }
      renderAll();
    };
  }

  let pickY = curY;
  const renderMoPicker = () => {
    if ($('pkYear')) $('pkYear').textContent = pickY;
    const grid = $('pkGrid');
    if (!grid) return;
    let h = '';
    MONTHS.forEach((mName, idx) => {
      const act = (pickY === curY && idx === curM) ? ' active' : '';
      h += `<button class="pk-mo${act}" data-m="${idx}">${mName.slice(0, 3)}</button>`;
    });
    grid.innerHTML = h;
    grid.querySelectorAll('.pk-mo').forEach(btn => {
      btn.onclick = () => {
        curY = pickY;
        curM = parseInt(btn.dataset.m, 10);
        closeModal('moModal');
        renderAll();
      };
    });
  };

  if ($('moPickBtn')) {
    $('moPickBtn').onclick = () => {
      pickY = curY;
      renderMoPicker();
      openModal('moModal');
    };
  }
  if ($('pkPrevY')) $('pkPrevY').onclick = () => { pickY--; renderMoPicker(); };
  if ($('pkNextY')) $('pkNextY').onclick = () => { pickY++; renderMoPicker(); };
  if ($('moClose')) $('moClose').onclick = () => closeModal('moModal');

  let touchX = 0;
  const calCard = $('calCard');
  if (calCard) {
    calCard.addEventListener('touchstart', e => { touchX = e.changedTouches[0].screenX; }, {passive: true});
    calCard.addEventListener('touchend', e => {
      const dx = e.changedTouches[0].screenX - touchX;
      if (Math.abs(dx) > 48) {
        if (dx < 0) { curM++; if (curM > 11) { curM = 0; curY++; } }
        else { curM--; if (curM < 0) { curM = 11; curY--; } }
        renderAll();
      }
    }, {passive: true});
  }

  if ($('btnVac')) $('btnVac').onclick = () => applyStatus('vac');
  if ($('btnSick')) $('btnSick').onclick = () => applyStatus('sick');

  if ($('btnSwap')) {
    $('btnSwap').onclick = () => {
      const sub = $('swapSub');
      if (sub) sub.style.display = sub.style.display === 'none' ? 'flex' : 'none';
    };
  }

  document.querySelectorAll('.sw-opt').forEach(btn => {
    btn.onclick = () => {
      const sw = btn.dataset.sw;
      const k = dStr(curY, curM, selD);
      const cur = marks[k];
      clearPairIfAny(curY, curM, selD);
      const note = cur && cur.note;
      marks[k] = {st: 'swap', sw};
      if (note) marks[k].note = note;
      saveMarks();
      renderAll();
    };
  });

  if ($('btnPart')) {
    $('btnPart').onclick = () => {
      const sub = $('partSub');
      if (!sub) return;
      if (sub.style.display === 'none') {
        sub.style.display = 'block';
        if ($('partCustom')) $('partCustom').value = pendingPartHours;
        updatePartBtns();
      } else {
        sub.style.display = 'none';
      }
    };
  }

  document.querySelectorAll('.part-opt').forEach(btn => {
    btn.onclick = () => {
      pendingPartHours = parseFloat(btn.dataset.h);
      if ($('partCustom')) $('partCustom').value = pendingPartHours;
      updatePartBtns();
    };
  });

  if ($('partApply')) {
    $('partApply').onclick = () => {
      const inp = $('partCustom');
      const val = inp && inp.value ? parseFloat(inp.value.replace(',', '.')) : pendingPartHours;
      savePartHours(val);
    };
  }

  if ($('btnRange')) {
    $('btnRange').onclick = () => {
      if (rangeStart) rangeStart = null;
      else rangeStart = {y: curY, m: curM, d: selD};
      renderAll();
    };
  }

  if ($('pairCancel')) {
    $('pairCancel').onclick = () => {
      const k = dStr(curY, curM, selD);
      const cur = marks[k];
      clearPairIfAny(curY, curM, selD);
      if (cur && cur.note) marks[k] = {note: cur.note};
      else delete marks[k];
      saveMarks();
      renderAll();
    };
  }

  if ($('btnClear')) {
    $('btnClear').onclick = () => {
      clearPairIfAny(curY, curM, selD);
      delete marks[dStr(curY, curM, selD)];
      rangeStart = null;
      saveMarks();
      renderAll();
    };
  }

  if ($('noteInp')) {
    $('noteInp').oninput = e => {
      const val = e.target.value.trim();
      const k = dStr(curY, curM, selD);
      if (!val) {
        if (marks[k]) {
          delete marks[k].note;
          if (!marks[k].st) delete marks[k];
        }
      } else {
        if (!marks[k]) marks[k] = {};
        marks[k].note = val;
      }
      saveMarks();
      renderCalendar();
    };
  }

  if ($('wnClose')) $('wnClose').onclick = () => closeModal('wnModal');

  document.querySelectorAll('.modal-bg').forEach(bg => {
    bg.onclick = e => {
      if (e.target === bg) bg.classList.remove('open');
    };
  });
}

function init() {
  const now = new Date();
  curY = now.getFullYear();
  curM = now.getMonth();
  selD = now.getDate();

  initTheme();
  setupControls();
  renderAll();

  if (localStorage.getItem('sc_wn_v48') !== '1') {
    openModal('wnModal');
    localStorage.setItem('sc_wn_v48', '1');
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
}

document.addEventListener('DOMContentLoaded', init);
