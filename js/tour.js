// Mode balade : on voyage d'un événement à l'autre, le ciel suit la météo du lieu
const Tour = (() => {
  let list = [], step = 0, audio = null, token = 0;

  // Ambiance sonore fabriquée avec Web Audio (un bruit filtré, aucun fichier)
  const SOUND = { wind: ['lowpass', 500, .35], rain: ['highpass', 1800, .12], storm: ['lowpass', 1200, .4], cloud: ['lowpass', 250, .15], clear: ['lowpass', 200, .08], night: ['bandpass', 300, .08], snow: ['lowpass', 350, .1], heat: ['bandpass', 3000, .03] };

  function startSound() {
    const ctx = new AudioContext();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
    audio = { ctx, filter, gain, type: 'clear' };
  }

  function tune(type) {
    if (!audio) return;
    const [kind, freq, volume] = SOUND[type];
    audio.filter.type = kind;
    audio.filter.frequency.value = freq;
    audio.gain.gain.value = volume;
  }

  function stopSound() {
    if (audio) audio.ctx.close();
    audio = null;
  }

  async function go(index) {
    step = (index + list.length) % list.length;
    const e = list[step];
    const mine = ++token;
    $('stop').innerHTML = `<p class="tag">Étape ${step + 1} sur ${list.length} : ${fmtDate(e.date)}</p>
      <h2>${e.title}</h2>
      <p>${e.place}, ${e.city} · ${priceLabel(e)}</p>
      <p id="sky" class="muted" role="status">Lecture du ciel…</p>
      <div class="actions">
        <button class="btn btn-light" data-step="-1">Précédent</button>
        <button class="btn btn-primary" data-step="1">Étape suivante</button>
        <a class="btn btn-light" href="#/event/${e.id}">J'y vais</a>
      </div>`;
    EventMap.fly(e);
    let type = 'clear', wind = 15, text = 'Prévisions pas encore disponibles.';
    try {
      const f = dayForecast(await getWeather(e.city), e.date);
      if (f) {
        type = effectFor(f.code, f.wind, 1, f.max);
        wind = f.wind;
        text = `${describe(f.code)}, ${Math.round(f.max)}°, vent ${Math.round(f.wind)} km/h. Note : ${score(f, e.outdoor)}/10`;
      }
    } catch { text = 'Météo indisponible.'; }
    if (mine !== token) return; // on a déjà changé d'étape
    $('sky').textContent = text;
    applyFx(type, wind);
    tune(type);
  }

  function open() {
    list = EVENTS.filter(e => !filters.mood || e.moods.includes(filters.mood))
      .sort((a, b) => a.date.localeCompare(b.date));
    document.body.classList.add('tour');
    app.innerHTML = `<div class="tourbar">
        <a class="btn btn-light" href="#/">Quitter la balade</a>
        <button class="btn btn-light" id="sound" aria-pressed="false">Activer le son</button>
      </div>
      <div class="stage row g-4">
        <div class="col-lg-5"><section class="panel" id="stop"></section></div>
        <div class="col-lg-7"><div class="mapbox"><div id="map" aria-label="Carte du voyage"></div></div></div>
      </div>`;
    EventMap.show(list);
    go(0);
  }

  function close() {
    token++;
    stopSound();
    document.body.classList.remove('tour');
  }

  document.addEventListener('click', ev => {
    const btn = ev.target.closest('button');
    if (!btn || !document.body.classList.contains('tour')) return;
    if (btn.dataset.step) go(step + Number(btn.dataset.step));
    else if (btn.id === 'sound') {
      if (audio) stopSound();
      else { startSound(); tune(autoFx.type); }
      btn.textContent = audio ? 'Couper le son' : 'Activer le son';
      btn.setAttribute('aria-pressed', !!audio);
    }
  });
  document.addEventListener('keydown', ev => {
    if (!document.body.classList.contains('tour')) return;
    if (ev.key === 'ArrowRight') go(step + 1);
    if (ev.key === 'ArrowLeft') go(step - 1);
    if (ev.key === 'Escape') location.hash = '#/';
  });

  return { open, close };
})();
