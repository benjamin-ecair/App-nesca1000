// Notes et listes personnalisées, partagées ou privées, avec une date facultative.
import { h, ligne, vide, ajoutRapide, formulaire, fenetre, champ, choixPartage, pastilleDate } from '../ui.js';
import { EFFACER } from '../donnees.js';

const nouvelId = () => crypto.randomUUID().slice(0, 8);
const ranger = (elements) => Object.entries(elements).map(([id, e]) => ({ id, ...e })).sort((a, b) => a.ordre - b.ordre);

function monter(el, { collection, moi, autre }) {
  const col = collection('notes');
  const zone = h('div', { class: 'zone' });
  let notes = [];
  let filtre = 'tout';
  let suivre = () => {}; // met à jour la liste ouverte
  const filtres = h('div', { class: 'puces', role: 'group', 'aria-label': 'Afficher' });
  el.append(h('div', { class: 'deux' },
    h('button', { class: 'principal', onclick: () => editer('note') }, 'Nouvelle note'),
    h('button', { class: 'secondaire', onclick: () => editer('liste') }, 'Nouvelle liste')), filtres, zone);

  function editer(type, n) {
    const liste = type === 'liste';
    const d = formulaire(n ? 'Modifier' : liste ? 'Nouvelle liste' : 'Nouvelle note', [
      champ('Titre', h('input', { name: 'titre', value: n?.titre || '', required: true })),
      !(liste && n) && champ(liste ? 'Éléments, un par ligne' : 'Texte', h('textarea', { name: 'texte', value: n?.texte || '' })),
      champ('Date cible (facultatif)', h('input', { type: 'date', name: 'date', value: n?.date || '' })),
      choixPartage(n ? n.acces.length > 1 : false, autre, !n || n.auteur === moi),
    ], ({ partage, ...v }) => {
      if (n) return col.modifier(n.id, { ...v, ...(partage && { acces: col.acces(partage === 'oui') }) });
      if (liste) {
        v.elements = Object.fromEntries(v.texte.split('\n').map((t) => t.trim()).filter(Boolean)
          .map((texte, ordre) => [nouvelId(), { texte, fait: false, ordre }]));
        delete v.texte;
      }
      col.ajouter({ type, ...v }, { partage: partage === 'oui' });
    }, n && (() => col.supprimer(n.id)));
    return d;
  }

  function ouvrirListe(id) {
    const ul = h('ul', {});
    const infos = h('p', { class: 'details' });
    const n = () => notes.find((x) => x.id === id);
    const d = fenetre(n().titre, infos, ul,
      ajoutRapide('Ajouter un élément', (texte) => col.modifier(id, { [`elements.${nouvelId()}`]: { texte, fait: false, ordre: Date.now() } })),
      h('button', { type: 'button', class: 'secondaire', onclick: () => { d.close(); editer('liste', n()); } }, 'Titre, date et partage'));
    suivre = () => {
      if (!n()) return d.close();
      infos.replaceChildren(...etiquettes(n()));
      const elements = ranger(n().elements);
      ul.hidden = !elements.length;
      ul.replaceChildren(...elements.map((e) => {
        const li = ligne({ fait: e.fait, titre: e.texte, cocher: (fait) => col.modifier(id, { [`elements.${e.id}.fait`]: fait }), ouvrir: () => renommer(id, e) });
        li.append(h('button', { type: 'button', class: 'lien danger', 'aria-label': `Retirer ${e.texte}`, onclick: () => col.modifier(id, { [`elements.${e.id}`]: EFFACER }) }, 'Retirer'));
        return li;
      }));
    };
    d.addEventListener('close', () => { suivre = () => {}; });
    suivre();
  }
  const renommer = (id, e) => formulaire('Élément', champ('Texte', h('input', { name: 'texte', value: e.texte, required: true })),
    (v) => col.modifier(id, { [`elements.${e.id}.texte`]: v.texte }));

  const etiquettes = (n) => [
    h('span', { class: 'pastille' + (n.acces.length > 1 ? '' : ' prive') }, n.acces.length > 1 ? `Partagé avec ${autre}` : 'Privé'),
    pastilleDate(n.date),
  ].filter(Boolean);

  function afficher() {
    filtres.replaceChildren(...[['tout', 'Tout'], ['partage', 'Partagé'], ['prive', 'Privé']].map(([v, t]) =>
      h('button', { class: 'puce', 'aria-pressed': String(filtre === v), onclick: () => { filtre = v; afficher(); } }, t)));
    const visibles = notes.filter((n) => filtre === 'tout' || (n.acces.length > 1) === (filtre === 'partage')).reverse();
    zone.replaceChildren(...(visibles.length ? visibles.map((n) => {
      const elements = n.type === 'liste' ? ranger(n.elements) : [];
      const apercu = n.type === 'liste'
        ? `${elements.filter((e) => e.fait).length} sur ${elements.length} fait` + elements.filter((e) => !e.fait).slice(0, 3).map((e) => `\n• ${e.texte}`).join('')
        : n.texte;
      return h('button', { class: 'carte', onclick: () => (n.type === 'liste' ? ouvrirListe(n.id) : editer('note', n)) },
        h('h2', {}, n.titre), apercu && h('p', {}, apercu), h('span', { class: 'details' }, etiquettes(n)));
    }) : [vide('Rien ici pour le moment.')]));
  }

  return col.ecouter((docs) => { notes = docs; afficher(); suivre(); });
}

export default { id: 'notes', nom: 'Notes', icone: 'notes', monter };
