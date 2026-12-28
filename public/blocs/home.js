// Raccourcis vers d'autres applis, enregistrés dans Firestore (aucun nom d'appli dans le code).
import { h, icone, vide, formulaire, champ, choix, choixPartage, toast } from '../ui.js';

const ICONES = [['home', 'Maison'], ['aspirateur', 'Ménage'], ['climat', 'Climat'], ['banque', 'Banque'], ['portier', 'Portier']];

// Accepte le lien d'une fiche Google Play ou directement le nom du paquet.
function lirePaquet(texte) {
  const paquet = texte.match(/[?&]id=([\w.]+)/)?.[1] || texte;
  return /^\w+(\.\w+)+$/.test(paquet) ? paquet : null;
}
const lienSur = (texte) => /^https:\/\/[^\s]+$/.test(texte);

function lien(r) {
  if (r.android && /Android/.test(navigator.userAgent)) {
    // Ouvre l'appli ; si Android refuse ou si elle est absente, Chrome affiche sa fiche Google Play.
    return { href: `intent:#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=${r.android};end` };
  }
  return { href: r.iphone || `https://play.google.com/store/apps/details?id=${r.android}`, target: '_blank', rel: 'noopener' };
}

function monter(el, { collection, moi, autre }) {
  const col = collection('raccourcis');
  let raccourcis = [];
  let modifier = false;
  const zone = h('div', { class: 'zone' });
  const pied = h('div', { class: 'actions' });
  el.append(zone, pied);

  // « saisie » : valeurs à remettre dans le formulaire après une erreur.
  const editer = (r, saisie = r) => formulaire(r ? 'Raccourci' : 'Nouveau raccourci', [
    champ('Nom', h('input', { name: 'nom', value: saisie?.nom || '', required: true })),
    champ('Icône', choix('icone', ICONES, saisie?.icone || 'home')),
    champ('Android : lien Google Play', h('input', { name: 'android', value: saisie?.android || '', autocomplete: 'off', autocapitalize: 'off' })),
    champ('iPhone : lien de l’appli ou de l’App Store', h('input', { name: 'iphone', value: saisie?.iphone || '', inputmode: 'url', autocomplete: 'off', autocapitalize: 'off' })),
    choixPartage(r ? r.acces.length > 1 : true, autre, !r || r.auteur === moi),
  ], ({ partage, ...v }) => {
    const paquet = v.android && lirePaquet(v.android);
    const erreur = !v.android && !v.iphone ? 'Indiquez au moins un lien'
      : v.android && !paquet ? 'Le lien Google Play n’est pas reconnu'
        : v.iphone && !lienSur(v.iphone) ? 'Le lien iPhone doit commencer par https://' : '';
    if (erreur) { editer(r, v); return toast(erreur); }
    v.android = paquet;
    if (!r) return col.ajouter(v, { partage: partage === 'oui' });
    col.modifier(r.id, { ...v, ...(partage && { acces: col.acces(partage === 'oui') }) });
  }, r && (() => col.supprimer(r.id)));

  function afficher() {
    if (!raccourcis.length) modifier = false;
    const contenu = (r) => [h('span', { class: 'rond clair' }, icone(ICONES.some(([i]) => i === r.icone) ? r.icone : 'home')),
      h('strong', {}, r.nom), modifier && h('span', { class: 'discret' }, 'Modifier'),
      !modifier && r.acces.length < 2 && h('span', { class: 'pastille prive' }, 'Privé')];
    zone.replaceChildren(raccourcis.length
      ? h('div', { class: 'applis' }, raccourcis.map((r) => (modifier
        ? h('button', { type: 'button', class: 'appli', onclick: () => editer(r) }, contenu(r))
        : h('a', { class: 'appli', ...lien(r) }, contenu(r)))))
      : vide('Aucun raccourci. Ajoutez vos applis de la maison ci-dessous.'));
    pied.replaceChildren(...[
      h('button', { class: 'lien', onclick: () => editer() }, 'Ajouter un raccourci'),
      raccourcis.length > 0 && h('button', { class: 'lien', onclick: () => { modifier = !modifier; afficher(); } }, modifier ? 'Terminé' : 'Modifier'),
    ].filter(Boolean));
  }

  return col.ecouter((docs) => { raccourcis = docs; afficher(); });
}

export default { id: 'home', nom: 'Home', icone: 'home', monter };
