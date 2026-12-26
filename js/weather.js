// API Open-Meteo (sans clé) : géocodage + prévisions
const cache = {};

async function getJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Service météo indisponible.');
  return res.json();
}

async function getWeather(city) {
  const key = city.trim().toLowerCase();
  if (cache[key]) return cache[key];
  const geo = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&name=${encodeURIComponent(key)}`);
  if (!geo.results) throw new Error('Ville introuvable.');
  const { latitude, longitude, name } = geo.results[0];
  const data = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code,wind_speed_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&forecast_days=16&timezone=auto`);
  cache[key] = { name, current: data.current, daily: data.daily };
  return cache[key];
}

// Prévisions d'un jour donné, ou null si la date est hors de portée
function dayForecast(weather, date) {
  const d = weather.daily;
  const i = d.time.indexOf(date);
  if (i < 0 || d.temperature_2m_max[i] == null) return null;
  return { code: d.weather_code[i], max: d.temperature_2m_max[i], min: d.temperature_2m_min[i], rain: d.precipitation_probability_max[i] ?? 0, wind: d.wind_speed_10m_max[i] };
}

function describe(code) {
  if (code >= 95) return 'Orage';
  if (code >= 71 && code <= 77 || code === 85 || code === 86) return 'Neige';
  if (code >= 51) return 'Pluie';
  if (code >= 45) return 'Brouillard';
  if (code >= 2) return 'Nuageux';
  return 'Ensoleillé';
}

// Note sur 10 : on retire des points pour la pluie, le vent et la température
function score(f, outdoor) {
  let s = 10;
  s -= f.rain / 20;
  s -= Math.max(0, f.wind - 20) / 8;
  s -= Math.max(0, f.max - 30) / 3 + Math.max(0, 15 - f.max) / 3;
  if (f.code >= 95) s -= 3;
  if (!outdoor) s = 10 - (10 - s) / 3; // à l'intérieur, la météo gêne moins
  return Math.max(0, Math.min(10, Math.round(s)));
}

function outfit(f) {
  const tips = [];
  if (f.rain >= 40 || f.code >= 51) tips.push('Parapluie ou imperméable');
  if (f.min < 12) tips.push('Veste chaude');
  else if (f.min < 18) tips.push('Pull léger');
  if (f.max >= 28) tips.push('Casquette, eau et crème solaire');
  if (f.wind >= 30) tips.push('Coupe-vent');
  return tips.length ? tips : ['Tenue légère et confortable'];
}
