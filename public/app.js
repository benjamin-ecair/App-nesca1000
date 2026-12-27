// Le socle : connexion, navigation, installation, mises à jour.
import * as D from './donnees.js';
import { h, icone, toast, fenetre, champ, confirmer } from './ui.js';
import blocs from './blocs/liste.js';

const racine = document.getElementById('app');
const installee = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const iphone = /iPhone|iPad/.test(navigator.userAgent);
let fermerBloc = () => {};
let arreterMembres = () => {};
let session = null; // { moi, membres }
let invitation = null; // proposition d'installation (Android)

addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invitation = e; });

const MESSAGES = {
  'auth/invalid-credential': 'Adresse ou mot de passe incorrect.',
  'auth/invalid-email': "Cette adresse n'est pas valide.",
  'auth/network-request-failed': 'Pas de connexion internet.',
  'auth/too-many-requests': 'Trop d’essais. Réessayez dans quelques minutes.',
  'auth/admin-restricted-operation': "Ce compte n'est pas autorisé.",
  'auth/operation-not-allowed': "Ce mode de connexion n'est pas activé dans Firebase.",
};
async function essayer(action) {
  try { return await action(); } catch (e) {
    if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code)) return;
    console.error(e);
    toast(MESSAGES[e.code] || `La connexion a échoué (${e.code || 'erreur inconnue'}).`);
  }
}

// --- Écrans avant l'accès ---
function ecran(...contenu) {
  fermerBloc();
  fermerBloc = () => {};
  racine.replaceChildren(h('main', { class: 'accueil' }, h('img', { src: '/icones/192.png', alt: '', width: 72 }), ...contenu));
}

function ecranConnexion() {
  const email = h('input', { type: 'email', name: 'email', required: true, autocomplete: 'username' });
  const mdp = h('input', { type: 'password', name: 'mdp', required: true, autocomplete: 'current-password' });
  ecran(h('h1', {}, 'Nesca1000'),
    h('button', { class: 'principal', onclick: () => essayer(() => D.connexionGoogle()) }, 'Continuer avec Google'),
    h('button', { class: 'lien', onclick: () => essayer(() => D.connexionGoogle(true)) }, "La fenêtre Google ne s'ouvre pas ?"),
    h('details', {}, h('summary', {}, 'Utiliser un mot de passe'),
      h('form', { onsubmit: (e) => { e.preventDefault(); essayer(() => D.connexionMotDePasse(email.value.trim(), mdp.value)); } },
        champ('Adresse e-mail', email), champ('Mot de passe', mdp),
        h('button', { class: 'secondaire' }, 'Se connecter'),
        h('button', {
          type: 'button', class: 'lien',
          onclick: () => email.reportValidity() && essayer(async () => {
            await D.lienMotDePasse(email.value.trim());
            toast('Si ce compte existe, un e-mail vient de partir.');
          }),
        }, 'Créer ou changer mon mot de passe'))),
    iphone && !installee && h('p', { class: 'discret' },
      "Pour installer l'appli : bouton Partager de Safari, puis « Sur l'écran d'accueil ». Connectez-vous ensuite depuis l'icône."));
}

const boutonSortir = () => h('button', { class: 'lien', onclick: D.deconnexion }, 'Utiliser un autre compte');

function ecranVerification(email) {
  ecran(h('h1', {}, 'Vérifiez votre adresse'),
    h('p', {}, `L'accès s'ouvrira une fois l'adresse ${email} confirmée.`),
    h('button', { class: 'principal', onclick: () => essayer(async () => { await D.verifierAdresse(); toast('E-mail envoyé'); }) }, "Recevoir l'e-mail"),
    h('button', { class: 'secondaire', onclick: () => essayer(async () => { await D.relireCompte(); location.reload(); }) }, "C'est fait"),
    boutonSortir());
}

function ecranRefus(email) {
  ecran(h('h1', {}, 'Accès refusé'),
    h('p', {}, `Le compte ${email} ne fait pas partie des personnes autorisées.`), boutonSortir());
}

