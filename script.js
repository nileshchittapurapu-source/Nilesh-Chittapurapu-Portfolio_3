(function () {
  'use strict';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v) { return Math.max(0, Math.min(1, v)); };
  var play = function (v) { var p = v.play(); if (p) p.catch(function () {}); };
  var load = function (v, src) { if (!v.getAttribute('src')) { v.src = src; v.load(); } };
  function seek(v, t) {
    if (v.readyState >= 1) { if (!v.seeking) v.currentTime = t; return; }
    v.onloadedmetadata = function () { v.currentTime = t; };
  }

  /* ---------- draggable things, with a little tilt from speed ---------- */
  var top = 10;
  $$('[data-drag]').forEach(function (el) {
    var x = 0, y = 0, sx, sy, lx, on = false;
    el.addEventListener('pointerdown', function (e) {
      on = true; sx = e.clientX - x; sy = e.clientY - y; lx = e.clientX;
      el.setPointerCapture(e.pointerId); el.classList.add('held'); el.style.zIndex = ++top;
    });
    el.addEventListener('pointermove', function (e) {
      if (!on) return;
      x = e.clientX - sx; y = e.clientY - sy;
      el.style.setProperty('--dx', x + 'px'); el.style.setProperty('--dy', y + 'px');
      el.style.transform = 'rotate(' + Math.max(-12, Math.min(12, (e.clientX - lx) * 0.7)) + 'deg)';
      lx = e.clientX;
    });
    function drop() { on = false; el.classList.remove('held'); el.style.transform = ''; }
    el.addEventListener('pointerup', drop);
    el.addEventListener('pointercancel', drop);
  });

  /* ---------- film strip made from real frames ---------- */
  var film = $('#film'), names = ['cinematic', 'india', 'prime-ministers', 'reel'], cells = '';
  names.forEach(function (n) {
    [2, 4, 6].forEach(function (i) { cells += '<div class="cell" style="background-image:url(media/' + n + '-strip.jpg);background-position:' + (i / 7 * 100) + '% 0"></div>'; });
  });
  film.innerHTML = cells + cells + cells;

  /* ---------- projects: skim, frame picking, player ---------- */
  var spreads = $$('.spread'), player = $('#player'), pv = $('#pv'), current = 0;
  function show(i, at, dir) {
    current = (i + spreads.length) % spreads.length;
    while (spreads[current].hidden) current = (current + (dir || 1) + spreads.length) % spreads.length;
    var s = spreads[current];
    pv.src = 'media/' + s.dataset.name + '.mp4';
    $('#ptitle').textContent = s.dataset.title;
    if (!player.open) player.showModal();
    if (at) pv.onloadedmetadata = function () { pv.currentTime = at; pv.onloadedmetadata = null; };
    else pv.onloadedmetadata = null;
    play(pv);
  }
  spreads.forEach(function (s, i) {
    var name = s.dataset.name, dur = +s.dataset.dur, src = 'media/' + name + '.mp4';
    var screen = $('.screen', s), v = $('video', s), line = $('.skim', s), frames = $('.frames', s);
    for (var f = 0; f < 8; f++) (function (f) {
      var b = document.createElement('button'), t = dur * (f + 0.5) / 8;
      b.style.backgroundImage = 'url(media/' + name + '-strip.jpg)';
      b.style.backgroundPosition = (f / 7 * 100) + '% 0';
      b.setAttribute('aria-label', 'Play ' + s.dataset.title + ' from ' + Math.floor(t) + ' seconds');
      b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { load(v, src); v.pause(); seek(v, t); } });
      b.addEventListener('click', function () {
        $$('button', frames).forEach(function (o) { o.classList.toggle('mark', o === b); });
        show(i, t);
      });
      frames.appendChild(b);
    })(f);
    screen.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var r = screen.getBoundingClientRect(), k = clamp((e.clientX - r.left) / r.width);
      load(v, src); v.pause(); screen.classList.add('skimming');
      line.style.left = (k * 100) + '%';
      seek(v, k * (dur - 0.1));
    });
    screen.addEventListener('pointerleave', function () { screen.classList.remove('skimming'); });
    screen.addEventListener('click', function () { show(i); });
  });
  $('#close').onclick = function () { player.close(); };
  $('#prev').onclick = function () { show(current - 1, 0, -1); };
  $('#next').onclick = function () { show(current + 1); };
  player.addEventListener('click', function (e) { if (e.target === player) player.close(); });
  player.addEventListener('close', function () { pv.pause(); pv.removeAttribute('src'); pv.load(); });

  var infect = $('#infect'), eye = spreads[2];
  infect.addEventListener('input', function () {
    var v = $('video', eye); load(v, 'media/eye-vfx.mp4'); v.pause();
    seek(v, infect.value / 1000 * (+eye.dataset.dur - 0.1));
  });

  /* ---------- make the cut ---------- */
  var monitor = $('#monitor'), cams = $$('video', monitor), decks = $$('.deck'), segs = $('#segments'), needle = $('#needle');
  var roll = $('#roll'), replay = $('#replay'), verdict = $('#verdict'), clock = $('#clock');
  var LEN = 12, mode = 'idle', began = 0, cam = 0, log = [], step = 0;
  function ready() { cams.forEach(function (v) { load(v, v.dataset.src); }); }
  function pick(c) {
    cam = c;
    cams.forEach(function (v, i) { v.classList.toggle('on', i === c); });
    decks.forEach(function (d, i) { d.classList.toggle('on', i === c); });
  }
  function draw(now) {
    segs.textContent = '';
    log.forEach(function (c, i) {
      if (c.t > now) return;
      var end = Math.min(now, i + 1 < log.length ? log[i + 1].t : LEN);
      var s = document.createElement('span');
      if (c.cam) s.className = 'b';
      s.style.width = ((end - c.t) / LEN * 100) + '%';
      segs.appendChild(s);
    });
    needle.style.left = (now / LEN * 100) + '%';
    clock.textContent = now.toFixed(1).padStart(4, '0') + 's';
  }
  function start(kind) {
    ready(); mode = kind; step = 0; began = performance.now();
    cams.forEach(function (v) { seek(v, 0); play(v); });
    if (kind === 'record') { log = [{ t: 0, cam: cam }]; verdict.textContent = 'rolling! cut whenever it feels right'; }
    else { pick(log[0].cam); verdict.textContent = 'playing your edit…'; }
    roll.textContent = '■ Stop'; replay.disabled = true;
    requestAnimationFrame(tick);
  }
  function finish(now) {
    var was = mode; mode = 'idle';
    cams.forEach(function (v) { v.pause(); });
    roll.textContent = '● Start again'; replay.disabled = false;
    if (was !== 'record') { verdict.textContent = 'that’s your cut. nice one!'; return; }
    if (now < LEN) log.push({ t: now, cam: cam, stop: true });
    var n = log.filter(function (c) { return !c.stop; }).length - 1;
    var avg = (Math.min(now, LEN) / (n + 1)).toFixed(1);
    verdict.textContent = n === 0 ? 'one long take. bold choice!' : n + (n === 1 ? ' cut' : ' cuts') + ', about ' + avg + 's per shot';
  }
  var elapsed = 0;
  function tick() {
    if (mode === 'idle') return;
    elapsed = Math.min(LEN, (performance.now() - began) / 1000);
    if (mode === 'replay') while (step + 1 < log.length && log[step + 1].t <= elapsed) { step++; if (!log[step].stop) pick(log[step].cam); }
    draw(elapsed);
    var last = log[log.length - 1];
    if (elapsed >= LEN || (mode === 'replay' && last.stop && elapsed >= last.t)) return finish(elapsed);
    requestAnimationFrame(tick);
  }
  function choose(c) {
    ready();
    if (mode === 'replay') return;
    if (mode === 'record' && c !== cam) log.push({ t: elapsed, cam: c });
    pick(c);
  }
  decks.forEach(function (d, i) { d.addEventListener('click', function () { choose(i); }); });
  roll.addEventListener('click', function () { if (mode === 'idle') { elapsed = 0; start('record'); } else finish(elapsed); });
  replay.addEventListener('click', function () { elapsed = 0; start('replay'); });
  var suiteSeen = false;
  new IntersectionObserver(function (es) {
    suiteSeen = es[es.length - 1].isIntersecting;
    if (!suiteSeen && mode !== 'idle') finish(elapsed);
  }).observe(monitor);
  addEventListener('keydown', function (e) {
    if (!suiteSeen || player.open || e.target.tagName === 'TEXTAREA') return;
    if (e.key === '1') choose(0);
    if (e.key === '2') choose(1);
  });

  /* ---------- work filter ---------- */
  var filters = $$('.filters .chip');
  filters.forEach(function (b) {
    b.addEventListener('click', function () {
      filters.forEach(function (o) { o.setAttribute('aria-pressed', o === b); });
      var n = 0;
      spreads.forEach(function (s) {
        s.hidden = b.dataset.f !== 'all' && s.dataset.kind.indexOf(b.dataset.f) < 0;
        if (!s.hidden) { s.classList.toggle('flip', n++ % 2 === 1); s.classList.add('in'); }
      });
    });
  });
  /* a service link must work even if that project is filtered out */
  $$('.menu a[href^="#p-"]').forEach(function (a) { a.addEventListener('click', function () { filters[0].click(); }); });

  /* ---------- process steps, advancing until someone takes over ---------- */
  var steps = $$('#steps li'), shot = $('#shot'), stepAt = 0, hands = false, studioSeen = false;
  function goStep(i) {
    stepAt = i;
    steps.forEach(function (li, k) { li.classList.toggle('on', k === i); $('button', li).setAttribute('aria-pressed', k === i); });
    shot.style.opacity = 0;
    setTimeout(function () { shot.src = steps[i].dataset.img; $('#shotcap').textContent = steps[i].dataset.cap; shot.style.opacity = 1; }, calm ? 0 : 280);
  }
  steps.forEach(function (li, i) { $('button', li).addEventListener('click', function () { hands = true; goStep(i); }); });
  new IntersectionObserver(function (es) { studioSeen = es[es.length - 1].isIntersecting; }, { threshold: 0.3 }).observe($('.studio'));
  if (!calm) setInterval(function () { if (studioSeen && !hands) goStep((stepAt + 1) % steps.length); }, 3600);

  /* ---------- project brief writes the message ---------- */
  var msg = $('#msg'), written = '';
  function compose() {
    var got = {};
    $$('#brief fieldset').forEach(function (f) {
      got[f.dataset.group] = $$('[aria-pressed=true]', f).map(function (b) { return b.textContent; });
    });
    if (!got.need.length && !got.shape.length && !got.stage.length) return '';
    var t = 'Hi Nilesh,\nI need help with ' + (got.need.join(' and ') || 'a video') + '.';
    if (got.shape.length) t += '\nFormat: ' + got.shape[0] + '.';
    if (got.stage.length) t += '\nRight now ' + got.stage[0] + '.';
    return t;
  }
  $$('#brief .chip').forEach(function (b) {
    b.addEventListener('click', function () {
      var on = b.getAttribute('aria-pressed') !== 'true';
      var set = b.closest('fieldset');
      if (set.dataset.group !== 'need') $$('.chip', set).forEach(function (o) { o.setAttribute('aria-pressed', 'false'); });
      b.setAttribute('aria-pressed', on);
      var mine = msg.value !== written;
      if (mine) { $('#briefnote').textContent = 'you’ve typed your own words, so I left them alone'; return; }
      written = msg.value = compose();
      $('#briefnote').textContent = written ? 'added to your message below ↓' : 'your message writes itself below ↓';
    });
  });

  /* ---------- contact ---------- */
  var MAIL = 'nileshchittapurapu@gmail.com';
  $('#send').addEventListener('click', function () {
    location.href = 'mailto:' + MAIL + '?subject=' + encodeURIComponent('Editing work') + '&body=' + encodeURIComponent($('#msg').value);
  });
  $('#copy').addEventListener('click', function () {
    if (!navigator.clipboard) return say(MAIL);
    navigator.clipboard.writeText(MAIL).then(function () { say('copied! talk soon.'); }, function () { say(MAIL); });
  });

  /* ---------- the doodle editor ---------- */
  var buddy = $('#buddy'), bubble = $('#bubble'), timer;
  function say(text) {
    bubble.textContent = text; bubble.classList.add('on');
    $('#copy').textContent = text.indexOf('copied') === 0 ? 'Copied ✓' : $('#copy').textContent;
    clearTimeout(timer); timer = setTimeout(function () { bubble.classList.remove('on'); }, 3200);
  }
  var lines = { desk: 'hey! welcome in.', services: 'need something edited?', process: 'here’s how we’d work', work: 'skim a video with your mouse!', play: 'ooh, your turn to edit', about: 'that’s the story so far', contact: 'say hi, don’t be shy' };
  var here = '';
  var jokes = ['one more take?', 'did you save the project?', 'cut on the beat!', 'rendering… just kidding'], j = 0;
  $('button', buddy).addEventListener('click', function () { say(jokes[j++ % jokes.length]); });
  var pupils = $$('.pupil', buddy);
  addEventListener('pointermove', function (e) {
    var r = buddy.lastElementChild.getBoundingClientRect();
    var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1;
    var m = Math.min(1, d / 200) * 3.4;
    pupils.forEach(function (p) { p.style.setProperty('--ex', (dx / d * m) + 'px'); p.style.setProperty('--ey', (dy / d * m) + 'px'); });
  }, { passive: true });

  /* ---------- scroll: reveals, nav, film strip ---------- */
  var pending = $$('[data-in]'), nav = $('.nav'), links = $$('.nav nav a'), sections = $$('main > section');
  var filmX = 0, lastY = scrollY, boost = 0, prev = performance.now();
  function frame(now) {
    var dt = Math.min(50, now - prev); prev = now;
    var y = scrollY;
    boost += (Math.abs(y - lastY) - boost) * 0.08; lastY = y;
    for (var i = pending.length - 1; i >= 0; i--) {
      if (pending[i].getBoundingClientRect().top < innerHeight * 0.9) { pending[i].classList.add('in'); pending.splice(i, 1); }
    }
    nav.classList.toggle('stuck', y > 20);
    var id = sections[0].id;
    sections.forEach(function (s) { if (s.getBoundingClientRect().top < innerHeight * 0.5) id = s.id; });
    if (id !== here) {
      here = id;
      links.forEach(function (a) { a.classList.toggle('on', a.hash === '#' + id); });
      setTimeout(function () { say(lines[here]); }, calm || now > 3500 ? 0 : 3500);
    }
    if (!calm) {
      var width = film.scrollWidth / 3;
      filmX = (filmX + dt * (0.04 + boost * 0.008)) % width;
      film.style.transform = 'translateX(' + (-filmX) + 'px)';
    }
    requestAnimationFrame(frame);
  }
  if (calm) $$('.table video').forEach(function (v) { v.removeAttribute('autoplay'); v.pause(); });
  requestAnimationFrame(frame);
})();
