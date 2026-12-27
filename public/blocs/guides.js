// Pages HTML importées depuis le téléphone ou l'ordinateur, gardées dans Firestore
// (donc privées) et affichées à l'identique dans un cadre isolé du reste de l'appli.
import { h, icone, vide, formulaire, champ, choixPartage, toast } from '../ui.js';

const TAILLE_MAX = 900000; // Firestore refuse les documents de plus de 1 Mo.

// Le cadre isolé n'a pas de mémoire : ce script lui en fournit une, confiée à l'appli.
const memoireDuCadre = (depart) => `<script>(() => {
  const m = ${JSON.stringify(depart).replace(/</g, '\\u003c')};
  const dire = (cle, valeur) => parent.postMessage({ cle, valeur }, '*');
  Object.defineProperty(window, 'localStorage', { value: {
    getItem: (k) => (Object.hasOwn(m, k) ? m[k] : null),
    setItem: (k, v) => { v = String(v); if (m[k] !== v) { m[k] = v; dire(k, v); } },
    removeItem: (k) => { delete m[k]; dire(k, null); },
  } });
})();<\/script>`;

function monter(el, { collection, moi, autre }) {
  const col = collection('guides');
  const zone = h('div', { class: 'zone' });
  const fichier = h('input', { type: 'file', accept: '.html,.htm,text/html', hidden: true, onchange: importer });
  el.append(zone, fichier, h('button', { class: 'secondaire', onclick: () => fichier.click() }, 'Importer un guide (fichier HTML)'));
  let guides = [];
  let fermer = () => {};

  async function importer() {
    const f = fichier.files[0];
    fichier.value = '';
    if (!f) return;
    const html = await f.text();
    if (new Blob([html]).size > TAILLE_MAX) return toast('Ce fichier est trop lourd (900 Ko au plus).');
    const titre = new DOMParser().parseFromString(html, 'text/html').title.trim() || f.name;
    formulaire('Nouveau guide', [
      champ('Titre', h('input', { name: 'titre', value: titre, required: true })), choixPartage(true, autre),
    ], (v) => col.ajouter({ titre: v.titre, html, memoire: '{}' }, { partage: v.partage === 'oui' }));
  }

  const regler = (g) => formulaire('Guide', [
    champ('Titre', h('input', { name: 'titre', value: g.titre, required: true })),
    choixPartage(g.acces.length > 1, autre, g.auteur === moi),
  ], (v) => col.modifier(g.id, { titre: v.titre, ...(v.partage && { acces: col.acces(v.partage === 'oui') }) }),
  () => col.supprimer(g.id));

  function lire(g) {
    // Le thème clair ou sombre reste propre à chaque téléphone ; le reste est synchronisé.
    const cleTheme = `guide-theme-${g.id}`;
    const memoire = { ...JSON.parse(g.memoire), ...JSON.parse(localStorage.getItem(cleTheme) || '{}') };
    const script = memoireDuCadre(memoire);
    const cadre = h('iframe', { title: g.titre, sandbox: 'allow-scripts allow-modals allow-popups', allow: 'web-share; clipboard-write' });
    cadre.srcdoc = /<head[^>]*>/i.test(g.html) ? g.html.replace(/<head[^>]*>/i, (t) => t + script) : script + g.html;

    function recevoir(e) {
      const { cle, valeur } = e.data || {};
      if (e.source !== cadre.contentWindow || typeof cle !== 'string') return;
      if (/theme/i.test(cle)) return localStorage.setItem(cleTheme, JSON.stringify({ [cle]: valeur }));
      // On part de la dernière version reçue, pour garder ce que l'autre a changé ailleurs.
      const m = JSON.parse(guides.find((x) => x.id === g.id)?.memoire || '{}');
      if (valeur === null) delete m[cle]; else m[cle] = String(valeur);
      col.modifier(g.id, { memoire: JSON.stringify(m) });
    }
    const lecteur = h('div', { class: 'lecteur' },
      h('header', {}, h('button', { class: 'lien', onclick: () => history.back() }, icone('retour'), 'Guides')), cadre);
    // Le bouton « retour » du téléphone ferme aussi le guide.
    history.pushState({ guide: g.id }, '');
    addEventListener('message', recevoir);
    addEventListener('popstate', enlever);
    function enlever() {
      removeEventListener('message', recevoir);
      removeEventListener('popstate', enlever);
      lecteur.remove();
      fermer = () => {};
    }
    fermer = enlever;
    document.body.append(lecteur);
  }

  const arreter = col.ecouter((docs) => {
    guides = docs;
    zone.replaceChildren(docs.length
      ? h('section', { class: 'groupe' }, h('ul', {}, docs.map((g) => h('li', { class: 'ligne' },
        h('button', { class: 'texte', onclick: () => lire(g) }, h('span', { class: 'titre' }, g.titre),
          g.acces.length < 2 && h('span', { class: 'details' }, h('span', { class: 'pastille prive' }, 'Privé'))),
        h('button', { class: 'lien', 'aria-label': `Réglages de ${g.titre}`, onclick: () => regler(g) }, icone('points'))))))
      : vide('Aucun guide. Importez un fichier HTML : il restera visible de vous seuls.'));
  });
  return () => { arreter(); fermer(); };
}

export default { id: 'guides', nom: 'Guides', icone: 'guides', monter };
