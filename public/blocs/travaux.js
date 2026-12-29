// Liste de travaux commune : date cible, travaux à finir avant, consommables à envoyer dans Courses.
import { h, ligne, vide, ajoutRapide, formulaire, champ, choix, pastilleDate, icone, toast } from '../ui.js';
import { EFFACER } from '../donnees.js';
import { cle, lireSaisie, normaliser } from './rayons.js';

const MAGASIN = 'Leroy Merlin';
const RAYON = 'Bricolage et jardin';

function monter(el, { collection }) {
  const col = collection('travaux');
  const courses = collection('courses');
  let travaux = [];
  let articles = null; // liste de courses, null tant qu'elle n'est pas chargée
  let rafraichir = () => {}; // redessine les consommables de la fiche ouverte
  const zone = h('div', { class: 'zone' });
  el.append(ajoutRapide('Ajouter un travail à faire', (titre) => col.ajouter({ titre, detail: '', date: '', fait: false })), zone);

  const trouver = (id) => travaux.find((t) => t.id === id);
  // Les travaux à finir avant celui-ci. Un travail supprimé ne bloque plus rien.
  const avant = (t) => (t.apres || []).map(trouver).filter(Boolean);
  const attendus = (t) => avant(t).filter((x) => !x.fait);
  // Vrai si « t » attend « id », directement ou non.
  const attend = (t, id, vus = new Set()) => !vus.has(t.id) && !!vus.add(t.id)
    && avant(t).some((x) => x.id === id || attend(x, id, vus));

  function champAvant(t, choisis) {
    // Un travail qui attend déjà celui-ci n'est pas proposé : les deux se bloqueraient.
    const possibles = travaux.filter((x) => x.id !== t.id && (choisis.has(x.id) || (!x.fait && !attend(x, t.id))));
    const suivants = travaux.filter((x) => x.apres?.includes(t.id) && !x.fait);
    return h('div', { class: 'champ', role: 'group', 'aria-label': 'À faire après' }, h('span', {}, 'À faire après'),
      possibles.length
        ? h('div', { class: 'puces' }, possibles.map((x) => h('button', {
          type: 'button', class: 'puce', 'aria-pressed': String(choisis.has(x.id)),
          onclick: (e) => {
            if (!choisis.delete(x.id)) choisis.add(x.id);
            e.currentTarget.setAttribute('aria-pressed', String(choisis.has(x.id)));
          },
        }, x.titre)))
        : h('p', { class: 'discret' }, 'Aucun autre travail à attendre.'),
      suivants.length > 0 && h('p', { class: 'discret' }, `Attendu par : ${suivants.map((x) => x.titre).join(', ')}`));
  }

  // Les consommables s'enregistrent tout de suite, sans attendre « Enregistrer ».
  function champConsommables(id) {
    const reglages = articles?.find((a) => a.id === 'reglages');
    const connus = reglages?.magasins || [];
    const defaut = connus.find((m) => normaliser(m) === normaliser(MAGASIN)) || MAGASIN;
    const magasin = choix(null, [...new Set([defaut, ...connus])].map((m) => [m, m]), defaut);
    const saisie = h('input', {
      placeholder: 'Par exemple 2 pots de peinture', 'aria-label': 'Ajouter un consommable', autocomplete: 'off', enterkeyhint: 'done',
      onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); ajouter(); } },
    });
    const liste = h('ul', {});
    const choixMagasin = champ('Magasin pour la liste de courses', magasin);

    function ajouter() {
      const texte = saisie.value.trim();
      if (texte) col.modifier(id, { [`consommables.c${Date.now()}`]: lireSaisie(texte) });
      saisie.value = '';
    }
    function envoyer(k, { nom, quantite }) {
      const habitude = articles?.find((a) => a.id === 'reglages')?.habitudes?.[cle(nom)] || {};
      const course = courses.ajouter({
        nom, quantite, marque: habitude.marque || '', rayon: habitude.rayon || RAYON, magasin: magasin.value, date: '', fait: false,
      });
      col.modifier(id, { [`consommables.${k}.course`]: course });
      toast(`Ajouté aux courses (${magasin.value})`);
    }
    function etat(k, c) {
      const article = articles?.find((a) => a.id === c.course);
      if (c.course && (article || !articles)) return h('span', { class: 'pastille' }, article?.fait ? 'Dans le panier' : 'Dans les courses');
      return h('button', { type: 'button', class: 'lien', 'aria-label': `Ajouter ${c.nom} aux courses`, onclick: () => envoyer(k, c) },
        c.course ? 'Racheter' : '+ Courses');
    }
    rafraichir = () => {
      const lignes = Object.entries(trouver(id)?.consommables || {}).sort(([a], [b]) => a.localeCompare(b));
      liste.hidden = choixMagasin.hidden = !lignes.length;
      liste.replaceChildren(...lignes.map(([k, c]) => h('li', { class: 'ligne consommable' },
        h('span', { class: 'texte' }, h('span', { class: 'titre' }, c.nom), c.quantite && h('span', { class: 'details' }, c.quantite)),
        etat(k, c),
        h('button', {
          type: 'button', class: 'lien danger', 'aria-label': `Retirer ${c.nom}`,
          onclick: () => col.modifier(id, { [`consommables.${k}`]: EFFACER }),
        }, '✕'))));
    };
    rafraichir();
    return {
      ajouter,
      champ: h('div', { class: 'champ', role: 'group', 'aria-label': 'Consommables' }, h('span', {}, 'Consommables'), liste,
        h('div', { class: 'ajout' }, saisie,
          h('button', { type: 'button', class: 'rond', 'aria-label': 'Ajouter le consommable', onclick: () => { ajouter(); saisie.focus(); } }, icone('plus'))),
        choixMagasin),
    };
  }

  function ouvrir(t) {
    const choisis = new Set(avant(t).map((x) => x.id));
    const consommables = champConsommables(t.id);
    formulaire('Travail à faire', [
      champ('Titre', h('input', { name: 'titre', value: t.titre, required: true })),
      champ('Date cible', h('input', { type: 'date', name: 'date', value: t.date })),
      champAvant(t, choisis),
      consommables.champ,
      champ('Détails', h('textarea', { name: 'detail', class: 'court', value: t.detail })),
    ], (v) => {
      consommables.ajouter(); // un consommable tapé mais pas encore ajouté n'est pas perdu
      col.modifier(t.id, { ...v, apres: [...choisis] });
    }, () => col.supprimer(t.id)).addEventListener('close', () => { rafraichir = () => {}; });
  }

  function details(t) {
    const bloquants = t.fait ? [] : attendus(t);
    const tropTot = t.date && bloquants.find((x) => x.date > t.date);
    const n = Object.keys(t.consommables || {}).length;
    return [
      t.detail.split('\n')[0].slice(0, 80),
      pastilleDate(t.date, t.fait) || (!t.fait && h('span', { class: 'invite' }, 'Ajouter une date')),
      bloquants.length > 0 && h('span', {}, `Après : ${bloquants.map((x) => x.titre).join(', ')}`),
      tropTot && h('span', { class: 'pastille retard' }, `Prévu avant « ${tropTot.titre} »`),
      n > 0 && h('span', {}, `${n} consommable${n > 1 ? 's' : ''}`),
    ];
  }

  function afficher() {
    const groupe = (titre, liste) => liste.length && h('section', { class: 'groupe' }, h('h2', {}, titre),
      h('ul', {}, liste.map((t) => ligne({
        fait: t.fait, titre: t.titre, details: details(t),
        cocher: (fait) => col.modifier(t.id, { fait }), ouvrir: () => ouvrir(t),
      }))));
    // Les dates les plus proches d'abord, puis les travaux sans date.
    const aFaire = travaux.filter((t) => !t.fait).sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
    zone.replaceChildren(...[
      !travaux.length && vide('Aucun travail prévu pour le moment.'),
      groupe('À faire', aFaire.filter((t) => !attendus(t).length)),
      groupe("En attente d'un autre travail", aFaire.filter((t) => attendus(t).length)),
      groupe('Terminés', travaux.filter((t) => t.fait)),
    ].filter(Boolean));
  }

  const arrets = [
    col.ecouter((docs) => { travaux = docs; afficher(); rafraichir(); }),
    courses.ecouter((docs) => { articles = docs; rafraichir(); }),
  ];
  return () => arrets.forEach((arreter) => arreter());
}

export default { id: 'travaux', nom: 'Travaux', icone: 'travaux', monter };
