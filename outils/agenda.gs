// Script à coller dans https://script.google.com (compte Google personnel).
// Il lit un seul agenda et n'écrit rien. Déploiement : « Application Web »,
// exécuter en tant que « Moi », accès « Tout le monde ».
// L'adresse obtenue donne accès à ces séances : ne la partagez pas.

const AGENDA = 'Nolio'; // le nom de l'agenda, ou une partie (un agenda ajouté par lien porte l'adresse du lien)
const SANS = ['[Disponible]', '[Indisponible]', '[Note]']; // les événements dont le titre commence ainsi sont ignorés

function doGet(e) {
  return ContentService.createTextOutput(JSON.stringify(lire(e.parameter)))
    .setMimeType(ContentService.MimeType.JSON);
}

function lire(p) {
  const format = /^\d{4}-\d{2}-\d{2}$/;
  if (!format.test(p.du) || !format.test(p.au)) return { erreur: 'Dates manquantes' };
  const debut = new Date(p.du + 'T00:00:00');
  const fin = new Date(p.au + 'T23:59:59');
  if (fin - debut > 100 * 86400000) return { erreur: 'Période trop longue' };

  const agenda = CalendarApp.getAllCalendars().find((a) => a.getName().toLowerCase().includes(AGENDA.toLowerCase()));
  if (!agenda) return { erreur: 'Agenda « ' + AGENDA + ' » introuvable' };

  const fuseau = Session.getScriptTimeZone();
  const ecrire = (date, modele) => Utilities.formatDate(date, fuseau, modele);
  const seances = agenda.getEvents(debut, fin)
    .filter((ev) => !SANS.some((debutTitre) => ev.getTitle().trim().toLowerCase().startsWith(debutTitre.toLowerCase())))
    .map((ev) => {
      const journee = ev.isAllDayEvent();
      const date = ecrire(journee ? ev.getAllDayStartDate() : ev.getStartTime(), 'yyyy-MM-dd');
      return {
        // Les répétitions d'un même événement partagent leur identifiant : on y ajoute la date.
        id: ev.getId() + (ev.isRecurringEvent() ? '_' + date : ''),
        titre: ev.getTitle(),
        date: date,
        heure: journee ? '' : ecrire(ev.getStartTime(), 'HH:mm'),
        duree: journee ? 0 : Math.round((ev.getEndTime() - ev.getStartTime()) / 60000),
        detail: ev.getDescription() || '',
      };
    });
  return { seances: seances };
}

// À lancer une fois dans l'éditeur pour donner l'autorisation et vérifier le résultat.
function essai() {
  console.log('Agendas visibles : ' + CalendarApp.getAllCalendars().map((a) => '« ' + a.getName() + ' »').join(', '));
  const jour = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  const r = lire({ du: jour(-7), au: jour(30) });
  console.log(r.erreur || r.seances.length + ' séance(s) : ' + r.seances.map((s) => s.date + ' ' + s.titre).join(', '));
}
