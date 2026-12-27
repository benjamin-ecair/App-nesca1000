// Liste de travaux commune.
import { h, ligne, vide, ajoutRapide, formulaire, champ, pastilleDate } from '../ui.js';

function monter(el, { collection }) {
  const col = collection('travaux');
  const zone = h('div', { class: 'zone' });
  el.append(ajoutRapide('Ajouter un travail à faire', (titre) => col.ajouter({ titre, detail: '', date: '', fait: false })), zone);

  const ouvrir = (t) => formulaire('Travail à faire', [
    champ('Titre', h('input', { name: 'titre', value: t.titre, required: true })),
    champ('Détails', h('textarea', { name: 'detail', value: t.detail })),
    champ('Date cible', h('input', { type: 'date', name: 'date', value: t.date })),
  ], (v) => col.modifier(t.id, v), () => col.supprimer(t.id));

  return col.ecouter((docs) => {
    const groupe = (titre, liste) => liste.length && h('section', { class: 'groupe' }, h('h2', {}, titre),
      h('ul', {}, liste.map((t) => ligne({
        fait: t.fait, titre: t.titre, details: [t.detail.split('\n')[0].slice(0, 80), pastilleDate(t.date, t.fait)],
        cocher: (fait) => col.modifier(t.id, { fait }), ouvrir: () => ouvrir(t),
      }))));
    // Les dates les plus proches d'abord, puis les travaux sans date.
    const aFaire = docs.filter((t) => !t.fait).sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
    zone.replaceChildren(...[
      !docs.length && vide('Aucun travail prévu pour le moment.'),
      groupe('À faire', aFaire), groupe('Terminés', docs.filter((t) => t.fait)),
    ].filter(Boolean));
  });
}

export default { id: 'travaux', nom: 'Travaux', icone: 'travaux', monter };
