/* Sea Palace, Penzance. Small, dependency free interactions. */
(function () {
  'use strict';

  var doc = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var lerp = function (a, b, t) { return a + (b - a) * t; };

  /* Smooth scroll (Lenis) -------------------------------------------------- */
  // Skipped for people who ask for reduced motion, and if the CDN fails to load.
  var lenis = null;
  if (window.Lenis && !reduceMotion) {
    lenis = new window.Lenis({
      autoRaf: true,
      anchors: true // in page links (#menus, #visit...) glide instead of jumping
    });
  }

  /* Intro ------------------------------------------------------------------ */
  var start = function () { requestAnimationFrame(function () { doc.classList.add('is-loaded'); }); };
  var heroImg = document.querySelector('.hero-fore img');
  if (heroImg && !heroImg.complete) {
    heroImg.addEventListener('load', start, { once: true });
    setTimeout(start, 1600);
  } else {
    start();
  }

  /* Year ------------------------------------------------------------------- */
  document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* Header: turns solid once past the hero, always stays visible ---------- */
  var header = document.querySelector('[data-header]');
  var hero = document.querySelector('[data-hero]');

  /* Mobile nav ------------------------------------------------------------- */
  var toggle = document.querySelector('[data-nav-toggle]');
  // The header's frosted blur stays off until the menu has finished sliding shut,
  // otherwise the blur would trap the closing menu inside the header bar
  var closingTimer;
  var setOpen = function (open) {
    clearTimeout(closingTimer);
    doc.classList.toggle('nav-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      doc.classList.remove('nav-closing');
      if (lenis) lenis.stop();
    } else {
      doc.classList.add('nav-closing');
      closingTimer = setTimeout(function () { doc.classList.remove('nav-closing'); }, 850);
      if (lenis) lenis.start();
    }
  };
  var closeNav = function () { if (doc.classList.contains('nav-open')) setOpen(false); };
  if (toggle) {
    toggle.addEventListener('click', function () {
      setOpen(!doc.classList.contains('nav-open'));
    });
    document.querySelectorAll('#main-nav a').forEach(function (a) { a.addEventListener('click', closeNav); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeNav(); });
  }

  /* Live opening status pill + today's row --------------------------------- */
  // Hours in minutes from midnight, by JS day (0 = Sunday). null = closed.
  var HOURS = { 0: [990, 1320], 1: [990, 1320], 2: null, 3: [990, 1320], 4: [990, 1320], 5: [990, 1320], 6: [990, 1350] };
  var londonNow = function () {
    try {
      var parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
      var get = function (t) { return parts.find(function (p) { return p.type === t; }).value; };
      var dayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      return { day: dayMap[get('weekday')], mins: (parseInt(get('hour'), 10) % 24) * 60 + parseInt(get('minute'), 10) };
    } catch (e) {
      var d = new Date();
      return { day: d.getDay(), mins: d.getHours() * 60 + d.getMinutes() };
    }
  };
  var fmt = function (m) {
    var h = Math.floor(m / 60), mm = m % 60, suffix = h >= 12 ? 'pm' : 'am';
    h = h % 12 || 12;
    return h + (mm ? ':' + String(mm).padStart(2, '0') : '') + suffix;
  };
  var now = londonNow();

  /* Festive opening days (temporary). Keyed by London date, YYYY-MM-DD.
     Hours are the usual ones unless a date is marked closed. */
  var FESTIVE = {
    '2026-12-22': [990, 1320], '2026-12-29': [990, 1320], // extra Tuesdays
    '2026-12-25': null, '2026-12-26': null                // Christmas Day, Boxing Day
  };
  var festiveSection = document.querySelector('[data-show-until]');
  var londonDate = (function () {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date()); }
    catch (e) { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  })();
  if (festiveSection) {
    if (londonDate >= festiveSection.dataset.showUntil) {
      doc.classList.add('festive-over');
    } else {
      festiveSection.querySelectorAll('[data-date]').forEach(function (row) {
        if (row.dataset.date < londonDate) row.classList.add('is-past');
        if (row.dataset.date === londonDate) row.classList.add('is-today');
      });
    }
  }
  var hoursFor = function (dateStr, day) {
    return Object.prototype.hasOwnProperty.call(FESTIVE, dateStr) ? FESTIVE[dateStr] : HOURS[day];
  };
  var addDays = function (dateStr, n) {
    var d = new Date(dateStr + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  var todayRow = document.querySelector('[data-hours] [data-day="' + now.day + '"]');
  if (todayRow) todayRow.classList.add('is-today');

  var status = document.createElement('p');
  status.className = 'status';
  var today = hoursFor(londonDate, now.day);
  // Reads as "Open 4.30pm – 10pm today", or the next open day once today is done
  var dot = function (m) { return fmt(m).replace(':', '.'); };
  var range = function (h) { return 'Open ' + dot(h[0]) + ' \u2013 ' + dot(h[1]) + ' '; };
  var statusText;
  if (today && now.mins < today[1]) {
    if (now.mins >= today[0]) status.classList.add('is-open');
    statusText = range(today) + 'today';
  } else {
    var names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var offset = 1, nextHours;
    while (offset < 14) {
      nextHours = hoursFor(addDays(londonDate, offset), (now.day + offset) % 7);
      if (nextHours) break;
      offset++;
    }
    statusText = range(nextHours) + (offset === 1 ? 'tomorrow' : names[(now.day + offset) % 7]);
  }
  status.innerHTML = '<span class="status-dot" aria-hidden="true"></span>' + statusText;
  var heroFootRight = document.querySelector('.hero-foot-item--right');
  if (heroFootRight) heroFootRight.prepend(status);
  var stripStatus = document.querySelector('[data-strip-status]');
  if (stripStatus) {
    var stripPill = status.cloneNode(true);
    stripStatus.parentNode.insertBefore(stripPill, stripStatus);
  }
  // Scroll cue points at whichever section follows the hero
  var cue = document.querySelector('[data-scroll-cue]');
  if (cue && doc.classList.contains('festive-over')) cue.setAttribute('href', '#menus');

  /* Snowfall in the hero, December only (London time) --------------------- */
  // data-strength (1 to 10) sets how many flakes fall. Kept low so it stays a quiet backdrop.
  var snow = document.querySelector('[data-snowflake-container]');
  if (snow) {
    if (londonDate.slice(5, 7) !== '12' || reduceMotion) {
      snow.remove();
    } else {
      var strength = Math.max(1, Math.min(10, parseInt(snow.dataset.strength, 10) || 4));
      var flakeCount = Math.round(strength * (window.innerWidth < 600 ? 3 : 6));
      var rand = function (a, b) { return a + Math.random() * (b - a); };
      var frag = document.createDocumentFragment();
      for (var f = 0; f < flakeCount; f++) {
        var depth = Math.random();                // 0 = far away, 1 = close
        var flake = document.createElement('div');
        flake.className = 'snowflake-el';
        var dur = rand(26, 14) - depth * 6;       // closer flakes fall a little faster
        flake.style.cssText = [
          '--x:' + rand(0, 100).toFixed(2) + '%',
          '--size:' + (6 + depth * 10).toFixed(1) + 'px',
          '--op:' + (0.25 + depth * 0.45).toFixed(2),
          '--blur:' + (depth < 0.35 ? 1.2 : depth > 0.85 ? 0.6 : 0).toFixed(1) + 'px',
          '--dur:' + dur.toFixed(1) + 's',
          '--delay:-' + rand(0, dur).toFixed(1) + 's', // start mid fall so the sky is never empty
          '--drift:' + rand(-60, 60).toFixed(0) + 'px',
          '--spin:' + rand(-180, 180).toFixed(0) + 'deg',
          '--sway:' + rand(3, 6).toFixed(1) + 's'
        ].join(';');
        frag.appendChild(flake);
      }
      snow.appendChild(frag);
      var setFall = function () { snow.style.setProperty('--fall', (snow.offsetHeight + 80) + 'px'); };
      setFall();
      window.addEventListener('resize', setFall);
      // Pause when the hero is off screen
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (e) { snow.classList.toggle('snow-paused', !e[0].isIntersecting); }).observe(snow);
      }
    }
  }

  /* Statement: split into words, light up as it scrolls through ------------ */
  var statement = document.querySelector('[data-split]');
  var words = [];
  if (statement) {
    var text = statement.textContent.trim().replace(/\s+/g, ' ');
    statement.setAttribute('aria-label', text);
    statement.innerHTML = text.split(' ').map(function (w) {
      return '<span class="w" aria-hidden="true">' + w + '</span>';
    }).join(' ');
    words = Array.prototype.slice.call(statement.querySelectorAll('.w'));
  }

  /* Reveal on scroll ------------------------------------------------------- */
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.05 });
    reveals.forEach(function (el, i) {
      // Stagger siblings that sit in the same row
      var idx = Array.prototype.indexOf.call(el.parentNode.children, el);
      el.style.transitionDelay = (idx % 4) * 90 + 'ms';
      io.observe(el);
    });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* Scroll driven parallax (hero layers, framed images, interior hero) ----- */
  var heroLayers = Array.prototype.slice.call(document.querySelectorAll('.hero-layer'));
  var innerParallax = Array.prototype.slice.call(document.querySelectorAll('[data-inner-parallax]'));
  var mouse = { x: 0, y: 0, cx: 0, cy: 0 };

  if (finePointer && !reduceMotion && hero) {
    hero.addEventListener('pointermove', function (e) {
      mouse.x = (e.clientX / window.innerWidth) - 0.5;
      mouse.y = (e.clientY / window.innerHeight) - 0.5;
    });
    hero.addEventListener('pointerleave', function () { mouse.x = 0; mouse.y = 0; });
  }

  var vh = window.innerHeight;
  window.addEventListener('resize', function () { vh = window.innerHeight; });

  var tick = function () {
    var y = window.scrollY;

    // Header state
    if (header) {
      var heroH = hero ? hero.offsetHeight : 0;
      header.classList.toggle('is-solid', y > heroH - 90);
    }

    if (!reduceMotion) {
      // Hero: each layer drifts at its own speed, plus a gentle mouse sway
      mouse.cx = lerp(mouse.cx, mouse.x, 0.06);
      mouse.cy = lerp(mouse.cy, mouse.y, 0.06);
      var heroH2 = hero ? hero.offsetHeight : vh;
      if (y < Math.max(vh, heroH2) * 1.2) {
        heroLayers.forEach(function (layer) {
          var speed = parseFloat(layer.dataset.speed || 0);
          var m = parseFloat(layer.dataset.mouse || 0);
          var tx = -mouse.cx * m;
          var ty = y * speed - mouse.cy * m * 0.5;
          layer.style.transform = 'translate3d(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px,0)';
          // Back layers dim a little as the hero scrolls away
          var darken = parseFloat(layer.dataset.darken || 0);
          if (darken) layer.style.filter = 'brightness(' + (1 - darken * Math.min(1, y / heroH2)).toFixed(3) + ')';
        });
        var title = document.querySelector('.hero-title-wrap');
        if (title) title.style.opacity = Math.max(0, 1 - y / (vh * 0.55)).toFixed(3);
      }

      // Images that slowly slide inside their frame
      innerParallax.forEach(function (frame) {
        var r = frame.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        var p = (r.top + r.height / 2 - vh / 2) / (vh + r.height); // -0.5 .. 0.5
        var img = frame.querySelector('img');
        var amt = frame.classList.contains('interior-hero') ? 18 : 8;
        img.style.translate = '0 ' + (p * amt).toFixed(2) + '%';
      });

      // Statement words light up as the paragraph passes the middle of the screen
      if (words.length) {
        var sr = statement.getBoundingClientRect();
        // Starts as soon as the paragraph enters the screen, fully lit by the time its top is about a quarter of the way down
        var progress = (vh - sr.top) / (vh * 0.55 + sr.height * 0.5);
        var lit = Math.round(Math.min(1, Math.max(0, progress)) * words.length);
        for (var i = 0; i < words.length; i++) words[i].classList.toggle('is-on', i < lit);
      }
    }

    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  /* Menu list: floating preview image follows the cursor ------------------- */
  var list = document.querySelector('[data-menu-list]');
  var preview = document.querySelector('[data-menu-preview]');
  if (list && preview && finePointer && !reduceMotion) {
    var pImg = preview.querySelector('img');
    var pos = { x: 0, y: 0, cx: 0, cy: 0 };
    var follow = function () {
      pos.cx = lerp(pos.cx, pos.x, 0.14);
      pos.cy = lerp(pos.cy, pos.y, 0.14);
      var tilt = (pos.x - pos.cx) * 0.04;
      preview.style.left = pos.cx + 'px';
      preview.style.top = pos.cy + 'px';
      preview.style.rotate = Math.max(-8, Math.min(8, tilt)).toFixed(2) + 'deg';
      requestAnimationFrame(follow);
    };
    requestAnimationFrame(follow);
    // Track the pointer from anywhere, so a row that scrolls under a still mouse
    // shows its preview in the right place instead of the top corner.
    var lastPointer = null, current = null;
    var showFor = function (a, x, y) {
      if (pImg.getAttribute('src') !== a.dataset.preview) pImg.src = a.dataset.preview;
      pos.x = x + 140; pos.y = y;
      if (!preview.classList.contains('is-visible')) { pos.cx = pos.x; pos.cy = pos.y; }
      preview.classList.add('is-visible');
      current = a;
    };
    var hide = function () { preview.classList.remove('is-visible'); current = null; };
    var hitTest = function () {
      if (!lastPointer) return;
      var el = document.elementFromPoint(lastPointer.x, lastPointer.y);
      var a = el && el.closest('[data-menu-list] a');
      if (a) showFor(a, lastPointer.x, lastPointer.y);
      else if (current) hide();
    };
    window.addEventListener('pointermove', function (e) {
      lastPointer = { x: e.clientX, y: e.clientY };
      hitTest();
    }, { passive: true });
    window.addEventListener('scroll', hitTest, { passive: true });
    document.addEventListener('pointerleave', hide);
    // Preload the preview images
    list.querySelectorAll('a').forEach(function (a) { var i = new Image(); i.src = a.dataset.preview; });
  }

  /* Reviews: rotation with progress lines, swipe or drag to change -------- */
  var quotesEl = document.querySelector('[data-quotes]');
  var quotes = quotesEl ? Array.prototype.slice.call(quotesEl.querySelectorAll('.quote')) : [];
  var dots = document.querySelector('[data-quote-dots]');
  if (quotes.length && dots) {
    var qIndex = 0, timer;
    // The box hugs the active review, so the lines sit just under the name
    var fitHeight = function () {
      quotesEl.style.height = quotes[qIndex].offsetHeight + 'px';
    };
    var show = function (n, dir) {
      var next = (n + quotes.length) % quotes.length;
      quotesEl.style.setProperty('--dir', dir || 1);
      quotes.forEach(function (q, i) {
        q.classList.toggle('is-leaving', i === qIndex && i !== next);
        q.classList.toggle('is-active', i === next);
        q.setAttribute('aria-hidden', String(i !== next));
      });
      qIndex = next;
      fitHeight();
      Array.prototype.forEach.call(dots.children, function (d, i) {
        d.setAttribute('aria-selected', String(i === qIndex));
        d.tabIndex = i === qIndex ? 0 : -1;
      });
      clearTimeout(timer);
      if (!reduceMotion) timer = setTimeout(function () { show(qIndex + 1, 1); }, 7000);
    };
    quotes.forEach(function (q, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-label', 'Review ' + (i + 1));
      b.addEventListener('click', function () { if (i !== qIndex) show(i, i > qIndex ? 1 : -1); });
      dots.appendChild(b);
    });
    dots.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { show(qIndex + 1, 1); dots.children[qIndex].focus(); }
      if (e.key === 'ArrowLeft') { show(qIndex - 1, -1); dots.children[qIndex].focus(); }
    });

    // Swipe on touch, drag with a mouse
    var qStartX = null, qStartY = 0, qDx = 0, qDragging = false;
    var resetDrag = function () {
      var q = quotes[qIndex];
      q.style.transition = '';
      q.style.transform = '';
      q.style.opacity = '';
      quotesEl.classList.remove('is-dragging');
    };
    quotesEl.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      qStartX = e.clientX; qStartY = e.clientY; qDx = 0; qDragging = false;
    });
    window.addEventListener('pointermove', function (e) {
      if (qStartX === null) return;
      qDx = e.clientX - qStartX;
      if (!qDragging) {
        if (Math.abs(qDx) < 8) return;
        if (Math.abs(e.clientY - qStartY) > Math.abs(qDx)) { qStartX = null; return; }
        qDragging = true;
        clearTimeout(timer);
        quotesEl.classList.add('is-dragging');
      }
      var q = quotes[qIndex];
      q.style.transition = 'none';
      q.style.transform = 'translateX(' + qDx * 0.6 + 'px)';
      q.style.opacity = String(Math.max(0.2, 1 - Math.abs(qDx) / 500));
    });
    var endDrag = function () {
      if (qStartX === null) return;
      qStartX = null;
      if (!qDragging) return;
      qDragging = false;
      resetDrag();
      if (Math.abs(qDx) > 60) show(qIndex + (qDx < 0 ? 1 : -1), qDx < 0 ? 1 : -1);
      else show(qIndex, 1);
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    window.addEventListener('resize', fitHeight);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitHeight);
    show(0, 1);
  }

  /* Menu page: highlight the category in view and keep it visible in the bar */
  var cats = document.querySelector('[data-menu-cats]');
  if (cats) {
    var catLinks = Array.prototype.slice.call(cats.querySelectorAll('a'));
    var catSections = catLinks.map(function (a) { return document.querySelector(a.getAttribute('href')); });
    var activeCat = null;
    var setCat = function (i) {
      if (i === activeCat) return;
      activeCat = i;
      catLinks.forEach(function (a, j) { a.classList.toggle('is-active', j === i); });
      var link = catLinks[i], list = cats.querySelector('ul');
      if (link && list) list.scrollTo({ left: link.offsetLeft - list.clientWidth / 2 + link.offsetWidth / 2, behavior: 'smooth' });
    };
    var checkCat = function () {
      var line = (header ? header.offsetHeight : 0) + cats.offsetHeight + 40;
      var current = -1;
      catSections.forEach(function (sec, i) { if (sec && !sec.hidden && sec.getBoundingClientRect().top <= line) current = i; });
      setCat(current);
    };
    window.addEventListener('scroll', checkCat, { passive: true });
    checkCat();
  }

  /* Menu page: forgiving search that filters dishes as you type --------- */
  var searchInput = document.querySelector('[data-menu-search]');
  if (searchInput) {
    // Words people might use for the same thing. Each group is treated as one.
    var SYN = [
      ['prawn', 'prawns', 'shrimp', 'shrimps', 'king prawn'],
      ['chilli', 'chili', 'chillies', 'spicy', 'hot'],
      ['szechuan', 'sichuan', 'schezwan', 'szechwan'],
      ['gaunpow', 'kung po', 'kung pao', 'gong bao', 'kungpo', 'kungpao'],
      ['wanton', 'wonton', 'won ton', 'wan ton'],
      ['char siu', 'charsiu', 'bbq pork', 'barbecue pork', 'roast pork'],
      ['barbecued', 'bbq', 'barbecue'],
      ['foo yung', 'foo young', 'fu yung', 'omelette', 'omelet'],
      ['tofu', 'beancurd', 'bean curd'],
      ['vegetarian', 'veggie', 'vegan', 'meat free', 'plant based'],
      ['chow mein', 'noodles', 'noodle', 'lo mein'],
      ['vermicelli', 'rice noodles', 'noodles'],
      ['ho fun', 'rice noodles', 'noodles'],
      ['udon', 'noodles'],
      ['pak choi', 'bok choy', 'pak choy', 'bok choi'],
      ['beansprouts', 'bean sprouts', 'beansprout'],
      ['squid', 'calamari'],
      ['spare ribs', 'ribs', 'rib'],
      ['scallops', 'scallop'],
      ['mussels', 'mussel'],
      ['monkfish', 'fish', 'monk fish'],
      ['curry', 'curries', 'katsu'],
      ['satay', 'peanut', 'peanuts'],
      ['sweetcorn', 'corn'],
      ['seaweed', 'crispy seaweed'],
      ['hors d’oeuvres', 'hors doeuvres', 'starter', 'starters', 'platter', 'mixed starter'],
      ['appetisers', 'appetizers', 'starters', 'starter'],
      ['fillet steak', 'steak', 'sirloin'],
      ['beef', 'steak', 'cow'],
      ['chips', 'fries', 'french fries'],
      ['rice', 'fried rice'],
      ['soup', 'broth'],
      ['duck', 'peking duck', 'aromatic duck'],
      ['pancake rolls', 'spring rolls', 'egg rolls'],
      ['ravioli', 'dumplings', 'dumpling', 'gyoza', 'potsticker', 'potstickers'],
      ['lettuce wraps', 'lettuce wrap', 'lettuce cups'],
      ['prawn crackers', 'crackers', 'prawn cracker']
    ];
    var norm = function (t) {
      return t.toLowerCase().replace(/[’'`]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    };
    SYN = SYN.map(function (g) { return g.map(norm); });
    var lev = function (a, b) {
      if (Math.abs(a.length - b.length) > 2) return 3;
      var prev = [], cur, i, j;
      for (j = 0; j <= b.length; j++) prev[j] = j;
      for (i = 1; i <= a.length; i++) {
        cur = [i];
        for (j = 1; j <= b.length; j++) {
          cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        }
        prev = cur;
      }
      return prev[b.length];
    };
    // A query word matches a dish word if it starts it, or is a close misspelling of it
    var wordHit = function (q, words) {
      var allow = q.length >= 8 ? 2 : q.length >= 5 ? 1 : 0;
      for (var i = 0; i < words.length; i++) {
        var w = words[i];
        if (w.indexOf(q) === 0) return true;
        if (allow && lev(q, w) <= allow) return true;
        if (allow && w.length > q.length && lev(q, w.slice(0, q.length)) <= (q.length >= 6 ? 1 : 0)) return true;
      }
      return false;
    };
    var phraseHit = function (phrase, text, words) {
      // Phrases must appear as typed, single words may be prefixes or near misses
      if (phrase.indexOf(' ') !== -1) return (' ' + text + ' ').indexOf(' ' + phrase) !== -1;
      return wordHit(phrase, words);
    };
    // Expand the query into groups of alternatives, one group per idea typed
    var expand = function (q) {
      var text = norm(q), groups = [], used = {};
      SYN.forEach(function (g) {
        g.forEach(function (term) {
          if (term.indexOf(' ') !== -1 && (' ' + text + ' ').indexOf(' ' + term + ' ') !== -1) {
            groups.push(g);
            term.split(' ').forEach(function (w) { used[w] = true; });
          }
        });
      });
      var STOP = { and: 1, with: 1, in: 1, the: 1, of: 1, a: 1, or: 1, on: 1, some: 1 };
      text.split(' ').forEach(function (w) {
        if (!w || used[w] || STOP[w]) return;
        var alts = [w];
        SYN.forEach(function (g) {
          g.forEach(function (term) {
            if (term.indexOf(' ') === -1 && (term === w || (w.length >= 5 && lev(w, term) <= 1))) alts = alts.concat(g);
          });
        });
        groups.push(alts);
      });
      return groups;
    };

    var items = Array.prototype.slice.call(document.querySelectorAll('.dish-row, .set-card')).map(function (el) {
      var sec = el.closest('section');
      var title = sec ? (sec.querySelector('.menu-sec-title, .display') || {}).textContent || '' : '';
      var parts = Array.prototype.map.call(el.querySelectorAll('.dish-code, .dish-name, .dish-desc, .dish-options li, .dish-tag, h3, .set-course li'), function (n) { return n.textContent; });
      var text = norm(parts.join(' ') + ' ' + title + ' ' + (sec ? sec.id.replace(/-/g, ' ') : ''));
      return { el: el, sec: sec, text: text, words: text.split(' ') };
    });
    var sections = Array.prototype.slice.call(document.querySelectorAll('.menu-sec, .set-meals'));
    var status = document.querySelector('[data-menu-search-status]');
    var empty = document.querySelector('[data-menu-empty]');
    var emptyQ = document.querySelector('[data-menu-empty-q]');
    var clearBtn = document.querySelector('[data-menu-search-clear]');
    var catA = cats ? Array.prototype.slice.call(cats.querySelectorAll('a')) : [];

    var run = function () {
      var q = searchInput.value.trim();
      clearBtn.hidden = !q;
      var groups = q ? expand(q) : [];
      var count = 0;
      items.forEach(function (it) {
        var ok = !groups.length || groups.every(function (alts) {
          return alts.some(function (a) { return phraseHit(a, it.text, it.words); });
        });
        it.el.hidden = !ok;
        if (ok) count++;
      });
      sections.forEach(function (sec) {
        sec.hidden = !!q && !sec.querySelector('.dish-row:not([hidden]), .set-card:not([hidden])');
        sec.querySelectorAll('.menu-sub').forEach(function (h) {
          var list = h.nextElementSibling;
          h.hidden = !!q && !(list && list.querySelector('.dish-row:not([hidden])'));
        });
        var note = sec.querySelector('.menu-note');
        if (note) note.hidden = !!q;
      });
      catA.forEach(function (a) {
        var target = document.querySelector(a.getAttribute('href'));
        a.classList.toggle('is-empty', !!(target && target.hidden));
      });
      empty.hidden = !q || count > 0;
      emptyQ.textContent = '“' + q + '”';
      status.textContent = q ? (count ? count + (count === 1 ? ' dish' : ' dishes') + ' found' : '') : '';
      // Keep the results in view just under the bar
      var head = document.querySelector('.menu-head');
      if (q && head) {
        var target = head.offsetTop + head.offsetHeight - 67;
        if (window.scrollY > target + 2) {
          if (lenis) lenis.scrollTo(target, { immediate: true }); else window.scrollTo(0, target);
        }
      }
      if (typeof checkCat === 'function') checkCat();
    };
    // Shorter prompt where the box is narrow
    var mqSmall = window.matchMedia('(max-width: 860px)');
    var setPlaceholder = function () { searchInput.placeholder = mqSmall.matches ? 'Search' : 'Search the menu'; };
    setPlaceholder();
    if (mqSmall.addEventListener) mqSmall.addEventListener('change', setPlaceholder);
    var debounce;
    searchInput.addEventListener('input', function () { clearTimeout(debounce); debounce = setTimeout(run, 120); });
    clearBtn.addEventListener('click', function () { searchInput.value = ''; run(); searchInput.focus(); });
    searchInput.addEventListener('keydown', function (e) { if (e.key === 'Escape') { searchInput.value = ''; run(); } });
  }

  /* Magnetic buttons ------------------------------------------------------- */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll('[data-magnetic]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var dx = e.clientX - (r.left + r.width / 2);
        var dy = e.clientY - (r.top + r.height / 2);
        el.style.transform = 'translate(' + dx * 0.25 + 'px,' + dy * 0.35 + 'px)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });
  }

  /* Custom cursor: a small ink dot that grows over links and images -------- */
  if (finePointer && !reduceMotion) {
    var cursor = document.createElement('div');
    cursor.className = 'cursor';
    cursor.innerHTML = '<span class="cursor-label"></span>';
    document.body.appendChild(cursor);
    var label = cursor.firstChild;
    var c = { x: -100, y: -100, cx: -100, cy: -100 };
    window.addEventListener('pointermove', function (e) {
      c.x = e.clientX; c.y = e.clientY;
      doc.classList.toggle('has-cursor', !(e.target.closest && e.target.closest('.map')));
    });
    document.addEventListener('pointerleave', function () { doc.classList.remove('has-cursor'); });
    var move = function () {
      c.cx = lerp(c.cx, c.x, 0.2);
      c.cy = lerp(c.cy, c.y, 0.2);
      cursor.style.transform = 'translate3d(' + c.cx + 'px,' + c.cy + 'px,0)';
      requestAnimationFrame(move);
    };
    requestAnimationFrame(move);

    // Hide our cursor over the Google Map, and whenever the pointer leaves into an iframe or off the page
    document.addEventListener('pointerout', function (e) {
      if (!e.relatedTarget || e.relatedTarget.tagName === 'IFRAME') doc.classList.remove('has-cursor');
    });
    window.addEventListener('blur', function () { doc.classList.remove('has-cursor'); });

    document.addEventListener('pointerover', function (e) {
      if (e.target.closest('.map')) { doc.classList.remove('has-cursor'); return; }
      var t = e.target.closest('a, button, [data-cursor]');
      cursor.classList.toggle('is-link', !!t);
      var text = t && t.dataset.cursor ? t.dataset.cursor : '';
      label.textContent = text;
      cursor.classList.toggle('has-label', !!text);
      cursor.classList.toggle('is-dark-zone', !!e.target.closest('.dishes, .interior, .visit, .site-footer, .hero'));
    });
  }

  /* Footer wordmark: letters rise as the pointer passes -------------------- */
  var word = document.querySelector('.footer-word');
  if (word) {
    word.innerHTML = word.textContent.split('').map(function (ch) {
      return ch === ' ' ? '<span class="l sp">&nbsp;</span>' : '<span class="l">' + ch + '</span>';
    }).join('');
  }
})();
