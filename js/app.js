const app = document.getElementById('app');
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* stockage bloqué */ }
}

let favorites = load('eventup.fav', []);
let registrations = load('eventup.reg', []); // { id, name, email }
let filters = { text: '', category: 'Tous', mood: '', city: 'Toutes', price: 'Tous', period: '' };
let following = load('eventup.follow', []);
let autoFx = { type: 'clear', wind: 15 };
let currentView = 0;
let cityFx = null;

// Date lisible en français
const fmtDate = d => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

function applyFx(type, wind) {
  autoFx = { type, wind };
  if ($('fxSelect').value === 'auto') Background.set(type, wind);
}

const isRegistered = e => registrations.some(r => r.id === e.id);
function status(e) {
  if (isRegistered(e)) return '· vous êtes inscrit';
  const left = placesLeft(e, false);
  if (!left) return '· complet';
  return left <= 10 ? `· plus que ${left} places` : `· ${left} places restantes`;
}

// « À la une » : le prochain événement le plus rempli qui a encore des places
function featured() {
  const e = EVENTS.filter(x => placesLeft(x) && inPeriod(x.date, 'week'))
    .sort((a, b) => b.taken / b.capacity - a.taken / a.capacity)[0];
  return e ? `<a class="featured" href="#/event/${e.id}"><b>À la une : ${e.title}</b><br>${fmtDate(e.date)}, ${e.city}</a>` : '';
}

function card(e) {
  const fav = favorites.includes(e.id);
  const d = new Date(e.date + 'T12:00');
  return `<article class="card h-100">
    <div class="visual motif" style="background-color:${e.color}">
      <span class="date"><b>${d.getDate()}</b>${d.toLocaleDateString('fr-FR', { month: 'short' })}</span><span>${e.category}</span>
    </div>
    <div class="body">
      <p class="tag">${e.category}, ${e.outdoor ? 'en plein air' : 'en intérieur'}</p>
      <h3>${e.title}</h3>
      <p class="muted">${fmtDate(e.date)} à ${e.start}<br>${e.place}, ${e.city}</p>
      <p><strong>${priceLabel(e)}</strong> <span class="muted">${status(e)}</span></p>
      ${following.includes(e.organizer) ? `<p class="tag">★ Organisateur suivi</p>` : ''}
      <div class="actions">
        <a class="btn btn-primary" href="#/event/${e.id}">Détails</a>
        ${location.hash.length < 3 ? `<button class="btn btn-light" data-locate="${e.id}">Sur la carte</button>` : ''}
        <button class="btn btn-light fav" data-fav="${e.id}" aria-pressed="${fav}" aria-label="Favori">${fav ? '♥' : '♡'}</button>
      </div>
    </div>
  </article>`;
}

const grid = (list, empty) => list.length ? `<div class="row row-cols-1 row-cols-sm-2 g-3">${list.map(e => `<div class="col">${card(e)}</div>`).join('')}</div>` : `<p class="panel">${empty}</p>`;

