// Liste de courses commune. Le document « reglages » garde les magasins et les habitudes.
import { h, ligne, vide, ajoutRapide, formulaire, fenetre, confirmer, champ, choix, pastilleDate, toast } from '../ui.js';
import { RAYONS, normaliser, trouverRayon, lireSaisie } from './rayons.js';

const DEPART = { type: 'reglages', magasins: ['Carrefour', 'Leroy Merlin', 'Marché'], choisis: [], habitudes: {} };
const cle = (nom) => normaliser(nom).replace(/ /g, '_') || '_';

function monter(el, { collection }) {
  const col = collection('courses');
  let articles = [];
  let reglages = DEPART;
  let charge = false;

  function regler(champs) {
    if (!reglages.id) {
      col.ajouter(DEPART, { id: 'reglages' });
      reglages = { ...DEPART, id: 'reglages' };
    }
    col.modifier('reglages', champs);
  }
  const habitude = (nom) => reglages.habitudes?.[cle(nom)] || {};

  const magasins = h('div', { class: 'puces', role: 'group', 'aria-label': 'Magasins' });
  const zone = h('div', { class: 'zone' });
  el.append(
    h('section', { class: 'groupe' }, h('h2', {}, 'Où fait-on les courses ?'), magasins),
    ajoutRapide('Ajouter, par exemple 2 kg pommes', (texte) => {
      const { nom, quantite } = lireSaisie(texte);
      const connu = habitude(nom);
      col.ajouter({
        nom, quantite, marque: connu.marque || '', rayon: connu.rayon || trouverRayon(nom),
        magasin: reglages.choisis.length === 1 ? reglages.choisis[0] : '', date: '', fait: false,
      });
    }),
    zone,
  );

  function ouvrirArticle(a) {
    const marques = [...new Set([...Object.values(reglages.habitudes || {}).map((x) => x.marque), ...articles.map((x) => x.marque)])].filter(Boolean).sort();
    formulaire('Article', [
      champ('Nom', h('input', { name: 'nom', value: a.nom, required: true })),
      h('div', { class: 'deux' },
        champ('Quantité', h('input', { name: 'quantite', value: a.quantite, placeholder: '2, 500 g…' })),
        champ('Marque', h('input', { name: 'marque', value: a.marque, list: 'marques', autocomplete: 'off' }))),
      h('datalist', { id: 'marques' }, marques.map((m) => h('option', { value: m }))),
      champ('Rayon', choix('rayon', RAYONS.map((r) => [r, r]), a.rayon)),
      champ('Magasin', choix('magasin', [['', 'Peu importe'], ...[...new Set([...reglages.magasins, a.magasin])].filter(Boolean).map((m) => [m, m])], a.magasin)),
      champ('Date cible', h('input', { type: 'date', name: 'date', value: a.date })),
    ], (v) => {
      col.modifier(a.id, v);
      // Retenu pour la prochaine fois que cet article est ajouté.
      regler({ [`habitudes.${cle(v.nom)}`]: { rayon: v.rayon, marque: v.marque } });
    }, () => col.supprimer(a.id));
  }

  function gererMagasins() {
    const liste = h('ul', {});
    const dessiner = () => liste.replaceChildren(...reglages.magasins.map((m) => h('li', { class: 'ligne' },
      h('span', { class: 'texte' }, m),
      h('button', {
        type: 'button', class: 'lien danger', 'aria-label': `Retirer ${m}`,
        onclick: () => { changer({ magasins: reglages.magasins.filter((x) => x !== m), choisis: reglages.choisis.filter((x) => x !== m) }); },
      }, 'Retirer'))));
    const changer = (champs) => { regler(champs); reglages = { ...reglages, ...champs }; dessiner(); afficher(); };
    dessiner();
    fenetre('Magasins', liste, ajoutRapide('Ajouter un magasin', (nom) => {
      if (reglages.magasins.some((m) => normaliser(m) === normaliser(nom))) return toast('Ce magasin existe déjà');
      changer({ magasins: [...reglages.magasins, nom], choisis: [...reglages.choisis, nom] });
    }));
  }

  async function vider(liste, question, action) {
    if (await confirmer(question, action)) col.modifierLot(liste.map((a) => a.id));
  }

  function afficher() {
    const { choisis } = reglages;
    magasins.replaceChildren(
      ...reglages.magasins.map((m) => h('button', {
        type: 'button', class: 'puce', 'aria-pressed': String(choisis.includes(m)),
        onclick: () => regler({ choisis: choisis.includes(m) ? choisis.filter((x) => x !== m) : [...choisis, m] }),
      }, m)),
      h('button', { type: 'button', class: 'puce', onclick: gererMagasins }, 'Modifier…'));

    if (!charge) return;
    const visibles = articles.filter((a) => !choisis.length || !a.magasin || choisis.includes(a.magasin));
    const ailleurs = articles.length - visibles.length;
    const faits = articles.filter((a) => a.fait);
    const rangee = (a) => ligne({
      fait: a.fait, titre: a.nom,
      details: [[a.quantite, a.marque, choisis.length !== 1 && a.magasin].filter(Boolean).join(' · '), pastilleDate(a.date, a.fait)],
      cocher: (fait) => col.modifier(a.id, { fait }), ouvrir: () => ouvrirArticle(a),
    });
    const groupe = (titre, liste) => liste.length && h('section', { class: 'groupe' }, h('h2', {}, titre), h('ul', {}, liste.map(rangee)));

    zone.replaceChildren(...[
      !visibles.length && vide(ailleurs ? 'Rien à prendre dans ces magasins.' : 'La liste est vide. Ajoutez un premier article ci-dessus.'),
      ...RAYONS.map((r) => groupe(r, visibles.filter((a) => !a.fait && a.rayon === r))),
      groupe('Dans le panier', visibles.filter((a) => a.fait)),
      ailleurs > 0 && h('p', { class: 'discret' }, `${ailleurs} article${ailleurs > 1 ? 's' : ''} pour d'autres magasins.`),
      articles.length > 0 && h('div', { class: 'actions' },
        faits.length > 0 && h('button', { class: 'lien', onclick: () => col.modifierLot(faits.map((a) => a.id), { fait: false }) }, 'Tout décocher'),
        faits.length > 0 && h('button', { class: 'lien', onclick: () => vider(faits, `Retirer ${faits.length > 1 ? `les ${faits.length} articles cochés` : "l'article coché"} ?`, 'Retirer') }, 'Retirer les cochés'),
        h('button', { class: 'lien danger', onclick: () => vider(articles, 'Vider toute la liste, tous magasins compris ?', 'Tout vider') }, 'Vider la liste')),
    ].filter(Boolean));
  }

  afficher();
  return col.ecouter((docs) => {
    charge = true;
    reglages = docs.find((d) => d.id === 'reglages') || reglages;
    articles = docs.filter((d) => d.id !== 'reglages');
    afficher();
  });
}

export default { id: 'courses', nom: 'Courses', icone: 'courses', monter };
