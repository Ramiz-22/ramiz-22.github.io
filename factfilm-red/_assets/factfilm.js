(() => {
  'use strict';

  // 1. CoverSliderClock: tabs, prev/next, 15s ff-fill animationend, visibility/intersection pause, reduced motion
  document.querySelectorAll('.ff-slider').forEach((root) => {
    const slides = Array.from(root.querySelectorAll('.ff-slide'));
    const tabs = Array.from(root.querySelectorAll('.ff-tab'));
    const count = slides.length;
    if (count < 2) return;

    let current = Math.max(0, slides.findIndex((slide) => slide.hasAttribute('data-on')));

    const show = (index) => {
      const next = ((index % count) + count) % count;
      if (next === current) return;
      current = next;
      slides.forEach((slide, i) => slide.toggleAttribute('data-on', i === current));
      tabs.forEach((tab, i) => {
        if (i === current) tab.setAttribute('aria-current', 'true');
        else tab.removeAttribute('aria-current');
      });
    };

    root.addEventListener('click', (event) => {
      const button = event.target instanceof Element ? event.target.closest('[data-go]') : null;
      if (!button || !root.contains(button)) return;
      const go = button.dataset.go;
      show(go === 'next' ? current + 1 : go === 'prev' ? current - 1 : Number(go) - 1);
    });

    root.addEventListener('animationend', (event) => {
      if (event.animationName === 'ff-fill') show(current + 1);
    });

    let hidden = document.hidden;
    let offscreen = false;
    const syncPause = () => root.toggleAttribute('data-paused', hidden || offscreen);

    document.addEventListener('visibilitychange', () => {
      hidden = document.hidden;
      syncPause();
    });

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          offscreen = !entry.isIntersecting;
          syncPause();
        },
        { threshold: 0.2 }
      );
      observer.observe(root);
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncReduced = () => root.toggleAttribute('data-live', !reduced.matches);
    syncReduced();
    if (reduced.addEventListener) reduced.addEventListener('change', syncReduced);
  });

  // 2. DragScroll: mouse-only drag-to-scroll on .ff-strip-scroll with click-capture suppression
  document.querySelectorAll('.ff-strip-scroll').forEach((el) => {
    const drag = { down: false, moved: false, startX: 0, startLeft: 0 };

    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      drag.down = true;
      drag.moved = false;
      drag.startX = e.clientX;
      drag.startLeft = el.scrollLeft;
    });

    el.addEventListener('pointermove', (e) => {
      if (!drag.down) return;
      const dx = e.clientX - drag.startX;
      if (!drag.moved && Math.abs(dx) > 5) {
        drag.moved = true;
        if (el.setPointerCapture) el.setPointerCapture(e.pointerId);
        el.dataset.dragging = '';
      }
      if (drag.moved) el.scrollLeft = drag.startLeft - dx;
    });

    const end = (e) => {
      if (!drag.down) return;
      drag.down = false;
      if (drag.moved) {
        if (el.hasPointerCapture && el.hasPointerCapture(e.pointerId)) {
          el.releasePointerCapture(e.pointerId);
        }
        delete el.dataset.dragging;
      }
    };

    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', (e) => {
      end(e);
      drag.moved = false;
    });

    el.addEventListener(
      'click',
      (e) => {
        if (drag.moved) {
          e.preventDefault();
          e.stopPropagation();
          drag.moved = false;
        }
      },
      true
    );
  });

  // 3. MobileTabBar: close open <details> sheet when tapping an in-page # anchor
  document.querySelectorAll('nav[aria-label="منوی موبایل"] a[href^="#"]').forEach((link) => {
    link.addEventListener('click', () => {
      const sheet = link.closest('details[open]');
      if (sheet) sheet.removeAttribute('open');
    });
  });
})();
