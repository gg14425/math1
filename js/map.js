// Carte interactive (Leaflet + images satellite Esri) et liens Google
const EventMap = (() => {
  let map, markers = {};
  const esri = layer => L.tileLayer(`https://server.arcgisonline.com/ArcGIS/rest/services/${layer}/MapServer/tile/{z}/{y}/{x}`,
    { maxZoom: 18, attribution: 'Tuiles &copy; Esri et contributeurs' });

  const earthUrl = e => `https://earth.google.com/web/search/${e.lat},${e.lng}`;
  const routeUrl = e => `https://www.google.com/maps/dir/?api=1&destination=${e.lat},${e.lng}`;
  const links = e => `<a href="${earthUrl(e)}" target="_blank" rel="noopener">Voir dans Google Earth</a><br>
    <a href="${routeUrl(e)}" target="_blank" rel="noopener">Itinéraire Google Maps</a>`;

  function destroy() {
    if (map) { map.stop(); map.remove(); }
    map = null;
    markers = {};
  }

  // Affiche les événements donnés sur la carte placée dans l'élément #map
  function show(events, zoom = 15) {
    const box = document.getElementById('map');
    if (!window.L) { box.textContent = 'Carte indisponible : vérifiez votre connexion.'; return; }
    if (!map || map.getContainer() !== box) {
      destroy();
      const satellite = esri('World_Imagery');
      map = L.map(box, { scrollWheelZoom: false, zoomAnimation: false, layers: [satellite] }).setView([35.8, 10.3], 7);
      L.control.layers({ Satellite: satellite, Plan: esri('World_Street_Map') }).addTo(map);
    }
    Object.values(markers).forEach(m => m.remove());
    markers = {};
    events.forEach(e => {
      const icon = L.divIcon({ className: '', html: `<span class="pin" style="background:${e.color}">${e.icon}</span>`, iconSize: [34, 34], iconAnchor: [17, 17] });
      markers[e.id] = L.marker([e.lat, e.lng], { icon, title: e.title }).addTo(map)
        .bindPopup(`<strong>${e.title}</strong><br>${e.place}, ${e.city}<br><a href="#/event/${e.id}">Détails</a><br>${links(e)}`);
    });
    if (events.length) map.fitBounds(events.map(e => [e.lat, e.lng]), { padding: [30, 30], maxZoom: zoom });
  }

  function focus(e) {
    if (!map || !markers[e.id]) return;
    map.setView([e.lat, e.lng], 16, { animate: !document.body.classList.contains('still') });
    markers[e.id].openPopup();
    map.getContainer().scrollIntoView({ block: 'nearest' });
  }

  // Vol animé vers un événement (saut direct si l'animation est arrêtée)
  function fly(e) {
    if (!map) return;
    if (document.body.classList.contains('still')) map.setView([e.lat, e.lng], 13);
    else map.flyTo([e.lat, e.lng], 13, { duration: 2.2 });
  }

  return { show, fly, focus, destroy, earthUrl, routeUrl };
})();
