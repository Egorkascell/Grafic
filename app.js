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
  let isAnimating = false;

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

  function buildMonthGrid(y, m) {
    const grid = document.createElement('div');
    grid.className = 'grid';

    const firstDow = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
    const daysInM = new Date(y, m + 1, 0).getDate();

    for (let i = 0; i < firstDow; i++) {
      const empty = document.createElement('div');
      empty.className = 'cell empty';
      grid.appendChild(empty);
    }

    const isTodayM = (y === now.getFullYear() && m === now.getMonth());

    for (let d = 1; d <= daysInM; d++) {
      const dow = (firstDow + d - 1) % 7;
      const isWknd = dow === 5 || dow === 6;
      const cell = document.createElement('div');
      cell.className = 'cell';
      if (isTodayM && d === now.getDate()) cell.classList.add('today');
      if (y === selY && m === selM && d === selD) cell.classList.add('sel');

      const hol = getHoliday(y, m, d);
      const mk = marks[dStr(y, m, d)];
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
          const bs = baseShift(b, y, m, d);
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
        const s = effShift(bId, y, m, d);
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

      cell.addEventListener('click', () => {
        if (isAnimating) return;
        onDayClick(d);
      });
      grid.appendChild(cell);
    }

    return grid;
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

    const stage = $('calStage');
    if (stage) {
      stage.innerHTML = '';
      const grid = buildMonthGrid(viewY, viewM);
      grid.id = 'calGrid';
      stage.appendChild(grid);
    }

    renderStats();
    renderDayPanel();
  }

  function getAdjacentMonth(y, m, dir) {
    let nm = m + dir;
    let ny = y;
    if (nm < 0) { nm = 11; ny--; }
    if (nm > 11) { nm = 0; ny++; }
    return {y: ny, m: nm};
  }

  function slideToMonth(dir, startOffsetPx = 0) {
    if (isAnimating) return;
    const stage = $('calStage');
    const curGrid = stage ? stage.querySelector('.grid') : null;
    if (!stage || !curGrid) {
      const next = getAdjacentMonth(viewY, viewM, dir);
      viewY = next.y;
      viewM = next.m;
      renderCalendar();
      return;
    }

    isAnimating = true;
    const next = getAdjacentMonth(viewY, viewM, dir);
    const nextGrid = buildMonthGrid(next.y, next.m);
    const stageW = stage.offsetWidth || 340;
    const gap = 12;

    const track = document.createElement('div');
    track.className = 'cal-track';

    if (dir > 0) {
      track.appendChild(curGrid);
      track.appendChild(nextGrid);
      track.style.transition = 'none';
      track.style.transform = `translate3d(${startOffsetPx}px, 0, 0)`;
    } else {
      track.appendChild(nextGrid);
      track.appendChild(curGrid);
      const baseShiftPx = -(stageW + gap);
      track.style.transition = 'none';
      track.style.transform = `translate3d(${baseShiftPx + startOffsetPx}px, 0, 0)`;
    }

    stage.innerHTML = '';
    stage.appendChild(track);
    void track.offsetWidth;

    const targetX = dir > 0 ? -(stageW + gap) : 0;
    track.style.transition = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
    track.style.transform = `translate3d(${targetX}px, 0, 0)`;

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      viewY = next.y;
      viewM = next.m;
      nextGrid.id = 'calGrid';
      stage.innerHTML = '';
      stage.appendChild(nextGrid);
      isAnimating = false;
      renderCalendar();
    };

    track.addEventListener('transitionend', finish, {once: true});
    setTimeout(finish, 320);
  }

  function renderStats() {
    const bId = activeTab === 'all' ? myB : (parseInt(activeTab, 10) || myB);
    const hdr = $('statsTitle');
    if (hdr) hdr.textContent = `Итоги: ${MONTHS_L[viewM]} ${viewY} (Бр. ${bId})`;

    const daysInM = new Date(viewY, viewM + 1, 0).getDate();
    let shifts = 0, hours = 0, nightH = 0, offDays = 0;

    for (let d = 1; d <= daysInM; d++) {
      const s = effShift(bId, viewY, viewM, d);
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
    const myS = effShift(myB, selY, selM, selD);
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
    const rangeBadge = $('rangeBadge');
    const rangeHint = $('rangeHint');
    if (rangePanel) {
      rangePanel.hidden = !rangeMode;
      if (rangeMode && rangeStart) {
        if (rangeBadge) {
          rangeBadge.textContent = `Начало: ${fmtShort(rangeStart.y, rangeStart.m, rangeStart.d)} → Конец: ${fmtShort(selY, selM, selD)}`;
        }
        if (rangeHint) {
          rangeHint.textContent = 'Выберите конечную дату в календаре и нажмите «Отпуск» или «Больничный»';
        }
      }
    }

    const partPanel = $('partPanel');
    if (partPanel) {
      partPanel.hidden = mk.st !== 'part';
      if (mk.st === 'part' && $('partInput') && document.activeElement !== $('partInput')) {
        $('partInput').value = mk.h !== undefined ? mk.h : '';
      }
    }

    const manualPanel = $('swapPickPanel');
    const restWarn = $('restWarn');
    if (manualPanel) {
      manualPanel.hidden = !manualSwapOpen;
      if (manualSwapOpen && restWarn) {
        const showWarn = mk.st === 'swap' && mk.sw && mk.sw !== 'off' && !hasRest16(myB, selY, selM, selD, mk.sw);
        restWarn.hidden = !showWarn;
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
        const s = effShift(b, selY, selM, selD);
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
    if (st === 'part' && marks[k]?.st === 'part') {
      setTimeout(() => {
        const inp = $('partInput');
        if (inp) { inp.focus(); inp.select(); }
      }, 40);
    }
  }

  function onDayClick(d) {
    selY = viewY;
    selM = viewM;
    selD = d;
    manualSwapOpen = false;
    renderCalendar();
  }

  function bindSwipeCarousel() {
    const stage = $('calStage');
    if (!stage) return;

    let startX = 0, startY = 0, curDx = 0;
    let tracking = false;
    let lockedAxis = null;
    let dragTrack = null;
    let dragDir = 0;
    let stageW = 340;
    const gap = 12;

    const resetDrag = () => {
      if (dragTrack) {
        const baseX = dragDir < 0 ? -(stageW + gap) : 0;
        dragTrack.style.transition = 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)';
        dragTrack.style.transform = `translate3d(${baseX}px, 0, 0)`;
        setTimeout(() => {
          renderCalendar();
          isAnimating = false;
        }, 230);
      } else {
        isAnimating = false;
      }
      tracking = false;
      lockedAxis = null;
      dragTrack = null;
      dragDir = 0;
      curDx = 0;
    };

    stage.addEventListener('touchstart', (e) => {
      if (isAnimating || e.touches.length !== 1) return;
      const t = e.touches.item(0);
      startX = t.clientX;
      startY = t.clientY;
      curDx = 0;
      tracking = true;
      lockedAxis = null;
      dragTrack = null;
      dragDir = 0;
      stageW = stage.offsetWidth || 340;
    }, {passive: true});

    stage.addEventListener('touchmove', (e) => {
      if (!tracking || e.touches.length !== 1) return;
      const t = e.touches.item(0);
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;

      if (!lockedAxis) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        lockedAxis = Math.abs(dx) > Math.abs(dy) * 1.25 ? 'x' : 'y';
        if (lockedAxis === 'y') {
          tracking = false;
          return;
        }
      }

      if (lockedAxis !== 'x') return;
      curDx = dx;
      const wantedDir = dx < 0 ? 1 : -1;

      if (!dragTrack || dragDir !== wantedDir) {
        dragDir = wantedDir;
        const curGrid = buildMonthGrid(viewY, viewM);
        const adj = getAdjacentMonth(viewY, viewM, dragDir);
        const adjGrid = buildMonthGrid(adj.y, adj.m);
        dragTrack = document.createElement('div');
        dragTrack.className = 'cal-track';
        if (dragDir > 0) {
          dragTrack.appendChild(curGrid);
          dragTrack.appendChild(adjGrid);
        } else {
          dragTrack.appendChild(adjGrid);
          dragTrack.appendChild(curGrid);
        }
        stage.innerHTML = '';
        stage.appendChild(dragTrack);
      }

      const baseX = dragDir < 0 ? -(stageW + gap) : 0;
      dragTrack.style.transition = 'none';
      dragTrack.style.transform = `translate3d(${baseX + curDx}px, 0, 0)`;
    }, {passive: true});

    stage.addEventListener('touchend', () => {
      if (!tracking) return;
      tracking = false;
      if (lockedAxis !== 'x' || !dragTrack) {
        lockedAxis = null;
        return;
      }

      const threshold = Math.min(60, stageW * 0.18);
      if (Math.abs(curDx) >= threshold) {
        isAnimating = true;
        const next = getAdjacentMonth(viewY, viewM, dragDir);
        const targetX = dragDir > 0 ? -(stageW + gap) : 0;
        const finishedTrack = dragTrack;
        finishedTrack.style.transition = 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)';
        finishedTrack.style.transform = `translate3d(${targetX}px, 0, 0)`;

        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          viewY = next.y;
          viewM = next.m;
          isAnimating = false;
          renderCalendar();
        };
        finishedTrack.addEventListener('transitionend', finish, {once: true});
        setTimeout(finish, 280);
      } else {
        isAnimating = true;
        resetDrag();
      }
      dragTrack = null;
      lockedAxis = null;
    }, {passive: true});

    stage.addEventListener('touchcancel', () => {
      if (tracking) resetDrag();
    }, {passive: true});
  }

  function bindEvents() {
    $('themeBtn')?.addEventListener('click', () => {
      const next = document.body.classList.contains('dark') ? 'light' : 'dark';
      localStorage.setItem('sc_theme', next);
      initTheme();
    });

    $('todayBtn')?.addEventListener('click', () => {
      const t = new Date();
      viewY = selY = t.getFullYear();
      viewM = selM = t.getMonth();
      selD = t.getDate();
      renderCalendar();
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
          localStorage.setItem('sc_b_chosen', '1');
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

    $('prevM')?.addEventListener('click', () => slideToMonth(-1, 0));
    $('nextM')?.addEventListener('click', () => slideToMonth(1, 0));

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

    $('rangeCancelBtn')?.addEventListener('click', () => {
      rangeMode = false;
      rangeStart = null;
      renderDayPanel();
    });

    document.querySelectorAll('#swapPickPanel [data-sw]').forEach(btn => {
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

    const savePartHours = () => {
      const raw = ($('partInput')?.value || '').trim().replace(',', '.');
      const val = parseFloat(raw);
      if (!isNaN(val) && val >= 0 && val <= 8) {
        const k = dStr(selY, selM, selD);
        if (marks[k] && marks[k].st === 'part') {
          marks[k].h = Math.round(val * 10) / 10;
          saveMarks();
          renderCalendar();
        }
      }
    };

    $('partApplyBtn')?.addEventListener('click', savePartHours);
    $('partInput')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        savePartHours();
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
      rangeMode = false;
      rangeStart = null;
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
    $('mbClose')?.addEventListener('click', () => {
      localStorage.setItem('sc_b_chosen', '1');
      closeAllModals();
    });
    $('wnClose')?.addEventListener('click', () => {
      localStorage.setItem('sc_wn_v52', '1');
      closeAllModals();
    });

    document.querySelectorAll('.modal-bg').forEach(bg => {
      bg.addEventListener('click', (e) => {
        if (e.target === bg) {
          if (bg.id === 'wnModal') localStorage.setItem('sc_wn_v52', '1');
          if (bg.id === 'mbModal') localStorage.setItem('sc_b_chosen', '1');
          closeAllModals();
        }
      });
    });

    bindSwipeCarousel();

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

  const hasSavedBrigade = Boolean(localStorage.getItem('sc_my_b') || localStorage.getItem('sc_b') || localStorage.getItem('sc_b_chosen'));
  if (!hasSavedBrigade) {
    document.querySelectorAll('#mbGrid .mb-opt').forEach(btn => {
      btn.classList.toggle('active', parseInt(btn.dataset.mb, 10) === myB);
    });
    openModal('mbModal');
  } else if (!localStorage.getItem('sc_wn_v52')) {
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
