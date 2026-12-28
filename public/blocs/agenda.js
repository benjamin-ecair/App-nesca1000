// Lecture des séances d'un agenda Google, à travers le script « outils/agenda.gs ».
// Le lien du script est secret : il reste sur ce téléphone, ni dans le code, ni dans Firestore.
const LIEN = 'agenda-lien', DERNIERE = 'agenda-derniere';

export const relie = () => !!localStorage.getItem(LIEN);
export const derniereLecture = () => Number(localStorage.getItem(DERNIERE)) || 0;
export const lienValide = (lien) => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(lien);
export const relier = (lien) => localStorage.setItem(LIEN, lien);
export const delier = () => [LIEN, DERNIERE].forEach((k) => localStorage.removeItem(k));

// Ces événements ne sont pas des séances.
export const horsSport = (titre) => /^\s*\[(note|disponible|indisponible)\]/i.test(titre);

// Google renvoie parfois la description en HTML : on n'en garde que le texte.
function enTexte(html) {
  if (!/<\w/.test(html)) return html.trim();
  const page = new DOMParser().parseFromString(html.replace(/<br\s*\/?>|<\/(p|li|div)>/gi, '\n'), 'text/html');
  return page.body.textContent.trim();
}

// Durée en minutes : « 1h15 », « 1h 15min », « 4h00' », « 01:15:00 », « 75 min », « 45' ». 0 si le texte n'en donne pas.
const DUREE = String.raw`(?:(\d{1,2}):(\d{2})(?::\d{2})?|(\d{1,2}) ?h(?:eures?)? ?(\d{2})?(?: ?(?:min(?:utes?)?|mn|'|’))?|(\d{1,3}) ?(?:min(?:utes?)?|mn|'|’))(?![\w:])`;
function enMinutes(m) {
  if (!m) return 0;
  const [texte, a, b, h, min, seules] = [m.at(0), ...m.slice(-5)];
  // « 45:00 » compte des minutes et des secondes, « 1:15 » des heures et des minutes.
  if (a) return !/\d:\d\d:\d/.test(texte) && Number(a) >= 10 ? Number(a) : Number(a) * 60 + Number(b);
  return h ? Number(h) * 60 + Number(min || 0) : Number(seules);
}
// Dans le commentaire, seule une durée annoncée (« Durée : … ») ou seule sur sa ligne compte :
// les autres sont souvent des répétitions ou des récupérations. Dans le titre, seulement « 1h30 ».
export function dureeEcrite(titre, detail) {
  return enMinutes(detail.match(new RegExp(String.raw`(?:dur[ée]e|duration|temps)(?! de r)[^\d\n]{0,25}\n?\s*${DUREE}`, 'i')))
    || enMinutes(detail.match(new RegExp(String.raw`^[^\p{L}\d\n]*${DUREE}[ .]*$`, 'imu')))
    || enMinutes(titre.match(/(?<![\w:,.*])()()(\d{1,2})h(\d{2})?()(?!\w)/i));
}

export async function lireProgramme(du, au) {
  const adresse = `${localStorage.getItem(LIEN)}?${new URLSearchParams({ du, au })}`;
  let r;
  try {
    r = await (await fetch(adresse)).json();
  } catch {
    throw new Error(navigator.onLine
      ? 'Agenda illisible. Vérifiez le lien et l’accès « Tout le monde » du script.'
      : 'Pas de connexion internet.');
  }
  if (!Array.isArray(r.seances)) throw new Error(`Agenda : ${r.erreur || 'réponse inattendue'}`);
  localStorage.setItem(DERNIERE, Date.now());
  return r.seances.filter((s) => s.date >= du && s.date <= au && !horsSport(s.titre)).map((s) => ({ ...s, detail: enTexte(s.detail) })).map((s) => ({
    id: `agenda_${s.id.replace(/[^\w-]/g, '_')}`,
    source: 'agenda',
    titre: s.titre || 'Entraînement',
    date: s.date,
    heure: s.heure,
    duree: dureeEcrite(s.titre, s.detail) || s.duree,
    detail: s.detail,
  }));
}
