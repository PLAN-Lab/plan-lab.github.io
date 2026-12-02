/* Flux Learns to Write (UniFlux) — page script.
   Animations (each explains one idea, and only runs while visible):
   1. the title is written block by block, once;
   2. the overview answer is written block by block;
   3. Stage I: three ways of writing the same answer, side by side;
   4. Stage II: the write → prompt → redraw → check loop.
   Everything else is static or moves only when the reader drags or clicks. */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('js');
  function $(id) { return document.getElementById(id); }
  function all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function watch(node, cb, threshold) {
    if (!('IntersectionObserver' in window)) { cb(true); return; }
    new IntersectionObserver(function (es) { es.forEach(function (e) { cb(e.isIntersecting); }); }, { threshold: threshold || 0.3 }).observe(node);
  }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }

  /* 1 · title: each line is a block; its letters appear as coloured squares, then pop into place */
  (function () {
    var lines = all('.title .tl');
    var blocks = lines.map(function (line) {
      var text = line.textContent; line.textContent = '';
      return text.split('').map(function (c) {
        if (c === ' ') { line.appendChild(document.createTextNode(' ')); return null; }
        var s = el('span', 'ch' + (reduce ? '' : ' h'), c); line.appendChild(s); return s;
      }).filter(Boolean);
    });
    if (reduce) return;
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    (async function () {
      await wait(250);
      for (var i = 0; i < blocks.length; i++) {
        var chars = blocks[i];
        chars.forEach(function (c) { c.className = 'ch m'; });
        await wait(200);
        var rest = shuffle(chars.slice());
        for (var k = 0; k < 3; k++) {
          rest.splice(0, Math.ceil(rest.length / (3 - k))).forEach(function (c) { c.className = 'ch n'; });
          await wait(130);
        }
      }
    })();
  })();

  /* 2 · overview: the answer is written block by block */
  (function () {
    var w = $('writer'), replay = $('replay');
    if (!w || reduce) return;
    var words = w.textContent.trim().split(/\s+/), text = words.join(' '), timer = null, run = 0, played = false;
    w.setAttribute('aria-label', text);
    w.innerHTML = '<span class="ghost" aria-hidden="true"></span><span class="live" aria-hidden="true"></span>';
    w.firstChild.textContent = text;
    var live = w.lastChild, BLOCK = 8, STEPS = 3, MS = 120;
    function go() {
      var me = ++run, b = 0, nB = Math.ceil(words.length / BLOCK);
      clearTimeout(timer); live.textContent = ''; replay.hidden = true;
      function later(fn, ms) { timer = setTimeout(function () { if (me === run) fn(); }, ms); }
      function block() {
        if (b >= nB) { replay.hidden = false; return; }
        var spans = words.slice(b * BLOCK, (b + 1) * BLOCK).map(function (word, i) {
          if (b > 0 || i > 0) live.appendChild(document.createTextNode(' '));
          var s = el('span', 'w m cur', word); live.appendChild(s); return s;
        });
        var rest = shuffle(spans.slice()), s = 0;
        (function step() {
          rest.splice(0, Math.ceil(rest.length / (STEPS - s))).forEach(function (x) { x.className = 'w cur'; });
          if (++s < STEPS) later(step, MS);
          else later(function () { spans.forEach(function (x) { x.className = 'w'; }); b++; block(); }, MS);
        })();
      }
      later(block, 200);
    }
    replay.addEventListener('click', go);
    watch(w, function (v) { if (v && !played) { played = true; go(); } }, 0.6);
  })();

  /* 3 · Stage I: three ways to write the same answer */
  (function () {
    var box = $('lanes');
    var T = ['The', 'area', 'of', 'a', 'semicircle', 'is', '½πr²,', 'so', '9π/2', '≈', '14.14'];
    var PADS = 3, BLOCK = 4, MS = 460, HOLD = 2600;
    var lanes = {}; all('.lane', box).forEach(function (l) { lanes[l.getAttribute('data-mode')] = l.querySelector('.lane-t'); });
    var st, timer = null, visible = false;
    function chip(word, cls) { return el('i', 'tk ' + (cls || ''), word); }
    function settle(root) { all('.tk.new', root).forEach(function (c) { c.className = c.textContent === '·' ? 'tk pad' : 'tk'; }); }
    function reset() {
      st = { step: 0 };
      lanes.ar.innerHTML = ''; lanes.full.innerHTML = ''; lanes.block.innerHTML = '';
      st.full = T.concat(Array(PADS).fill('·')).map(function (t) { var c = chip(t, 'm'); lanes.full.appendChild(c); return c; });
      st.fullRest = shuffle(st.full.slice()); st.fullLeft = 5;
      st.b = 0; openBlock();
    }
    function openBlock() {
      var g = el('span', 'grp');
      st.cells = T.slice(st.b * BLOCK, (st.b + 1) * BLOCK).map(function (t) { var c = chip(t, 'm'); g.appendChild(c); return c; });
      st.rest = shuffle(st.cells.slice()); st.s = 0; st.g = g; lanes.block.appendChild(g);
    }
    function tick() {
      st.step++;
      settle(box);
      if (st.step <= T.length) lanes.ar.appendChild(chip(T[st.step - 1], 'new'));
      if (st.fullLeft > 0) {
        st.fullRest.splice(0, Math.ceil(st.fullRest.length / st.fullLeft)).forEach(function (c) { c.className = 'tk new'; });
        st.fullLeft--;
      }
      if (st.g) {
        st.rest.splice(0, Math.ceil(st.rest.length / (2 - st.s))).forEach(function (c) { c.className = 'tk new'; });
        if (++st.s >= 2) {
          st.g.classList.add('done'); st.b++;
          if (st.b * BLOCK < T.length) openBlock(); else st.g = null;
        }
      }
      var finished = st.step >= T.length && st.fullLeft === 0 && !st.g;
      timer = setTimeout(finished ? function () { settle(box); timer = setTimeout(restart, HOLD); } : tick, MS);
    }
    function restart() { if (!visible) { timer = null; return; } reset(); timer = setTimeout(tick, 600); }
    reset();
    if (reduce) { for (var i = 0; i < 20 && (st.step < T.length || st.fullLeft || st.g); i++) { clearTimeout(timer); tick(); } clearTimeout(timer); settle(box); return; }
    watch(box, function (v) { visible = v; if (v && !timer) restart(); }, 0.35);
  })();

  /* 4 · Stage II: the write → prompt → redraw → check loop */
  (function () {
    var cyc = $('cycle'), svg = $('cy-ring'), path = $('cy-path'), dot = $('cy-dot');
    var nodes = all('.cy-node[data-step]', cyc), center = cyc.querySelector('.cy-in');
    var geo = null, visible = false, raf = null, t0 = null, PERIOD = 9000, last = -1, mobileT = null;
    function measure() {
      var r = cyc.getBoundingClientRect();
      if (getComputedStyle(svg).display === 'none') { geo = null; return; }
      var c = center.getBoundingClientRect(), pts = nodes.map(function (n) { var b = n.getBoundingClientRect(); return { x: b.left + b.width / 2 - r.left, y: b.top + b.height / 2 - r.top }; });
      var cx = c.left + c.width / 2 - r.left, cy = c.top + c.height / 2 - r.top;
      geo = { cx: cx, cy: cy, rx: Math.max(40, (pts[1].x - pts[3].x) / 2), ry: Math.max(40, (pts[2].y - pts[0].y) / 2) };
      svg.setAttribute('viewBox', '0 0 ' + r.width + ' ' + r.height);
      path.setAttribute('d', 'M ' + (cx - geo.rx) + ' ' + cy + ' a ' + geo.rx + ' ' + geo.ry + ' 0 1 0 ' + (2 * geo.rx) + ' 0 a ' + geo.rx + ' ' + geo.ry + ' 0 1 0 ' + (-2 * geo.rx) + ' 0');
    }
    function light(i) { if (i === last) return; last = i; nodes.forEach(function (n, k) { n.classList.toggle('on', k === i); }); }
    function frame(t) {
      if (!visible || !geo) { raf = null; return; }
      if (t0 === null) t0 = t;
      var p = ((t - t0) % PERIOD) / PERIOD, a = (-90 + 360 * p) * Math.PI / 180;
      dot.setAttribute('cx', geo.cx + geo.rx * Math.cos(a)); dot.setAttribute('cy', geo.cy + geo.ry * Math.sin(a));
      light(Math.floor(p * 4) % 4);
      raf = requestAnimationFrame(frame);
    }
    function start() {
      measure();
      if (geo) { if (!raf) raf = requestAnimationFrame(frame); }
      else if (!mobileT) { var i = last; mobileT = setInterval(function () { if (visible) light(i = (i + 1) % 4); }, 1700); light(i = (i + 1) % 4); }
    }
    if (reduce) { nodes.forEach(function (n) { n.classList.add('on'); }); measure(); return; }
    watch(cyc, function (v) { visible = v; if (v) start(); }, 0.25);
    window.addEventListener('resize', function () { var had = !!geo; measure(); if (!geo && had) { cancelAnimationFrame(raf); raf = null; } if (visible) start(); });
  })();

  /* attention compare: drag or use arrow keys; a single gentle hint the first time it appears */
  (function () {
    var compare = $('compare'), range = $('cmp-range'), a = $('cmp-a'), b = $('cmp-b'), touched = false;
    var EX = [
      { a: 'assets/img/ex/camera-flux.webp', b: 'assets/img/ex/camera-uniflux.webp', ar: '480 / 320' },
      { a: 'assets/img/ex/triangle-flux.webp', b: 'assets/img/ex/triangle-uniflux.webp', ar: '503 / 340' }
    ];
    function set(v) { range.value = v; compare.style.setProperty('--pos', v + '%'); }
    range.addEventListener('input', function () { touched = true; set(range.value); });
    all('#ask button').forEach(function (btn, k, btns) {
      btn.addEventListener('click', function () {
        var e = EX[+btn.getAttribute('data-i')]; a.src = e.a; b.src = e.b; compare.style.aspectRatio = e.ar;
        btns.forEach(function (x) { x.setAttribute('aria-checked', x === btn ? 'true' : 'false'); });
      });
    });
    var hinted = false;
    watch(compare, function (v) {
      if (!v || hinted || reduce) return; hinted = true;
      var keys = [[0, 50], [650, 28], [1350, 72], [1900, 50]], t0 = null;
      setTimeout(function () {
        requestAnimationFrame(function f(t) {
          if (touched) return; if (t0 === null) t0 = t; var e = t - t0;
          for (var i = 1; i < keys.length; i++) {
            if (e <= keys[i][0]) { var p = (e - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]); p = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; set(Math.round(keys[i - 1][1] + (keys[i][1] - keys[i - 1][1]) * p)); requestAnimationFrame(f); return; }
          }
          set(50);
        });
      }, 400);
    }, 0.7);
  })();

  /* lightbox: images marked data-full (caption = alt text) and buttons with data-full-src */
  (function () {
    var lb = $('lightbox'), img = $('lb-img'), cap = $('lb-cap'), last = null;
    function open(src, text, from) { last = from; img.src = src; img.alt = text; cap.textContent = text; lb.hidden = false; document.body.style.overflow = 'hidden'; $('lb-close').focus(); }
    function close() { lb.hidden = true; img.removeAttribute('src'); document.body.style.overflow = ''; if (last) last.focus(); }
    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('img[data-full], [data-full-src]') : null;
      if (!t) return;
      if (t.hasAttribute('data-full-src')) open(t.getAttribute('data-full-src'), t.getAttribute('data-cap') || '', t);
      else open(t.currentSrc || t.src, t.alt, t);
    });
    all('img[data-full]').forEach(function (im) {
      im.tabIndex = 0;
      im.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); im.click(); } });
    });
    $('lb-close').addEventListener('click', close);
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target.tagName === 'FIGURE') close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !lb.hidden) close(); });
  })();

  /* copy BibTeX */
  $('copy').addEventListener('click', function () {
    var btn = this, txt = $('bib-text').textContent;
    function done() { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = 'Copy'; }, 1500); }
    function fallback() {
      var ta = el('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (err) { /* ignore */ }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done, fallback); else fallback();
  });
})();
