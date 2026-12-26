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
  let deferredPrompt = null;

  const $ = (id) => document.getElementById(id);

  function initTheme() {
    const saved = localStorage.getItem('sc_theme') || 'light';
    document.body.classList.toggle('dark', saved === 'dark');
    const meta = $('metaTheme');
    if (meta) meta.content = saved === 'dark' ? '#0f1419' : '#f4f6f8';
    const btn = $('themeBtn');
    if (btn) btn.textContent = saved === 'dark' ? '☀' : '☾';
  }

  function closeAllModals() {
    document.querySelectorAll('.modal-bg').forEach(el => { el.hidden = true; });
  }

  function openModal(id) {
    closeAllModals();
    const el = $(id);
    if (el) el.hidden = false;
  }

  function updateMyBrigadeBtn() {
    const btn = $('myBBtn');
    if (btn) btn.textContent = `Моя: Бр. ${myB} ▾`;
  }

  function getDayShiftForRender(b, y, m, d) {
    const s = effShift(b, y, m, d);
    if (b === myB && s.mk && s.mk.st === 'part') {
      const fh = s.mk.h !== undefined ? Number(s.mk.h) : (Number(s.mk.fh) || 0);
      const ratio = s.h > 0 ? (fh / s.h) : 0;
      const fnh = Math.round(s.nh * ratio * 10) / 10;
      const hFmt = Number.isInteger(fh) ? String(fh) : fh.toFixed(1);
      return {
        ...s,
        h: fh,
        nh: fnh,
        lbl: `Ув. ${hFmt}ч`,
        full: `${s.code} (Увольн., факт: ${hFmt} ч)`
      };
    }
    return s;
  }

  function animateMonthChange(dir) {
    const grid = $('calGrid');
    if (!grid) {
      renderCalendar();
      return;
    }
    grid.style.transition = 'none';
    grid.style.transform = `translate3d(${dir * 36}px, 0, 0)`;
    grid.style.opacity = '0.35';
    renderCalendar();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        grid.style.transition = 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease';
        grid.style.transform = 'translate3d(0, 0, 0)';
        grid.style.opacity = '1';
      });
    });
  }

  function stepMonth(delta) {
    viewM += delta;
    if (viewM < 0) { viewM = 11; viewY--; }
    if (viewM > 11) { viewM = 0; viewY++; }
    animateMonthChange(delta);
  }

  function renderCalendar() {
    updateMyBrigadeBtn();
    document.querySelectorAll('#bTabs .tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.b === activeTab);
    });

    const moTitle = $('monthTitle');
    if (moTitle) moTitle.textContent = `${MONTHS[viewM]} ${viewY} ▾`;

    const vacText = getVacCountdown();
    const vacEl = $('vacBar');
    if (vacEl) {
      if (vacText) {
        vacEl.textContent = vacText;
        vacEl.hidden = false;
      } else {
        vacEl.hidden = true;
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
      const dow = (firstDow + d - 1) % 7;
      const isWknd = dow === 5 || dow === 6;
      const cell = document.createElement('div');
      cell.className = 'cell';
      if (isTodayM && d === now.getDate()) cell.classList.add('today');
      if (viewY === selY && viewM === selM && d === selD) cell.classList.add('sel');

      const hol = getHoliday(viewY, viewM, d);
      const mk = marks[dStr(viewY, viewM, d)];
      const hasNote = Boolean(mk && mk.note);
      if (mk && mk.st === 'swap') cell.classList.add('swapped');

      const top = document.createElement('div');
      top.className = 'c-top';
      top.innerHTML = `<span class="c-num${isWknd ? ' wknd' : ''}">${d}</span><span>${hol ? '<span class="c-hol">★</span>' : ''}${hasNote ? '<span class="c-note-dot"></span>' : ''}</span>`;
      cell.appendChild(top);

      if (activeTab === 'all') {
        cell.classList.add('all-cell');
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
        codeEl.className = 'c-code';
        codeEl.textContent = s.code;
        cell.appendChild(codeEl);

        if (s.t !== 'off' || s.cust) {
          const lblEl = document.createElement('div');
          lblEl.className = 'c-lbl';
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

    const dayTitle = $('markTitle');
    if (dayTitle) {
      dayTitle.textContent = `Отметка: ${selD} ${MONTHS_G[selM]} ${selY} (Бригада ${myB})${hol ? ' · ' + hol : ''}`;
    }

    const swapCard = $('swapCard');
    const swapList = $('swapList');
    if (swapCard && swapList) {
      const swaps = findSwaps(myB, selY, selM, selD);
      if (swaps.length > 0) {
        swapCard.hidden = false;
        swapList.innerHTML = '';
        swaps.forEach(item => {
          const row = document.createElement('div');
          row.className = 'swap-item';
          row.innerHTML = `
            <div class="swap-info">
              <div class="swap-main">Бригада ${item.ob} · отработка ${item.od} ${MONTHS_G[selM]}</div>
              <div class="swap-sub">Вы в ${item.oShift.code} (${item.oShift.lbl}), коллега закроет ${myS.code}</div>
            </div>
            <button type="button" class="mini-btn primary">Выбрать</button>
          `;
          row.querySelector('button').addEventListener('click', () => {
            applyPair(selY, selM, selD, item.ob, item.od);
            renderCalendar();
          });
          swapList.appendChild(row);
        });
      } else {
        swapCard.hidden = true;
      }
    }

    const pairBanner = $('pairBanner');
    if (pairBanner) {
      if (mk.pair) {
        pairBanner.hidden = false;
        const pTxt = $('pairText');
        if (pTxt) pTxt.textContent = `Связанная подмена с Бр. ${mk.pair.b} (${fmtShort(mk.pair.y, mk.pair.m, mk.pair.d)})`;
      } else {
        pairBanner.hidden = true;
      }
    }

    document.querySelectorAll('#markCard .act-btn').forEach(btn => {
      const act = btn.dataset.act;
      const isAct = (act === 'range' && rangeMode) ||
                    (act === 'swap' && (mk.st === 'swap' || manualSwapOpen)) ||
                    (mk.st === act);
      btn.classList.toggle('active', isAct);
    });

    const rangePanel = $('rangePanel');
    const rangeHint = $('rangeHint');
    if (rangePanel) {
      rangePanel.hidden = !rangeMode;
      if (rangeMode && rangeStart && rangeHint) {
        rangeHint.textContent = `Начало: ${fmtShort(rangeStart.y, rangeStart.m, rangeStart.d)}. Выберите конечную дату и нажмите «Отпуск» или «Больничный»`;
      }
    }

    const partPanel = $('partPanel');
    if (partPanel) {
      partPanel.hidden = mk.st !== 'part';
      if (mk.st === 'part') {
        const curFh = mk.h !== undefined ? Number(mk.h) : (mk.fh !== undefined ? Number(mk.fh) : 4);
        if ($('partInput')) $('partInput').value = curFh;
        document.querySelectorAll('#partPanel [data-h]').forEach(btn => {
          btn.classList.toggle('active', Number(btn.dataset.h) === curFh);
        });
      }
    }

    const manualPanel = $('swapPickPanel');
    if (manualPanel) {
      manualPanel.hidden = !manualSwapOpen;
      let warnEl = $('restWarn');
      if (!warnEl) {
        warnEl = document.createElement('div');
        warnEl.id = 'restWarn';
        warnEl.className = 'rest-warn';
        warnEl.hidden = true;
        manualPanel.appendChild(warnEl);
      }
      if (mk.st === 'swap' && mk.sw && mk.sw !== 'off' && typeof hasRest16 === 'function') {
        const ok = hasRest16(myB, selY, selM, selD, mk.sw);
        if (!ok) {
          warnEl.textContent = '⚠ Внимание: отдых между сменами меньше 16 часов';
          warnEl.hidden = false;
        } else {
          warnEl.hidden = true;
        }
      } else {
        warnEl.hidden = true;
      }
    }

    const noteInp = $('noteInp');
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
        div.className = `roster-item ${s.t}`;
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
      if (st === 'part') marks[k].h = 4;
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
    $('themeBtn')?.addEventListener('click', () => {
      const next = document.body.classList.contains('dark') ? 'light' : 'dark';
      localStorage.setItem('sc_theme', next);
      initTheme();
    });

    $('todayBtn')?.addEventListener('click', () => {
      const t = new Date();
      const changed = viewY !== t.getFullYear() || viewM !== t.getMonth();
      viewY = selY = t.getFullYear();
      viewM = selM = t.getMonth();
      selD = t.getDate();
      if (changed) animateMonthChange(0);
      else renderCalendar();
    });

    $('myBBtn')?.addEventListener('click', () => {
      document.querySelectorAll('#mbGrid .mb-opt').forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.dataset.mb, 10) === myB);
      });
      openModal('mbModal');
    });

    document.querySelectorAll('#mbGrid .mb-opt').forEach(btn => {
      btn.addEventListener('click', () => {
        const nb = parseInt(btn.dataset.mb, 10);
        if (nb >= 1 && nb <= 5) {
          setMyBrigade(nb);
          activeTab = String(nb);
          closeAllModals();
          renderCalendar();
        }
      });
    });

    document.querySelectorAll('#bTabs .tab').forEach(btn => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.b;
        renderCalendar();
      });
    });

    $('prevM')?.addEventListener('click', () => stepMonth(-1));
    $('nextM')?.addEventListener('click', () => stepMonth(1));

    $('monthPickBtn')?.addEventListener('click', () => {
      let pickY = viewY;
      const renderPicker = () => {
        $('ymYear').textContent = String(pickY);
        const box = $('ymGrid');
        box.innerHTML = '';
        MONTHS.forEach((mName, idx) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'ym-btn' + (pickY === viewY && idx === viewM ? ' active' : '');
          b.textContent = mName.slice(0, 3);
          b.addEventListener('click', () => {
            viewY = pickY;
            viewM = idx;
            closeAllModals();
            renderCalendar();
          });
          box.appendChild(b);
        });
      };
      $('ymPrevY').onclick = () => { pickY--; renderPicker(); };
      $('ymNextY').onclick = () => { pickY++; renderPicker(); };
      renderPicker();
      openModal('ymModal');
    });

    document.querySelectorAll('#markCard .act-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.act;
        if (act === 'vac' || act === 'sick') {
          toggleSingleMark(act);
        } else if (act === 'part') {
          const base = baseShift(myB, selY, selM, selD);
          if (base.h === 0 && !(marks[dStr(selY, selM, selD)]?.st === 'part')) return;
          toggleSingleMark('part');
        } else if (act === 'swap') {
          const k = dStr(selY, selM, selD);
          if (marks[k] && marks[k].pair) return;
          manualSwapOpen = !manualSwapOpen;
          renderDayPanel();
        } else if (act === 'range') {
          rangeMode = !rangeMode;
          rangeStart = rangeMode ? {y: selY, m: selM, d: selD} : null;
          renderDayPanel();
        }
      });
    });

    document.querySelectorAll('#swapPickPanel [data-sw]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sw = btn.dataset.sw;
        const k = dStr(selY, selM, selD);
        const oldNote = marks[k] && marks[k].note;
        marks[k] = {st: 'swap', sw};
        if (oldNote) marks[k].note = oldNote;
        manualSwapOpen = true;
        saveMarks();
        renderCalendar();
      });
    });

    document.querySelectorAll('#partPanel [data-h]').forEach(btn => {
      btn.addEventListener('click', () => {
        const fh = parseFloat(btn.dataset.h);
        const k = dStr(selY, selM, selD);
        if (marks[k] && marks[k].st === 'part') {
          marks[k].h = fh;
          delete marks[k].fh;
          saveMarks();
          renderCalendar();
        }
      });
    });

    $('partApplyBtn')?.addEventListener('click', () => {
      const val = parseFloat(($('partInput')?.value || '').replace(',', '.'));
      if (!isNaN(val) && val >= 0 && val <= 12) {
        const k = dStr(selY, selM, selD);
        if (marks[k] && marks[k].st === 'part') {
          marks[k].h = Math.round(val * 10) / 10;
          delete marks[k].fh;
          saveMarks();
          renderCalendar();
        }
      }
    });

    $('unpairBtn')?.addEventListener('click', () => {
      const k = dStr(selY, selM, selD);
      clearPairIfAny(selY, selM, selD);
      if (marks[k]?.note) marks[k] = {note: marks[k].note};
      else delete marks[k];
      saveMarks();
      renderCalendar();
    });

    $('clearDayBtn')?.addEventListener('click', () => {
      const k = dStr(selY, selM, selD);
      if (marks[k] && marks[k].pair) return;
      delete marks[k];
      manualSwapOpen = false;
      saveMarks();
      renderCalendar();
    });

    $('noteInp')?.addEventListener('input', (e) => {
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

    $('ymClose')?.addEventListener('click', closeAllModals);
    $('mbClose')?.addEventListener('click', closeAllModals);
    $('wnClose')?.addEventListener('click', () => {
      localStorage.setItem('sc_wn_v48', '1');
      closeAllModals();
    });

    document.querySelectorAll('.modal-bg').forEach(bg => {
      bg.addEventListener('click', (e) => {
        if (e.target === bg) {
          if (bg.id === 'wnModal') localStorage.setItem('sc_wn_v48', '1');
          closeAllModals();
        }
      });
    });

    let touchX = 0;
    let touchY = 0;
    let lockedDir = null;
    const calCard = document.querySelector('.cal-card');
    if (calCard) {
      calCard.addEventListener('touchstart', (e) => {
        const t = e.touches.item(0);
        if (!t) return;
        touchX = t.clientX;
        touchY = t.clientY;
        lockedDir = null;
        const grid = $('calGrid');
        if (grid) grid.style.transition = 'none';
      }, {passive: true});

      calCard.addEventListener('touchmove', (e) => {
        const t = e.touches.item(0);
        if (!t) return;
        const dx = t.clientX - touchX;
        const dy = t.clientY - touchY;
        if (!lockedDir && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
          lockedDir = Math.abs(dx) > Math.abs(dy) * 1.25 ? 'h' : 'v';
        }
        if (lockedDir === 'h') {
          const grid = $('calGrid');
          if (grid) {
            const clamped = Math.max(-110, Math.min(110, dx * 0.55));
            grid.style.transform = `translate3d(${clamped}px, 0, 0)`;
            grid.style.opacity = String(Math.max(0.55, 1 - Math.abs(clamped) / 260));
          }
        }
      }, {passive: true});

      calCard.addEventListener('touchend', (e) => {
        const t = e.changedTouches.item(0);
        const grid = $('calGrid');
        if (!t) return;
        const dx = t.clientX - touchX;
        if (lockedDir === 'h' && Math.abs(dx) > 55) {
          stepMonth(dx < 0 ? 1 : -1);
        } else if (grid) {
          grid.style.transition = 'transform 0.2s ease, opacity 0.2s ease';
          grid.style.transform = 'translate3d(0, 0, 0)';
          grid.style.opacity = '1';
        }
        lockedDir = null;
      }, {passive: true});

      calCard.addEventListener('touchcancel', () => {
        const grid = $('calGrid');
        if (grid) {
          grid.style.transition = 'transform 0.2s ease, opacity 0.2s ease';
          grid.style.transform = 'translate3d(0, 0, 0)';
          grid.style.opacity = '1';
        }
        lockedDir = null;
      }, {passive: true});
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      const ib = $('installBtn');
      if (ib) ib.hidden = false;
    });

    $('installBtn')?.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      $('installBtn').hidden = true;
    });
  }

  initTheme();
  bindEvents();
  renderCalendar();

  if (!localStorage.getItem('sc_wn_v48')) {
    openModal('wnModal');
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
