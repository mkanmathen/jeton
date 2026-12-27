/* Jeton oyun altyapısı: panel, skor, rekor, ses, müzik, klavye ve işaretçi.
   Bir oyun yalnızca Jeton.game({...}) çağırır; kullanım için README'ye bak. */
(function () {
  'use strict';

  var errors = [];
  window.__jetonErrors = errors;
  function fail(e) { if (errors.length < 20) errors.push(String((e && (e.stack || e.message)) || e)); if (window.console) console.error(e); }
  window.addEventListener('error', function (e) { if (errors.length < 20) errors.push(String(e.message || e)); });

  var Jeton = window.Jeton = {};
  Jeton.colors = {
    void: '#0b0a1f', wall: '#1a1750', line: '#2d2a6b', neon: '#4fd8ff', coin: '#ffb238', orange: '#ff6a3d',
    danger: '#ff3d7f', gold: '#ffe066', ink: '#f3f0ff', dim: '#a9a4d6', violet: '#8f6bff', green: '#5dfc9b'
  };


  // ---------- ticket wallet (kept in this browser only) ----------
  // { fis: tickets in hand, toplam: tickets ever won, oduller: [prize ids], takili: { renk, sapka, yoldas } }
  var WKEY = 'jeton-cuzdan';
  function readWallet() {
    var w = null;
    try { w = JSON.parse(localStorage.getItem(WKEY)); } catch (e) {}
    if (!w || typeof w !== 'object') w = {};
    w.fis = Math.max(0, Math.floor(+w.fis || 0)); w.toplam = Math.max(w.fis, Math.floor(+w.toplam || 0));
    if (!Array.isArray(w.oduller)) w.oduller = [];
    if (!w.takili || typeof w.takili !== 'object') w.takili = {};
    return w;
  }
  function writeWallet(w) { try { localStorage.setItem(WKEY, JSON.stringify(w)); return true; } catch (e) { return false; } }
  Jeton.wallet = {
    get: readWallet,
    add: function (n) { var w = readWallet(); n = Math.max(0, Math.floor(n)); w.fis += n; w.toplam += n; writeWallet(w); return w; },
    buy: function (id, price) {       // false when there are not enough tickets or it is already owned
      var w = readWallet(); if (w.oduller.indexOf(id) >= 0 || w.fis < price) return false;
      w.fis -= price; w.oduller.push(id); return writeWallet(w);
    },
    equip: function (slot, id) { var w = readWallet(); if (id) w.takili[slot] = id; else delete w.takili[slot]; writeWallet(w); return w; }
  };
  // Tickets for a finished round: one per `rate` points, at least one for any score, capped, plus a bonus for a new record.
  Jeton.tickets = function (score, rate, record) {
    if (!(score > 0)) return 0;
    return Math.min(100, Math.max(1, Math.floor(score / (rate > 0 ? rate : 10)))) + (record ? 5 : 0);
  };

  function el(tag, attrs, html) {
    var n = document.createElement(tag), k;
    for (k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (html != null) n.innerHTML = html;
    return n;
  }

  // music presets: chords are [bass note, four arpeggio notes] as MIDI numbers
  var MUSIC = [
    { chords: [[45, [57, 60, 64, 69]], [41, [57, 60, 65, 69]], [36, [55, 60, 64, 67]], [43, [55, 59, 62, 67]]], bass: [0, 3, 6, 8, 11, 14], kick: 4, arpEvery: 2 },
    { chords: [[38, [57, 62, 65, 69]], [34, [58, 62, 65, 70]], [41, [57, 60, 65, 69]], [36, [55, 60, 64, 67]]], bass: [0, 4, 8, 10, 12, 14], kick: 4, arpEvery: 2 },
    { chords: [[40, [59, 64, 67, 71]], [36, [60, 64, 67, 72]], [43, [59, 62, 67, 71]], [38, [57, 62, 66, 69]]], bass: [0, 2, 4, 6, 8, 10, 12, 14], kick: 4, arpEvery: 2 },
    { chords: [[45, [57, 60, 64, 69]], [45, [60, 64, 69, 72]], [38, [57, 62, 65, 69]], [40, [56, 59, 64, 68]]], bass: [0, 6, 8, 14], kick: 8, arpEvery: 1 },
    { chords: [[36, [60, 64, 67, 72]], [45, [57, 60, 64, 69]], [41, [57, 60, 65, 69]], [43, [59, 62, 67, 71]]], bass: [0, 8], kick: 0, arpEvery: 4 }
  ];
  var ARP_UP = [0, 1, 2, 3, 2, 1, 2, 3], ARP_DOWN = [3, 2, 1, 0, 1, 2, 3, 2];

  Jeton.game = function (cfg) {
    var C = Jeton.colors;
    var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    // ---------- page ----------
    var canvas = el('canvas', { id: 'scene', tabindex: '-1', 'aria-label': 'Oyun alanı' });
    var hud = el('div', { 'class': 'hud' });
    var main = el('div', { 'class': 'stat main' }, '<span class="label">Skor</span><span class="num" id="score">0</span>');
    var side = el('div', { 'class': 'side' });
    var statEls = {};
    (cfg.stats || []).forEach(function (s) {
      var d = el('div', { 'class': 'stat' }, '<span class="label"></span><span class="num">0</span>');
      d.firstChild.textContent = s.label; statEls[s.id] = d.lastChild; side.appendChild(d);
    });
    var bestBox = el('div', { 'class': 'stat' }, '<span class="label">Rekor</span><span class="num">0</span>');
    var muteBtn = el('button', { id: 'mute', type: 'button', 'aria-pressed': 'false' }, 'Ses açık');
    var pauseBtn = el('button', { id: 'pause', type: 'button', hidden: '' }, 'Duraklat');
    side.appendChild(bestBox); side.appendChild(muteBtn); side.appendChild(pauseBtn);
    hud.appendChild(main); hud.appendChild(side);
    var panel = el('section', { 'class': 'panel' });
    var ptitle = el('h1'), ptext = el('p'), pfis = el('p', { 'class': 'fis', hidden: '' }), pkeys = el('ul', { 'class': 'keys' });
    var go = el('button', { id: 'go', type: 'button' }, 'Başla');
    var back = el('a', { 'class': 'back', href: '../../' }, 'Salona dön');
    ptitle.textContent = cfg.title; ptext.textContent = cfg.description;
    (cfg.controls || []).concat(['<b>P</b> duraklatır, <b>M</b> müziği ve sesi açar ya da kapatır']).forEach(function (c) { pkeys.appendChild(el('li', null, c)); });
    [ptitle, ptext, pfis, pkeys, go, back].forEach(function (n) { panel.appendChild(n); });
    var flashEl = el('div', { id: 'flash' });
    [canvas, hud, panel, flashEl].forEach(function (n) { document.body.appendChild(n); });
    var scoreEl = main.lastChild, bestEl = bestBox.lastChild;

    // ---------- state ----------
    var rate = 10;       // points per ticket, from this game's meta.json
    try { fetch('meta.json').then(function (r) { return r.json(); }).then(function (m) { if (m && m.fis > 0) rate = m.fis; }).catch(function () {}); } catch (e) {}
    var bestKey = 'jeton-' + cfg.id + '-rekor', best = 0;
    try { best = parseInt(localStorage.getItem(bestKey), 10) || 0; } catch (e) {}
    bestEl.textContent = best;
    var is2d = cfg.mode !== '3d';
    var fits = [];
    var api = {
      canvas: canvas, ctx: null, width: 1, height: 1, dpr: 1,
      state: 'ready', score: 0, best: best, time: 0, intensity: 0,
      keys: {}, pointer: { x: 0, y: 0, down: false, type: 'mouse', active: false },
      pointers: {},      // every finger or button currently held: id -> { x, y }
      colors: C, reduceMotion: reduceMotion, _fits: fits,
      axisX: function () { var k = api.keys; return (k.ArrowRight || k.d ? 1 : 0) - (k.ArrowLeft || k.a ? 1 : 0); },
      axisY: function () { var k = api.keys; return (k.ArrowUp || k.w ? 1 : 0) - (k.ArrowDown || k.s ? 1 : 0); },
      setScore: function (n) { n = Math.max(0, Math.floor(n)); if (n !== api.score) { api.score = n; scoreEl.textContent = n; } },
      addScore: function (n) { api.setScore(api.score + n); },
      setStat: function (id, v) { if (statEls[id] && statEls[id].textContent !== String(v)) statEls[id].textContent = v; },
      rnd: function (a, b) { return a + Math.random() * (b - a); },
      clamp: function (v, a, b) { return v < a ? a : v > b ? b : v; },
      flash: function () { flashEl.classList.remove('on'); void flashEl.offsetWidth; flashEl.classList.add('on'); },
      gameOver: null, sfx: null
    };
    Jeton._api = api;

    // ---------- sound ----------
    var actx = null, master = null, noiseBuf = null, muted = false;
    try { muted = localStorage.getItem('jeton-ses') === 'kapali'; } catch (e) {}
    function audioOn() {
      if (!actx) {
        var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        try {
          actx = new AC();
          master = actx.createGain(); master.gain.value = 0.5; master.connect(actx.destination);
          noiseBuf = actx.createBuffer(1, Math.floor(actx.sampleRate * 0.6), actx.sampleRate);
          var ch = noiseBuf.getChannelData(0);
          for (var n = 0; n < ch.length; n++) ch[n] = Math.random() * 2 - 1;
        } catch (e) { actx = null; return; }
      }
      if (actx.state === 'suspended') { var pr = actx.resume(); if (pr && pr.catch) pr.catch(function () {}); }
    }
    function osc(dest, type, f0, f1, t, dur, vol) {
      var o = actx.createOscillator(), g = actx.createGain();
      f0 = Math.max(20, f0); f1 = Math.max(20, f1);
      o.type = type; o.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.03);
    }
    function hiss(dest, kind, f0, f1, t, dur, vol) {
      var src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
      src.buffer = noiseBuf; f.type = kind;
      f.frequency.setValueAtTime(Math.max(20, f0), t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      g.gain.setValueAtTime(Math.max(0.0002, vol), t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g); g.connect(dest); src.start(t); src.stop(t + dur + 0.03);
    }
    function tone(type, f0, f1, dur, vol, delay) { if (actx && !muted) { try { osc(master, type || 'sine', f0, f1 == null ? f0 : f1, actx.currentTime + (delay || 0), dur || 0.1, vol == null ? 0.3 : vol); } catch (e) {} } }
    function noise(kind, f0, f1, dur, vol) { if (actx && !muted) { try { hiss(master, kind || 'bandpass', f0, f1 == null ? f0 : f1, actx.currentTime, dur || 0.2, vol == null ? 0.3 : vol); } catch (e) {} } }
    api.sfx = {
      tone: tone, noise: noise,
      start: function () { tone('square', 330, 330, 0.08, 0.14); tone('square', 494, 494, 0.08, 0.14, 0.08); tone('square', 659, 659, 0.16, 0.14, 0.16); },
      pick: function () { tone('triangle', 880, 880, 0.09, 0.4); tone('triangle', 1320, 1320, 0.16, 0.4, 0.07); },
      pass: function () { noise('bandpass', 500, 2600, 0.22, 0.22); },
      crash: function () { noise('lowpass', 2000, 110, 0.6, 0.9); tone('sawtooth', 220, 42, 0.55, 0.45); },
      jump: function () { tone('square', 300, 620, 0.13, 0.16); },
      shoot: function () { tone('square', 900, 220, 0.09, 0.12); },
      hit: function () { noise('bandpass', 1400, 300, 0.12, 0.5); tone('triangle', 240, 120, 0.1, 0.3); },
      bounce: function () { tone('sine', 520, 340, 0.07, 0.3); },
      tick: function () { tone('square', 1200, 1200, 0.03, 0.1); },
      wrong: function () { tone('sawtooth', 180, 120, 0.25, 0.25); },
      win: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone('triangle', f, f, 0.18, 0.35, i * 0.1); }); },
      pause: function () { tone('sine', 520, 390, 0.13, 0.25); }
    };

    // ---------- music ----------
    var mcfg = cfg.music === false ? null : (cfg.music || {});
    var preset = mcfg ? MUSIC[(mcfg.preset || 0) % MUSIC.length] : null;
    var bpm = mcfg && mcfg.bpm ? mcfg.bpm : 112;
    var shift = 0; (function () { var h = 0; for (var i = 0; i < cfg.id.length; i++) h = (h * 31 + cfg.id.charCodeAt(i)) % 997; shift = h % 5 - 2; })();
    var musicBus = null, musicOn = false, stepNo = 0, nextStep = 0;
    function hz(m) { return 440 * Math.pow(2, (m + shift - 69) / 12); }
    function musicStart(fresh) {
      if (!actx || !preset) return;
      if (!musicBus) { musicBus = actx.createGain(); musicBus.gain.value = 0; musicBus.connect(master); }
      if (fresh) stepNo = 0;
      nextStep = actx.currentTime + (fresh ? 0.4 : 0.06); musicOn = true;
      musicBus.gain.cancelScheduledValues(actx.currentTime);
      musicBus.gain.setTargetAtTime(0.6, actx.currentTime, 0.03);
    }
    function musicStop() {
      musicOn = false;
      if (!actx || !musicBus) return;
      musicBus.gain.cancelScheduledValues(actx.currentTime);
      musicBus.gain.setTargetAtTime(0, actx.currentTime, 0.04);
    }
    function musicTick() {
      if (!musicOn || !actx) return;
      var now = actx.currentTime, stepLen = 60 / (bpm + 30 * api.clamp(api.intensity, 0, 1)) / 4;
      if (nextStep < now - 0.25) nextStep = now + 0.02;
      while (nextStep < now + 0.12) {
        if (!muted) {
          var st = stepNo % 16, bar = Math.floor(stepNo / 16), ch = preset.chords[bar % 4], t = nextStep;
          var arp = Math.floor(bar / 4) % 2 ? ARP_DOWN : ARP_UP;
          if (preset.kick && st % preset.kick === 0) osc(musicBus, 'sine', 130, 45, t, 0.16, 0.7);
          if (preset.kick && st % 4 === 2) hiss(musicBus, 'highpass', 7000, 7000, t, 0.05, 0.14);
          if (preset.bass.indexOf(st) >= 0) osc(musicBus, 'square', hz(ch[0]), hz(ch[0]), t, stepLen * 1.8, 0.09);
          if (st % preset.arpEvery === 0) { var f = hz(ch[1][arp[Math.floor(st / preset.arpEvery) % 8]] + 12); osc(musicBus, 'triangle', f, f, t, stepLen * 1.6 * preset.arpEvery / 2 + 0.05, 0.12); }
        }
        nextStep += stepLen; stepNo++;
      }
    }
    function showMute() { muteBtn.textContent = muted ? 'Ses kapalı' : 'Ses açık'; muteBtn.setAttribute('aria-pressed', String(muted)); }
    function toggleMute() {
      muted = !muted; showMute();
      try { localStorage.setItem('jeton-ses', muted ? 'kapali' : 'acik'); } catch (e) {}
      if (!muted) { audioOn(); api.sfx.pick(); }
    }
    showMute();

    // ---------- flow ----------
    function call(name, a, b) { if (typeof cfg[name] === 'function') { try { return cfg[name](a, b); } catch (e) { fail(e); } } }
    function showPanel(title, text, btn, over) {
      ptitle.textContent = title; ptext.textContent = text; go.textContent = btn;
      pkeys.hidden = true; pfis.hidden = true; panel.classList.toggle('over', !!over); panel.hidden = false;
      try { go.focus({ preventScroll: true }); } catch (e) {}
    }
    function start() {
      if (api.state === 'play' || broken) return;
      audioOn();
      var fresh = api.state !== 'pause';
      if (fresh) {
        api.time = 0; api.intensity = 0; api.score = 0; scoreEl.textContent = '0';
        api.keys = {}; api.pointer.down = false; api.pointers = {};
        api.state = 'play';
        call('reset', api); api.sfx.start();
      }
      api.state = 'play'; panel.hidden = true; pauseBtn.hidden = false;
      musicStart(fresh);
      try { canvas.focus({ preventScroll: true }); } catch (e) {}
    }
    function pause() {
      if (api.state !== 'play') return;
      api.state = 'pause'; pauseBtn.hidden = true; musicStop(); api.sfx.pause();
      showPanel('Duraklatıldı', 'Skor ' + api.score + '. Kaldığın yerden devam edebilirsin.', 'Devam et', false);
    }
    api.gameOver = function (o) {
      if (api.state !== 'play') return;
      o = o || {};
      api.state = 'over'; pauseBtn.hidden = true; musicStop();
      if (o.win) api.sfx.win(); else { api.sfx.crash(); if (o.flash !== false) api.flash(); }
      var record = api.score > best;
      if (record) { best = api.score; api.best = best; bestEl.textContent = best; try { localStorage.setItem(bestKey, String(best)); } catch (e) {} }
      showPanel(o.title || (o.win ? 'Tebrikler!' : 'Oyun bitti'), (record ? 'Yeni rekor: ' : 'Skor: ') + api.score + '.' + (o.text ? ' ' + o.text : ''), 'Tekrar oyna', !o.win);
      var won = Jeton.tickets(api.score, rate, record), purse = Jeton.wallet.add(won);
      api.tickets = won;
      pfis.textContent = won ? '+' + won + ' fiş kazandın' + (record ? ' (5 fiş rekor ödülü)' : '') + '. Cüzdanında ' + purse.fis + ' fiş var.' : 'Bu el fiş çıkmadı. Cüzdanında ' + purse.fis + ' fiş var.';
      pfis.hidden = false;
    };
    Jeton.start = start; Jeton.pause = pause;

    // ---------- input ----------
    go.addEventListener('click', start);
    pauseBtn.addEventListener('click', pause);
    muteBtn.addEventListener('click', toggleMute);
    function keyName(e) { return e.key === ' ' ? 'space' : (e.key.length === 1 ? e.key.toLowerCase() : e.key); }
    window.addEventListener('keydown', function (e) {
      var k = keyName(e);
      if (k === 'p' || k === 'Escape') { if (api.state === 'play') pause(); else if (api.state === 'pause') start(); return; }
      if (k === 'm') { toggleMute(); return; }
      if (api.state !== 'play') {
        if ((k === 'space' || k === 'Enter') && document.activeElement.tagName !== 'BUTTON') { e.preventDefault(); start(); }
        return;
      }
      if (k.indexOf('Arrow') === 0 || k === 'space') e.preventDefault();
      var was = api.keys[k]; api.keys[k] = true;
      if (!was && !e.repeat) call('onKey', k, api);
    });
    window.addEventListener('keyup', function (e) { api.keys[keyName(e)] = false; });
    window.addEventListener('blur', function () { api.keys = {}; api.pointers = {}; api.pointer.down = false; });
    document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); });
    function point(e) {
      var r = canvas.getBoundingClientRect(), p = api.pointer;
      p.x = e.clientX - r.left; p.y = e.clientY - r.top; p.type = e.pointerType || 'mouse'; p.active = true;
      if (api.pointers[e.pointerId]) { api.pointers[e.pointerId].x = p.x; api.pointers[e.pointerId].y = p.y; }
    }
    canvas.addEventListener('pointerdown', function (e) {
      point(e); if (api.state !== 'play') return;
      api.pointer.down = true; api.pointers[e.pointerId] = { x: api.pointer.x, y: api.pointer.y };
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      call('onPointerDown', api, e);
    });
    canvas.addEventListener('pointermove', function (e) { point(e); if (api.state === 'play') call('onPointerMove', api, e); });
    function up(e) {
      point(e); var was = !!api.pointers[e.pointerId] || api.pointer.down;
      delete api.pointers[e.pointerId];
      var left = 0, id; for (id in api.pointers) left++;
      api.pointer.down = left > 0;
      if (was && api.state === 'play') call('onPointerUp', api, e);
    }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    // ---------- size and loop ----------
    function resize() {
      api.width = Math.max(1, window.innerWidth); api.height = Math.max(1, window.innerHeight);
      api.dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (is2d) { canvas.width = Math.round(api.width * api.dpr); canvas.height = Math.round(api.height * api.dpr); }
      for (var i = 0; i < fits.length; i++) { try { fits[i](); } catch (e) { fail(e); } }
      call('resize', api);
    }
    var broken = false;
    resize();
    if (is2d) api.ctx = canvas.getContext('2d');
    try {
      if (typeof cfg.init === 'function') cfg.init(api);
      api.state = 'play'; call('reset', api); api.state = 'ready';   // a resting scene behind the start panel
    } catch (e) {
      fail(e); broken = true; go.hidden = true;
      ptext.textContent = cfg.mode === '3d' ? 'Bu tarayıcıda 3D grafik açılamadı. WebGL destekleyen bir tarayıcıyla dene.' : 'Oyun açılamadı. Sayfayı yenileyip tekrar dene.';
    }
    window.addEventListener('resize', resize);

    var last = performance.now();
    function frame(now) {
      var dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000)); last = now;
      if (!broken) {
        if (api.state === 'play') { api.time += dt; call('update', dt, api); }
        else if (api.state === 'ready') call('idle', dt, api);
        if (is2d && api.ctx) api.ctx.setTransform(api.dpr, 0, 0, api.dpr, 0, 0);
        call('draw', api);
        try { musicTick(); } catch (e) { fail(e); }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return api;
  };

  // Ready-made three.js scene on the game canvas: renderer, scene, camera, lights, fog, resizing.
  Jeton.three = function (api, o) {
    o = o || {};
    var T = window.THREE, C = Jeton.colors;
    if (!T) throw new Error('three.js yüklenemedi');
    var renderer = new T.WebGLRenderer({ canvas: api.canvas, antialias: true });
    renderer.setPixelRatio(api.dpr);
    var scene = new T.Scene();
    scene.background = new T.Color(o.background || C.void);
    if (o.fog !== false) scene.fog = new T.Fog(new T.Color(o.background || C.void).getHex(), o.fogNear || 25, o.fogFar || 135);
    var camera = new T.PerspectiveCamera(o.fov || 70, api.width / api.height, 0.1, o.far || 400);
    scene.add(new T.AmbientLight(0xffffff, 0.6));
    var sun = new T.DirectionalLight(0xffffff, 0.9); sun.position.set(2, 6, 8); scene.add(sun);
    function fit() { renderer.setSize(api.width, api.height, false); camera.aspect = api.width / api.height; camera.updateProjectionMatrix(); }
    api._fits.push(fit); fit();
    return { renderer: renderer, scene: scene, camera: camera, sun: sun, render: function () { renderer.render(scene, camera); } };
  };
})();
