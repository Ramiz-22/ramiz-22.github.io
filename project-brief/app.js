/* =====================================================================
   منطق تعاملی فرم انتخاب امکانات سایت
   - ذخیره خودکار در localStorage + پشتیبان‌گیری/بازیابی فایل JSON
   - دو حالت نمایش هماهنگ: مرحله‌ای (Wizard) و همه بخش‌ها یکجا (Accordion)
   - پیش‌نمایش زنده تم رنگی، فونت و گوشه‌ها
   - خروجی مرتب برای واتساپ/تلگرام/ایتا، TXT، PDF چاپی و JSON
   ===================================================================== */

(() => {
  'use strict';

  const CONFIG = window.BRIEF_CONFIG;
  const STEPS = window.BRIEF_STEPS;
  const IMPACT_META = window.IMPACT_META;
  const PALETTES = window.COLOR_PALETTES;
  const FONTS = window.FONT_CHOICES;
  const CORNERS = window.CORNER_STYLES;

  const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  const toFa = (n) => String(n).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
  const normFa = (str) =>
    String(str || '')
      .toLowerCase()
      .replace(/[يى]/g, 'ی')
      .replace(/ك/g, 'ک')
      .replace(/\u200c/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  // شماره‌گذاری پیوسته و ثابت برای تمام سؤال‌ها
  const FIELD_NUM = new Map();
  let runningNum = 0;
  for (const step of STEPS) {
    for (const group of step.groups) {
      for (const field of group.fields) {
        runningNum += 1;
        FIELD_NUM.set(field.id, runningNum);
      }
    }
  }

  // ساخت state پیش‌فرض (موارد پایه مرحله کارهای فنی به‌طور پیش‌فرض انتخاب شده‌اند)
  const buildDefaultState = () => {
    const s = {};
    for (const step of STEPS) {
      for (const group of step.groups) {
        for (const field of group.fields) {
          if (field.defaultValue !== undefined) {
            s[field.id] = Array.isArray(field.defaultValue)
              ? [...field.defaultValue]
              : field.defaultValue;
          } else if (field.type === 'color' && field.defaultColor) {
            s[field.id] = field.defaultColor;
          }
        }
      }
    }
    return s;
  };

  let storageAvailable = true;
  let state = buildDefaultState();
  let currentStepIdx = 0;
  let viewMode = 'wizard'; // 'wizard' | 'all'
  let summaryFilter = 'answered';
  let lastSavedAt = null;
  let toastTimer = null;

  // ارجاعات DOM
  const el = {
    form: document.getElementById('brief-form'),
    wizardContainer: document.getElementById('wizard-container'),
    allViewContainer: document.getElementById('all-view-container'),
    allAccordion: document.getElementById('all-view-accordion'),
    reviewPanel: document.getElementById('review-panel'),
    introCard: document.getElementById('intro-card'),
    stepperWrap: document.getElementById('stepper-wrap'),
    stepperList: document.getElementById('stepper-list'),
    stepperLabel: document.getElementById('stepper-label'),
    stepperStats: document.getElementById('stepper-stats'),
    formProgress: document.getElementById('form-progress'),
    headerProgressFill: document.getElementById('header-progress-fill'),
    bottomNav: document.getElementById('bottom-nav'),
    bottomNavCenter: document.getElementById('bottom-nav-center'),
    btnPrev: document.getElementById('btn-prev'),
    btnNext: document.getElementById('btn-next'),
    btnModeWizard: document.getElementById('btn-mode-wizard'),
    btnModeAll: document.getElementById('btn-mode-all'),
    saveStatus: document.getElementById('save-status'),
    saveStatusText: document.getElementById('save-status-text'),
    webviewNotice: document.getElementById('webview-notice'),
    btnDismissWebview: document.getElementById('btn-dismiss-webview'),
    searchInput: document.getElementById('checklist-search'),
    btnClearSearch: document.getElementById('btn-clear-search'),
    allViewCount: document.getElementById('all-view-count'),
    btnToggleAll: document.getElementById('btn-toggle-all-sections'),
    reviewStatsGrid: document.getElementById('review-stats-grid'),
    summaryPreviewBody: document.getElementById('summary-preview-body'),
    exportFeedback: document.getElementById('export-feedback'),
    btnCopySummary: document.getElementById('btn-copy-summary'),
    btnShareSummary: document.getElementById('btn-share-summary'),
    btnDownloadTxt: document.getElementById('btn-download-txt'),
    btnPrintPdf: document.getElementById('btn-print-pdf'),
    btnDownloadJson: document.getElementById('btn-download-json'),
    btnSendEndpoint: document.getElementById('btn-send-endpoint'),
    printReport: document.getElementById('print-report'),
    toolsPopover: document.getElementById('tools-popover'),
    resetDialog: document.getElementById('reset-dialog'),
    draftDialog: document.getElementById('draft-dialog'),
    draftDialogStatus: document.getElementById('draft-dialog-status'),
    btnDialogDownloadDraft: document.getElementById('btn-dialog-download-draft'),
    inputRestoreDraft: document.getElementById('input-restore-draft'),
    shareDialog: document.getElementById('share-dialog'),
    shareDialogDesc: document.getElementById('share-dialog-desc'),
    btnShareCopy: document.getElementById('btn-share-copy'),
    linkShareWhatsapp: document.getElementById('link-share-whatsapp'),
    linkShareTelegram: document.getElementById('link-share-telegram'),
    btnShareTxt: document.getElementById('btn-share-txt'),
    announcer: document.getElementById('aria-announcer'),
    toast: document.getElementById('app-toast'),
    toastText: document.getElementById('app-toast-text')
  };

  // ---------- Utility Helpers ----------
  const formatTime = (date) => {
    const h = String(date.getHours()).padStart(2, '0');
    const m = String(date.getMinutes()).padStart(2, '0');
    return toFa(`${h}:${m}`);
  };

  const escapeHtml = (str) =>
    String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const announce = (msg) => {
    el.announcer.textContent = '';
    setTimeout(() => {
      el.announcer.textContent = msg;
    }, 40);
  };

  const showToast = (msg) => {
    if (!el.toast) return;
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
    announce(msg);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (el.toast.contains(document.activeElement)) return;
      try {
        if (typeof el.toast.hidePopover === 'function' && el.toast.matches(':popover-open')) {
          el.toast.hidePopover();
        } else {
          el.toast.classList.remove(':popover-open');
        }
      } catch {
        el.toast.classList.remove(':popover-open');
      }
    }, 3600);
  };

  const impactBadgeHtml = (impactKey) => {
    const meta = IMPACT_META[impactKey];
    if (!meta) return '';
    return `<span class="impact-tag ${meta.className}" title="${escapeHtml(meta.desc)}">${escapeHtml(meta.label)}</span>`;
  };

  // تشخیص مرورگرهای داخلی اپلیکیشن‌ها (ممکن است localStorage را موقتی نگه دارند)
  const detectInAppBrowser = () => {
    const ua = navigator.userAgent || '';
    return /(Instagram|FBAN|FBAV|Telegram|Line|Twitter|WhatsApp|Snapchat)/i.test(ua);
  };

  // ---------- Storage (Bulletproof Auto-Save) ----------
  const loadFromStorage = () => {
    try {
      const testKey = '__brief_probe__';
      localStorage.setItem(testKey, '1');
      localStorage.removeItem(testKey);
    } catch {
      storageAvailable = false;
      el.saveStatus.classList.add('is-error');
      el.saveStatusText.textContent = 'ذخیره خودکار در این مرورگر مسدود است — فایل پشتیبان بگیرید';
      return;
    }

    try {
      const raw = localStorage.getItem(CONFIG.storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (parsed.answers && typeof parsed.answers === 'object') {
          state = { ...buildDefaultState(), ...parsed.answers };
        }
        if (Number.isInteger(parsed.currentStepIdx)) {
          currentStepIdx = Math.max(0, Math.min(STEPS.length - 1, parsed.currentStepIdx));
        }
        if (parsed.savedAt) {
          lastSavedAt = new Date(parsed.savedAt);
          el.saveStatusText.textContent = `بازیابی شد — ذخیره: ${formatTime(lastSavedAt)}`;
        }
      }
    } catch {
      // اگر داده قدیمی آسیب دیده بود، برنامه از کار نمی‌افتد
    }
  };

  const saveToStorage = () => {
    if (!storageAvailable) return;
    try {
      lastSavedAt = new Date();
      const payload = {
        version: CONFIG.schemaVersion,
        savedAt: lastSavedAt.toISOString(),
        currentStepIdx,
        answers: state
      };
      localStorage.setItem(CONFIG.storageKey, JSON.stringify(payload));
      el.saveStatus.classList.remove('is-error', 'is-warning');
      el.saveStatusText.textContent = `ذخیره خودکار — ${formatTime(lastSavedAt)}`;
    } catch {
      el.saveStatus.classList.add('is-warning');
      el.saveStatusText.textContent = 'خطا در ذخیره خودکار — از منو بکاپ بگیرید';
    }
  };

  // ---------- Visibility & Value Checks ----------
  const isGroupVisible = (group) => (typeof group.showWhen === 'function' ? Boolean(group.showWhen(state)) : true);
  const isFieldVisible = (field) => (typeof field.showWhen === 'function' ? Boolean(field.showWhen(state)) : true);

  const isFieldAnswered = (field) => {
    const val = state[field.id];
    if (Array.isArray(val)) return val.length > 0;
    if (typeof val === 'string') return val.trim().length > 0;
    return val !== undefined && val !== null;
  };

  const isSuggestValue = (val) => {
    const tokens = ['suggest', 'unsure', 'undecided', 'explain', 'see_options', 'none_suggest'];
    if (Array.isArray(val)) return val.some((v) => tokens.includes(v));
    return tokens.includes(val);
  };

  const countSelectedInStep = (step) => {
    let count = 0;
    for (const g of step.groups) {
      if (!isGroupVisible(g)) continue;
      for (const f of g.fields) {
        if (!isFieldVisible(f)) continue;
        const v = state[f.id];
        if (Array.isArray(v)) count += v.length;
        else if (typeof v === 'string' && v.trim()) count += 1;
      }
    }
    return count;
  };

  const getGlobalStats = () => {
    let answeredSteps = 0;
    let totalSelected = 0;
    let suggestCount = 0;
    let totalVisibleFields = 0;
    let answeredFields = 0;

    for (const step of STEPS) {
      const stepCount = countSelectedInStep(step);
      if (stepCount > 0) answeredSteps += 1;
      totalSelected += stepCount;

      for (const g of step.groups) {
        if (!isGroupVisible(g)) continue;
        for (const f of g.fields) {
          if (!isFieldVisible(f)) continue;
          totalVisibleFields += 1;
          if (isFieldAnswered(f)) answeredFields += 1;
          if (isSuggestValue(state[f.id])) suggestCount += 1;
        }
      }
    }
    return {
      answeredSteps,
      totalSteps: STEPS.length,
      totalSelected,
      suggestCount,
      answeredFields,
      totalVisibleFields,
      unansweredSteps: STEPS.length - answeredSteps
    };
  };

  // ---------- Rendering Fields ----------
  const buildLiveStylePreview = (prefix) => `
    <div class="style-preview-box" data-preview-box="${prefix}">
      <div class="style-preview-label">
        <span>پیش‌نمایش زنده ترکیب رنگ، فونت و گوشه‌های انتخابی شما</span>
      </div>
      <div class="mini-site" data-mini-site="${prefix}">
        <div class="mini-site-nav">
          <span class="mini-site-brand">
            <span class="mini-site-dot"></span>
            <span>نام برند شما</span>
          </span>
          <span class="mini-site-links">
            <span>دوره‌ها</span>
            <span>آهنگ‌ها</span>
            <span>درباره ما</span>
          </span>
        </div>
        <div class="mini-site-body">
          <div class="mini-site-hero">
            <h4>لحظه‌ای آرامش در میان شلوغی روز</h4>
            <p>نمونه متن فارسی برای اینکه حس‌وحال رنگ، فونت و فرم دکمه‌ها را قبل از طراحی ببینید.</p>
            <span class="mini-site-btn">مشاهده دوره‌ها</span>
          </div>
          <div class="mini-site-card">
            <div class="mini-site-thumb"></div>
            <strong>دوره یا آلبوم نمونه</strong>
            <span>ویدیو • صوت • جزوه</span>
          </div>
        </div>
      </div>
    </div>
  `;

  const renderFieldHtml = (field, scopePrefix) => {
    const num = toFa(FIELD_NUM.get(field.id) || 0);
    const name = `${scopePrefix}__${field.id}`;
    const visible = isFieldVisible(field);
    const condClass = field.showWhen ? 'is-conditional' : '';
    const helpId = field.help ? `${name}__help` : '';
    const descAttr = helpId ? `aria-describedby="${helpId}"` : '';
    const badge = field.impact ? impactBadgeHtml(field.impact) : '';
    const current = state[field.id];

    const helpHtml = field.help
      ? `<p class="field-help" id="${helpId}">${escapeHtml(field.help)}</p>`
      : '';

    const searchKeywords = normFa([
      field.label,
      field.help || '',
      ...(field.options ? field.options.map((o) => `${o.label || o.title || ''} ${o.desc || o.note || ''}`) : [])
    ].join(' '));

    let inner = '';

    if (field.type === 'text') {
      const dirAttr = field.dir ? `dir="${field.dir}"` : '';
      const acAttr = field.autocomplete ? `autocomplete="${field.autocomplete}"` : '';
      const idAttr = field.dir === 'ltr' ? 'autocorrect="off" autocapitalize="none" spellcheck="false"' : '';
      inner = `
        <div class="field-label-row">
          <label class="field-label" for="${name}">
            <span class="q-num">${num}</span>
            <span>${escapeHtml(field.label)}</span>
          </label>
          ${badge}
        </div>
        ${helpHtml}
        <input class="text-input" type="text" id="${name}" name="${field.id}" data-field-id="${field.id}"
          value="${escapeHtml(current || '')}" placeholder="${escapeHtml(field.placeholder || '')}" ${dirAttr} ${acAttr} ${idAttr} ${descAttr}>
      `;
    } else if (field.type === 'textarea') {
      const dirAttr = field.dir ? `dir="${field.dir}"` : '';
      inner = `
        <div class="field-label-row">
          <label class="field-label" for="${name}">
            <span class="q-num">${num}</span>
            <span>${escapeHtml(field.label)}</span>
          </label>
          ${badge}
        </div>
        ${helpHtml}
        <textarea class="textarea-input" id="${name}" name="${field.id}" data-field-id="${field.id}"
          rows="${field.rows || 3}" placeholder="${escapeHtml(field.placeholder || '')}" ${dirAttr} ${descAttr}>${escapeHtml(current || '')}</textarea>
      `;
    } else if (field.type === 'color') {
      const colorVal = /^#[0-9a-fA-F]{6}$/.test(current || '') ? current : (field.defaultColor || '#1b5e5a');
      inner = `
        <div class="field-label-row">
          <label class="field-label" for="${name}">
            <span class="q-num">${num}</span>
            <span>${escapeHtml(field.label)}</span>
          </label>
          ${badge}
        </div>
        ${helpHtml}
        <div class="color-picker-row">
          <input class="color-input" type="color" id="${name}" name="${field.id}" data-field-id="${field.id}" value="${colorVal}">
          <span class="color-hex" data-color-hex="${field.id}">${colorVal.toUpperCase()}</span>
        </div>
      `;
    } else if (field.type === 'palette') {
      inner = `
        <fieldset class="field-fieldset" ${descAttr}>
          <div class="field-label-row">
            <legend>
              <span class="q-num">${num}</span>
              <span>${escapeHtml(field.label)}</span>
            </legend>
            ${badge}
          </div>
          ${helpHtml}
          <div class="palette-grid">
            ${field.options
              .map((opt) => {
                const optId = `${name}__${opt.id}`;
                const checked = current === opt.id ? 'checked' : '';
                return `
                  <label class="visual-card" for="${optId}">
                    <div class="visual-card-top">
                      <input class="opt-input" type="radio" id="${optId}" name="${name}" data-field-id="${field.id}" value="${opt.id}" ${checked}>
                      <span class="opt-title">${escapeHtml(opt.title)}</span>
                    </div>
                    <div class="swatch-row" aria-hidden="true">
                      ${opt.colors.map((c) => `<span class="swatch" style="background:${c}"></span>`).join('')}
                    </div>
                    <span class="opt-desc">${escapeHtml(opt.desc)}</span>
                  </label>
                `;
              })
              .join('')}
          </div>
        </fieldset>
      `;
    } else if (field.type === 'font') {
      inner = `
        <fieldset class="field-fieldset" ${descAttr}>
          <div class="field-label-row">
            <legend>
              <span class="q-num">${num}</span>
              <span>${escapeHtml(field.label)}</span>
            </legend>
            ${badge}
          </div>
          ${helpHtml}
          <div class="font-grid">
            ${field.options
              .map((opt) => {
                const optId = `${name}__${opt.id}`;
                const checked = current === opt.id ? 'checked' : '';
                const bodyFam = opt.bodyCssFamily || opt.cssFamily;
                return `
                  <label class="visual-card" for="${optId}">
                    <div class="visual-card-top">
                      <input class="opt-input" type="radio" id="${optId}" name="${name}" data-field-id="${field.id}" value="${opt.id}" ${checked}>
                      <span class="opt-title">${escapeHtml(opt.title)}</span>
                    </div>
                    <div class="font-sample" aria-hidden="true">
                      <span class="font-sample-head" style="font-family:${escapeHtml(opt.cssFamily)}">آرامش، آموزش و تجربه خوب</span>
                      <span class="font-sample-body" style="font-family:${escapeHtml(bodyFam)}">این نمونه واقعی متن فارسی با انتخاب «${escapeHtml(opt.title)}» است.</span>
                    </div>
                    <span class="opt-desc">${escapeHtml(opt.note)}</span>
                  </label>
                `;
              })
              .join('')}
          </div>
        </fieldset>
      `;
    } else if (field.type === 'corners') {
      inner = `
        <fieldset class="field-fieldset" ${descAttr}>
          <div class="field-label-row">
            <legend>
              <span class="q-num">${num}</span>
              <span>${escapeHtml(field.label)}</span>
            </legend>
            ${badge}
          </div>
          ${helpHtml}
          <div class="corner-grid">
            ${field.options
              .map((opt) => {
                const optId = `${name}__${opt.id}`;
                const checked = current === opt.id ? 'checked' : '';
                return `
                  <label class="visual-card" for="${optId}">
                    <div class="visual-card-top">
                      <input class="opt-input" type="radio" id="${optId}" name="${name}" data-field-id="${field.id}" value="${opt.id}" ${checked}>
                      <span class="opt-title">${escapeHtml(opt.title)}</span>
                    </div>
                    <div class="corner-demo" style="border-radius:${opt.radius}" aria-hidden="true">نمونه دکمه</div>
                    <span class="opt-desc">${escapeHtml(opt.desc)}</span>
                  </label>
                `;
              })
              .join('')}
          </div>
        </fieldset>
      `;
    } else if (field.type === 'radio' || field.type === 'checkbox') {
      const isMulti = field.type === 'checkbox';
      const multiCol = field.options.length >= 4 && field.options.every((o) => !o.desc && o.label.length < 62);
      inner = `
        <fieldset class="field-fieldset" ${descAttr}>
          <div class="field-label-row">
            <legend>
              <span class="q-num">${num}</span>
              <span>${escapeHtml(field.label)}</span>
            </legend>
            ${badge}
          </div>
          ${helpHtml}
          <div class="options-grid ${multiCol ? 'is-multi-col' : ''}">
            ${field.options
              .map((opt) => {
                const optId = `${name}__${opt.value}`;
                const checked = isMulti
                  ? (Array.isArray(current) && current.includes(opt.value) ? 'checked' : '')
                  : (current === opt.value ? 'checked' : '');
                const optImpact = opt.impact && opt.impact !== field.impact ? impactBadgeHtml(opt.impact) : '';
                return `
                  <label class="option-card" for="${optId}">
                    <input class="opt-input" type="${field.type}" id="${optId}" name="${name}"
                      data-field-id="${field.id}" value="${escapeHtml(opt.value)}" ${checked}>
                    <span class="opt-text">
                      <span class="opt-label-line">
                        <span class="opt-title">${escapeHtml(opt.label)}</span>
                        ${optImpact}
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

    return `
      <div class="field-block ${condClass}" data-field-wrap="${field.id}" data-search="${escapeHtml(searchKeywords)}" ${visible ? '' : 'hidden'}>
        ${inner}
      </div>
    `;
  };

  const renderGroupHtml = (group, groupIdx, stepId, scopePrefix) => {
    const visible = isGroupVisible(group);
    const condClass = group.showWhen ? 'is-conditional' : '';
    const previewHtml = stepId === 'branding' && groupIdx === 1
      ? buildLiveStylePreview(scopePrefix)
      : '';
    return `
      <div class="field-group ${condClass}" data-group-wrap="${stepId}__${groupIdx}" ${visible ? '' : 'hidden'}>
        <div class="group-head">
          <h3 class="group-title">${escapeHtml(group.title)}</h3>
          ${group.desc ? `<p class="group-desc">${escapeHtml(group.desc)}</p>` : ''}
        </div>
        ${previewHtml}
        ${group.fields.map((f) => renderFieldHtml(f, scopePrefix)).join('')}
      </div>
    `;
  };

  // ---------- Render Both Views ----------
  // مهم: فقط نوار افقی مراحل اسکرول شود و فقط هنگام عوض شدن مرحله —
  // هیچ‌گاه از scrollIntoView استفاده نمی‌کنیم تا تیک زدن گزینه‌ها صفحه را به بالا نبرد!
  const scrollActivePillHorizontally = () => {
    const scroller = el.stepperList.parentElement;
    const activePill = el.stepperList.querySelector('[aria-current="step"]');
    if (!scroller || !activePill) return;
    const sr = scroller.getBoundingClientRect();
    const pr = activePill.getBoundingClientRect();
    const delta = (pr.left + pr.width / 2) - (sr.left + sr.width / 2);
    if (Math.abs(delta) > 8) {
      scroller.scrollBy({
        left: delta,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
      });
    }
  };

  const renderStepper = (shouldScroll = false) => {
    el.stepperList.innerHTML = STEPS.map((step, idx) => {
      const count = countSelectedInStep(step);
      const isCurrent = idx === currentStepIdx;
      const numLabel = count > 0 && !isCurrent ? '✓' : toFa(idx + 1);
      return `
        <li>
          <button type="button" class="step-pill ${count > 0 ? 'is-filled' : ''}"
            data-step-goto="${idx}" ${isCurrent ? 'aria-current="step"' : ''}>
            <span class="step-pill-num">${numLabel}</span>
            <span>${escapeHtml(step.shortTitle)}</span>
          </button>
        </li>
      `;
    }).join('');

    if (shouldScroll) {
      scrollActivePillHorizontally();
    }
  };

  const renderWizard = () => {
    el.wizardContainer.innerHTML = STEPS.map((step, idx) => {
      const active = idx === currentStepIdx;
      return `
        <section class="step-section" data-step-idx="${idx}" ${active ? '' : 'hidden'} aria-labelledby="step-heading-${step.id}">
          <header class="step-header">
            <span class="step-kicker">مرحله ${toFa(idx + 1)} از ${toFa(STEPS.length)} — ${escapeHtml(step.shortTitle)}</span>
            <h2 id="step-heading-${step.id}" ${active ? 'tabindex="-1"' : ''}>${escapeHtml(step.title)}</h2>
            <p>${escapeHtml(step.subtitle)}</p>
          </header>
          ${step.groups.map((g, gIdx) => renderGroupHtml(g, gIdx, step.id, 'w')).join('')}
        </section>
      `;
    }).join('');
  };

  const renderAllView = () => {
    el.allAccordion.innerHTML = STEPS.map((step, idx) => {
      const count = countSelectedInStep(step);
      return `
        <details open data-all-step="${step.id}">
          <summary>
            <span class="summary-lead">${toFa(idx + 1)}. ${escapeHtml(step.title)}</span>
            <span class="summary-badge" data-step-badge="${step.id}">${count > 0 ? `${toFa(count)} انتخاب` : 'تکمیل نشده'}</span>
          </summary>
          <div class="accordion-body">
            ${step.groups.map((g, gIdx) => renderGroupHtml(g, gIdx, step.id, 'a')).join('')}
          </div>
        </details>
      `;
    }).join('');
    applyAllViewSearch();
  };

  // ---------- Live Style Preview Sync ----------
  const updateLiveStylePreviews = () => {
    if (!PALETTES.length || !FONTS.length || !CORNERS.length) return;
    const paletteId = state.color_palette || 'sage-calm';
    const pal = PALETTES.find((p) => p.id === paletteId) || PALETTES[1];
    const mode = state.theme_mode || 'light';
    const fontObj = FONTS.find((f) => f.id === state.font_choice) || FONTS[0];
    const cornerObj = CORNERS.find((c) => c.id === state.corner_style) || CORNERS[1];

    let bg = pal.preview.bg;
    let surface = pal.preview.surface;
    let text = pal.preview.text;
    let accent = pal.preview.accent;

    if (paletteId === 'custom') {
      bg = state.custom_bg_color || '#f6f5f0';
      accent = state.custom_primary_color || '#1b5e5a';
    }

    if (mode === 'dark' && paletteId !== 'luxury-dark') {
      bg = '#15191d';
      surface = '#1f262c';
      text = '#f1f5f9';
    } else if (mode === 'light' && paletteId === 'luxury-dark') {
      bg = '#f5f4f0';
      surface = '#ffffff';
      text = '#1c2023';
    }

    document.querySelectorAll('[data-mini-site]').forEach((box) => {
      box.style.setProperty('--p-bg', bg);
      box.style.setProperty('--p-surface', surface);
      box.style.setProperty('--p-text', text);
      box.style.setProperty('--p-accent', accent);
      box.style.setProperty('--p-radius', cornerObj.radius);
      box.style.setProperty('--p-heading-font', fontObj.cssFamily);
      box.style.setProperty('--p-body-font', fontObj.bodyCssFamily || fontObj.cssFamily);
    });
  };

  // ---------- Sync Inputs Between Both Views & Conditionals ----------
  const syncControlsFromState = (sourceEl = null) => {
    document.querySelectorAll('[data-field-id]').forEach((ctrl) => {
      if (ctrl === sourceEl) return;
      const fid = ctrl.dataset.fieldId;
      const val = state[fid];
      if (ctrl.type === 'checkbox') {
        ctrl.checked = Array.isArray(val) && val.includes(ctrl.value);
      } else if (ctrl.type === 'radio') {
        ctrl.checked = val === ctrl.value;
      } else if (ctrl.type === 'color') {
        if (/^#[0-9a-fA-F]{6}$/.test(val || '')) ctrl.value = val;
      } else {
        ctrl.value = val || '';
      }
    });

    document.querySelectorAll('[data-color-hex]').forEach((span) => {
      const fid = span.dataset.colorHex;
      if (state[fid]) span.textContent = String(state[fid]).toUpperCase();
    });

    // به‌روزرسانی نمایش شرطی گروه‌ها و فیلدها در هر دو نما
    for (const step of STEPS) {
      step.groups.forEach((g, gIdx) => {
        const gVis = isGroupVisible(g);
        document.querySelectorAll(`[data-group-wrap="${step.id}__${gIdx}"]`).forEach((node) => {
          node.hidden = !gVis;
        });
        g.fields.forEach((f) => {
          const fVis = isFieldVisible(f);
          document.querySelectorAll(`[data-field-wrap="${f.id}"]`).forEach((node) => {
            node.hidden = !fVis;
          });
        });
      });

      const badgeCount = countSelectedInStep(step);
      document.querySelectorAll(`[data-step-badge="${step.id}"]`).forEach((b) => {
        b.textContent = badgeCount > 0 ? `${toFa(badgeCount)} انتخاب` : 'تکمیل نشده';
      });
    }

    updateLiveStylePreviews();
    updateProgressAndMeta();
    if (viewMode === 'all' && el.searchInput.value.trim()) {
      applyAllViewSearch();
    }
    if (isReviewVisible()) renderReview();
  };

  const isReviewVisible = () => viewMode === 'all' || STEPS[currentStepIdx].isReviewStep;

  const updateProgressAndMeta = (scrollStepper = false) => {
    const stats = getGlobalStats();
    const pct = Math.round(((currentStepIdx + 1) / STEPS.length) * 100);
    el.headerProgressFill.style.inlineSize = `${viewMode === 'all' ? Math.max(8, Math.round((stats.answeredSteps / stats.totalSteps) * 100)) : pct}%`;
    el.stepperLabel.textContent = `مرحله ${toFa(currentStepIdx + 1)} از ${toFa(STEPS.length)}: ${STEPS[currentStepIdx].shortTitle}`;
    el.stepperStats.textContent = `${toFa(stats.totalSelected)} انتخاب در ${toFa(stats.answeredSteps)} بخش`;
    el.formProgress.value = currentStepIdx + 1;
    el.formProgress.max = STEPS.length;
    el.bottomNavCenter.textContent = `مرحله ${toFa(currentStepIdx + 1)} از ${toFa(STEPS.length)}`;
    el.btnPrev.disabled = currentStepIdx === 0;
    el.btnNext.textContent =
      currentStepIdx === STEPS.length - 1 ? 'مشاهده و ارسال گزارش' : 'مرحله بعدی';

    renderStepper(scrollStepper);
  };

  const applyViewMode = (mode, moveFocus = false) => {
    viewMode = mode;
    const isAll = mode === 'all';
    document.body.classList.toggle('mode-all', isAll);
    el.btnModeWizard.setAttribute('aria-pressed', String(!isAll));
    el.btnModeAll.setAttribute('aria-pressed', String(isAll));

    el.wizardContainer.hidden = isAll;
    el.allViewContainer.hidden = !isAll;
    el.stepperWrap.hidden = isAll;
    el.bottomNav.hidden = isAll;
    el.introCard.hidden = !isAll && currentStepIdx !== 0;

    if (isAll) {
      el.reviewPanel.hidden = false;
      el.form.setAttribute('aria-label', 'نمای کامل همه بخش‌های فرم');
      el.form.removeAttribute('aria-labelledby');
      renderReview();
      applyAllViewSearch();
      if (moveFocus) el.searchInput.focus();
    } else {
      const step = STEPS[currentStepIdx];
      el.form.setAttribute('aria-labelledby', `step-heading-${step.id}`);
      el.form.removeAttribute('aria-label');
      el.reviewPanel.hidden = !step.isReviewStep;
      if (step.isReviewStep) renderReview();
      if (moveFocus) {
        const heading = document.getElementById(`step-heading-${step.id}`);
        if (heading) {
          heading.setAttribute('tabindex', '-1');
          heading.focus({ preventScroll: false });
        }
      }
    }
    updateProgressAndMeta();
  };

  const goToStep = (idx, scrollTop = true) => {
    currentStepIdx = Math.max(0, Math.min(STEPS.length - 1, idx));
    if (viewMode === 'all') {
      applyViewMode('wizard', false);
    }
    el.wizardContainer.querySelectorAll('.step-section').forEach((sec) => {
      const isTarget = Number(sec.dataset.stepIdx) === currentStepIdx;
      sec.hidden = !isTarget;
      const h = sec.querySelector('h2');
      if (h) {
        if (isTarget) h.setAttribute('tabindex', '-1');
        else h.removeAttribute('tabindex');
      }
    });

    const step = STEPS[currentStepIdx];
    el.form.setAttribute('aria-labelledby', `step-heading-${step.id}`);
    el.introCard.hidden = currentStepIdx !== 0;
    el.reviewPanel.hidden = !step.isReviewStep;
    if (step.isReviewStep) renderReview();

    saveToStorage();
    updateProgressAndMeta(true);

    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    const targetHeading = document.getElementById(`step-heading-${step.id}`);
    if (targetHeading) {
      setTimeout(() => targetHeading.focus({ preventScroll: true }), 120);
    }
  };

  // ---------- Search in All-in-One View ----------
  const applyAllViewSearch = () => {
    const q = normFa(el.searchInput.value);
    el.btnClearSearch.hidden = !q;
    let matchedFields = 0;

    el.allAccordion.querySelectorAll('details[data-all-step]').forEach((details) => {
      let stepHasMatch = false;

      details.querySelectorAll('.field-group').forEach((groupEl) => {
        const gKey = groupEl.dataset.groupWrap || '';
        const [sId, gIdxStr] = gKey.split('__');
        const stepObj = STEPS.find((s) => s.id === sId);
        const groupDef = stepObj ? stepObj.groups[Number(gIdxStr)] : null;
        const groupCondVis = groupDef ? isGroupVisible(groupDef) : true;

        if (!groupCondVis) {
          groupEl.hidden = true;
          return;
        }

        let groupHasMatch = false;
        groupEl.querySelectorAll('.field-block').forEach((block) => {
          const fid = block.dataset.fieldWrap;
          const fieldDef = findFieldById(fid);
          const condVisible = fieldDef ? isFieldVisible(fieldDef) : true;
          if (!condVisible) {
            block.hidden = true;
            return;
          }
          const hay = block.dataset.search || '';
          const hit = !q || hay.includes(q);
          block.hidden = !hit;
          if (hit) {
            matchedFields += 1;
            groupHasMatch = true;
            stepHasMatch = true;
          }
        });

        // پنهان کردن کارت گروه و پیش‌نمایش در صورتی که در جستجو هیچ فیلد منطبقی ندارد
        groupEl.hidden = Boolean(q && !groupHasMatch);
        const previewBox = groupEl.querySelector('[data-preview-box]');
        if (previewBox) previewBox.hidden = Boolean(q);
      });

      details.hidden = Boolean(q && !stepHasMatch);
      if (q && stepHasMatch) details.open = true;
    });

    el.allViewCount.textContent = q
      ? `${toFa(matchedFields)} مورد پیدا شد`
      : `${toFa(FIELD_NUM.size)} سؤال و بند`;
  };

  const findFieldById = (fid) => {
    for (const s of STEPS) {
      for (const g of s.groups) {
        for (const f of g.fields) {
          if (f.id === fid) return f;
        }
      }
    }
    return null;
  };

  // ---------- Summary & Export Formatting ----------
  const formatFieldAnswer = (field) => {
    const val = state[field.id];
    if (val === undefined || val === null) return '';

    if (field.type === 'checkbox') {
      if (!Array.isArray(val) || val.length === 0) return '';
      return val
        .map((v) => {
          const opt = field.options.find((o) => o.value === v);
          return opt ? opt.label : v;
        })
        .join('، ');
    }
    if (field.type === 'radio') {
      const opt = field.options.find((o) => o.value === val);
      return opt ? opt.label : String(val);
    }
    if (field.type === 'palette') {
      const p = PALETTES.find((o) => o.id === val);
      return p ? `${p.title} (${p.desc})` : String(val);
    }
    if (field.type === 'font') {
      const f = FONTS.find((o) => o.id === val);
      return f ? `${f.title} (${f.latin})` : String(val);
    }
    if (field.type === 'corners') {
      const c = CORNERS.find((o) => o.id === val);
      return c ? c.title : String(val);
    }
    return String(val).trim();
  };

  const collectReportSections = (filterMode = 'answered') => {
    const sections = [];
    for (const step of STEPS) {
      const items = [];
      for (const g of step.groups) {
        if (!isGroupVisible(g)) continue;
        for (const f of g.fields) {
          if (!isFieldVisible(f)) continue;
          const answer = formatFieldAnswer(f);
          const hasAns = answer.length > 0;
          const needsSuggest = hasAns && isSuggestValue(state[f.id]);

          if (filterMode === 'answered' && !hasAns) continue;
          if (filterMode === 'suggest' && !needsSuggest) continue;

          items.push({
            num: FIELD_NUM.get(f.id),
            label: f.label,
            answer: hasAns ? answer : 'پاسخ داده نشده',
            needsSuggest,
            hasAns
          });
        }
      }
      if (items.length > 0) {
        sections.push({ title: step.title, shortTitle: step.shortTitle, items });
      }
    }
    return sections;
  };

  const buildPlainTextReport = () => {
    const stats = getGlobalStats();
    const nowStr = new Intl.DateTimeFormat('fa-IR', {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date());

    const lines = [
      '📋 خلاصه فرم انتخاب امکانات سایت',
      `تاریخ ثبت گزارش: ${nowStr}`,
      `تکمیل‌شده: ${toFa(stats.answeredSteps)} از ${toFa(stats.totalSteps)} بخش | تعداد انتخاب‌ها: ${toFa(stats.totalSelected)}`,
      '========================================'
    ];

    const sections = collectReportSections('answered');
    if (sections.length === 0) {
      lines.push('', 'هنوز موردی انتخاب نشده است.');
    } else {
      sections.forEach((sec, sIdx) => {
        lines.push('', `◆ ${toFa(sIdx + 1)}. ${sec.title}`);
        sec.items.forEach((it) => {
          lines.push(`  • (${toFa(it.num)}) ${it.label}: ${it.answer}`);
        });
      });
    }

    lines.push('', '========================================');
    lines.push('ارسال‌شده از طریق فرم انتخاب امکانات سایت');
    return lines.join('\n');
  };

  const renderReview = () => {
    const stats = getGlobalStats();
    el.reviewStatsGrid.innerHTML = `
      <div class="stat-card">
        <span class="stat-value">${toFa(stats.answeredSteps)} / ${toFa(stats.totalSteps)}</span>
        <span class="stat-label">بخش‌های دارای پاسخ</span>
      </div>
      <div class="stat-card">
        <span class="stat-value">${toFa(stats.totalSelected)}</span>
        <span class="stat-label">تعداد کل انتخاب‌های شما</span>
      </div>
      <div class="stat-card">
        <span class="stat-value">${toFa(stats.answeredFields)} / ${toFa(stats.totalVisibleFields)}</span>
        <span class="stat-label">سؤال‌های پاسخ‌داده‌شده</span>
      </div>
    `;

    const sections = collectReportSections('answered');
    if (sections.length === 0) {
      el.summaryPreviewBody.innerHTML = `<div class="summary-empty">هنوز هیچ موردی انتخاب نشده است؛ با برگشتن به مراحل قبلی می‌توانید انتخاب‌هایتان را اضافه کنید.</div>`;
    } else {
      el.summaryPreviewBody.innerHTML = sections
        .map(
          (sec) => `
          <div class="summary-step-box">
            <h4>${escapeHtml(sec.title)}</h4>
            <ul class="summary-list">
              ${sec.items
                .map(
                  (it) => `
                  <li class="summary-item">
                    <strong>${toFa(it.num)}. ${escapeHtml(it.label)}</strong>
                    <span>${escapeHtml(it.answer)}</span>
                  </li>`
                )
                .join('')}
            </ul>
          </div>`
        )
        .join('');
    }

    // آماده‌سازی نسخه چاپی / PDF
    renderPrintReport();
  };

  const renderPrintReport = () => {
    const sections = collectReportSections('answered');
    const stats = getGlobalStats();
    const nowStr = new Intl.DateTimeFormat('fa-IR', {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date());
    const clientTitle = state.brand_name_fa || state.client_name || 'گزارش نیازسنجی سایت';

    el.printReport.innerHTML = `
      <div class="print-header">
        <div>
          <h1>فرم انتخاب امکانات سایت — ${escapeHtml(clientTitle)}</h1>
          <div>${escapeHtml(state.client_contact || 'بدون اطلاعات تماس ثبت‌شده')}</div>
        </div>
        <div class="print-meta">
          <div>تاریخ: ${nowStr}</div>
          <div>${toFa(stats.totalSelected)} انتخاب در ${toFa(stats.answeredSteps)} بخش</div>
        </div>
      </div>
      ${
        sections.length === 0
          ? '<p>هنوز موردی انتخاب نشده است.</p>'
          : sections
              .map(
                (sec) => `
            <div class="print-section">
              <h2>${escapeHtml(sec.title)}</h2>
              ${sec.items
                .map(
                  (it) =>
                    `<div class="print-item"><strong>${toFa(it.num)}. ${escapeHtml(it.label)}:</strong> <span>${escapeHtml(it.answer)}</span></div>`
                )
                .join('')}
            </div>`
              )
              .join('')
      }
      <div class="print-footer">
        <span>خروجی کامل فرم انتخاب امکانات سایت</span>
        <span>${toFa(stats.answeredFields)} از ${toFa(stats.totalVisibleFields)} سؤال مرتبط پاسخ داده شده</span>
      </div>
    `;
  };

  // ---------- Copy / Share / Download Actions ----------
  const copyTextSafe = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fallback below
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

  const triggerDownload = (filename, content, mimeType) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopySummary = async () => {
    const text = buildPlainTextReport();
    const ok = await copyTextSafe(text);
    if (ok) {
      el.exportFeedback.classList.add('is-ok');
      el.exportFeedback.textContent = '✓ متن کامل گزارش کپی شد! حالا وارد واتساپ، تلگرام یا ایتا شوید و آن را ارسال (Paste) کنید.';
      showToast('متن کامل گزارش با موفقیت کپی شد.');
    } else {
      el.exportFeedback.classList.remove('is-ok');
      el.exportFeedback.textContent = 'مرورگر اجازه کپی خودکار نداد؛ می‌توانید از دکمه «دانلود گزارش متنی (.txt)» استفاده کنید.';
      showToast('کپی خودکار ممکن نشد — فایل متنی را دانلود کنید.');
    }
  };

  const handleShareSummary = async () => {
    const text = buildPlainTextReport();
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'گزارش انتخاب امکانات سایت',
          text
        });
        showToast('گزارش آماده ارسال شد.');
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    // Fallback: باز کردن دیالوگ انتخاب پیام‌رسان / کپی
    const tooLong = text.length > 1800;
    const encoded = encodeURIComponent(tooLong ? text.slice(0, 1750) + '\n... (ادامه گزارش را از متن کپی‌شده Paste کنید)' : text);
    el.linkShareWhatsapp.href = `https://wa.me/?text=${encoded}`;
    el.linkShareTelegram.href = `https://t.me/share/url?url=&text=${encoded}`;
    el.shareDialogDesc.textContent = tooLong
      ? 'گزارش شما بسیار کامل است و ممکن است در لینک مستقیم پیام‌رسان کوتاه شود. بهترین راه: دکمه «کپی کامل متن گزارش» را بزنید و در چت Paste کنید، یا فایل متنی را بفرستید.'
      : 'یکی از روش‌های زیر را برای ارسال گزارش انتخاب کنید:';
    el.shareDialog.showModal();
  };

  const handleDownloadTxt = () => {
    const text = '\uFEFF' + buildPlainTextReport();
    const safeName = (state.brand_name_en || 'project-brief').replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase() || 'project-brief';
    triggerDownload(`${safeName}-report.txt`, text, 'text/plain;charset=utf-8');
    showToast('فایل گزارش متنی (.txt) دانلود شد.');
  };

  const handleDownloadJson = () => {
    const payload = {
      version: CONFIG.schemaVersion,
      exportedAt: new Date().toISOString(),
      answers: state,
      readableSections: collectReportSections('answered')
    };
    const safeName = (state.brand_name_en || 'project-brief').replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase() || 'project-brief';
    triggerDownload(`${safeName}-backup.json`, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
    showToast('فایل پشتیبان / پاسخ کامل (.json) دانلود شد.');
  };

  const handlePrintPdf = () => {
    renderPrintReport();
    window.print();
  };

  const handleRestoreJsonFile = async (file) => {
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      const answers = parsed && parsed.answers ? parsed.answers : parsed;
      if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
        throw new Error('bad format');
      }
      state = { ...buildDefaultState(), ...answers };
      saveToStorage();
      syncControlsFromState();
      el.draftDialogStatus.textContent = '✓ فایل پشتیبان با موفقیت بازیابی شد!';
      showToast('پیش‌نویس شما بازیابی شد.');
    } catch {
      el.draftDialogStatus.textContent = 'این فایل معتبر نیست. لطفاً فایل .json دانلودشده از همین فرم را انتخاب کنید.';
    } finally {
      el.inputRestoreDraft.value = '';
    }
  };

  const handleSendEndpoint = async () => {
    if (!CONFIG.formEndpoint) return;
    el.btnSendEndpoint.disabled = true;
    try {
      const res = await fetch(CONFIG.formEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          subject: `فرم انتخاب امکانات سایت — ${state.client_name || state.brand_name_fa || 'مشتری جدید'}`,
          summary: buildPlainTextReport(),
          answers: state
        })
      });
      if (!res.ok) throw new Error('send failed');
      el.exportFeedback.classList.add('is-ok');
      el.exportFeedback.textContent = '✓ پاسخ شما با موفقیت ارسال شد! ممنون از وقتی که گذاشتید.';
      showToast('پاسخ شما ارسال شد.');
    } catch {
      el.exportFeedback.classList.remove('is-ok');
      el.exportFeedback.textContent = 'ارسال مستقیم انجام نشد. لطفاً با دکمه «کپی متن کامل» در واتساپ یا تلگرام بفرستید.';
    } finally {
      el.btnSendEndpoint.disabled = false;
    }
  };

  // ---------- Event Handling ----------
  const handleFieldChange = (e) => {
    const ctrl = e.target;
    if (!ctrl || !ctrl.dataset || !ctrl.dataset.fieldId) return;
    const fid = ctrl.dataset.fieldId;

    if (ctrl.type === 'checkbox') {
      const current = Array.isArray(state[fid]) ? [...state[fid]] : [];
      if (ctrl.checked) {
        if (!current.includes(ctrl.value)) current.push(ctrl.value);
        // هماهنگی هوشمند گزینه‌های انحصاری (مثلاً «اصلاً پیامک نمی‌خواهم»)
        if (fid === 'sms_use_cases' && ctrl.value === 'no_sms') {
          state[fid] = ['no_sms'];
        } else if (fid === 'sms_use_cases' && ctrl.value !== 'no_sms') {
          state[fid] = current.filter((v) => v !== 'no_sms');
        } else if (fid === 'email_use_cases' && ctrl.value === 'no_email') {
          state[fid] = ['no_email'];
        } else if (fid === 'email_use_cases' && ctrl.value !== 'no_email') {
          state[fid] = current.filter((v) => v !== 'no_email');
        } else if (fid === 'required_pages' && ctrl.value === 'base_only') {
          state[fid] = ['base_only'];
        } else if (fid === 'required_pages' && ctrl.value !== 'base_only') {
          state[fid] = current.filter((v) => v !== 'base_only');
        } else if (fid === 'site_mood' && current.length > 3) {
          ctrl.checked = false;
          showToast('برای نتیجه بهتر، حداکثر ۳ حس‌وحال انتخاب کنید.');
          return;
        } else {
          state[fid] = current;
        }
      } else {
        state[fid] = current.filter((v) => v !== ctrl.value);
      }
    } else if (ctrl.type === 'radio') {
      if (ctrl.checked) state[fid] = ctrl.value;
    } else {
      state[fid] = ctrl.value;
    }

    saveToStorage();
    syncControlsFromState(ctrl);
  };

  const setupDialogLightDismissFallback = () => {
    if ('closedBy' in HTMLDialogElement.prototype) return;
    const isOutside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    document.querySelectorAll('dialog[closedby="any"]').forEach((dialog) => {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = isOutside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutside(e, dialog)) dialog.close();
      });
    });
  };

  const hideToolsPopover = () => {
    try {
      if (el.toolsPopover && typeof el.toolsPopover.hidePopover === 'function' && el.toolsPopover.matches(':popover-open')) {
        el.toolsPopover.hidePopover();
      } else {
        el.toolsPopover.classList.remove(':popover-open');
      }
    } catch {
      el.toolsPopover.classList.remove(':popover-open');
    }
  };

  const bindEvents = () => {
    el.form.addEventListener('input', handleFieldChange);
    el.form.addEventListener('change', handleFieldChange);
    el.form.addEventListener('submit', (e) => e.preventDefault());

    el.stepperList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-step-goto]');
      if (!btn) return;
      goToStep(Number(btn.dataset.stepGoto));
    });

    el.btnPrev.addEventListener('click', () => goToStep(currentStepIdx - 1));
    el.btnNext.addEventListener('click', () => {
      if (currentStepIdx === STEPS.length - 1) {
        el.reviewPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        el.reviewPanel.querySelector('h2')?.focus({ preventScroll: true });
      } else {
        goToStep(currentStepIdx + 1);
      }
    });

    el.btnModeWizard.addEventListener('click', () => applyViewMode('wizard', true));
    el.btnModeAll.addEventListener('click', () => applyViewMode('all', true));

    el.toolsPopover.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      hideToolsPopover();
      const action = btn.dataset.action;
      if (action === 'open-draft') {
        el.draftDialogStatus.textContent = '';
        el.draftDialog.showModal();
      } else if (action === 'print-report') handlePrintPdf();
      else if (action === 'go-review') {
        goToStep(STEPS.length - 1, false);
        setTimeout(() => {
          el.reviewPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
          el.reviewPanel.querySelector('h2')?.focus({ preventScroll: true });
        }, 60);
      } else if (action === 'open-reset') el.resetDialog.showModal();
    });

    // fallback برای مرورگرهای قدیمی فاقد Popover API
    if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
      const menuBtn = document.getElementById('btn-tools-menu');
      menuBtn.addEventListener('click', () => {
        el.toolsPopover.classList.toggle(':popover-open');
      });
    }

    el.resetDialog.addEventListener('close', () => {
      const val = el.resetDialog.returnValue;
      el.resetDialog.returnValue = '';
      if (val === 'backup') {
        handleDownloadJson();
      } else if (val === 'confirm') {
        state = buildDefaultState();
        currentStepIdx = 0;
        saveToStorage();
        syncControlsFromState();
        goToStep(0);
        showToast('همه پاسخ‌ها پاک شدند و فرم از ابتدا آماده است.');
      }
    });

    el.btnDismissWebview.addEventListener('click', () => {
      el.webviewNotice.hidden = true;
    });

    el.searchInput.addEventListener('input', applyAllViewSearch);
    el.btnClearSearch.addEventListener('click', () => {
      el.searchInput.value = '';
      applyAllViewSearch();
      el.searchInput.focus();
    });

    el.btnToggleAll.addEventListener('click', () => {
      const expand = el.btnToggleAll.getAttribute('aria-expanded') !== 'true';
      el.allAccordion.querySelectorAll('details[data-all-step]').forEach((d) => {
        if (!d.hidden) d.open = expand;
      });
      el.btnToggleAll.setAttribute('aria-expanded', String(expand));
      el.btnToggleAll.textContent = expand ? 'بستن همه بخش‌ها' : 'باز کردن همه بخش‌ها';
    });

    el.allAccordion.addEventListener(
      'toggle',
      () => {
        const visibleDetails = [...el.allAccordion.querySelectorAll('details[data-all-step]')].filter((d) => !d.hidden);
        const allOpen = visibleDetails.length > 0 && visibleDetails.every((d) => d.open);
        el.btnToggleAll.setAttribute('aria-expanded', String(allOpen));
        el.btnToggleAll.textContent = allOpen ? 'بستن همه بخش‌ها' : 'باز کردن همه بخش‌ها';
      },
      { capture: true }
    );

    // اکشن‌های خروجی
    el.btnCopySummary.addEventListener('click', handleCopySummary);
    el.btnShareSummary.addEventListener('click', handleShareSummary);
    el.btnDownloadTxt.addEventListener('click', handleDownloadTxt);
    el.btnPrintPdf.addEventListener('click', handlePrintPdf);
    el.btnDownloadJson.addEventListener('click', handleDownloadJson);
    el.btnSendEndpoint.addEventListener('click', handleSendEndpoint);

    el.btnDialogDownloadDraft.addEventListener('click', handleDownloadJson);
    el.inputRestoreDraft.addEventListener('change', (e) => handleRestoreJsonFile(e.target.files?.[0]));

    el.btnShareCopy.addEventListener('click', handleCopySummary);
    el.btnShareTxt.addEventListener('click', handleDownloadTxt);

    // ذخیره مطمئن هنگام ترک صفحه یا رفتن به پس‌زمینه در موبایل
    window.addEventListener('pagehide', saveToStorage);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') saveToStorage();
    });
  };

  // ---------- Init ----------
  const init = () => {
    loadFromStorage();
    if (detectInAppBrowser()) el.webviewNotice.hidden = false;
    if (CONFIG.formEndpoint) el.btnSendEndpoint.hidden = false;

    renderWizard();
    renderAllView();
    syncControlsFromState();
    applyViewMode('wizard', false);
    setupDialogLightDismissFallback();
    bindEvents();
  };

  init();
})();
