/* ============================================================
   Ikram Abir — Portfolio
   1. Fluid orbit geometry
   2. Nav scroll state
   3. Pointer parallax on the hero
   4. Tab-hidden pause
   5. Reveal engine + scroll parallax
   ============================================================ */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var coarse       = window.matchMedia('(pointer: coarse)');

  /* ==========================================================
     1. ORBIT GEOMETRY
     The ellipse is rebuilt from the stage's measured size, so the
     ring and the chips' motion path always agree — at any width.
     Ratios come from CSS custom properties, so the shape is tuned
     in style.css, not in here.
     ========================================================== */
  var orbit   = document.getElementById('orbit');
  var svg     = document.getElementById('orbitRing');
  var ellipse = document.getElementById('orbitEllipse');

  function num(el, prop, fallback) {
    var v = parseFloat(getComputedStyle(el).getPropertyValue(prop));
    return isNaN(v) ? fallback : v;
  }

  function buildOrbit() {
    if (!orbit || !ellipse) return;

    var w = orbit.clientWidth;
    var h = orbit.clientHeight;
    if (!w || !h) return;

    var rx   = w * num(orbit, '--rx-ratio', 0.422);
    var ry   = h * num(orbit, '--ry-ratio', 0.311);
    var tilt = num(orbit, '--tilt', -12);

    var cx = w / 2;
    var cy = h / 2;

    /* --- the SVG ring --- */
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    ellipse.setAttribute('cx', cx);
    ellipse.setAttribute('cy', cy);
    ellipse.setAttribute('rx', rx);
    ellipse.setAttribute('ry', ry);
    ellipse.setAttribute('transform', 'rotate(' + tilt + ' ' + cx + ' ' + cy + ')');

    /* --- the identical curve as a motion path ---
       Two 180-degree arcs, because one arc can't describe a full
       closed ellipse in SVG path syntax. */
    var rad = tilt * Math.PI / 180;
    var dx  = rx * Math.cos(rad);
    var dy  = rx * Math.sin(rad);

    var ax = (cx + dx).toFixed(2), ay = (cy + dy).toFixed(2);
    var bx = (cx - dx).toFixed(2), by = (cy - dy).toFixed(2);
    var RX = rx.toFixed(2),        RY = ry.toFixed(2);

    var d = 'M ' + ax + ' ' + ay +
            ' A ' + RX + ' ' + RY + ' ' + tilt + ' 1 1 ' + bx + ' ' + by +
            ' A ' + RX + ' ' + RY + ' ' + tilt + ' 1 1 ' + ax + ' ' + ay;

    orbit.style.setProperty('--orbit-path', 'path("' + d + '")');
  }

  /* Rebuilding mid-animation makes the chips jump, so debounce it
     and only run when the box actually changed size. */
  var lastW = 0, lastH = 0, resizeTimer = null;

  function onResize() {
    if (!orbit) return;
    var w = orbit.clientWidth, h = orbit.clientHeight;
    if (w === lastW && h === lastH) return;
    lastW = w; lastH = h;

    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(buildOrbit, 120);
  }

  if (orbit) {
    buildOrbit();
    lastW = orbit.clientWidth;
    lastH = orbit.clientHeight;

    if ('ResizeObserver' in window) {
      new ResizeObserver(onResize).observe(orbit);
    } else {
      window.addEventListener('resize', onResize);
    }

    /* webfonts can shift the layout after first paint */
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(buildOrbit);
    }
    window.addEventListener('orientationchange', function () {
      setTimeout(buildOrbit, 250);
    });
  }

  /* ==========================================================
     2. NAV — frost the bar once the page moves
     ========================================================== */
  var nav = document.getElementById('siteNav');
  var navTicking = false;

  function syncNav() {
    if (nav) nav.classList.toggle('is-scrolled', window.scrollY > 12);
    navTicking = false;
  }

  if (nav) {
    syncNav();
    window.addEventListener('scroll', function () {
      if (!navTicking) {
        navTicking = true;
        requestAnimationFrame(syncNav);
      }
    }, { passive: true });

    nav.addEventListener('click', function (e) {
      var link = e.target.closest('.nav-link');
      if (!link) return;

      nav.querySelectorAll('.nav-link').forEach(function (a) {
        a.classList.toggle('is-active', a === link);
        if (a === link) { a.setAttribute('aria-current', 'page'); }
        else            { a.removeAttribute('aria-current'); }
      });

      /* close the mobile panel after a jump link */
      var panel = document.getElementById('primaryNav');
      if (panel && panel.classList.contains('show') && window.bootstrap) {
        window.bootstrap.Collapse.getOrCreateInstance(panel).hide();
      }
    });
  }

  /* ==========================================================
     3. POINTER PARALLAX ON THE HERO
     Desktop only, skipped under reduced motion.
     ========================================================== */
  var MAX = 14;
  var target  = { x: 0, y: 0 };
  var current = { x: 0, y: 0 };
  var rafId   = null;

  function render() {
    current.x += (target.x - current.x) * 0.07;
    current.y += (target.y - current.y) * 0.07;

    orbit.style.translate = current.x.toFixed(2) + 'px ' + current.y.toFixed(2) + 'px';

    if (Math.abs(target.x - current.x) > 0.05 || Math.abs(target.y - current.y) > 0.05) {
      rafId = requestAnimationFrame(render);
    } else {
      rafId = null;
    }
  }

  function onPointerMove(e) {
    target.x = ((e.clientX / window.innerWidth)  * 2 - 1) * MAX;
    target.y = ((e.clientY / window.innerHeight) * 2 - 1) * MAX * 0.55;
    if (rafId === null) rafId = requestAnimationFrame(render);
  }

  function enableParallax() {
    if (!orbit || reduceMotion.matches || coarse.matches) return;
    window.addEventListener('pointermove', onPointerMove, { passive: true });
  }

  function disableParallax() {
    window.removeEventListener('pointermove', onPointerMove);
    target.x = target.y = 0;
    if (orbit && rafId === null) rafId = requestAnimationFrame(render);
  }

  enableParallax();

  if (typeof reduceMotion.addEventListener === 'function') {
    reduceMotion.addEventListener('change', function () {
      reduceMotion.matches ? disableParallax() : enableParallax();
    });
    coarse.addEventListener('change', function () {
      coarse.matches ? disableParallax() : enableParallax();
    });
  }

  /* ==========================================================
     4. Pause the orbit in a hidden tab
     A class, not inline styles — inline animationPlayState would
     outrank the :hover rule in style.css and break hover-to-pause.
     ========================================================== */
  document.addEventListener('visibilitychange', function () {
    if (orbit) orbit.classList.toggle('is-paused', document.hidden);
  });

  /* ==========================================================
     5. REVEAL ENGINE
     Markup contract:
       data-anim="up|left|right|zoom|blur|mask"  on the element
       data-stagger="120"                        on a parent
     Nothing else to wire up for future sections.
     ========================================================== */
  var anims = document.querySelectorAll('[data-anim]');

  /* cascade the children of any [data-stagger] parent */
  document.querySelectorAll('[data-stagger]').forEach(function (group) {
    var step = parseInt(group.getAttribute('data-stagger'), 10) || 90;
    var i = 0;
    group.querySelectorAll('[data-anim]').forEach(function (el) {
      el.style.setProperty('--anim-delay', (i++ * step) + 'ms');
    });
  });

  if (anims.length) {
    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      anims.forEach(function (el) { el.classList.add('is-in'); });
    } else {
      var io = new IntersectionObserver(function (entries, obs) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          e.target.classList.add('is-in');
          obs.unobserve(e.target);          // fire once, then forget
        });
      }, { rootMargin: '0px 0px -10% 0px', threshold: 0.15 });

      anims.forEach(function (el) { io.observe(el); });
    }
  }

  /* ==========================================================
     6. SCROLL PARALLAX
     Writes --py, which [data-parallax] reads as `translate`.
     Never put this on an element that also has data-anim —
     both drive `translate` and would cancel each other.
     ========================================================== */
  var pxEls  = document.querySelectorAll('[data-parallax]');
  var pxTick = false;

  function syncParallax() {
    var vh = window.innerHeight;
    pxEls.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;   // offscreen, skip
      var amount   = parseFloat(el.getAttribute('data-parallax')) || 20;
      var progress = (r.top + r.height / 2 - vh / 2) / vh;   // -1 … 1
      el.style.setProperty('--py', (-progress * amount).toFixed(1) + 'px');
    });
    pxTick = false;
  }

  if (pxEls.length && !reduceMotion.matches && !coarse.matches) {
    syncParallax();
    window.addEventListener('scroll', function () {
      if (!pxTick) { pxTick = true; requestAnimationFrame(syncParallax); }
    }, { passive: true });
    window.addEventListener('resize', syncParallax);
  }

})();