// --- Navigation ---
function afficherAppli() {
  const { moi, membres } = session;
  const bloc = blocs.find((b) => '#' + b.id === location.hash) || blocs[0];
  fermerBloc();
  const contenu = h('main', { class: 'contenu' });
  racine.replaceChildren(
    h('header', { class: 'entete' }, h('h1', {}, bloc.nom),
      h('button', { class: 'rond clair', 'aria-label': 'Mon compte', onclick: ouvrirCompte }, icone('profil'))),
    contenu,
    h('nav', { class: 'onglets' }, blocs.map((b) =>
      h('a', { href: '#' + b.id, 'aria-current': b === bloc ? 'page' : null }, icone(b.icone), b.nom))));
  scrollTo(0, 0);
  const autre = membres.find((m) => m.email !== moi)?.prenom || "l'autre personne";
  const arreter = bloc.monter(contenu, {
    moi, membres, autre, collection: (nom) => D.ouvrirCollection(nom, moi, membres),
  });
  fermerBloc = arreter || (() => {});
}
addEventListener('hashchange', () => {
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  if (session) afficherAppli();
});

function ouvrirCompte() {
  const d = fenetre('Mon compte',
    h('p', {}, `Connecté avec ${session.moi}`),
    !installee && invitation && h('button', { class: 'principal', onclick: () => { invitation.prompt(); invitation = null; d.close(); } }, "Installer l'appli"),
    !installee && iphone && h('p', { class: 'discret' }, "Pour installer l'appli : bouton Partager de Safari, puis « Sur l'écran d'accueil »."),
    h('button', {
      class: 'secondaire',
      onclick: async () => {
        if (await D.toutEnvoye() || await confirmer('Des modifications ne sont pas encore envoyées. Les perdre ?', 'Se déconnecter quand même')) D.deconnexion();
      },
    }, 'Se déconnecter'));
}

// --- Démarrage ---
D.retourGoogle().catch((e) => essayer(() => { throw e; }));
D.surveillerConnexion((compte) => {
  arreterMembres();
  session = null;
  if (!compte) return ecranConnexion();
  if (!compte.emailVerified) return ecranVerification(compte.email);
  let signature = '';
  arreterMembres = D.ecouterMembres((membres, copieLocale) => {
    if (!membres.some((m) => m.email === compte.email)) {
      if (copieLocale) ecran(h('p', {}, 'Première ouverture : une connexion internet est nécessaire.'));
      return;
    }
    // Ne redessine que si la liste des membres a changé.
    if (signature === (signature = JSON.stringify(membres))) return;
    session = { moi: compte.email, membres };
    afficherAppli();
  }, (e) => {
    console.error(e);
    session = null;
    if (e.code === 'permission-denied') ecranRefus(compte.email);
    else ecran(h('p', {}, 'Le service ne répond pas. Réessayez plus tard.'), boutonSortir());
  });
});

// Hors ligne : à la première visite, on garde une copie des fichiers déjà chargés.
if ('serviceWorker' in navigator) {
  const premiere = !navigator.serviceWorker.controller;
  addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register('/sw.js');
      if (!premiere) return;
      const charges = performance.getEntriesByType('resource').map((r) => r.name)
        .filter((u) => (u.startsWith(location.origin) && !u.includes('/__/')) || u.startsWith('https://www.gstatic.com/firebasejs/'));
      const cache = await caches.open('appli');
      await cache.addAll([...new Set(['/', '/icones/192.png', ...charges].map((u) => new URL(u, location).href))]);
    } catch (e) { console.error(e); }
  });
}

// Mise à jour : au retour après 30 minutes d'absence, on recharge (sauf saisie en cours).
let cacheeDepuis = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { cacheeDepuis = Date.now(); return; }
  const saisie = document.querySelector('dialog[open]') || [...document.querySelectorAll('input[name=texte]')].some((i) => i.value);
  if (cacheeDepuis && Date.now() - cacheeDepuis > 30 * 60000 && navigator.onLine && !saisie) location.reload();
});
