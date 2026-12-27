// Seul fichier qui parle à Firebase : connexion et données.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver,
  connectAuthEmulator, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect,
  getRedirectResult, signInWithEmailAndPassword, sendPasswordResetEmail, sendEmailVerification, signOut,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator,
  collection, doc, query, where, onSnapshot, setDoc, updateDoc, deleteDoc, writeBatch, deleteField,
  waitForPendingWrites, terminate, clearIndexedDbPersistence,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
import { toast } from './ui.js';

const local = location.hostname === 'localhost';

// Configuration publique du projet : ce n'est pas un secret.
const app = initializeApp({
  apiKey: 'AIzaSyDhCmfVtK4IaO10XKxIz6Jxzj_AYlwhDdE',
  // Même adresse que l'appli : indispensable pour la connexion Google sur iPhone.
  authDomain: 'appli-nesca1000.web.app',
  projectId: local ? 'demo-nesca' : 'appli-nesca1000',
});
const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  popupRedirectResolver: browserPopupRedirectResolver,
});
auth.languageCode = 'fr';
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
if (local) {
  connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, 'localhost', 8080);
}

// --- Connexion ---
export const surveillerConnexion = (suite) => onAuthStateChanged(auth, suite);
export const retourGoogle = () => getRedirectResult(auth);

export async function connexionGoogle(pleinePage = false) {
  const google = new GoogleAuthProvider();
  google.setCustomParameters({ prompt: 'select_account' });
  if (pleinePage) return signInWithRedirect(auth, google);
  try {
    await signInWithPopup(auth, google);
  } catch (e) {
    // Fenêtre bloquée (fréquent sur iPhone) : on passe en pleine page.
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(e.code)) {
      return signInWithRedirect(auth, google);
    }
    throw e;
  }
}
export const connexionMotDePasse = (email, mdp) => signInWithEmailAndPassword(auth, email, mdp);
export const lienMotDePasse = (email) => sendPasswordResetEmail(auth, email);
export const verifierAdresse = () => sendEmailVerification(auth.currentUser);
export async function relireCompte() {
  await auth.currentUser.reload();
  await auth.currentUser.getIdToken(true);
}

// Vrai si tout est synchronisé (attend 3 secondes au plus).
export const toutEnvoye = () => Promise.race([
  waitForPendingWrites(db).then(() => true),
  new Promise((ok) => setTimeout(ok, 3000, false)),
]);
export async function deconnexion() {
  await signOut(auth);
  await terminate(db);
  await clearIndexedDbPersistence(db).catch(() => {});
  location.reload();
}

// --- Membres ---
export const ecouterMembres = (suite, erreur) =>
  onSnapshot(collection(db, 'membres'),
    (s) => suite(s.docs.map((d) => ({ email: d.id, prenom: d.data().prenom || d.id })), s.metadata.fromCache),
    erreur);

// --- Données des blocs ---
export const EFFACER = deleteField();

// Hors ligne, l'écriture est gardée puis envoyée plus tard : on n'attend donc pas la réponse.
function envoyer(promesse) {
  promesse.catch((e) => {
    console.error(e);
    toast(e.code === 'permission-denied' ? 'Modification refusée' : "L'enregistrement a échoué");
  });
}

export function ouvrirCollection(nom, moi, membres) {
  const col = collection(db, nom);
  const acces = (partage) => (partage ? membres.map((m) => m.email) : [moi]);
  return {
    ecouter: (suite) => onSnapshot(
      // Le filtre sur « acces » est obligatoire : les règles refusent la requête sans lui.
      query(col, where('acces', 'array-contains', moi)),
      (s) => suite(s.docs.map((d) => ({ ...d.data(), id: d.id })).sort((a, b) => a.cree - b.cree)),
      (e) => { console.error(e); toast('Lecture des données impossible'); },
    ),
    ajouter(donnees, { partage = true, id } = {}) {
      const ref = id ? doc(col, id) : doc(col);
      envoyer(setDoc(ref, { ...donnees, auteur: moi, acces: acces(partage), cree: Date.now() }));
      return ref.id;
    },
    modifier: (id, champs) => envoyer(updateDoc(doc(col, id), champs)),
    supprimer: (id) => envoyer(deleteDoc(doc(col, id))),
    modifierLot(ids, champs) {
      const lot = writeBatch(db);
      ids.forEach((id) => (champs ? lot.update(doc(col, id), champs) : lot.delete(doc(col, id))));
      envoyer(lot.commit());
    },
    acces,
  };
}