const select = (id, label, options) => `<select class="form-select" id="${id}" aria-label="${label}">${options.map(([v, t]) => `<option value="${v}" ${filters[id] === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;

function renderHome() {
  const cats = ['Tous', ...new Set(EVENTS.map(e => e.category))];
  const moods = { apprendre: 'Apprendre', bouger: 'Bouger', detente: 'Me détendre' };
  app.innerHTML = `<section class="hero">
      <h1>Que faire en Tunisie ces prochains jours&nbsp;?</h1>
      <p>Choisissez votre envie du jour, puis repérez l'événement sur la carte.</p>
      <a class="btn balade" href="#/balade">Partir en balade</a>
      <div class="actions">${Object.entries(moods).map(([k, v]) => `<button data-mood="${k}" aria-pressed="${filters.mood === k}" class="btn btn-light ${filters.mood === k ? 'active' : ''}">${v}</button>`).join('')}</div>
      ${featured()}
    </section>
    <div class="row g-4">
      <section class="col-lg-7">
        <div class="actions filters">
          <input class="form-control" id="search" placeholder="Rechercher un événement ou une ville" aria-label="Recherche" value="${esc(filters.text)}">
          <select class="form-select" id="category" aria-label="Catégorie">${cats.map(c => `<option ${c === filters.category ? 'selected' : ''}>${c}</option>`).join('')}</select>
          ${select('city', 'Ville', ['Toutes', ...new Set(EVENTS.map(e => e.city))].map(c => [c, c === 'Toutes' ? 'Toutes les villes' : c]))}
          ${select('price', 'Prix', [['Tous', 'Tous les prix'], ['free', 'Gratuit'], ['paid', 'Payant']])}
          ${select('period', 'Date', [['', 'Toutes les dates'], ['weekend', 'Ce week-end'], ['week', '7 prochains jours']])}
        </div>
        <div id="results"></div>
      </section>
      <aside class="col-lg-5"><div class="mapbox sticky-lg-top"><div id="map" aria-label="Carte des événements"></div></div></aside>
    </div>`;
  renderResults();
}

function renderResults() {
  const q = filters.text.toLowerCase();
  const list = EVENTS.filter(e =>
    (e.title + ' ' + e.city).toLowerCase().includes(q) &&
    (filters.category === 'Tous' || e.category === filters.category) &&
    (!filters.mood || e.moods.includes(filters.mood)) &&
    (filters.city === 'Toutes' || e.city === filters.city) &&
    (filters.price === 'Tous' || (filters.price === 'free') === !e.price) &&
    inPeriod(e.date, filters.period))
    .sort((a, b) => following.includes(b.organizer) - following.includes(a.organizer) || a.date.localeCompare(b.date));
  $('results').innerHTML = grid(list, 'Aucun événement ne correspond. Essayez un autre filtre.');
  EventMap.show(list);
}

function renderDetail(e) {
  app.innerHTML = `<a class="btn btn-light back" href="#/">Retour aux événements</a>
    <div class="detail row g-4">
      <div class="col-lg-7">
        <div class="card">
          <div class="visual motif" style="background-color:${e.color}"><span>${e.category}</span></div>
          <div class="body">
            <p class="tag">${e.category}, ${e.outdoor ? 'en plein air' : 'en intérieur'}</p>
            <h2>${e.title}</h2>
            <p>${e.desc}</p>
            <p class="muted">${fmtDate(e.date)}, ${e.start} à ${e.end}<br>${e.place}, ${e.city}</p>
            <p><strong>${priceLabel(e)}</strong> <span class="muted" id="status">${status(e)}</span></p>
            <p class="muted">Organisé par ${e.organizer}</p>
            <div class="actions">
              <button class="btn btn-light" data-fav="${e.id}">${favorites.includes(e.id) ? '♥ Retirer des favoris' : '♡ Ajouter aux favoris'}</button>
              <button class="btn btn-light" data-follow="${e.id}" aria-pressed="${following.includes(e.organizer)}">${following.includes(e.organizer) ? '★ Suivi' : "☆ Suivre l'organisateur"}</button>
              <button class="btn btn-light" data-share="${e.id}">Partager</button>
              <button class="btn btn-light" data-calendar="${e.id}">Ajouter à l'agenda</button>
            </div>
          </div>
        </div>
        <div id="forecast" class="panel" role="status">Chargement des prévisions…</div>
      </div>
      <div class="col-lg-5">
        <div class="panel"><h3>Inscription (simulée)</h3>
          <form class="stack" id="regForm" data-id="${e.id}">
            <input class="form-control" name="name" placeholder="Nom complet" aria-label="Nom complet" required minlength="3">
            <input class="form-control" name="email" type="email" placeholder="E-mail" aria-label="E-mail" required>
            <button class="btn btn-primary" ${placesLeft(e) ? '' : 'disabled'}>${placesLeft(e) ? "S'inscrire" : 'Complet'}</button>
          </form>
          <div id="regResult" role="status"></div>
        </div>
        <div class="panel"><h3>Lieu</h3>
          <div id="map" style="height:260px;margin:10px 0" aria-label="Carte du lieu"></div>
          <div class="actions">
            <a class="btn btn-primary" href="${EventMap.earthUrl(e)}" target="_blank" rel="noopener">Voir dans Google Earth</a>
            <a class="btn btn-light" href="${EventMap.routeUrl(e)}" target="_blank" rel="noopener">Itinéraire</a>
          </div>
        </div>
      </div>
    </div>`;
  EventMap.show([e]);
  const reg = registrations.find(r => r.id === e.id);
  if (reg) showTicket(e, reg);
  loadForecast(e, currentView);
}

async function loadForecast(e, view) {
  try {
    const weather = await getWeather(e.city);
    if (view !== currentView) return; // l'utilisateur a changé de page
    const f = dayForecast(weather, e.date);
    if (!f) {
      $('forecast').textContent = 'Prévisions pas encore disponibles pour cette date (limite : 16 jours).';
      return;
    }
    applyFx(effectFor(f.code, f.wind, 1, f.max), f.wind);
    const s = score(f, e.outdoor);
    $('forecast').innerHTML = `<h3>Météo prévue à ${esc(weather.name)}</h3>
      <p>${describe(f.code)} · ${Math.round(f.min)}° à ${Math.round(f.max)}° · pluie ${f.rain} % · vent ${Math.round(f.wind)} km/h</p>
      <p>Bon moment ? <span class="score">${s}/10</span></p>
      <div class="progress meter" role="progressbar" aria-label="Note météo" aria-valuenow="${s}" aria-valuemin="0" aria-valuemax="10"><div class="progress-bar" style="width:${s * 10}%"></div></div>
      <p><strong>Quoi porter :</strong> ${outfit(f).join(' · ')}</p>`;
    if (e.outdoor && s < 6) await showPlanB(e, view);
  } catch (err) {
    if (view !== currentView) return;
    $('forecast').textContent = err instanceof TypeError ? 'Connexion impossible. Vérifiez votre réseau.' : err.message;
  }
}

// Plan B : des événements en intérieur, même ville d'abord puis date la plus proche
async function showPlanB(e, view) {
  const gap = x => Math.abs(new Date(x.date) - new Date(e.date));
  const options = EVENTS.filter(x => !x.outdoor)
    .sort((a, b) => (b.city === e.city) - (a.city === e.city) || gap(a) - gap(b))
    .slice(0, 2);
  if (view !== currentView) return;
  $('forecast').insertAdjacentHTML('beforeend', `<div class="panel alert"><h4>Météo peu favorable : plan B en intérieur</h4>
    ${options.map(o => `<p><a href="#/event/${o.id}"><u>${o.title}</u></a> (${o.city}, ${fmtDate(o.date)})</p>`).join('')}</div>`);
}

function conflictWith(e) {
  return EVENTS.find(o => o.id !== e.id && registrations.some(r => r.id === o.id) &&
    o.date === e.date && o.start < e.end && e.start < o.end);
}

function showTicket(e, reg) {
  $('regForm').hidden = true;
  $('regResult').innerHTML = `<div class="ticket">
      <p>Inscription confirmée</p><h3>${e.title}</h3>
      <p>${esc(reg.name)}<br>${fmtDate(e.date)}, ${e.start}<br>${e.place}, ${e.city}</p>
      <p>${priceLabel(e)} (aucun paiement réel)</p>
      ${qrCode(`EventUp EU-${String(e.id).padStart(4, '0')}`)}<br>
      <small>Ticket fictif EU-${String(e.id).padStart(4, '0')}</small>
    </div>
    <button class="btn btn-light" data-cancel="${e.id}">Annuler mon inscription</button>`;
}

function renderFavorites() {
  app.innerHTML = '<h2 class="title">Mes favoris</h2>' + grid(EVENTS.filter(e => favorites.includes(e.id)), 'Aucun favori pour le moment.');
}

function renderRegistrations() {
  app.innerHTML = '<h2 class="title">Mes inscriptions</h2>' + grid(EVENTS.filter(e => registrations.some(r => r.id === e.id)), 'Aucune inscription pour le moment.');
}

function router() {
  currentView++;
  $('favCount').textContent = favorites.length;
  const [, page, id] = location.hash.split('/');
  const event = EVENTS.find(e => e.id === Number(id));
  Tour.close();
  EventMap.destroy();
  document.querySelectorAll('nav a').forEach(a => a.toggleAttribute('aria-current', a.hash === (location.hash || '#/')));
  if (page === 'event' && event) renderDetail(event);
  else if (page === 'favoris') renderFavorites();
  else if (page === 'inscriptions') renderRegistrations();
  else if (page === 'balade') Tour.open();
  else renderHome();
  if (page !== 'event' && page !== 'balade' && cityFx) applyFx(...cityFx);
}

document.addEventListener('click', ev => {
  const btn = ev.target.closest('button');
  if (!btn) return;
  if (btn.dataset.fav) {
    const id = Number(btn.dataset.fav);
    favorites = favorites.includes(id) ? favorites.filter(x => x !== id) : [...favorites, id];
    save('eventup.fav', favorites);
    $('favCount').textContent = favorites.length;
    if (location.hash === '#/favoris' || location.hash.startsWith('#/event/')) router();
    else {
      const on = favorites.includes(id);
      btn.textContent = on ? '♥' : '♡';
      btn.setAttribute('aria-pressed', on);
    }
  } else if (btn.dataset.follow) {
    const name = EVENTS.find(e => e.id === Number(btn.dataset.follow)).organizer;
    following = following.includes(name) ? following.filter(x => x !== name) : [...following, name];
    save('eventup.follow', following);
    const on = following.includes(name);
    btn.textContent = on ? '★ Suivi' : "☆ Suivre l'organisateur";
    btn.setAttribute('aria-pressed', on);
  } else if (btn.dataset.share) {
    shareEvent(EVENTS.find(e => e.id === Number(btn.dataset.share)), btn);
  } else if (btn.dataset.calendar) {
    downloadCalendar(EVENTS.find(e => e.id === Number(btn.dataset.calendar)));
  } else if (btn.dataset.locate) {
    EventMap.focus(EVENTS.find(e => e.id === Number(btn.dataset.locate)));
  } else if (btn.dataset.mood) {
    filters.mood = filters.mood === btn.dataset.mood ? '' : btn.dataset.mood;
    renderHome();
  } else if (btn.dataset.cancel) {
    registrations = registrations.filter(r => r.id !== Number(btn.dataset.cancel));
    save('eventup.reg', registrations);
    router();
  }
});

app.addEventListener('input', ev => {
  if (ev.target.id === 'search') filters.text = ev.target.value;
  else if (['category', 'city', 'price', 'period'].includes(ev.target.id)) filters[ev.target.id] = ev.target.value;
  else return;
  renderResults();
});

app.addEventListener('submit', ev => {
  if (ev.target.id !== 'regForm') return;
  ev.preventDefault();
  const form = ev.target;
  const e = EVENTS.find(x => x.id === Number(form.dataset.id));
  const clash = conflictWith(e);
  if (clash && !form.dataset.confirmed) {
    form.dataset.confirmed = 'yes';
    $('regResult').innerHTML = `<p class="panel alert">Conflit : vous êtes déjà inscrit à « ${clash.title} » (${clash.start} à ${clash.end}) le même jour. Cliquez encore sur « S'inscrire » pour confirmer.</p>`;
    return;
  }
  const reg = { id: e.id, name: form.name.value.trim(), email: form.email.value.trim() };
  registrations = [...registrations.filter(r => r.id !== e.id), reg];
  save('eventup.reg', registrations);
  showTicket(e, reg);
  $('status').textContent = status(e);
});

async function showCity(city) {
  $('cityStatus').textContent = 'Chargement de la météo…';
  try {
    const w = await getWeather(city);
    const c = w.current;
    $('cityStatus').textContent = `${w.name} : ${describe(c.weather_code)}, ${Math.round(c.temperature_2m)}°, vent ${Math.round(c.wind_speed_10m)} km/h`;
    cityFx = [effectFor(c.weather_code, c.wind_speed_10m, c.is_day, c.temperature_2m), c.wind_speed_10m];
    if (!/^#\/(event|balade)/.test(location.hash)) applyFx(...cityFx);
    save('eventup.city', city);
  } catch (err) {
    $('cityStatus').textContent = err instanceof TypeError ? 'Connexion impossible. Vérifiez votre réseau.' : err.message;
  }
}

$('cityForm').addEventListener('submit', ev => { ev.preventDefault(); showCity($('cityInput').value); });
$('fxSelect').addEventListener('change', ev => {
  const v = ev.target.value;
  Background.set(v === 'auto' ? autoFx.type : v, v === 'auto' ? autoFx.wind : 45);
});
const animLabel = () => { $('animToggle').textContent = Background.isRunning() ? "Arrêter l'animation" : "Relancer l'animation"; };
$('animToggle').addEventListener('click', () => { Background.toggle(); animLabel(); });
addEventListener('hashchange', () => { router(); scrollTo(0, 0); });

document.body.classList.toggle('still', !Background.isRunning());
animLabel();
router();
showCity(load('eventup.city', 'Sousse'));
