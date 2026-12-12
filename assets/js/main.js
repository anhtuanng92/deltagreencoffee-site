/* Deltagreencoffee — scroll effects, menu, copy-email. No libraries. */
(function () {
  'use strict';
  window.DG = true;
  var doc = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) doc.classList.add('no-motion');

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };

  /* ── Reveal on scroll ── */
  var reveals = $$('[data-reveal]');
  if (reduce || !('IntersectionObserver' in window)) {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    // A fully clipped element never reports as intersecting, so masked
    // elements are watched through their parent instead.
    var watch = new Map();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        (watch.get(e.target) || []).forEach(function (el) { el.classList.add('is-in'); });
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0 });
    reveals.forEach(function (el) {
      var target = el.dataset.reveal === 'mask' ? el.parentElement : el;
      if (!watch.has(target)) { watch.set(target, []); io.observe(target); }
      watch.get(target).push(el);
    });
  }

  /* ── Count-up numbers ── */
  var counters = $$('[data-count]');
  function runCount(el) {
    var to = +el.dataset.count, from = +(el.dataset.from || 0), padN = +(el.dataset.pad || 0);
    var t0 = null, dur = 1400;
    function fmt(v) { var s = String(Math.round(v)); while (s.length < padN) s = '0' + s; return s; }
    function step(ts) {
      if (!t0) t0 = ts;
      var p = clamp((ts - t0) / dur, 0, 1);
      el.textContent = fmt(from + (to - from) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if (!reduce && 'IntersectionObserver' in window) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { runCount(e.target); cio.unobserve(e.target); } });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { cio.observe(el); });
  }

  /* ── Sticky story: which step is active ── */
  var steps = $$('.story-step');
  var slides = $$('.story-slide');
  var links = $$('[data-step-link]');
  var count = $('.story-count b');
  var active = -1;
  function setStep(i) {
    if (i === active || i < 0) return;
    var prev = active;
    active = i;
    steps.forEach(function (s, k) { s.classList.toggle('is-active', k === i); });
    links.forEach(function (l, k) { l.classList.toggle('is-active', k === i); });
    slides.forEach(function (s, k) {
      s.classList.remove('was-active');
      if (k === prev) s.classList.add('was-active');
      s.classList.toggle('is-active', k === i);
    });
    if (count) {
      count.textContent = (i < 9 ? '0' : '') + (i + 1);
      count.classList.remove('flip'); void count.offsetWidth; count.classList.add('flip');
    }
  }
  if (steps.length) setStep(0);
  links.forEach(function (l) {
    l.addEventListener('click', function (ev) {
      var target = document.getElementById(l.getAttribute('href').slice(1));
      if (!target) return;
      ev.preventDefault();
      var y = target.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.3;
      window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
    });
  });

  /* ── Elements driven by scroll position ── */
  var header = $('.site-header');
  var bar = $('.progress span');
  var parallax = $$('[data-parallax]');
  var heroCopies = $$('[data-parallax-out]');
  var floaters = $$('.fl');
  if (reduce || !('IntersectionObserver' in window)) {
    floaters.forEach(function (f) { f.classList.add('is-in'); });
  } else {
    var fio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); fio.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    floaters.forEach(function (f) { fio.observe(f); });
  }
  var wash = $('[data-wash]');
  var washBg = wash && $('.about-bg', wash);
  var washInner = wash && $('.wrap', wash);
  var zoom = $('[data-zoom]');
  var zoomImg = zoom && $('img', zoom);
  var lastY = window.scrollY, hdrAcc = 0;
  var ticking = false;

  function onScroll() {
    ticking = false;
    var y = window.scrollY;
    var vh = window.innerHeight;
    var max = document.documentElement.scrollHeight - vh;

    if (bar) bar.style.setProperty('--progress', max > 0 ? (y / max).toFixed(4) : 0);

    if (header) {
      header.classList.toggle('is-scrolled', y > 20);
      // Hide only after 40px of continuous downward scroll, show only after 40px of continuous upward scroll.
      // Events with no movement, resizes and 1px jitter must not change the state.
      var dy = y - lastY;
      if (dy) {
        if ((dy > 0) !== (hdrAcc > 0)) hdrAcc = 0;
        hdrAcc += dy;
        var menuOpen = header.querySelector('.nav.is-open') || header.contains(document.activeElement);
        if (y < 120 || menuOpen) header.classList.remove('is-hidden');
        else if (hdrAcc > 40) header.classList.add('is-hidden');
        else if (hdrAcc < -40) header.classList.remove('is-hidden');
      }
    }
    lastY = y;

    // Active story step = the one whose centre is closest to 45% of the viewport.
    if (steps.length) {
      var best = 0, bestD = Infinity;
      steps.forEach(function (s, k) {
        var r = s.getBoundingClientRect();
        var d = Math.abs(r.top + r.height / 2 - vh * 0.45);
        if (d < bestD) { bestD = d; best = k; }
        // progress line under each number fills as you read that step
        if (links[k]) {
          var p = clamp((vh * 0.55 - r.top) / r.height, 0, 1);
          links[k].style.setProperty('--fill', p.toFixed(3));
        }
      });
      setStep(best);
    }

    if (reduce) return;

    parallax.forEach(function (el) {
      var r = el.getBoundingClientRect();
      var off = clamp((r.top + r.height / 2 - vh / 2) * parseFloat(el.dataset.parallax), -60, 60);
      el.style.transform = 'translate3d(0,' + off.toFixed(1) + 'px,0)';
    });

    if (heroCopies.length) {
      var h = clamp(y / (vh * 0.9), 0, 1);
      heroCopies.forEach(function (c) {
        c.style.transform = 'translate3d(0,' + (h * -40).toFixed(1) + 'px,0)';
        c.style.opacity = (1 - h * 0.7).toFixed(3);
      });
    }

    // Beans drift at their own speed and turn as the page scrolls past.
    floaters.forEach(function (f) {
      var r = f.parentNode.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      var d = (r.top + r.height / 2 - vh / 2);
      var sp = parseFloat(f.dataset.speed);
      f.style.setProperty('--ty', clamp(d * sp, -260, 260).toFixed(1) + 'px');
      f.style.setProperty('--tr', (d * sp * 0.25).toFixed(1) + 'deg');
    });

    // Forest panel grows from an inset card to full width as the section arrives.
    if (washBg) {
      var wr = wash.getBoundingClientRect();
      var wp = clamp((vh - wr.top) / (vh * 0.75), 0, 1);
      var e = 1 - Math.pow(1 - wp, 2);
      var inset = (1 - e);
      // Keep the inset panel edge at most halfway to the text, so text never sits outside the panel.
      var room = washInner ? washInner.getBoundingClientRect().left + parseFloat(getComputedStyle(washInner).paddingLeft) : 64;
      washBg.style.setProperty('--wash-x', (inset * Math.min(window.innerWidth < 640 ? 8 : Math.min(window.innerWidth * 0.04, 64), room * 0.5)).toFixed(1) + 'px');
      washBg.style.setProperty('--wash-y', (inset * (window.innerWidth < 640 ? 24 : 60)).toFixed(1) + 'px');
      washBg.style.setProperty('--wash-r', (inset * 28).toFixed(1) + 'px');
    }

    // Export photo slowly zooms out while the band crosses the screen.
    if (zoomImg) {
      var zr = zoom.getBoundingClientRect();
      if (zr.bottom > 0 && zr.top < vh) {
        var zp = clamp((vh - zr.top) / (vh + zr.height), 0, 1);
        zoomImg.style.setProperty('--zoom', (1.22 - zp * 0.22).toFixed(4));
      }
    }
  }
  function request() { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', function () { lastY = window.scrollY; hdrAcc = 0; request(); });
  onScroll();

  /* ── Hero slider: one banner every 5 s ── */
  var slider = $('[data-slider]');
  if (slider) {
    var SLIDE_MS = 5000;
    var heroSlides = $$('.hero-slide', slider);
    var dots = $$('[data-go]', slider);
    var countEl = $('.slider-count b', slider);
    var pauseBtn = $('[data-pause]', slider);
    var cur = 0, timer = null;
    var userPaused = reduce;          // reduced motion: no auto-rotation
    var offscreen = false;
    slider.style.setProperty('--slide-ms', SLIDE_MS + 'ms');

    var show = function (n) {
      n = (n + heroSlides.length) % heroSlides.length;
      if (n === cur) return;
      var prev = heroSlides[cur];
      prev.classList.remove('is-active');
      prev.classList.add('is-leaving');
      prev.setAttribute('aria-hidden', 'true');
      prev.inert = true;
      setTimeout(function () { prev.classList.remove('is-leaving'); }, reduce ? 0 : 650);
      var next = heroSlides[n];
      // restart the entrance animations
      next.classList.remove('is-active'); void next.offsetWidth;
      setTimeout(function () {
        next.classList.add('is-active');
        next.removeAttribute('aria-hidden');
        next.inert = false;
      }, reduce ? 0 : 380);
      dots.forEach(function (d, k) {
        d.classList.toggle('is-active', k === n);
        d.classList.toggle('is-done', k < n);
        if (k === n) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
        if (k === n) { var i = d.firstElementChild; i.style.display = 'none'; void i.offsetWidth; i.style.display = ''; }
      });
      if (countEl) countEl.textContent = '0' + (n + 1);
      cur = n;
      schedule();
    };
    var schedule = function () {
      clearTimeout(timer);
      var running = !userPaused && !offscreen && !document.hidden;
      slider.classList.toggle('is-paused', !running);
      if (running) timer = setTimeout(function () { show(cur + 1); }, SLIDE_MS);
    };
    dots.forEach(function (d) { d.addEventListener('click', function () { show(+d.dataset.go); }); });
    if (pauseBtn) {
      var syncPause = function () { pauseBtn.setAttribute('aria-label', userPaused ? pauseBtn.dataset.labelPlay : pauseBtn.dataset.labelPause); };
      pauseBtn.addEventListener('click', function () { userPaused = !userPaused; syncPause(); schedule(); });
      syncPause();
    }
    // Keyboard focus inside a banner pauses it so links can be reached.
    slider.addEventListener('focusin', function (e) { if (e.target.closest('.hero-slide')) { clearTimeout(timer); slider.classList.add('is-paused'); } });
    slider.addEventListener('focusout', function () { schedule(); });
    document.addEventListener('visibilitychange', schedule);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { offscreen = !es[0].isIntersecting; schedule(); }, { threshold: 0.2 }).observe(slider);
    }
    schedule();
  }

  /* ── Mobile menu ── */
  var toggle = $('.menu-toggle');
  var nav = $('#main-nav');
  if (toggle && nav) {
    var setMenu = function (open) {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? toggle.dataset.close : toggle.dataset.open);
      if (open) header.classList.remove('is-hidden');
    };
    toggle.addEventListener('click', function () { setMenu(!nav.classList.contains('is-open')); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); toggle.focus(); }
    });
    document.addEventListener('click', function (e) {
      if (nav.classList.contains('is-open') && !e.target.closest('.site-header')) setMenu(false);
    });
  }

  /* ── Copy email ── */
  $$('[data-copy-email]').forEach(function (btn) {
    var status = document.getElementById(btn.getAttribute('aria-describedby'));
    btn.addEventListener('click', function () {
      var email = btn.dataset.copyEmail;
      var done = function (ok) { if (status) status.textContent = ok ? btn.dataset.success : btn.dataset.failure; };
      try {
        navigator.clipboard.writeText(email).then(function () { done(true); }, function () { done(false); });
      } catch (err) { done(false); }
    });
  });
})();
