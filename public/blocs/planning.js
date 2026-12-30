// Dates, grille de la semaine et vue du mois, communes aux blocs Entraînement et Calendrier.
import { h } from '../ui.js';

// Dates au format AAAA-MM-JJ, calculées à midi pour éviter les pièges de l'heure d'été.
export const jour = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const plus = (date, n) => { const d = new Date(date + 'T12:00'); d.setDate(d.getDate() + n); return jour(d); };
export const lundi = (date) => plus(date, -((new Date(date + 'T12:00').getDay() + 6) % 7));
export const ecrire = (date, options) => new Date(date + 'T12:00').toLocaleDateString('fr-FR', options);
export const semaine = (l) => `${ecrire(l, { day: 'numeric', month: 'short' })} – ${ecrire(plus(l, 6), { day: 'numeric', month: 'short' })}`;
export const majuscule = (texte) => texte[0].toUpperCase() + texte.slice(1);
export const nomMois = (mois) => majuscule(ecrire(`${mois}-01`, { month: 'long', year: 'numeric' }));
export const moisVoisin = (mois, n) => (n > 0 ? plus(`${mois}-28`, 4) : plus(`${mois}-01`, -1)).slice(0, 7);
// La semaine commençant le lundi « l » a-t-elle un jour dans ce mois ?
export const touche = (l, mois) => [l, plus(l, 6)].some((d) => d.slice(0, 7) === mois);
export const minutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
export const apres = (hhmm, min) => {
  const t = (minutes(hhmm) + min) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

// Flèches et titre de la période. « aller » reçoit -1, 1, ou 0 pour revenir à aujourd'hui.
export const navigation = (periode, texte, aller) => {
  const e = periode === 'Semaine' ? 'e' : '';
  return [
    h('button', { class: 'fleche', 'aria-label': `${periode} précédent${e}`, onclick: () => aller(-1) }, '‹'),
    h('button', { class: 'dates', title: 'Revenir à aujourd’hui', onclick: () => aller(0) }, texte),
    h('button', { class: 'fleche', 'aria-label': `${periode} suivant${e}`, onclick: () => aller(1) }, '›'),
  ];
};

// Choix de la personne, « Les 2 » au croisement. Chacun se voit en bleu, l'autre en rose.
export function choixPersonne(el, personnes, moi, vue, choisir) {
  const [a, b] = personnes;
  el.className = ['encres', a.email !== moi && 'inverse', vue !== b?.email && 'gauche', vue !== a.email && 'droite'].filter(Boolean).join(' ');
  const boutons = [[a.email, a.prenom], ['tous', 'Les 2'], ...(b ? [[b.email, b.prenom]] : [])];
  // Mis à jour sur place : le bouton touché garde le focus.
  if (el.children.length !== boutons.length) el.replaceChildren(...boutons.map(([v, t]) => h('button', { type: 'button', onclick: () => choisir(v) }, t)));
  boutons.forEach(([v], i) => el.children[i].setAttribute('aria-pressed', String(v === vue)));
}

// Les deux vues reçoivent des éléments déjà triés :
// { date, fin (dernier jour), debut et arret ('HH:MM' ou ''), duree (minutes, si un seul jour), titre, etiquette, classe, style, ouvrir }

// Éléments qui se chevauchent : côte à côte dans la colonne.
function placer(elements, date) {
  const places = elements.map((e) => {
    // Sur plusieurs jours : du début à minuit, puis des jours entiers, puis jusqu'à l'heure de fin.
    const suite = e.date < date, suivie = e.fin > date;
    const de = suite ? 0 : minutes(e.debut);
    const a = suivie ? 1440 : suite ? (e.arret ? minutes(e.arret) : 1440) : de + Math.max(e.duree || 60, 30);
    // Les heures ne sont écrites que si l'élément donne son heure d'arrêt (« arret »), même vide.
    const heures = e.arret === undefined ? '' : [!suite && e.debut, !suivie && e.arret].filter(Boolean).join(' – ');
    return { e, de, a: Math.min(a, 1440), suite, suivie, heures: suite && heures ? `→ ${heures}` : heures };
  }).filter((x) => x.a > x.de).sort((x, y) => x.de - y.de);
  let groupe = [], fin = -1;
  const clore = () => { const n = Math.max(0, ...groupe.map((x) => x.rang + 1)); groupe.forEach((x) => { x.sur = n; }); groupe = []; };
  for (const x of places) {
    if (x.de >= fin) { clore(); fin = -1; }
    const pris = groupe.filter((y) => y.a > x.de).map((y) => y.rang);
    x.rang = 0;
    while (pris.includes(x.rang)) x.rang += 1;
    groupe.push(x);
    fin = Math.max(fin, x.a);
  }
  clore();
  return places;
}

// Une colonne par jour, chaque élément à son heure. En haut : ceux sans heure, sur plusieurs jours puis sur un seul.
export function vueSemaine({ debut, elements, surJour, sansHeure }) {
  const aujourdhui = jour(new Date());
  const dates = Array.from({ length: 7 }, (_, i) => plus(debut, i));
  const longs = elements.filter((e) => !e.debut && e.fin > e.date && e.date <= dates[6] && e.fin >= dates[0]);
  const jours = dates.map((date) => {
    return {
      date,
      libres: elements.filter((e) => !e.debut && e.date === date && e.fin === date),
      places: placer(elements.filter((e) => e.debut && e.date <= date && e.fin >= date), date),
    };
  });
  const toutes = jours.flatMap((j) => j.places);
  // La grille s'agrandit pour montrer les vrais débuts et fins, pas les nuits d'un long week-end.
  const bouts = toutes.filter((x) => !x.suite || !x.suivie);
  const de = Math.min(7, ...bouts.map((x) => Math.floor((x.suite ? Math.max(x.a - 30, 0) : x.de) / 60)));
  const a = Math.max(21, ...bouts.map((x) => Math.ceil((x.suivie ? Math.min(x.de + 30, 1440) : x.a) / 60)));
  const bloc = (e, style = '', serre, heures) => h('button', {
    type: 'button', class: `seance ${e.classe || ''}${serre ? ' serree' : ''}`, style: `${e.style || ''};${style}`,
    'aria-label': e.etiquette, onclick: e.ouvrir,
  }, e.titre, heures && h('small', {}, heures));
  const colonnes = (e) => {
    const du = dates.findIndex((d) => d >= e.date);
    return `grid-column:${du + 1} / span ${dates.filter((d) => d >= e.date && d <= e.fin).length}`;
  };
  const marque = (date) => (date === aujourdhui ? ' aujourdhui' : '');
  return h('div', { class: 'grille' },
    h('span', {}), jours.map(({ date }) => h('button', {
      type: 'button', class: 'tete' + marque(date), 'aria-label': `Détail du ${ecrire(date, { weekday: 'long', day: 'numeric', month: 'long' })}`, onclick: () => surJour(date),
    }, ecrire(date, { weekday: 'narrow' }), h('span', { class: 'numero' }, String(Number(date.slice(8)))))),
    longs.length > 0 && h('div', { class: 'longs' }, longs.map((e) => bloc(e, colonnes(e)))),
    jours.some((j) => j.libres.length) && [h('span', { class: 'heure-libre' }, sansHeure),
      jours.map((j) => h('div', { class: 'libre' + marque(j.date) }, j.libres.map((e) => bloc(e))))],
    h('div', { class: 'heures', style: `--n:${a - de}` }, Array.from({ length: a - de }, (_, i) => h('span', {}, `${de + i}h`))),
    jours.map((j) => h('div', { class: 'colonne' + marque(j.date), style: `--n:${a - de}` }, j.places.map((x) => {
      const haut = Math.max(x.de, de * 60), bas = Math.min(x.a, a * 60);
      return bloc(x.e, `--de:${(haut - de * 60) / 60};--duree:${(bas - haut) / 60};left:${(100 * x.rang) / x.sur}%;width:${100 / x.sur}%`, x.sur > 1, x.heures);
    }))));
}

// Mois entier : une barre par élément, sans détail.
export function vueMois({ mois, elements, surJour }) {
  const aujourdhui = jour(new Date());
  const cases = [];
  for (let date = lundi(`${mois}-01`); date.slice(0, 7) <= mois || cases.length % 7; date = plus(date, 1)) {
    const duJour = elements.filter((e) => e.date <= date && e.fin >= date);
    const premier = cases.length % 7 === 0;
    // Sur plusieurs jours, la barre se prolonge et le titre n'est écrit qu'au début de chaque ligne.
    const suite = (e) => (e.date < date && !premier ? ' suite' : '') + (e.fin > date ? ' suivie' : '');
    cases.push(h('button', {
      type: 'button',
      class: 'case-jour' + (date === aujourdhui ? ' aujourdhui' : '') + (date.slice(0, 7) === mois ? '' : ' hors-mois'),
      'aria-label': `${ecrire(date, { weekday: 'long', day: 'numeric', month: 'long' })} : ${duJour.map((e) => e.titre).join(', ') || 'rien de prévu'}`,
      onclick: () => surJour(date),
    }, h('span', { class: 'numero' }, String(Number(date.slice(8)))),
    duJour.slice(0, 3).map((e) => h('span', { class: `barre ${e.classe || ''}${suite(e)}`, style: e.style }, suite(e).startsWith(' suite') ? '' : e.titre)),
    duJour.length > 3 && h('span', { class: 'reste' }, `+${duJour.length - 3}`)));
  }
  return h('div', { class: 'calendrier' }, ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((j) => h('span', { class: 'entete-jour', 'aria-hidden': 'true' }, j)), cases);
}