/* ==========================================================
     7. TESTIMONIAL SLIDER
     ========================================================== */
  var slider = document.getElementById('voices');

  if (slider) {
    var track  = slider.querySelector('.slider__track');
    var slides = Array.prototype.slice.call(slider.querySelectorAll('.voice'));
    var dotBox = slider.querySelector('.slider__dots');
    var index  = 0;
    var timer  = null;
    var DELAY  = 7000;

    /* build dots from the slide count */
    var dots = slides.map(function (_, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'slider__dot';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-label', 'Testimonial ' + (i + 1));
      b.addEventListener('click', function () { go(i); restart(); });
      dotBox.appendChild(b);
      return b;
    });

    function go(i) {
      index = (i % slides.length + slides.length) % slides.length;
      track.style.transform = 'translate3d(' + (index * -100) + '%,0,0)';

      slides.forEach(function (s, n) {
        s.classList.toggle('is-active', n === index);
        s.setAttribute('aria-hidden', n !== index);
      });
      dots.forEach(function (d, n) {
        d.classList.toggle('is-active', n === index);
        d.setAttribute('aria-selected', n === index);
      });
    }

    function start() {
      if (reduceMotion.matches || slides.length < 2) return;
      stop();
      timer = setInterval(function () { go(index + 1); }, DELAY);
    }
    function stop()    { clearInterval(timer); timer = null; }
    function restart() { stop(); start(); }

    /* arrows */
    slider.querySelectorAll('.slider__arrow').forEach(function (btn) {
      btn.addEventListener('click', function () {
        go(index + parseInt(btn.getAttribute('data-dir'), 10));
        restart();
      });
    });

    /* keyboard */
    slider.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { go(index + 1); restart(); }
      if (e.key === 'ArrowLeft')  { go(index - 1); restart(); }
    });

    /* pause while the visitor is reading */
    slider.addEventListener('mouseenter', stop);
    slider.addEventListener('mouseleave', start);
    slider.addEventListener('focusin',  stop);
    slider.addEventListener('focusout', start);

    /* swipe */
    var x0 = null;
    slider.addEventListener('pointerdown', function (e) { x0 = e.clientX; stop(); });
    slider.addEventListener('pointerup', function (e) {
      if (x0 === null) return;
      var dx = e.clientX - x0;
      if (Math.abs(dx) > 45) go(index + (dx < 0 ? 1 : -1));
      x0 = null;
      start();
    });
    slider.addEventListener('pointercancel', function () { x0 = null; start(); });

    /* don't run offscreen */
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries[0].isIntersecting ? start() : stop();
      }, { threshold: 0.25 }).observe(slider);
    } else {
      start();
    }

    go(0);
  }