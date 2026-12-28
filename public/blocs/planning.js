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

// Les deux vues reçoivent des éléments déjà triés :
// { date, fin (dernier jour), debut ('HH:MM' ou ''), duree (minutes), titre, etiquette, classe, style, ouvrir }

// Éléments qui se chevauchent : côte à côte dans la colonne.
function placer(elements) {
  const places = elements.map((e) => {
    const de = minutes(e.debut);
    return { e, de, a: Math.min(de + Math.max(e.duree || 60, 30), 1440) };
  });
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

// Une colonne par jour, chaque élément à son heure. En haut : ceux de plusieurs jours, puis ceux sans heure.
export function vueSemaine({ debut, elements, surJour, sansHeure }) {
  const aujourdhui = jour(new Date());
  const dates = Array.from({ length: 7 }, (_, i) => plus(debut, i));
  const longs = elements.filter((e) => e.fin > e.date && e.date <= dates[6] && e.fin >= dates[0]);
  const jours = dates.map((date) => {
    const duJour = elements.filter((e) => e.date === date && e.fin === date);
    return { date, libres: duJour.filter((e) => !e.debut), places: placer(duJour.filter((e) => e.debut)) };
  });
  const toutes = jours.flatMap((j) => j.places);
  const de = Math.min(7, ...toutes.map((x) => Math.floor(x.de / 60)));
  const a = Math.max(21, ...toutes.map((x) => Math.ceil(x.a / 60)));
  const bloc = (e, style = '', serre) => h('button', {
    type: 'button', class: `seance ${e.classe || ''}${serre ? ' serree' : ''}`, style: `${e.style || ''};${style}`,
    'aria-label': e.etiquette, onclick: e.ouvrir,
  }, e.titre);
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
    jours.map((j) => h('div', { class: 'colonne' + marque(j.date), style: `--n:${a - de}` }, j.places.map((x) =>
      bloc(x.e, `--de:${(x.de - de * 60) / 60};--duree:${(x.a - x.de) / 60};left:${(100 * x.rang) / x.sur}%;width:${100 / x.sur}%`, x.sur > 1)))));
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
