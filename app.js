(function() {
  const now = new Date();
  let viewY = now.getFullYear();
  let viewM = now.getMonth();
  let selY = viewY;
  let selM = viewM;
  let selD = now.getDate();
  let activeTab = String(myB);
  let rangeMode = false;
  let rangeStart = null;
  let manualSwapOpen = false;

  const $ = (id) => document.getElementById(id);

  function initTheme() {
    const saved = localStorage.getItem('sc_theme') || 'light';
    document.documentElement.setAttribute('data-theme', saved);
    const btn = $('btnTheme');
    if (btn) btn.textContent = saved === 'dark' ? '☀' : '☾';
  }

  function closeAllModals() {
    document.querySelectorAll('.modal-bg').forEach(el => el.classList.remove('open'));
  }

  function openModal(id) {
    closeAllModals();
    const el = $(id);
    if (el) el.classList.add('open');
  }

  function updateMyBrigadeBtn() {
    const btn = $('btnMyBrigade');
    if (btn) btn.textContent = `Моя: Бр. ${myB} ▾`;
  }

  function getDayShiftForRender(b, y, m, d) {
    const s = effShift(b, y, m, d);
    if (b === myB && s.mk && s.mk.st === 'part') {
      const fh = Number(s.mk.fh) || 0;
      const ratio = s.h > 0 ? (fh / s.h) : 0;
      const fnh = Math.round(s.nh * ratio * 10) / 10;
      return {
        ...s,
        h: fh,
        nh: fnh,
        lbl: `Ув. ${fh}ч`,
        full: `${s.code} (Увольн., факт: ${fh} ч)`
      };
    }
    return s;
  }

  function renderCalendar() {
    updateMyBrigadeBtn();
    document.querySelectorAll('#brigadeTabs button').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === activeTab);
    });

    const moTitle = $('moTitle');
    if (moTitle) moTitle.textContent = `${MONTHS[viewM]} ${viewY} ▾`;

    const vacText = getVacCountdown();
    const vacEl = $('vacBanner');
    if (vacEl) {
      if (vacText) {
        vacEl.textContent = vacText;
        vacEl.classList.remove('hidden');
      } else {
        vacEl.classList.add('hidden');
      }
    }

    const grid = $('calGrid');
    if (!grid) return;
    grid.innerHTML = '';

    const firstDow = (new Date(Date.UTC(viewY, viewM, 1)).getUTCDay() + 6) % 7;
    const daysInM = new Date(viewY, viewM + 1, 0).getDate();

    for (let i = 0; i < firstDow; i++) {
      const empty = document.createElement('div');
      empty.className = 'cell empty';
      grid.appendChild(empty);
    }

    const isTodayM = (viewY === now.getFullYear() && viewM === now.getMonth());

    for (let d = 1; d <= daysInM; d++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      if (isTodayM && d === now.getDate()) cell.classList.add('today');
      if (viewY === selY && viewM === selM && d === selD) cell.classList.add('selected');

      const hol = getHoliday(viewY, viewM, d);
      const mk = marks[dStr(viewY, viewM, d)];
      const hasNote = Boolean(mk && mk.note);

      const top = document.createElement('div');
      top.className = 'top-row';
      top.innerHTML = `<span class="num">${d}</span><span>${hol ? '<span class="hol-star">★</span>' : ''}${hasNote ? '<span class="note-dot"></span>' : ''}</span>`;
      cell.appendChild(top);

      if (activeTab === 'all') {
        const list = document.createElement('div');
        list.className = 'all-list';
        for (let b = 1; b <= 5; b++) {
          const bs = baseShift(b, viewY, viewM, d);
          if (bs.h > 0) {
            const startH = bs.code.slice(0, 2);
            const pill = document.createElement('div');
            pill.className = `all-pill ${bs.t}`;
            pill.textContent = `Б${b} ${startH}`;
            list.appendChild(pill);
          }
        }
        cell.appendChild(list);
      } else {
        const bId = parseInt(activeTab, 10) || myB;
        const s = getDayShiftForRender(bId, viewY, viewM, d);
        cell.classList.add(s.t);
        const codeEl = document.createElement('div');
        codeEl.className = 'code';
        codeEl.textContent = s.code;
        cell.appendChild(codeEl);

        if (s.t !== 'off' || s.cust) {
          const lblEl = document.createElement('div');
          lblEl.className = 'lbl';
          lblEl.textContent = s.lbl;
          cell.appendChild(lblEl);
        }
      }

      cell.addEventListener('click', () => onDayClick(d));
      grid.appendChild(cell);
    }

    renderStats();
    renderDayPanel();
  }

  function renderStats() {
    const bId = activeTab === 'all' ? myB : (parseInt(activeTab, 10) || myB);
    const hdr = $('statsTitle');
    if (hdr) hdr.textContent = `Итоги: ${MONTHS_L[viewM]} ${viewY} (Бр. ${bId})`;

    const daysInM = new Date(viewY, viewM + 1, 0).getDate();
    let shifts = 0, hours = 0, nightH = 0, offDays = 0;

    for (let d = 1; d <= daysInM; d++) {
      const s = getDayShiftForRender(bId, viewY, viewM, d);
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
    const norm = getMonthNorm35(viewY, viewM);
    const diff = Math.round((hours - norm) * 10) / 10;
    const diffStr = diff > 0 ? `+${diff} ч` : `${diff} ч`;

    if ($('normBadge')) $('normBadge').textContent = `Норма: ${norm} ч (${diffStr})`;
    if ($('stShifts')) $('stShifts').textContent = String(shifts);
    if ($('stHours')) $('stHours').textContent = `${hours} ч`;
    if ($('stNight')) $('stNight').textContent = `${nightH} ч`;
    if ($('stOff')) $('stOff').textContent = String(offDays);
  }

  function renderDayPanel() {
    const k = dStr(selY, selM, selD);
    const mk = marks[k] || {};
    const myS = getDayShiftForRender(myB, selY, selM, selD);
    const hol = getHoliday(selY, selM, selD);

    const dayTitle = $('dayPanelTitle');
    if (dayTitle) {
      dayTitle.textContent = `Отметка: ${selD} ${MONTHS_G[selM]} ${selY} (Бригада ${myB})${hol ? ' · ' + hol : ''}`;
    }

    const swapCard = $('swapCard');
    const swapList = $('swapList');
    if (swapCard && swapList) {
      const swaps = findSwaps(myB, selY, selM, selD);
      if (swaps.length > 0) {
        swapCard.classList.remove('hidden');
        swapList.innerHTML = '';
        swaps.forEach(item => {
          const row = document.createElement('div');
          row.className = 'swap-item';
          row.innerHTML = `
            <div class="swap-info">
              <strong>Бригада ${item.ob} · отработка ${item.od} ${MONTHS_G[selM]}</strong>
              <span>Вы в ${item.oShift.code} (${item.oShift.lbl}), коллега закроет ${myS.code}</span>
            </div>
            <button class="primary">Выбрать</button>
          `;
          row.querySelector('button').addEventListener('click', () => {
            applyPair(selY, selM, selD, item.ob, item.od);
            renderCalendar();
          });
          swapList.appendChild(row);
        });
      } else {
        swapCard.classList.add('hidden');
      }
    }

    const pairRow = $('pairInfoRow');
    if (pairRow) {
      if (mk.pair) {
        pairRow.classList.remove('hidden');
        const pTxt = $('pairInfoText');
        if (pTxt) pTxt.textContent = `Связанная подмена с Бр. ${mk.pair.b} (${fmtShort(mk.pair.y, mk.pair.m, mk.pair.d)})`;
      } else {
        pairRow.classList.add('hidden');
      }
    }

    if ($('btnVac')) $('btnVac').classList.toggle('active', mk.st === 'vac');
    if ($('btnSick')) $('btnSick').classList.toggle('active', mk.st === 'sick');
    if ($('btnSwap')) $('btnSwap').classList.toggle('active', mk.st === 'swap' || manualSwapOpen);
    if ($('btnPart')) $('btnPart').classList.toggle('active', mk.st === 'part');
    if ($('btnRange')) $('btnRange').classList.toggle('active', rangeMode);

    const rangeHint = $('rangeHint');
    if (rangeHint) {
      rangeHint.classList.toggle('hidden', !rangeMode);
      if (rangeMode && rangeStart) {
        rangeHint.textContent = `Начало: ${fmtShort(rangeStart.y, rangeStart.m, rangeStart.d)}. Выберите конечную дату и нажмите «Отпуск» или «Больничный»`;
      }
    }

    const partPanel = $('partPanel');
    if (partPanel) {
      partPanel.classList.toggle('open', mk.st === 'part');
      if (mk.st === 'part' && $('partInput')) {
        $('partInput').value = mk.fh !== undefined ? mk.fh : 4;
      }
    }

    const manualPanel = $('manualSwapPanel');
    if (manualPanel) {
      manualPanel.classList.toggle('hidden', !manualSwapOpen);
    }

    const noteInp = $('noteInput');
    if (noteInp && document.activeElement !== noteInp) {
      noteInp.value = mk.note || '';
    }

    const rTitle = $('rosterTitle');
    if (rTitle) rTitle.textContent = `Штатная расстановка — ${selD} ${MONTHS_G[selM]} ${selY}`;
    const rList = $('rosterList');
    if (rList) {
      rList.innerHTML = '';
      for (let b = 1; b <= 5; b++) {
        const s = getDayShiftForRender(b, selY, selM, selD);
        const div = document.createElement('div');
        div.className = `roster-row ${s.t}`;
        div.textContent = `Бригада ${b}: ${s.full}`;
        rList.appendChild(div);
      }
    }
  }

  function applyRangeMark(st) {
    if (!rangeStart) return;
    const t1 = Date.UTC(rangeStart.y, rangeStart.m, rangeStart.d);
    const t2 = Date.UTC(selY, selM, selD);
    const start = Math.min(t1, t2);
    const end = Math.max(t1, t2);
    for (let t = start; t <= end; t += 86400000) {
      const dt = new Date(t);
      const yy = dt.getUTCFullYear(), mm = dt.getUTCMonth(), dd = dt.getUTCDate();
      clearPairIfAny(yy, mm, dd);
      const k = dStr(yy, mm, dd);
      const oldNote = marks[k] && marks[k].note;
      marks[k] = {st};
      if (oldNote) marks[k].note = oldNote;
    }
    rangeMode = false;
    rangeStart = null;
    saveMarks();
    renderCalendar();
  }

  function toggleSingleMark(st) {
    if (rangeMode && (st === 'vac' || st === 'sick')) {
      applyRangeMark(st);
      return;
    }
    const k = dStr(selY, selM, selD);
    const cur = marks[k];
    if (cur && cur.pair) return;
    const oldNote = cur && cur.note;
    if (cur && cur.st === st) {
      if (oldNote) marks[k] = {note: oldNote};
      else delete marks[k];
    } else {
      marks[k] = {st};
      if (st === 'part') marks[k].fh = 4;
      if (oldNote) marks[k].note = oldNote;
    }
    saveMarks();
    renderCalendar();
  }

  function onDayClick(d) {
    selY = viewY;
    selM = viewM;
    selD = d;
    manualSwapOpen = false;
    renderCalendar();
  }

  function bindEvents() {
    $('btnTheme')?.addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme');
      const next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('sc_theme', next);
      $('btnTheme').textContent = next === 'dark' ? '☀' : '☾';
    });

    $('btnToday')?.addEventListener('click', () => {
      const t = new Date();
      viewY = selY = t.getFullYear();
      viewM = selM = t.getMonth();
      selD = t.getDate();
      renderCalendar();
    });

    $('btnMyBrigade')?.addEventListener('click', () => openModal('brigadeModal'));

    document.querySelectorAll('#brigadeModal [data-set-b]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nb = parseInt(btn.dataset.setB, 10);
        if (nb >= 1 && nb <= 5) {
          setMyBrigade(nb);
          activeTab = String(nb);
          closeAllModals();
          renderCalendar();
        }
      });
    });

    document.querySelectorAll('#brigadeTabs button').forEach(btn => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.tab;
        renderCalendar();
      });
    });

    $('btnPrevMo')?.addEventListener('click', () => {
      viewM--;
      if (viewM < 0) { viewM = 11; viewY--; }
      renderCalendar();
    });

    $('btnNextMo')?.addEventListener('click', () => {
      viewM++;
      if (viewM > 11) { viewM = 0; viewY++; }
      renderCalendar();
    });

    $('moTitle')?.addEventListener('click', () => {
      let pickY = viewY;
      const renderPicker = () => {
        $('pickYearLabel').textContent = String(pickY);
        const box = $('pickMonthsGrid');
        box.innerHTML = '';
        MONTHS.forEach((mName, idx) => {
          const b = document.createElement('button');
          b.textContent = mName.slice(0, 3);
          if (pickY === viewY && idx === viewM) b.classList.add('primary');
          b.addEventListener('click', () => {
            viewY = pickY;
            viewM = idx;
            closeAllModals();
            renderCalendar();
          });
          box.appendChild(b);
        });
      };
      $('pickPrevY').onclick = () => { pickY--; renderPicker(); };
      $('pickNextY').onclick = () => { pickY++; renderPicker(); };
      renderPicker();
      openModal('monthModal');
    });

    $('btnVac')?.addEventListener('click', () => toggleSingleMark('vac'));
    $('btnSick')?.addEventListener('click', () => toggleSingleMark('sick'));
    $('btnPart')?.addEventListener('click', () => {
      const base = baseShift(myB, selY, selM, selD);
      if (base.h === 0 && !(marks[dStr(selY, selM, selD)]?.st === 'part')) return;
      toggleSingleMark('part');
    });

    $('btnSwap')?.addEventListener('click', () => {
      const k = dStr(selY, selM, selD);
      if (marks[k] && marks[k].pair) return;
      manualSwapOpen = !manualSwapOpen;
      renderDayPanel();
    });

    document.querySelectorAll('#manualSwapPanel [data-sw]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sw = btn.dataset.sw;
        const k = dStr(selY, selM, selD);
        const oldNote = marks[k] && marks[k].note;
        marks[k] = {st: 'swap', sw};
        if (oldNote) marks[k].note = oldNote;
        manualSwapOpen = false;
        saveMarks();
        renderCalendar();
      });
    });

    document.querySelectorAll('#partPanel [data-fh]').forEach(btn => {
      btn.addEventListener('click', () => {
        const fh = parseFloat(btn.dataset.fh);
        const k = dStr(selY, selM, selD);
        if (marks[k] && marks[k].st === 'part') {
          marks[k].fh = fh;
          saveMarks();
          renderCalendar();
        }
      });
    });

    $('btnPartOk')?.addEventListener('click', () => {
      const val = parseFloat(($('partInput')?.value || '').replace(',', '.'));
      if (!isNaN(val) && val >= 0 && val <= 12) {
        const k = dStr(selY, selM, selD);
        if (marks[k] && marks[k].st === 'part') {
          marks[k].fh = Math.round(val * 10) / 10;
          saveMarks();
          renderCalendar();
        }
      }
    });

    $('btnRange')?.addEventListener('click', () => {
      rangeMode = !rangeMode;
      rangeStart = rangeMode ? {y: selY, m: selM, d: selD} : null;
      renderDayPanel();
    });

    $('btnUnpair')?.addEventListener('click', () => {
      const k = dStr(selY, selM, selD);
      clearPairIfAny(selY, selM, selD);
      if (marks[k]?.note) marks[k] = {note: marks[k].note};
      else delete marks[k];
      saveMarks();
      renderCalendar();
    });

    $('btnResetDay')?.addEventListener('click', () => {
      const k = dStr(selY, selM, selD);
      if (marks[k] && marks[k].pair) return;
      delete marks[k];
      manualSwapOpen = false;
      saveMarks();
      renderCalendar();
    });

    $('noteInput')?.addEventListener('input', (e) => {
      const k = dStr(selY, selM, selD);
      const val = e.target.value;
      if (val.trim()) {
        if (!marks[k]) marks[k] = {};
        marks[k].note = val;
      } else if (marks[k]) {
        delete marks[k].note;
        if (Object.keys(marks[k]).length === 0) delete marks[k];
      }
      saveMarks();
      renderCalendar();
    });

    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.closeModal === 'whatsNewModal') {
          localStorage.setItem('sc_wn_v48', '1');
        }
        closeAllModals();
      });
    });

    document.querySelectorAll('.modal-bg').forEach(bg => {
      bg.addEventListener('click', (e) => {
        if (e.target === bg) {
          if (bg.id === 'whatsNewModal') {
            localStorage.setItem('sc_wn_v48', '1');
          }
          closeAllModals();
        }
      });
    });

    let touchX = 0;
    const calCard = $('calCard');
    if (calCard) {
      calCard.addEventListener('touchstart', (e) => { touchX = e.changedTouches[0].clientX; }, {passive: true});
      calCard.addEventListener('touchend', (e) => {
        const dx = e.changedTouches[0].clientX - touchX;
        if (Math.abs(dx) > 55) {
          if (dx < 0) $('btnNextMo')?.click();
          else $('btnPrevMo')?.click();
        }
      }, {passive: true});
    }
  }

  initTheme();
  bindEvents();
  renderCalendar();

  if (!localStorage.getItem('sc_wn_v48')) {
    openModal('whatsNewModal');
  }

  if ('serviceWorker' in navigator) {
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!refreshing) {
        refreshing = true;
        window.location.reload();
      }
    });
    navigator.serviceWorker.register('./sw.js', {updateViaCache: 'none'}).catch(() => {});
  }
})();