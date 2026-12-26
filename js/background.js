// Arrière-plan animé sur canvas
const Background = (() => {
  const canvas = document.getElementById('bg');
  const ctx = canvas.getContext('2d');
  const SKY = { clear: ['#1e6fd0', '#7cc4f5'], cloud: ['#47566f', '#8d9bb3'], rain: ['#1c2740', '#46587a'], storm: ['#0d0f22', '#343160'], wind: ['#1f5c6e', '#6fa8a8'], night: ['#050819', '#1b2457'], snow: ['#4a5d80', '#a9bcd9'], heat: ['#d9480f', '#ffc46b'] };
  const COUNT = { clear: 0, cloud: 9, rain: 260, storm: 320, wind: 110, night: 160, snow: 220, heat: 0 };
  let type = 'clear', power = 1, parts = [], running = true, frame, flash = 0;

  const rand = (a, b) => a + Math.random() * (b - a);

  function reset() {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    parts = Array.from({ length: COUNT[type] }, () => ({ x: rand(0, canvas.width), y: rand(0, canvas.height), s: rand(.5, 1.5), a: rand(0, 6.3) }));
    draw();
  }

  function draw() {
    const w = canvas.width, h = canvas.height;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, SKY[type][0]);
    g.addColorStop(1, SKY[type][1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    if (type === 'clear' || type === 'heat') {
      const r = 240 + Math.sin(Date.now() / 900) * 20;
      const sun = ctx.createRadialGradient(w * .85, 90, 20, w * .85, 90, r);
      sun.addColorStop(0, 'rgba(255,236,150,1)');
      sun.addColorStop(1, 'rgba(255,236,150,0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);
    }

    parts.forEach((p, i) => {
      if (type === 'rain' || type === 'storm') {
        ctx.strokeStyle = 'rgba(200,220,255,.55)';
        ctx.lineWidth = p.s;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 4 * power, p.y + 18 * p.s); ctx.stroke();
        p.y += 13 * p.s; p.x -= 2.5 * power;
      } else if (type === 'wind') {
        if (i % 3 === 0) { // feuilles qui tournoient
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
          ctx.fillStyle = i % 2 ? '#e9a23b' : '#a8d15a';
          ctx.beginPath(); ctx.ellipse(0, 0, 10 * p.s, 5 * p.s, 0, 0, 6.3); ctx.fill();
          ctx.restore();
        } else { // traits de vent
          ctx.strokeStyle = 'rgba(255,255,255,.35)';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(p.x + 45, p.y - 12, p.x + 100 * p.s, p.y); ctx.stroke();
        }
        p.x += 9 * p.s * power; p.y += Math.sin(p.a += .08) * 2.5;
      } else if (type === 'cloud') {
        ctx.fillStyle = 'rgba(255,255,255,.14)';
        const r = 50 * p.s;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, 6.3); ctx.arc(p.x + r, p.y - r * .4, r * 1.2, 0, 6.3); ctx.arc(p.x + r * 2.1, p.y, r, 0, 6.3);
        ctx.fill();
        p.x += .4 * p.s * power;
      } else if (type === 'snow') {
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.s * 2.4, 0, 6.3); ctx.fill();
        p.y += 1.2 * p.s; p.x += Math.sin(p.a += .02) * .7;
      } else if (type === 'night') {
        ctx.fillStyle = `rgba(255,255,255,${.4 + .6 * Math.abs(Math.sin(p.a += .02))})`;
        ctx.fillRect(p.x, p.y, p.s * 1.6, p.s * 1.6);
      }
      if (p.y > h) { p.y = -20; p.x = rand(0, w * 1.3); }
      if (p.x > w + 120) p.x = -150;
      if (p.x < -20 && (type === 'rain' || type === 'storm')) p.x = w + 20;
    });

    if (type === 'storm' && running) {
      if (!flash && Math.random() < .004) flash = 12;
      if (flash) { ctx.fillStyle = `rgba(255,255,255,${flash-- / 40})`; ctx.fillRect(0, 0, w, h); }
    }
  }

  function loop() {
    draw();
    if (running) frame = requestAnimationFrame(loop);
  }

  addEventListener('resize', reset);
  running = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  reset();
  loop();

  return {
    set(newType, wind = 15) {
      type = newType;
      power = Math.min(2.5, Math.max(.6, wind / 25));
      document.body.classList.toggle('windy', type === 'wind');
      reset();
    },
    toggle(on = !running) {
      running = on;
      cancelAnimationFrame(frame);
      document.body.classList.toggle('still', !running);
      loop();
      return running;
    },
    isRunning: () => running,
    current: () => type
  };
})();

// Choix de l'effet à partir des données météo
function effectFor(code, wind, isDay = 1, temp = 20) {
  if (code >= 95) return 'storm';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 51) return 'rain';
  if (wind >= 30) return 'wind';
  if (!isDay) return 'night';
  if (temp >= 30 && code < 45) return 'heat';
  return code >= 2 ? 'cloud' : 'clear';
}
