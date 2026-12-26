// La météo agit sur la page : cartes mouillées, chaleur qui fait fondre, neige qui s'accumule
(() => {
  const cv = document.createElement('canvas');
  cv.id = 'play'; cv.setAttribute('aria-hidden', 'true');
  const bar = document.createElement('div');
  bar.id = 'playbar'; bar.hidden = true;
  bar.innerHTML = '<p></p><button type="button" class="btn btn-light">Faire un bonhomme (3 boules)</button><meter min="0" max="1" aria-label="Force du vent"></meter><button type="button" class="btn btn-light">Masquer les effets</button>';
  document.body.append(cv, bar);
  const c = cv.getContext('2d'), label = bar.querySelector('p'), [build, toggle] = bar.querySelectorAll('button'), meter = bar.querySelector('meter');
  const fill = new Map(), drips = new Map();
  let falling = [];
  // Filtre SVG : l'air chaud déforme les cartes
  document.body.insertAdjacentHTML('beforeend', '<svg width="0" height="0" aria-hidden="true" style="position:absolute"><filter id="heatwave"><feTurbulence type="fractalNoise" baseFrequency="0.008 0.035" numOctaves="1"/><feDisplacementMap in="SourceGraphic" scale="0" xChannelSelector="R" yChannelSelector="G"/></filter></svg>');
  const noise = document.querySelector('#heatwave feTurbulence'), shift = document.querySelector('#heatwave feDisplacementMap');
  let off = false, gust = 0, clock = 0;
  const man = { x: null, y: 0, vx: 0, vy: 0, spin: 0, step: 0, flying: false, held: false };
  const root = document.documentElement.style;
  const rand = (a, b) => a + Math.random() * (b - a);
  const piles = new Map(); // élément -> hauteurs de neige par tranche de 8 px
  let wet = 0, heat = 0, balls = 0, hits = 0, drops = [], flying = [], splats = [], men = [];
  let mouse = { x: -999, y: -999 }, last = '';

  const surfaces = () => [...document.querySelectorAll('header, .hero, .card, .panel')]
    .map(el => [el, el.getBoundingClientRect()])
    .filter(([, r]) => r.width && r.bottom > 0 && r.top < innerHeight);

  const dot = (x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, 7); c.fill(); };

  function resize() { cv.width = innerWidth; cv.height = innerHeight; }
  addEventListener('resize', resize); resize();

  function rain(list) {
    wet = Math.min(1, wet + .0015);
    list.forEach(([, r]) => {
      // gouttes posées sur la carte, de plus en plus nombreuses
      if (Math.random() < .25) drops.push({ x: rand(r.left, r.right), y: rand(r.top, r.bottom) + scrollY, s: rand(1.5, 4), v: 0 });
    });
    drops = drops.slice(-Math.round(60 + wet * 340));
    drops.forEach(d => {
      if (d.s > 3.2) d.v = Math.min(3, d.v + .03); // les grosses gouttes coulent
      d.y += d.v;
      if (Math.hypot(d.x - mouse.x, d.y - scrollY - mouse.y) < 45) d.s = 0; // on essuie
      dot(d.x, d.y - scrollY, d.s, 'rgba(90,150,230,.45)');
      dot(d.x - d.s * .3, d.y - scrollY - d.s * .3, d.s * .3, '#fff');
    });
    drops = drops.filter(d => d.s && d.y - scrollY < innerHeight + 20);
  }

  // L'eau monte dans chaque carte jusqu'à la remplir
  function water(list) {
    const t = Date.now() / 1000;
    list.filter(([el]) => el.matches('.card, .panel')).forEach(([el, r], n) => {
      const level = Math.min(1, (fill.get(el) ?? 0) + (.8 + n % 3 * .2) / 1800); // environ 30 s
      fill.set(el, level);
      const top = r.bottom - r.height * level, wave = 4 * (1 - level * .7);
      const surface = x => top + Math.sin(x / 34 + t * 2.4 + n) * wave + Math.sin(x / 13 - t * 3.1) * wave * .4;
      c.save();
      c.beginPath(); c.rect(r.left + 2, r.top + 2, r.width - 4, r.height - 4); c.clip();
      const g = c.createLinearGradient(0, top, 0, r.bottom);
      g.addColorStop(0, 'rgba(90,170,235,.28)'); g.addColorStop(1, 'rgba(10,70,150,.46)');
      c.fillStyle = g; c.beginPath(); c.moveTo(r.left, r.bottom);
      for (let x = r.left; x <= r.right + 6; x += 6) c.lineTo(x, surface(x));
      c.lineTo(r.right, r.bottom); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.5; c.beginPath();
      for (let x = r.left; x <= r.right + 6; x += 6) c.lineTo(x, surface(x));
      c.stroke();
      for (let i = 0; i < 7; i++) { // bulles
        const y = r.bottom - (t * (18 + i * 5) + i * 47) % Math.max(1, r.bottom - top);
        dot(r.left + r.width * ((i * .137 + .08) % 1) + Math.sin(t * 2 + i) * 4, y, 1.5 + i % 3, 'rgba(255,255,255,.45)');
      }
      c.restore();
    });
  }

  // Coulures visqueuses : elles s'étirent, lâchent une goutte, puis recommencent
  function drip(d, x, y, color) {
    d.len += d.speed * heat * (1 - d.len / (d.max * 1.3));
    const w = d.w, end = y + d.len;
    c.fillStyle = color; c.beginPath();
    c.moveTo(x - w * 2, y - 1);
    c.bezierCurveTo(x - w * .3, y + 2, x - w * .4, end - w * 2, x - w, end);
    c.arc(x, end, w, Math.PI, 0, true);
    c.bezierCurveTo(x + w * .4, end - w * 2, x + w * .3, y + 2, x + w * 2, y - 1);
    c.fill();
    dot(x - w * .35, end - w * .2, w * .25, 'rgba(255,255,255,.8)');
    if (d.len > d.max) {
      falling.push({ x, y: end + scrollY, v: 1, r: w * .8, color });
      d.len = d.max * .3;
    }
  }

  function melt(list) {
    heat = Math.min(1, heat + .0015);
    list.forEach(([el, r]) => {
      if (!drips.has(el)) drips.set(el, Array.from({ length: 6 }, (_, i) => ({ at: (i + rand(.2, .8)) / 6, len: 0, max: rand(18, 55), w: rand(3, 6), speed: rand(.08, .3) })));
      const visual = el.querySelector('.visual');
      const paint = visual && getComputedStyle(visual).backgroundColor;
      const base = el.matches('.hero') ? '#0b3ea8' : '#fbfbf7';
      drips.get(el).forEach((d, i) => {
        const fromVisual = paint && i % 2;
        drip(d, r.left + r.width * d.at, fromVisual ? visual.getBoundingClientRect().bottom : r.bottom - 1, fromVisual ? paint : base);
      });
    });
    falling.forEach(p => { p.v += .25; p.y += p.v; dot(p.x, p.y - scrollY, p.r, p.color); });
    falling = falling.filter(p => p.y - scrollY < innerHeight);
    noise.setAttribute('baseFrequency', `0.008 ${(.035 + Math.sin(Date.now() / 600) * .008).toFixed(4)}`);
    shift.setAttribute('scale', (heat * 9).toFixed(1));
    const glow = c.createLinearGradient(0, innerHeight, 0, 0);
    glow.addColorStop(0, `rgba(255,110,20,${heat * .22})`); glow.addColorStop(1, 'rgba(255,190,60,0)');
    c.fillStyle = glow; c.fillRect(0, 0, innerWidth, innerHeight);
  }

  function snow(list) {
    list.forEach(([el, r]) => {
      const n = Math.ceil(r.width / 8);
      let p = piles.get(el);
      if (!p || p.length !== n) piles.set(el, p = Array(n).fill(0));
      for (let k = 0; k < 3; k++) {
        const i = Math.floor(Math.random() * n);
        p[i] = Math.min(24, p[i] + .5);
      }
      c.fillStyle = '#fff'; c.strokeStyle = '#b9cbe8';
      c.beginPath(); c.moveTo(r.left, r.top + 2);
      p.forEach((h, i) => c.lineTo(Math.min(r.right, r.left + i * 8 + 4), r.top - ((p[i - 1] ?? h) + h + (p[i + 1] ?? h)) / 3));
      c.lineTo(r.right, r.top + 2); c.fill(); c.stroke();
    });
  }

  function snowmen() {
    men.forEach(m => {
      const x = m.x * innerWidth, y = innerHeight;
      [[24, 22], [58, 16], [85, 11]].forEach(([dy, rad]) => dot(x, y - dy, rad, '#fff'));
      dot(x - 4, y - 88, 2, '#111a2e'); dot(x + 4, y - 88, 2, '#111a2e');
      c.fillStyle = '#e9772b'; c.beginPath(); c.moveTo(x, y - 84); c.lineTo(x + 14, y - 81); c.lineTo(x, y - 79); c.fill();
      c.fillStyle = ['#b81f5a', '#0b3ea8', '#f5b800'][m.hat];
      c.fillRect(x - 13, y - 96, 26, 4); c.fillRect(x - 8, y - 109, 16, 14);
    });
  }

  function throwing() {
    flying.forEach(b => {
      b.t += .06;
      const x = innerWidth / 2 + (b.x - innerWidth / 2) * b.t;
      const y = innerHeight + (b.y - innerHeight) * b.t - Math.sin(b.t * Math.PI) * 80;
      dot(x, y, 14 - b.t * 6, '#fff');
      if (b.t >= 1) {
        splats.push({ x: b.x, y: b.y, life: 1 });
        const i = men.findIndex(m => Math.abs(m.x * innerWidth - b.x) < 30 && b.y > innerHeight - 110);
        if (i >= 0) { men.splice(i, 1); hits++; }
      }
    });
    flying = flying.filter(b => b.t < 1);
    splats.forEach(s => {
      s.life -= .006;
      c.globalAlpha = Math.max(0, s.life);
      for (let i = 0; i < 9; i++) dot(s.x + Math.cos(i * 2.4) * i * 3, s.y + Math.sin(i * 2.4) * i * 3, 11 - i, '#fff');
      c.globalAlpha = 1;
    });
    splats = splats.filter(s => s.life > 0);
  }

  // Bonhomme bâton sur l'en-tête : il avance contre le vent jusqu'à la rafale qui l'emporte
  function wind() {
    clock += 1 / 60;
    gust = Math.pow((1 - Math.cos(clock * Math.PI / 6)) / 2, 1.5); // cycle de 12 s
    const header = document.querySelector('header').getBoundingClientRect();
    if (!header.width) return;
    if (man.x === null) man.x = header.right - 30;
    if (man.flying && man.held) man.flying = false;
    if (man.flying) {
      man.x += man.vx += .25; man.y += man.vy += .04; man.spin += .18;
      if (man.x > innerWidth + 60) Object.assign(man, { x: header.right - 20, y: 0, vx: 0, vy: 0, spin: 0, flying: false });
    } else {
      man.y = 0; man.spin = 0;
      const speed = man.held ? 0 : .7 - gust * 1.6; // négatif : le vent le fait reculer
      man.x = Math.min(header.right - 12, man.x - speed);
      if (man.x < header.left + 12) man.x = header.right - 20;
      man.step += man.held ? 0 : .14 + gust * .15;
      if (gust > .92 && !man.held) Object.assign(man, { flying: true, vx: 2, vy: -3 });
    }
    const lean = man.held ? .9 : gust * .8, swing = Math.sin(man.step) * 8;
    c.save();
    c.translate(man.x, header.top + man.y - 18);
    c.rotate(man.flying ? man.spin : -lean * .6);
    c.lineCap = c.lineJoin = 'round';
    [['#111a2e', 6], ['#fbfbf7', 3]].forEach(([color, width]) => { // contour pour rester lisible
      c.strokeStyle = color; c.lineWidth = width; c.beginPath();
      c.moveTo(-swing, 18); c.lineTo(0, 2); c.lineTo(swing, 18); // jambes
      c.moveTo(0, 2); c.lineTo(0, -16); // corps
      if (man.held) { c.moveTo(-12, 16); c.lineTo(0, -10); c.lineTo(-6, 18); }
      else { c.moveTo(-9 + gust * 14, -2 - gust * 8); c.lineTo(0, -12); c.lineTo(9 + gust * 6, -2 - gust * 14); }
      c.moveTo(7, -23); c.arc(0, -23, 7, 0, 7);
      c.stroke();
    });
    c.strokeStyle = '#b81f5a'; c.lineWidth = 4; c.beginPath(); // écharpe
    c.moveTo(0, -15); c.quadraticCurveTo(12, -18 + Math.sin(clock * 14) * 5, 14 + gust * 18, -13); c.stroke();
    c.restore();
  }

  let leaves = [], bolt = null, frost = 0;

  // Effets réalistes propres à chaque ciel, dessinés devant la page
  function ambiance(sky, list) {
    const t = Date.now() / 1000, W = innerWidth, H = innerHeight;
    const haze = (x, y, r, color) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    };
    if (sky === 'snow') {
      frost = Math.min(1, frost + .001);
      list.forEach(([, r], n) => {
        [[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]] // givre aux coins
          .forEach(([x, y]) => haze(x, y, 20 + frost * 70, `rgba(235,246,255,${frost * .75})`));
        for (let x = r.left + 10, i = n; x < r.right - 8; x += 17, i++) { // stalactites
          const len = frost * (6 + (i * 13) % 26);
          c.fillStyle = 'rgba(190,225,255,.85)'; c.beginPath();
          c.moveTo(x - 4, r.bottom - 1); c.lineTo(x, r.bottom + len); c.lineTo(x + 4, r.bottom - 1); c.fill();
        }
      });
      for (let i = 0; i < 70; i++) { // flocons proches, sur plusieurs profondeurs
        const z = 1 + i % 4;
        dot((i * 137 + Math.sin(t + i) * 30 * z) % W, (i * 89 + t * 22 * z) % H, z * .9, `rgba(255,255,255,${.35 + z * .13})`);
      }
    } else frost = 0;
    if (sky === 'wind' || sky === 'storm') {
      while (leaves.length < 28) leaves.push({ x: rand(-W, 0), y: rand(0, H), s: rand(.6, 1.8), a: rand(0, 7) });
      const force = sky === 'storm' ? .7 : gust;
      leaves.forEach((l, i) => {
        l.x += (2 + force * 14) * l.s; l.y += Math.sin(l.a += .05 + force * .12) * 3 + .6;
        if (l.x > W + 20 || l.y > H + 20) Object.assign(l, { x: rand(-200, -20), y: rand(0, H) });
        c.save(); c.translate(l.x, l.y); c.rotate(l.a); c.scale(1, Math.cos(l.a * 1.7));
        c.fillStyle = ['#c8791f', '#8a9a2b', '#a8461f'][i % 3];
        c.beginPath(); c.moveTo(-9 * l.s, 0); c.quadraticCurveTo(0, -7 * l.s, 9 * l.s, 0); c.quadraticCurveTo(0, 7 * l.s, -9 * l.s, 0); c.fill();
        c.restore();
      });
    } else leaves = [];
    if (sky === 'storm') {
      if (!bolt && Math.random() < .006) {
        let x = rand(W * .1, W * .9), y = 0;
        const points = [[x, y]];
        while (y < H * .7) points.push([x += rand(-35, 35), y += rand(20, 55)]);
        bolt = { points, life: 1 };
      }
      if (bolt) {
        c.fillStyle = `rgba(225,230,255,${bolt.life * .3})`; c.fillRect(0, 0, W, H);
        c.save(); c.shadowColor = '#9fb4ff'; c.shadowBlur = 24;
        c.strokeStyle = `rgba(255,255,255,${bolt.life})`; c.lineWidth = 3; c.beginPath();
        bolt.points.forEach(([x, y]) => c.lineTo(x, y)); c.stroke(); c.restore();
        if ((bolt.life -= .06) <= 0) bolt = null;
      }
    } else bolt = null;
    if (sky === 'clear' || sky === 'heat') { // soleil et reflets d'objectif
      const x = W * .85, y = 90;
      haze(x, y, 220 + Math.sin(t) * 15, 'rgba(255,225,130,.4)');
      [.35, .6, .85, 1.2].forEach((k, i) => haze(x + (mouse.x < 0 ? W / 2 - x : mouse.x - x) * k, y + (mouse.y < 0 ? H / 2 - y : mouse.y - y) * k, 25 + i * 14, 'rgba(255,200,110,.16)'));
    }
    if (sky === 'cloud') // ombres des nuages qui glissent sur la page
      for (let i = 0; i < 4; i++) haze((t * (18 + i * 7) + i * 420) % (W + 700) - 350, H * (.2 + i * .22), 340, 'rgba(25,35,60,.22)');
    if (sky === 'night') { // la souris sert de lampe torche
      const x = mouse.x < 0 ? W / 2 : mouse.x, y = mouse.y < 0 ? H / 2 : mouse.y;
      const g = c.createRadialGradient(x, y, 80, x, y, 300);
      g.addColorStop(0, 'rgba(3,6,25,0)'); g.addColorStop(1, 'rgba(3,6,25,.6)');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 18; i++) { // lucioles
        const fx = (i * 173 + Math.sin(t * .5 + i) * 60 + W) % W, fy = (i * 97 + Math.cos(t * .7 + i * 2) * 50 + H) % H;
        haze(fx, fy, 10, `rgba(230,255,130,${.4 + .4 * Math.sin(t * 2 + i)})`);
      }
    }
  }

  const HINTS = {
    wind: () => 'Vent fort : maintenez le doigt ou la souris sur le marcheur pour qu’il s’accroche.',
    rain: () => 'Il pleut : les cartes se remplissent. Touchez une carte pour la vider, essuyez les gouttes avec le doigt ou la souris.',
    heat: () => 'Canicule : touchez une carte ou l’en-tête pour rafraîchir la page.',
    snow: () => `Boules : ${balls}. Bonhommes touchés : ${hits}. Touchez la neige pour ramasser, ailleurs pour lancer.`
  };

  function loop() {
    requestAnimationFrame(loop);
    c.clearRect(0, 0, cv.width, cv.height);
    const moving = Background.isRunning() && !off;
    let type = moving ? Background.current() : '';
    if (type === 'storm') type = 'rain';
    if (type !== last) {
      last = type;
      if (type !== 'snow') { piles.clear(); men = []; flying = []; splats = []; balls = hits = 0; }
      document.body.classList.toggle('heat', type === 'heat');
    }
    document.body.classList.toggle('wind', type === 'wind');
    if (type !== 'wind') { gust = 0; clock = 0; man.x = null; man.flying = man.held = false; }
    const list = surfaces();
    if (type === 'rain') { water(list); rain(list); }
    else { wet = Math.max(0, wet - .01); drops = []; fill.clear(); }
    if (type === 'heat') melt(list);
    else { heat = Math.max(0, heat - .02); drips.clear(); falling = []; }
    if (type === 'snow') { snow(list); snowmen(); throwing(); }
    if (type === 'wind') wind();
    ambiance(moving ? Background.current() : '', list);
    document.body.classList.toggle('thunder', !!bolt);
    root.setProperty('--gust', (gust * (1 + Math.sin(Date.now() / 90) * .25)).toFixed(3));
    root.setProperty('--wet', wet.toFixed(3));
    root.setProperty('--heat', heat.toFixed(3));
    const current = Background.current() === 'storm' ? 'rain' : Background.current();
    bar.hidden = !off && !HINTS[current];
    label.hidden = off;
    meter.hidden = type !== 'wind';
    meter.value = gust;
    build.hidden = type !== 'snow';
    build.disabled = balls < 3;
    const text = HINTS[type]?.() ?? '';
    if (label.textContent !== text) label.textContent = text;
  }

  addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY }; });

  addEventListener('pointerdown', e => {
    const { clientX: x, clientY: y, target } = e;
    mouse = { x, y };
    if (target.closest('#playbar')) return;
    if (last === 'wind') {
      const top = document.querySelector('header').getBoundingClientRect().top;
      man.held = Math.hypot(x - man.x, y - (top + man.y - 20)) < 40;
      if (man.held) { e.preventDefault(); man.y = 0; }
    }
    if (last === 'heat' && target.closest('header, .card, .hero, .panel')) heat = Math.max(0, heat - .35);
    if (last === 'rain' && !target.closest('a, button, input, select, label, .leaflet-container')) {
      const card = target.closest('.card, .panel');
      if (card) fill.set(card, 0); // on vide la carte
    }
    if (last !== 'snow' || target.closest('a, button, input, select, label, .leaflet-container')) return;
    const man = men.find(m => Math.abs(m.x * innerWidth - x) < 24 && y > innerHeight - 110);
    if (man && !balls) { man.hat = (man.hat + 1) % 3; return; }
    for (const [el, r] of surfaces()) {
      const p = piles.get(el), i = Math.floor((x - r.left) / 8);
      if (p && p[i] > 3 && y < r.top + 6 && y > r.top - 30) {
        for (let k = i - 4; k <= i + 4; k++) if (p[k]) p[k] = 0;
        balls++;
        return;
      }
    }
    if (balls) { balls--; flying.push({ x, y, t: 0 }); }
  });

  ['pointerup', 'pointercancel'].forEach(t => addEventListener(t, () => { man.held = false; }));
  toggle.addEventListener('click', () => {
    off = !off;
    toggle.textContent = off ? 'Afficher les effets' : 'Masquer les effets';
  });

  build.addEventListener('click', () => {
    if (balls < 3) return;
    balls -= 3;
    men.push({ x: rand(.08, .92), hat: men.length % 3 });
  });

  loop();
})();
