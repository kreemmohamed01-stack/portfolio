/* Story layer: hero intro + travelling video, grain text, website reel,
   dark-reveal skills story. Scroll effects read scrollY every frame, so
   they work the same with native scrolling and with Lenis. */
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var phone = matchMedia('(max-width: 760px)');
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var easeInOut = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var docTop = function (el) { var r = el.getBoundingClientRect(); return r.top + scrollY; };

  /* ---------- smooth scroll (Lenis, long expo glide like the reference) ---------- */
  if (!reduce && !window.__lenisLoading) {
    window.__lenisLoading = true;
    var ls = document.createElement('script');
    ls.src = 'https://cdn.jsdelivr.net/npm/lenis@1.1.13/dist/lenis.min.js';
    ls.onload = function () {
      if (!window.Lenis) return;
      var lenis = new Lenis({
        duration: 1.35,
        easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); },
        smoothWheel: true,
        wheelMultiplier: 0.9,
        touchMultiplier: 1.4,
        anchors: { offset: -64 }
      });
      window.__lenis = lenis;
      lenis.on('scroll', function () { if (window.ScrollTrigger) window.ScrollTrigger.update(); });
      (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(0);
      var root = document.documentElement;
      var sync = function () { if (root.classList.contains('intro-lock')) lenis.stop(); else lenis.start(); };
      new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] });
      sync();
    };
    document.head.appendChild(ls);
  }

  /* ---------- pick desktop / phone recording ---------- */
  function setSources() {
    document.querySelectorAll('video[data-desktop]').forEach(function (v) {
      var src = phone.matches ? v.dataset.mobile : v.dataset.desktop;
      if (v.getAttribute('data-cur') === src) return;
      v.setAttribute('data-cur', src);
      if (v.hasAttribute('autoplay') || v.dataset.loaded) { v.src = src; v.load(); }
      if (phone.matches && v.poster) v.poster = v.poster.replace('-desktop-', '-mobile-');
      else if (v.poster) v.poster = v.poster.replace('-mobile-', '-desktop-');
    });
  }
  setSources();
  phone.addEventListener && phone.addEventListener('change', function () {
    document.querySelectorAll('video[data-desktop]').forEach(function (v) { v.removeAttribute('data-cur'); });
    setSources();
  });
  function ensureLoaded(v) {
    if (!v || v.dataset.loaded) return;
    v.dataset.loaded = '1';
    v.src = v.getAttribute('data-cur') || v.dataset.desktop;
    v.preload = 'auto';
  }
  function play(v) { if (!v) return; ensureLoaded(v); var p = v.play(); if (p && p.catch) p.catch(function () {}); }

  /* ---------- grain / noise filter (SVG) ---------- */
  var NS = 'http://www.w3.org/2000/svg';
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  document.body.appendChild(svg);
  var gid = 0;
  function Grain(el, opts) {
    opts = opts || {};
    this.el = el; this.p = 0; this.scatter = opts.scatter || 6; this.freq = opts.freq || 0.85;
    var id = 'grain-' + (++gid);
    var f = document.createElementNS(NS, 'filter');
    f.setAttribute('id', id);
    f.setAttribute('x', '-5%'); f.setAttribute('y', '-10%'); f.setAttribute('width', '110%'); f.setAttribute('height', '120%');
    f.innerHTML =
      '<feTurbulence type="fractalNoise" baseFrequency="' + this.freq + '" numOctaves="2" seed="1" result="noise"/>' +
      '<feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  14 0 0 0 0" result="mask"/>' +
      '<feComposite in="SourceGraphic" in2="mask" operator="in" result="cut"/>' +
      '<feDisplacementMap in="cut" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G"/>';
    svg.appendChild(f);
    this.turb = f.children[0]; this.mat = f.children[1]; this.disp = f.children[3];
    this.url = 'url(#' + id + ')';
  }
  Grain.prototype.set = function (p) {
    this.p = p;
    if (p <= 0.001) { this.el.style.filter = ''; return; }
    // noise R is ~0.25..0.75: alpha = 14 * (R - threshold)
    var th = 0.18 + p * 0.62;
    this.mat.setAttribute('values', '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  14 0 0 0 ' + (-14 * th).toFixed(3));
    this.disp.setAttribute('scale', (p * this.scatter).toFixed(2));
    this.turb.setAttribute('seed', String((Math.random() * 999) | 0));
    this.el.style.filter = this.url;
  };
  // Animate p from a to b over ms, boiling the noise at ~24fps
  Grain.prototype.tween = function (a, b, ms, done) {
    var self = this, start = performance.now(), last = 0;
    cancelAnimationFrame(this.raf);
    (function tick(now) {
      var t = clamp((now - start) / ms, 0, 1);
      if (now - last > 40 || t === 1) { last = now; self.set(a + (b - a) * easeOut(t)); }
      if (t < 1) self.raf = requestAnimationFrame(tick); else if (done) done();
    })(start);
  };

  /* ---------- grain titles: assemble from noise when they enter ---------- */
  var grainTitles = [];
  if (!reduce) {
    document.querySelectorAll('[data-grain-title]').forEach(function (el) {
      var g = new Grain(el, { scatter: 10 });
      el.style.visibility = 'hidden';
      grainTitles.push(g);
      el._grain = g;
      if (matchMedia('(hover: hover)').matches) {
        el.addEventListener('pointerenter', function () { if (!el._busy) g.tween(0, 0.55, 260); });
        el.addEventListener('pointerleave', function () { if (!el._busy) g.tween(g.p, 0, 420); });
      }
    });
    var assemble = function (el) {
      var g = el._grain; el._busy = true;
      g.set(1); el.style.visibility = '';
      g.tween(1, 0, 600, function () { el._busy = false; g.set(0); });
    };
    if ('IntersectionObserver' in window) {
      var gio = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          gio.unobserve(e.target);
          var heroLine = e.target.closest('.jhero');
          if (heroLine && !document.documentElement.classList.contains('story-ready')) {
            e.target._pending = true; return;
          }
          assemble(e.target);
        });
      }, { threshold: 0.4 });
      grainTitles.forEach(function (g) { gio.observe(g.el); });
    } else grainTitles.forEach(function (g) { g.el.style.visibility = ''; });
  }

  /* ---------- hero intro: wordmark letters, star, then the rest ---------- */
  var word = document.querySelector('.jhero-word');
  var hero = document.querySelector('.jhero');
  function heroIntro() {
    var root = document.documentElement;
    if (!word || reduce || !window.gsap) {
      root.classList.add('story-ready');
      grainTitles.forEach(function (g) { if (g.el._pending) { g.el.style.visibility = ''; } });
      return;
    }
    var gsap = window.gsap;
    ['.jw-a', '.jw-b'].forEach(function (sel) {
      var el = word.querySelector(sel);
      el.innerHTML = el.textContent.split('').map(function (c) { return '<span class="ch">' + c + '</span>'; }).join('');
    });
    var tl = gsap.timeline({ onComplete: function () { root.classList.add('story-ready'); } });
    tl.timeScale(1.55); // snappier first paint
    gsap.set('.jhero-lead, .jhero-video', { opacity: 0, y: 24 });
    tl.from('.jw-a .ch', { yPercent: 110, duration: .9, ease: 'back.out(0.7)', stagger: .06 })
      .from('.jw-star', { y: '-70vh', rotate: -90, duration: .8, ease: 'back.out(1)' }, '-=0.6')
      .to('.jw-star', { x: '30vw', duration: .75, ease: 'power4.inOut', yoyo: true, repeat: 1 }, '-=0.1')
      .from('.jw-b', { clipPath: 'inset(0 0 0 100%)', duration: .7, ease: 'power2.inOut' }, '-=1.1')
      .add(function () {
        document.querySelectorAll('.jhero [data-grain-title]').forEach(function (el, i) {
          setTimeout(function () {
            var g = el._grain; if (!g) { el.style.visibility = ''; return; }
            g.set(1); el.style.visibility = ''; el._busy = true;
            g.tween(1, 0, 600, function () { el._busy = false; g.set(0); });
          }, i * 110);
        });
      }, '-=0.2')
      .to('.jhero-lead, .jhero-video', { opacity: 1, y: 0, duration: .8, ease: 'power3.out', stagger: .1 }, '-=0.35');
  }
  // Wait for the intro video overlay (if any) before playing the hero intro
  (function waitIntro() {
    var root = document.documentElement;
    if (root.classList.contains('intro-lock')) {
      var mo = new MutationObserver(function () {
        if (!root.classList.contains('intro-lock')) { mo.disconnect(); heroIntro(); }
      });
      mo.observe(root, { attributes: true, attributeFilter: ['class'] });
    } else heroIntro(); // don't wait for every image/video to load
  })();
  (function heroClip() {
    var v = document.querySelector('#heroVideo video');
    if (!v) return;
    var root = document.documentElement;
    if (!root.classList.contains('intro-lock')) return play(v);
    var mo = new MutationObserver(function () {
      if (!root.classList.contains('intro-lock')) { mo.disconnect(); play(v); }
    });
    mo.observe(root, { attributes: true, attributeFilter: ['class'] });
  })();

  /* ---------- hero video travels down into the next section ---------- */
  var hv = document.getElementById('heroVideo');
  var landing = document.getElementById('heroVideoLanding');
  var hvGeo = null;
  function measureHero() {
    if (!hv || !landing || reduce) { hvGeo = null; if (hv) hv.style.transform = ''; return; }
    var prev = hv.style.transform; hv.style.transform = 'none';
    var a = hv.getBoundingClientRect(), b = landing.getBoundingClientRect();
    hv.style.transform = prev;
    var sTop = a.top + scrollY, lTop = b.top + scrollY;
    hvGeo = {
      dx: b.right - a.right, dy: lTop - sTop, s: b.width / a.width,
      start: sTop - innerHeight * 0.4, end: lTop - innerHeight * 0.12
    };
  }
  function updateHero() {
    if (!hvGeo) return;
    var t = clamp((scrollY - hvGeo.start) / (hvGeo.end - hvGeo.start), 0, 1), e = easeInOut(t);
    hv.style.transform = 'translate3d(' + (hvGeo.dx * e).toFixed(1) + 'px,' + (hvGeo.dy * t).toFixed(1) + 'px,0) scale(' + (1 + (hvGeo.s - 1) * e).toFixed(4) + ')';
    hv.style.borderRadius = (14 + e * 6) + 'px';
  }

  /* ---------- write-on statement: words appear through grain with scroll ---------- */
  var wo = document.querySelector('[data-write-on]');
  var words = [], ghostGrain = null, midGrain = null;
  if (wo) {
    var txt = wo.querySelector('.write-on__text');
    txt.innerHTML = txt.textContent.trim().split(/\s+/).map(function (w) { return '<span class="w">' + w + '</span>'; }).join(' ');
    words = Array.prototype.slice.call(txt.querySelectorAll('.w'));
    if (!reduce) {
      var ghost = wo.querySelector('.write-on__ghost');
      ghostGrain = new Grain(ghost, { scatter: 7, freq: 0.9 });
      midGrain = new Grain(document.createElement('span'), { scatter: 14 });
      midGrain.set(0.55);
      // keep the ghost boiling while visible
      var boiling = false;
      new IntersectionObserver(function (es) { boiling = es[0].isIntersecting; }).observe(wo);
      setInterval(function () { if (boiling) { ghostGrain.set(0.42); midGrain.set(0.55); } }, 80);
    } else words.forEach(function (w) { w.classList.add('on'); });
  }
  function updateWords() {
    if (!wo || reduce) return;
    var r = wo.getBoundingClientRect();
    var t = clamp((innerHeight * 0.85 - r.top) / (innerHeight * 0.6 + r.height * 0.5), 0, 1);
    var n = words.length, edge = t * (n + 2);
    for (var i = 0; i < n; i++) {
      var w = words[i], d = edge - i;
      if (d >= 2) { if (w._s !== 2) { w._s = 2; w.classList.add('on'); w.style.filter = ''; w.style.opacity = ''; } }
      else if (d > 0) { if (w._s !== 1) { w._s = 1; w.classList.remove('on'); w.style.filter = midGrain.url; } w.style.opacity = (0.35 + d * 0.3).toFixed(2); }
      else if (w._s !== 0) { w._s = 0; w.classList.remove('on'); w.style.filter = ''; w.style.opacity = ''; }
    }
  }

  /* ---------- website reel ---------- */
  var reel = document.getElementById('reel');
  var slides = reel ? Array.prototype.slice.call(reel.querySelectorAll('.reel-slide')) : [];
  var active = -1;
  function updateReel() {
    if (!reel || reduce) return;
    var top = docTop(reel), h = reel.offsetHeight - innerHeight;
    var prog = clamp((scrollY - top) / Math.max(1, h), 0, 1) * (slides.length - 1);
    slides.forEach(function (s, i) {
      var anim = s._anim || (s._anim = s.querySelector('.reel-anim'));
      var shade = s._shade || (s._shade = s.querySelector('.reel-shade'));
      if (i > 0) {
        var r = easeOut(clamp((prog - (i - 1)) / 0.7, 0, 1));
        // first new slide rises from below, the rest slide in from alternating sides
        var off = ((1 - r) * 105).toFixed(2) + '%';
        anim.style.transform = r >= 1 ? 'none'
          : i === 1 ? 'translate3d(0,' + off + ',0)'
          : 'translate3d(' + (i % 2 ? '' : '-') + off + ',0,0)';
        s.style.visibility = r > 0 ? 'visible' : 'hidden';
      }
      var next = clamp((prog - i) / 0.7, 0, 1);
      shade.style.opacity = (easeOut(next) * 0.55).toFixed(3);
      anim.style.scale = String(1 - easeOut(next) * 0.06);
    });
    var cur = clamp(Math.round(prog), 0, slides.length - 1);
    var inView = scrollY + innerHeight > top && scrollY < top + reel.offsetHeight;
    if (cur !== active || !inView) {
      slides.forEach(function (s, i) {
        var v = s.querySelector('video');
        if (inView && Math.abs(i - cur) <= 1) ensureLoaded(v);
        if (inView && i === cur) { v.currentTime = 0; play(v); } else if (!v.paused) v.pause();
      });
      active = inView ? cur : -1;
    }
  }

  /* ---------- skills: dark background opens out, steps open one by one ---------- */
  var dark = document.querySelector('[data-dark-reveal]');
  var darkBg = dark && dark.querySelector('[data-dark-background]');
  var steps = dark ? Array.prototype.slice.call(dark.querySelectorAll('[data-process-step]')) : [];
  function updateDark() {
    if (!dark || reduce) return;
    var r = dark.getBoundingClientRect();
    // phase 1: as the section rises into view the black panel widens to full bleed
    var t = clamp((innerHeight - r.top) / innerHeight, 0, 1), e = easeOut(t);
    darkBg.style.setProperty('--side', ((1 - e) * (phone.matches ? 8 : 32)).toFixed(2) + '%');
    darkBg.style.setProperty('--r', ((1 - e) * 28).toFixed(1) + 'px');
    dark.style.setProperty('--content', clamp((t - 0.55) / 0.45, 0, 1).toFixed(3));
    // phase 2: while pinned, open each step in turn
    var span = dark.offsetHeight - innerHeight;
    var p = clamp(-r.top / Math.max(1, span), 0, 1) * (steps.length - 1);
    steps.forEach(function (s, i) {
      var o = clamp(1 - Math.abs(p - i) * 1.4, 0, 1);
      s.style.setProperty('--open', easeInOut(o).toFixed(3));
    });
  }

  /* ---------- About: chapters assemble from grain and dissolve back ---------- */
  var fog = document.querySelector('[data-fog-story]');
  var chapters = fog ? Array.prototype.slice.call(fog.querySelectorAll('[data-fog-chapter]')) : [];
  var portrait = fog && fog.querySelector('[data-fog-portrait]');
  var chGrains = [], portraitGrain = null, fogBar = fog && fog.querySelector('.fog-progress');
  if (fog && !reduce) {
    chapters.forEach(function (c) { chGrains.push(new Grain(c, { scatter: 16, freq: 0.75 })); });
    if (portrait) portraitGrain = new Grain(portrait, { scatter: 20, freq: 0.6 });
  } else chapters.forEach(function (c) { c.classList.add('is-on'); });
  var lastBoil = 0;
  function updateFog() {
    if (!fog || reduce) return;
    var r = fog.getBoundingClientRect(), span = fog.offsetHeight - innerHeight;
    var t = clamp(-r.top / Math.max(1, span), 0, 1);
    var p = t * chapters.length;                       // 0..n
    var boil = performance.now() - lastBoil > 70;      // new noise ~14 times a second
    if (boil) lastBoil = performance.now();
    chapters.forEach(function (c, i) {
      // inside its slot: grain clears in the first 30%, holds, breaks up in the last 25%
      var local = p - i, g;
      if (local < 0 || local > 1) g = 1;
      else if (local < 0.3) g = 1 - local / 0.3;
      else if (local > 0.75 && i < chapters.length - 1) g = (local - 0.75) / 0.25;
      else g = 0;
      if (i === chapters.length - 1 && local > 1) g = 0;
      c.classList.toggle('is-on', g < 0.98);
      if (g < 0.98 && (boil || g === 0)) chGrains[i].set(g);
    });
    if (portrait) {
      var pg = clamp(1 - p / 0.6, 0, 1);
      if (boil || pg === 0) portraitGrain.set(pg);
      portrait.style.setProperty('--ps', (0.88 + Math.min(1, p / chapters.length) * 0.12).toFixed(3));
    }
    if (fogBar) fogBar.style.setProperty('--fp', t.toFixed(3));
  }
  // keep the grain moving between scroll events
  setInterval(function () { if (fog && !reduce) { var r = fog.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) updateFog(); } }, 90);

  /* ---------- hero polish ---------- */
  // live local time in Alexandria
  var clock = document.getElementById('jmClock');
  function tickClock() {
    if (!clock) return;
    try {
      clock.textContent = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Cairo' }).format(new Date());
    } catch (e) { clock.textContent = new Date().toTimeString().slice(0, 8); }
  }
  tickClock(); setInterval(tickClock, 1000);

  // animated film grain over the hero (small canvas stretched, redrawn ~12fps)
  var gc = document.querySelector('.jhero-grain');
  if (gc && !reduce) {
    var gx = gc.getContext("2d"), GW = Math.min(900, Math.round(innerWidth / 1.6)), GH = Math.min(700, Math.round(innerHeight / 1.6));
    gc.width = GW; gc.height = GH;
    // pre-render a few noise tiles once, then just tile one at a random offset each tick
    var tiles = [];
    for (var k = 0; k < 4; k++) {
      var tc = document.createElement('canvas'); tc.width = tc.height = 192;
      var tx = tc.getContext('2d'), ti = tx.createImageData(192, 192), td = ti.data;
      for (var i = 0; i < td.length; i += 4) { var v = (Math.random() * 255) | 0; td[i] = td[i + 1] = td[i + 2] = v; td[i + 3] = 255; }
      tx.putImageData(ti, 0, 0);
      tiles.push(gx.createPattern(tc, 'repeat'));
    }
    var heroOn = !document.hidden, fi = 0;
    document.addEventListener('visibilitychange', function () { heroOn = !document.hidden; });
    setInterval(function () {
      if (!heroOn) return;
      fi = (fi + 1) % tiles.length;
      var ox = (Math.random() * 192) | 0, oy = (Math.random() * 192) | 0;
      gx.setTransform(1, 0, 0, 1, -ox, -oy);
      gx.fillStyle = tiles[fi];
      gx.fillRect(ox, oy, GW, GH);
    }, 85);
  }

  // wordmark letters break into grain on hover; the star spins with scroll
  if (word && !reduce && matchMedia('(hover: hover)').matches) {
    word.addEventListener('pointerover', function (e) {
      var ch = e.target.closest && e.target.closest('.ch, .jw-star');
      if (!ch || ch._g === undefined && !(ch._g = new Grain(ch, { scatter: 22, freq: 0.7 }))) return;
      ch._g.tween(0, 0.7, 220, function () { ch._g.tween(0.7, 0, 520); });
      if (ch.classList.contains('ch')) { ch.style.translate = '0 -6%'; setTimeout(function () { ch.style.translate = ''; }, 380); }
    });
  }
  var star = document.querySelector('.jw-star');
  function updateStar() { if (star && !reduce) star.style.setProperty('--spin', (scrollY * 0.25).toFixed(1) + 'deg'); }

  // magnetic buttons in the hero
  if (!reduce && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.querySelectorAll('.jhero .btn, .jm-scroll').forEach(function (b) {
      b.classList.add('is-magnet');
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        var x = (e.clientX - r.left - r.width / 2) * 0.25, y = (e.clientY - r.top - r.height / 2) * 0.35;
        b.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      });
      b.addEventListener('pointerleave', function () { b.style.transform = ''; });
    });
  }

  /* ---------- frame loop ---------- */
  var ticking = false;
  function frame() {
    ticking = false;
    updateHero(); updateWords(); updateReel(); updateDark(); updateFog(); updateStar();
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  addEventListener('scroll', req, { passive: true });
  addEventListener('resize', function () { measureHero(); req(); });
  addEventListener('load', function () { measureHero(); req(); });
  measureHero(); frame();
  if (hv) hv.querySelector('video') && play(hv.querySelector('video'));

  // pause the hero video and grain when they are off screen (saves CPU/GPU while reading below)
  if ('IntersectionObserver' in window) {
    var hvv = hv && hv.querySelector('video');
    if (hvv) new IntersectionObserver(function (en) {
      if (en[0].isIntersecting) play(hvv); else hvv.pause();
    }).observe(hv);
  }

  /* ---------- projects: phones carousel (swipe / drag / arrows) ---------- */
  var phWrap = document.getElementById('phones'), phTrack = document.getElementById('phonesTrack');
  if (phWrap && phTrack) {
    var phCards = Array.prototype.slice.call(phTrack.querySelectorAll('.phone-card'));
    var phNow = document.getElementById('phonesNow'), phBar = document.getElementById('phonesBar');
    var phBtns = phWrap.querySelectorAll('.phones-btn');
    var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
    var step = function () { return phCards.length > 1 ? phCards[1].offsetLeft - phCards[0].offsetLeft : phTrack.clientWidth; };
    var phUpdate = function () {
      var max = phTrack.scrollWidth - phTrack.clientWidth, x = phTrack.scrollLeft;
      var first = Math.max(0, Math.min(phCards.length - 3, Math.round(x / step())));
      if (phNow) phNow.innerHTML = pad2(first + 1) + '&ndash;' + pad2(first + 3);
      if (phBar) {
        var w = phTrack.clientWidth / phTrack.scrollWidth;
        phBar.style.width = (w * 100) + '%';
        phBar.style.translate = (max > 0 ? (x / max) * (1 / w - 1) * 100 : 0) + '% 0';
      }
      phBtns[0].disabled = x < 4; phBtns[1].disabled = x > max - 4;
    };
    phTrack.addEventListener('scroll', phUpdate, { passive: true });
    addEventListener('resize', phUpdate);
    Array.prototype.forEach.call(phBtns, function (b) {
      b.addEventListener('click', function () { phTrack.scrollBy({ left: step() * 3 * (+b.dataset.dir), behavior: 'smooth' }); });
    });
    phTrack.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); phTrack.scrollBy({ left: step() * (e.key === 'ArrowRight' ? 1 : -1), behavior: 'smooth' }); }
    });
    // mouse drag (touch swipes natively)
    var dragX = null, dragS = 0, moved = 0;
    phTrack.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      dragX = e.clientX; dragS = phTrack.scrollLeft; moved = 0;
    });
    addEventListener('pointermove', function (e) {
      if (dragX === null) return;
      var dx = e.clientX - dragX; moved = Math.max(moved, Math.abs(dx));
      if (moved > 6) { phTrack.classList.add('is-drag'); phTrack.scrollLeft = dragS - dx; }
    });
    addEventListener('pointerup', function () {
      if (dragX === null) return;
      dragX = null;
      if (phTrack.classList.contains('is-drag')) {
        var s = step(), target = Math.round(phTrack.scrollLeft / s) * s;
        phTrack.classList.remove('is-drag');
        phTrack.scrollTo({ left: target, behavior: 'smooth' });
      }
    });
    phTrack.addEventListener('click', function (e) { if (moved > 6) { e.preventDefault(); moved = 0; } }, true);
    phTrack.addEventListener('dragstart', function (e) { e.preventDefault(); });
    // only the phones on screen play their video
    if ('IntersectionObserver' in window) {
      var vio = new IntersectionObserver(function (ens) {
        ens.forEach(function (en) {
          var v = en.target.querySelector('video');
          if (en.isIntersecting && en.intersectionRatio > 0.5) {
            if (!v.getAttribute('src')) { v.src = v.dataset.src; v.preload = 'auto'; }
            var p = v.play(); if (p && p.catch) p.catch(function () {});
          } else if (!v.paused) v.pause();
        });
      }, { threshold: [0, 0.5, 1] });
      phCards.forEach(function (c) { vio.observe(c); });
      new IntersectionObserver(function (ens, o) {
        if (ens[0].isIntersecting) { phWrap.classList.add('in'); o.disconnect(); }
      }, { threshold: 0.15 }).observe(phWrap);
    } else {
      phWrap.classList.add('in');
      phCards.forEach(function (c) { var v = c.querySelector('video'); v.src = v.dataset.src; });
    }
    phUpdate();
  }

  /* ---------- offer banner: hides after scrolling, can be closed ---------- */
  var promo = document.getElementById('promo');
  if (promo) {
    var proot = document.documentElement;
    var px = promo.querySelector('.promo-x');
    px.addEventListener('click', function () {
      proot.classList.add('promo-up');
      try { sessionStorage.setItem('promoX', '1'); } catch (e) {}
      setTimeout(function () { proot.classList.remove('has-promo', 'promo-up'); proot.classList.add('promo-closed'); }, 600);
    });
    var pUp = function () { if (proot.classList.contains('has-promo')) proot.classList.toggle('promo-up', scrollY > 120); };
    addEventListener('scroll', pUp, { passive: true }); pUp();
  }
})();
