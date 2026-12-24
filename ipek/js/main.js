document.addEventListener('DOMContentLoaded', () => {

  // ===== Mobile Menu =====
  const hamburger = document.querySelector('.hamburger');
  const nav = document.querySelector('nav');
  const overlay = document.querySelector('.overlay');

  const toggleMenu = () => {
    hamburger.classList.toggle('active');
    nav.classList.toggle('active');
    overlay.classList.toggle('active');
    document.body.style.overflow = nav.classList.contains('active') ? 'hidden' : '';
  };

  hamburger.addEventListener('click', toggleMenu);
  overlay.addEventListener('click', toggleMenu);

  // ===== Dropdown on Mobile =====
  document.querySelectorAll('nav ul li > a').forEach(link => {
    link.addEventListener('click', (e) => {
      const parent = link.parentElement;
      if (window.innerWidth <= 768 && parent.querySelector('.dropdown')) {
        e.preventDefault();
        parent.classList.toggle('open');
      }
    });
  });

  // ===== Close menu on link click (non-dropdown) =====
  document.querySelectorAll('nav ul li a').forEach(link => {
    link.addEventListener('click', () => {
      if (window.innerWidth <= 768 && !link.parentElement.querySelector('.dropdown')) {
        toggleMenu();
      }
    });
  });

  // ===== Header Scroll Effect =====
  const header = document.querySelector('header');
  let lastScroll = 0;

  window.addEventListener('scroll', () => {
    const current = window.scrollY;
    header.classList.toggle('scrolled', current > 50);
    lastScroll = current;
  });

  // ===== Smooth Scroll for Anchor Links =====
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
      const target = document.querySelector(this.getAttribute('href'));
      if (target) {
        e.preventDefault();
        const offset = 90;
        const top = target.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top, behavior: 'smooth' });
      }
    });
  });

  // ===== Scroll Animation =====
  const observerOptions = { threshold: 0.1, rootMargin: '0px 0px -50px 0px' };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.opacity = '1';
        entry.target.style.transform = 'translateY(0)';
      }
    });
  }, observerOptions);

  document.querySelectorAll('.service-card, .cat-card, .portfolio-item, .blog-card, .process-step').forEach(el => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(30px)';
    el.style.transition = 'all 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
    observer.observe(el);
  });

  // ===== Dynamic Year in Footer =====
  document.querySelectorAll('.current-year').forEach(el => {
    el.textContent = new Date().getFullYear();
  });

  // ===== Counter Animation =====
  const counters = document.querySelectorAll('.hero-stat strong');
  const counterObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const target = entry.target;
        const finalText = target.textContent;
        const finalNum = parseInt(finalText.replace(/[^0-9]/g, ''));
        if (!finalNum || target.dataset.counted) return;
        target.dataset.counted = 'true';
        let current = 0;
        const step = Math.ceil(finalNum / 40);
        const timer = setInterval(() => {
          current += step;
          if (current >= finalNum) {
            current = finalNum;
            clearInterval(timer);
          }
          target.innerHTML = finalText.replace(finalNum, current.toLocaleString('fa-IR'));
        }, 40);
      }
    });
  }, { threshold: 0.5 });

  counters.forEach(c => counterObserver.observe(c));

  // ===== SEO Content Toggle =====
  document.querySelectorAll('.seo-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const wrapper = btn.closest('.seo-wrapper');
      const content = wrapper.querySelector('.seo-content');
      const isExpanded = content.classList.toggle('expanded');
      btn.classList.toggle('expanded');
      btn.innerHTML = isExpanded
        ? '<i class="fa fa-chevron-up"></i> بستن'
        : '<i class="fa fa-chevron-down"></i> ادامه مطلب';
    });
  });
});
