// Les dates sont calculées à partir d'aujourd'hui pour que la démo reste valable.
function inDays(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  const p = x => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// Événements fictifs. icon : lettre du repère (Atelier, Conférence, Sport, Musique). moods : apprendre, bouger, detente
const EVENTS = [
  { id: 1, price: 0, capacity: 30, taken: 22, organizer: 'Code Club Sousse', lat: 35.8254, lng: 10.6369, title: 'Atelier Développement Web', category: 'Atelier', city: 'Sousse', place: 'Espace Coworking', date: inDays(2), start: '10:00', end: '13:00', outdoor: false, moods: ['apprendre'], icon: 'A', color: '#3a5bd9', desc: 'Initiation pratique à HTML, CSS et JavaScript.' },
  { id: 2, price: 0, capacity: 200, taken: 164, organizer: 'Tech Tunisie', lat: 36.843, lng: 10.1967, title: 'Conférence IA et Métiers', category: 'Conférence', city: 'Tunis', place: 'Cité des Sciences', date: inDays(4), start: '14:00', end: '17:00', outdoor: false, moods: ['apprendre'], icon: 'C', color: '#7b3fbf', desc: 'Comment l’IA change les métiers de demain.' },
  { id: 3, price: 10, capacity: 150, taken: 97, organizer: 'Sport Pour Tous', lat: 35.835, lng: 10.642, title: 'Course solidaire 5 km', category: 'Sport', city: 'Sousse', place: 'Corniche', date: inDays(5), start: '09:00', end: '11:00', outdoor: true, moods: ['bouger'], icon: 'S', color: '#1f8a5b', desc: 'Course ouverte à tous les niveaux.' },
  { id: 4, price: 25, capacity: 300, taken: 300, organizer: 'Nuits du Sahel', lat: 36.397, lng: 10.612, title: 'Concert au bord de mer', category: 'Concert', city: 'Hammamet', place: 'Plage centrale', date: inDays(7), start: '19:00', end: '22:00', outdoor: true, moods: ['detente'], icon: 'M', color: '#c2476b', desc: 'Soirée musicale en plein air.' },
  { id: 5, price: 15, capacity: 20, taken: 17, organizer: 'Code Club Sousse', lat: 35.829, lng: 10.632, title: 'Atelier Design UX', category: 'Atelier', city: 'Sousse', place: 'Médiathèque', date: inDays(5), start: '10:00', end: '12:00', outdoor: false, moods: ['apprendre', 'detente'], icon: 'A', color: '#c97a1e', desc: 'Persona, user stories et wireframes.' },
  { id: 6, price: 5, capacity: 80, taken: 52, organizer: 'Sport Pour Tous', lat: 35.77, lng: 10.82, title: 'Tournoi de futsal', category: 'Sport', city: 'Monastir', place: 'Salle omnisports', date: inDays(9), start: '15:00', end: '19:00', outdoor: false, moods: ['bouger'], icon: 'S', color: '#2b7a8c', desc: 'Équipes de cinq joueurs.' },
  { id: 7, price: 20, capacity: 40, taken: 31, organizer: 'Sport Pour Tous', lat: 36.387, lng: 10.131, title: 'Randonnée à Zaghouan', category: 'Sport', city: 'Zaghouan', place: 'Temple des Eaux', date: inDays(12), start: '08:00', end: '14:00', outdoor: true, moods: ['bouger', 'detente'], icon: 'S', color: '#5a7d2a', desc: 'Balade guidée en montagne.' },
  { id: 8, price: 35, capacity: 500, taken: 120, organizer: 'Nuits du Sahel', lat: 34.74, lng: 10.76, title: 'Festival d’été (annonce)', category: 'Concert', city: 'Sfax', place: 'Parc urbain', date: inDays(45), start: '18:00', end: '23:00', outdoor: true, moods: ['detente'], icon: 'M', color: '#8c3b3b', desc: 'Date lointaine : les prévisions ne sont pas encore disponibles.' }
];
