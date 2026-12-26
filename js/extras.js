// Fonctions inspirées des grandes plateformes : places, prix, dates, partage, agenda, QR
const priceLabel = e => e.price ? `${e.price} DT` : 'Gratuit';
const placesLeft = (e, registered) => Math.max(0, e.capacity - e.taken - (registered ? 1 : 0));

// Filtre rapide : week-end en cours ou 7 prochains jours
function inPeriod(date, period) {
  if (!period) return true;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((new Date(date + 'T00:00') - today) / 86400000);
  if (period === 'week') return diff >= 0 && diff < 7;
  const day = today.getDay();
  const toSaturday = day === 0 ? -1 : 6 - day;
  return diff >= Math.max(0, toSaturday) && diff <= toSaturday + 1;
}

async function shareEvent(e, button) {
  const text = `${e.title}, le ${e.date} à ${e.start}, ${e.place} (${e.city})`;
  try {
    if (navigator.share) await navigator.share({ title: e.title, text });
    else {
      await navigator.clipboard.writeText(text);
      button.textContent = 'Infos copiées';
    }
  } catch { /* partage annulé ou refusé */ }
}

// Fichier .ics lisible par Google Agenda, Outlook et le téléphone
function downloadCalendar(e) {
  const stamp = time => e.date.replaceAll('-', '') + 'T' + time.replace(':', '') + '00';
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//EventUp//FR', 'BEGIN:VEVENT',
    `UID:eventup-${e.id}@demo`, `DTSTAMP:${stamp(e.start)}`, `DTSTART:${stamp(e.start)}`, `DTEND:${stamp(e.end)}`,
    `SUMMARY:${e.title}`, `LOCATION:${e.place}\\, ${e.city}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = `eventup-${e.id}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function qrCode(text) {
  if (!window.qrcode) return '';
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: 3, margin: 6 });
}
