// Lecture des séances d'un agenda Google, à travers le script « outils/agenda.gs ».
// Le lien du script est secret : il reste sur ce téléphone, ni dans le code, ni dans Firestore.
const LIEN = 'agenda-lien', DERNIERE = 'agenda-derniere';

export const relie = () => !!localStorage.getItem(LIEN);
export const derniereLecture = () => Number(localStorage.getItem(DERNIERE)) || 0;
export const lienValide = (lien) => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(lien);
export const relier = (lien) => localStorage.setItem(LIEN, lien);
export const delier = () => [LIEN, DERNIERE].forEach((k) => localStorage.removeItem(k));

// Google renvoie parfois la description en HTML : on n'en garde que le texte.
function enTexte(html) {
  if (!/<\w/.test(html)) return html.trim();
  const page = new DOMParser().parseFromString(html.replace(/<br\s*\/?>|<\/(p|li|div)>/gi, '\n'), 'text/html');
  return page.body.textContent.trim();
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
  return r.seances.filter((s) => s.date >= du && s.date <= au).map((s) => ({
    id: `agenda_${s.id.replace(/[^\w-]/g, '_')}`,
    source: 'agenda',
    titre: s.titre || 'Entraînement',
    date: s.date,
    heure: s.heure,
    duree: s.duree,
    detail: enTexte(s.detail),
  }));
}
