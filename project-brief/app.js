/* =====================================================================
   منطق کارت‌به‌کارت (یک سؤال در هر کارت — سبک ساده مثل Typeform)
   - همان schema.js بدون تغییر
   - ذخیره خودکار لحظه‌ای در localStorage (کلید web_project_brief_v3)
   - رفتن خودکار به سؤال بعدی برای سؤالات تک‌انتخابی (با امکان برگشت)
   - خروجی ساده برای واتساپ / تلگرام / اشتراک‌گذاری / فایل متنی / PDF
   ===================================================================== */

(() => {
  'use strict';

  const CONFIG = window.BRIEF_CONFIG;
  const STEPS = window.BRIEF_STEPS;
  const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  const toFa = (n) => String(n).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);

  // فهرست تخت تمام سؤال‌ها از schema.js
  const ALL_FIELDS = [];
  for (const step of STEPS) {
    for (const group of step.groups) {
      for (const field of group.fields) {
        ALL_FIELDS.push({ ...field, stepTitle: step.shortTitle });
      }
    }
  }

  const EXCLUSIVE_OPTIONS = {
    required_pages: 'base_only',
    protection_level: 'suggest'
  };

  let state = {};
  let currentView = 'welcome'; // 'welcome' | 'question' | 'summary'
  let currentFieldId = ALL_FIELDS[0]?.id || null;
  let lastDirection = 'next';
  let storageOk = true;
  let autoAdvanceTimer = null;
  let toastTimer = null;

  const el = {
    saveChip: document.getElementById('save-chip'),
    saveText: document.getElementById('save-text'),
    topbarCounter: document.getElementById('topbar-counter'),
    progressFill: document.getElementById('progress-fill'),
    webviewNotice: document.getElementById('webview-notice'),
    btnDismissWebview: document.getElementById('btn-dismiss-webview'),
    welcomeView: document.getElementById('welcome-view'),
    btnStart: document.getElementById('btn-start'),
    cardForm: document.getElementById('card-form'),
    questionCard: document.getElementById('question-card'),
    questionSlot: document.getElementById('question-slot'),
    summaryView: document.getElementById('summary-view'),
    summaryHeading: document.getElementById('summary-heading'),
    btnCopy: document.getElementById('btn-copy'),
    btnShare: document.getElementById('btn-share'),
    btnTxt: document.getElementById('btn-txt'),
    btnPdf: document.getElementById('btn-pdf'),
    copyFeedback: document.getElementById('copy-feedback'),
    answersList: document.getElementById('answers-list'),
    btnBackToLast: document.getElementById('btn-back-to-last'),
    btnOpenReset: document.getElementById('btn-open-reset'),
    bottomBar: document.getElementById('bottom-bar'),
    btnPrev: document.getElementById('btn-prev'),
    bottomHint: document.getElementById('bottom-hint'),
    btnNext: document.getElementById('btn-next'),
    printReport: document.getElementById('print-report'),
    resetDialog: document.getElementById('reset-dialog'),
    shareDialog: document.getElementById('share-dialog'),
    shareDesc: document.getElementById('share-desc'),
    btnShareCopy: document.getElementById('btn-share-copy'),
    linkWhatsapp: document.getElementById('link-whatsapp'),
    linkTelegram: document.getElementById('link-telegram'),
    toast: document.getElementById('toast'),
    toastText: document.getElementById('toast-text')
  };

  const escapeHtml = (s) =>
    String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const formatTime = (d) =>
    toFa(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);

  const detectInAppBrowser = () =>
    /(Instagram|FBAN|FBAV|Telegram|Line|Twitter|WhatsApp|Snapchat)/i.test(navigator.userAgent || '');

  const showToast = (msg) => {
    el.toastText.textContent = msg;
    try {
      if (typeof el.toast.showPopover === 'function') {
        if (!el.toast.matches(':popover-open')) el.toast.showPopover();
      } else {
        el.toast.classList.add(':popover-open');
      }
    } catch {
      el.toast.classList.add(':popover-open');
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      try {
        if (typeof el.toast.hidePopover === 'function' && el.toast.matches(':popover-open')) {
          el.toast.hidePopover();
        } else {
          el.toast.classList.remove(':popover-open');
        }
      } catch {
        el.toast.classList.remove(':popover-open');
      }
    }, 3000);
  };

  // ---------- Visible Dynamic Deck ----------
  const isFieldVisible = (field) => (typeof field.showWhen === 'function' ? Boolean(field.showWhen(state)) : true);
  const getVisibleFields = () => ALL_FIELDS.filter(isFieldVisible);

  const isFieldAnswered = (field) => {
    const v = state[field.id];
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'string') return v.trim().length > 0;
    return v !== undefined && v !== null;
  };

  const hasAnySavedAnswer = () => ALL_FIELDS.some(isFieldAnswered);

  // ---------- Auto-Save ----------
  const loadState = () => {
    try {
      localStorage.setItem('__brief_probe__', '1');
      localStorage.removeItem('__brief_probe__');
    } catch {
      storageOk = false;
      el.saveText.textContent = 'ذخیره خودکار فعال نیست';
      return;
    }

    try {
      const raw = localStorage.getItem(CONFIG.storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.answers && typeof parsed.answers === 'object') {
        state = { ...parsed.answers };
      }
      if (parsed.currentView === 'summary') {
        currentView = 'summary';
      } else if (parsed.currentFieldId && ALL_FIELDS.some((f) => f.id === parsed.currentFieldId)) {
        currentFieldId = parsed.currentFieldId;
        currentView = hasAnySavedAnswer() ? 'question' : 'welcome';
      } else if (hasAnySavedAnswer()) {
        currentView = 'question';
      }
      if (parsed.savedAt) {
        el.saveText.textContent = `بازیابی شد (${formatTime(new Date(parsed.savedAt))})`;
      }
    } catch {
      // شروع تمیز در صورت خراب بودن داده ذخیره‌شده
    }
  };

  const saveState = () => {
    if (!storageOk) return;
    try {
      const now = new Date();
      localStorage.setItem(
        CONFIG.storageKey,
        JSON.stringify({
          version: CONFIG.schemaVersion,
          savedAt: now.toISOString(),
          currentView,
          currentFieldId,
          answers: state
        })
      );
      el.saveText.textContent = `ذخیره شد (${formatTime(now)})`;
    } catch {
      el.saveText.textContent = 'خطا در ذخیره خودکار';
    }
  };

  // ---------- Navigation ----------
  const getCurrentIndex = () => {
    const deck = getVisibleFields();
    const idx = deck.findIndex((f) => f.id === currentFieldId);
    return idx >= 0 ? idx : 0;
  };

  const cancelAutoAdvance = () => {
    if (autoAdvanceTimer) {
      clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer = null;
    }
  };

  const goNext = () => {
    cancelAutoAdvance();
    const deck = getVisibleFields();
    const idx = getCurrentIndex();
    lastDirection = 'next';
    if (idx < deck.length - 1) {
      currentFieldId = deck[idx + 1].id;
      currentView = 'question';
    } else {
      currentView = 'summary';
    }
    saveState();
    render(true);
  };

  const goPrev = () => {
    cancelAutoAdvance();
    const deck = getVisibleFields();
    const idx = getCurrentIndex();
    lastDirection = 'prev';
    if (currentView === 'summary') {
      currentFieldId = deck[deck.length - 1]?.id || ALL_FIELDS[0].id;
      currentView = 'question';
    } else if (idx > 0) {
      currentFieldId = deck[idx - 1].id;
      currentView = 'question';
    } else {
      currentView = 'welcome';
    }
    saveState();
    render(true);
  };

  const animateCard = (node) => {
    node.classList.remove('is-entering-next', 'is-entering-prev');
    void node.offsetWidth;
    node.classList.add(lastDirection === 'prev' ? 'is-entering-prev' : 'is-entering-next');
  };

  // ---------- Formatting ----------
  const formatAnswer = (field) => {
    const val = state[field.id];
    if (field.type === 'checkbox') {
      if (!Array.isArray(val) || !val.length) return '';
      return val
        .map((v) => field.options.find((o) => o.value === v)?.label || v)
        .join('، ');
    }
    if (field.type === 'radio') {
      return field.options.find((o) => o.value === val)?.label || '';
    }
    return typeof val === 'string' ? val.trim() : '';
  };

  const buildReportText = () => {
    const deck = getVisibleFields();
    const answered = deck
      .map((f, i) => ({ num: i + 1, label: f.label, answer: formatAnswer(f) }))
      .filter((x) => x.answer);

    const lines = [
      '📋 انتخاب‌های من برای سایت',
      '----------------------'
    ];
    if (!answered.length) {
      lines.push('هنوز موردی انتخاب نشده است.');
    } else {
      answered.forEach((it) => {
        lines.push(`${toFa(it.num)}. ${it.label}`);
        lines.push(`   ← ${it.answer}`);
      });
    }
    return lines.join('\n');
  };

  // ---------- Renderers ----------
  const renderWelcome = () => {
    el.topbarCounter.textContent = '';
    el.progressFill.style.inlineSize = '0%';
    el.btnStart.textContent = hasAnySavedAnswer() ? 'ادامه از جایی که بودم' : 'شروع کنیم';
  };

  const renderQuestion = (animate) => {
    const deck = getVisibleFields();
    const idx = getCurrentIndex();
    const field = deck[idx];
    currentFieldId = field.id;

    const total = deck.length;
    const pct = Math.round(((idx + 1) / total) * 100);
    el.topbarCounter.textContent = `سؤال ${toFa(idx + 1)} از ${toFa(total)}`;
    el.progressFill.style.inlineSize = `${pct}%`;

    const current = state[field.id];
    const isMulti = field.type === 'checkbox';
    const isText = field.type === 'textarea';
    const helpHtml = field.help ? `<p class="q-help">${escapeHtml(field.help)}</p>` : '';

    let bodyHtml = '';
    if (isText) {
      bodyHtml = `
        <label class="q-title" for="active-textarea" tabindex="-1">${escapeHtml(field.label)}</label>
        ${helpHtml}
        <textarea id="active-textarea" class="q-textarea" data-field-id="${field.id}" rows="${field.rows || 4}" placeholder="${escapeHtml(field.placeholder || '')}">${escapeHtml(current || '')}</textarea>
      `;
    } else {
      bodyHtml = `
        <fieldset class="q-fieldset">
          <legend class="q-title" tabindex="-1">${escapeHtml(field.label)}</legend>
          ${helpHtml}
          <div class="q-options">
            ${field.options
              .map((opt) => {
                const optId = `opt_${field.id}_${opt.value}`;
                const checked = isMulti
                  ? (Array.isArray(current) && current.includes(opt.value) ? 'checked' : '')
                  : (current === opt.value ? 'checked' : '');
                const basePill = opt.impact === 'base' ? '<span class="base-pill">پایه</span>' : '';
                return `
                  <label class="opt-row" for="${optId}">
                    <input class="opt-input" type="${field.type}" id="${optId}" name="${field.id}" data-field-id="${field.id}" value="${escapeHtml(opt.value)}" ${checked}>
                    <span class="opt-body">
                      <span class="opt-main-line">
                        <span class="opt-label">${escapeHtml(opt.label)}</span>
                        ${basePill}
                      </span>
                      ${opt.desc ? `<span class="opt-desc">${escapeHtml(opt.desc)}</span>` : ''}
                    </span>
                  </label>
                `;
              })
              .join('')}
          </div>
        </fieldset>
      `;
    }

    el.questionSlot.innerHTML = `
      <div class="q-kicker">${toFa(idx + 1)} • ${escapeHtml(field.stepTitle)}</div>
      ${bodyHtml}
    `;

    // وضعیت نوار پایین
    const isLast = idx === total - 1;
    const answered = isFieldAnswered(field);
    el.btnPrev.textContent = idx === 0 ? '→ صفحه اول' : '→ قبلی';
    el.btnNext.textContent = isLast
      ? 'مشاهده خلاصه و ارسال'
      : (answered ? 'ادامه ←' : 'رد شدن ←');
    el.bottomHint.textContent = isMulti
      ? 'می‌توانید چند گزینه بزنید'
      : (field.type === 'radio' ? 'با زدن گزینه، خودش می‌رود سؤال بعدی' : 'اختیاری');

    if (animate) {
      animateCard(el.questionCard);
      window.scrollTo({ top: 0, behavior: 'auto' });
      const heading = el.questionSlot.querySelector('.q-title');
      if (heading) setTimeout(() => heading.focus({ preventScroll: true }), 40);
    }
  };

  const renderSummary = (animate) => {
    const deck = getVisibleFields();
    el.topbarCounter.textContent = 'تمام شد';
    el.progressFill.style.inlineSize = '100%';

    const answeredRows = deck
      .map((f, i) => ({ id: f.id, num: i + 1, label: f.label, answer: formatAnswer(f) }))
      .filter((r) => r.answer);

    el.answersList.innerHTML = answeredRows.length
      ? answeredRows
          .map(
            (r) => `
          <div class="answer-row">
            <div class="answer-row-body">
              <strong>${toFa(r.num)}. ${escapeHtml(r.label)}</strong>
              <span>${escapeHtml(r.answer)}</span>
            </div>
            <button type="button" class="edit-btn" data-edit-field="${r.id}">تغییر</button>
          </div>`
          )
          .join('')
      : '<div class="answer-empty">هنوز گزینه‌ای انتخاب نکرده‌اید. می‌توانید برگردید و چند مورد را مشخص کنید.</div>';

    // آماده کردن نسخه PDF چاپی
    const nowStr = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date());
    el.printReport.innerHTML = `
      <div class="print-head">
        <h1>خلاصه انتخاب امکانات سایت</h1>
        <span>${nowStr}</span>
      </div>
      ${
        answeredRows.length
          ? answeredRows
              .map((r) => `<div class="print-item"><strong>${toFa(r.num)}. ${escapeHtml(r.label)}</strong><span>${escapeHtml(r.answer)}</span></div>`)
              .join('')
          : '<p>هنوز موردی انتخاب نشده است.</p>'
      }
    `;

    if (animate) {
      animateCard(el.summaryView);
      window.scrollTo({ top: 0, behavior: 'auto' });
      setTimeout(() => el.summaryHeading.focus({ preventScroll: true }), 40);
    }
  };

  const render = (animate = false) => {
    el.welcomeView.hidden = currentView !== 'welcome';
    el.cardForm.hidden = currentView !== 'question';
    el.bottomBar.hidden = currentView !== 'question';
    el.summaryView.hidden = currentView !== 'summary';

    if (currentView === 'welcome') renderWelcome();
    else if (currentView === 'question') renderQuestion(animate);
    else renderSummary(animate);
  };

  // ---------- Export Actions ----------
  const copySafe = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // fallback below
      }
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  };

  const handleCopy = async () => {
    const ok = await copySafe(buildReportText());
    el.copyFeedback.hidden = false;
    if (ok) {
      el.copyFeedback.textContent = '✓ متن کپی شد! حالا وارد واتساپ یا تلگرام شوید، در کادر پیام بچسبانید (Paste) و بفرستید.';
      showToast('متن کپی شد');
    } else {
      el.copyFeedback.textContent = 'کپی خودکار انجام نشد؛ می‌توانید از «دانلود فایل متنی» استفاده کنید.';
    }
  };

  const handleShare = async () => {
    const text = buildReportText();
    if (navigator.share) {
      try {
        await navigator.share({ title: 'انتخاب امکانات سایت', text });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const tooLong = text.length > 1800;
    const encoded = encodeURIComponent(tooLong ? text.slice(0, 1750) + '\n...' : text);
    el.linkWhatsapp.href = `https://wa.me/?text=${encoded}`;
    el.linkTelegram.href = `https://t.me/share/url?url=&text=${encoded}`;
    el.shareDesc.textContent = tooLong
      ? 'متن کمی طولانی است؛ بهترین راه این است که «کپی متن کامل» را بزنید و داخل چت بفرستید.'
      : 'یکی از روش‌های زیر را بزنید:';
    el.shareDialog.showModal();
  };

  const handleDownloadTxt = () => {
    const blob = new Blob(['\uFEFF' + buildReportText()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'site-checklist.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('فایل متنی دانلود شد');
  };

  // ---------- Input Events ----------
  const syncActiveNextButton = () => {
    const deck = getVisibleFields();
    const idx = getCurrentIndex();
    const field = deck[idx];
    if (!field) return;
    const isLast = idx === deck.length - 1;
    el.btnNext.textContent = isLast
      ? 'مشاهده خلاصه و ارسال'
      : (isFieldAnswered(field) ? 'ادامه ←' : 'رد شدن ←');
  };

  const handleInput = (e) => {
    const ctrl = e.target;
    const fid = ctrl?.dataset?.fieldId;
    if (!fid) return;

    if (ctrl.type === 'checkbox') {
      const prev = Array.isArray(state[fid]) ? [...state[fid]] : [];
      const exclusiveVal = EXCLUSIVE_OPTIONS[fid];
      if (ctrl.checked) {
        if (exclusiveVal && ctrl.value === exclusiveVal) {
          state[fid] = [exclusiveVal];
          el.questionSlot.querySelectorAll('input[type="checkbox"]').forEach((box) => {
            box.checked = box.value === exclusiveVal;
          });
        } else {
          const next = exclusiveVal ? prev.filter((v) => v !== exclusiveVal) : prev;
          if (!next.includes(ctrl.value)) next.push(ctrl.value);
          state[fid] = next;
          if (exclusiveVal) {
            const exBox = el.questionSlot.querySelector(`input[value="${exclusiveVal}"]`);
            if (exBox) exBox.checked = false;
          }
        }
      } else {
        state[fid] = prev.filter((v) => v !== ctrl.value);
      }
      saveState();
      syncActiveNextButton();
    } else if (ctrl.type === 'radio') {
      if (!ctrl.checked) return;
      state[fid] = ctrl.value;
      saveState();
      syncActiveNextButton();
      // رفتن آرام و خودکار به سؤال بعدی برای راحتی کاربر
      cancelAutoAdvance();
      autoAdvanceTimer = setTimeout(() => {
        autoAdvanceTimer = null;
        goNext();
      }, 480);
    } else {
      state[fid] = ctrl.value;
      saveState();
      syncActiveNextButton();
    }
  };

  const bindEvents = () => {
    el.btnDismissWebview.addEventListener('click', () => {
      el.webviewNotice.hidden = true;
    });

    el.btnStart.addEventListener('click', () => {
      lastDirection = 'next';
      currentView = 'question';
      if (!currentFieldId) currentFieldId = ALL_FIELDS[0].id;
      saveState();
      render(true);
    });

    el.cardForm.addEventListener('change', handleInput);
    el.cardForm.addEventListener('input', (e) => {
      if (e.target.tagName === 'TEXTAREA') handleInput(e);
    });
    el.cardForm.addEventListener('submit', (e) => {
      e.preventDefault();
      goNext();
    });

    // پشتیبانی از کلید Enter برای رفتن به کارت بعدی
    el.cardForm.addEventListener('keydown', (e) => {
      if (e.isComposing || e.key !== 'Enter') return;
      if (e.target.tagName === 'TEXTAREA') {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          goNext();
        }
        return;
      }
      e.preventDefault();
      goNext();
    });

    el.btnPrev.addEventListener('click', goPrev);
    el.btnNext.addEventListener('click', goNext);

    el.answersList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-edit-field]');
      if (!btn) return;
      lastDirection = 'prev';
      currentFieldId = btn.dataset.editField;
      currentView = 'question';
      saveState();
      render(true);
    });

    el.btnBackToLast.addEventListener('click', goPrev);
    el.btnOpenReset.addEventListener('click', () => el.resetDialog.showModal());

    el.resetDialog.addEventListener('close', () => {
      const val = el.resetDialog.returnValue;
      el.resetDialog.returnValue = '';
      if (val === 'confirm') {
        state = {};
        currentFieldId = ALL_FIELDS[0].id;
        currentView = 'welcome';
        el.copyFeedback.hidden = true;
        saveState();
        render(true);
        showToast('فرم پاک شد و آماده شروع است');
      }
    });

    el.btnCopy.addEventListener('click', handleCopy);
    el.btnShareCopy.addEventListener('click', handleCopy);
    el.btnShare.addEventListener('click', handleShare);
    el.btnTxt.addEventListener('click', handleDownloadTxt);
    el.btnPdf.addEventListener('click', () => window.print());

    // light-dismiss fallback برای مرورگرهای قدیمی
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e, dialog) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      document.querySelectorAll('dialog[closedby="any"]').forEach((d) => {
        let downOut = false;
        d.addEventListener('pointerdown', (e) => { downOut = outside(e, d); });
        d.addEventListener('pointerup', (e) => { if (downOut && outside(e, d)) d.close(); });
      });
    }

    window.addEventListener('pagehide', saveState);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') saveState();
    });
  };

  // ---------- Init ----------
  loadState();
  if (detectInAppBrowser()) el.webviewNotice.hidden = false;
  bindEvents();
  render(false);
})();
