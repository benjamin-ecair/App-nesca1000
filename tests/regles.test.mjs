// Teste firestore.rules dans un simulateur local (jamais la vraie base).
import { test, before, beforeEach, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where } from 'firebase/firestore';

const A = 'a@exemple.fr', B = 'b@exemple.fr', X = 'inconnu@exemple.fr';
let env;
const base = (email, verifie = true) =>
  env.authenticatedContext(email, { email, email_verified: verifie }).firestore();
const element = (auteur, acces) => ({ titre: 'x', auteur, acces });
const visibles = (db, email, bloc = 'notes') =>
  getDocs(query(collection(db, bloc), where('acces', 'array-contains', email)));

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-nesca',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, 'membres', A), { prenom: 'A' });
    await setDoc(doc(db, 'membres', B), { prenom: 'B' });
    await setDoc(doc(db, 'notes', 'prive'), element(A, [A]));
    await setDoc(doc(db, 'notes', 'commun'), element(A, [A, B]));
    await setDoc(doc(db, 'autre', 'z'), element(A, [A, B]));
  });
});
after(() => env.cleanup());

test('non connecté : tout est refusé', async () => {
  const db = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, 'notes', 'commun')));
  await assertFails(getDoc(doc(db, 'membres', A)));
  await assertFails(setDoc(doc(db, 'notes', 'n'), element(A, [A])));
});
test('inconnu connecté : tout est refusé', async () => {
  const db = base(X);
  await assertFails(getDoc(doc(db, 'notes', 'commun')));
  await assertFails(getDocs(collection(db, 'membres')));
  await assertFails(visibles(db, X));
  await assertFails(setDoc(doc(db, 'notes', 'n'), element(X, [X])));
  await assertFails(setDoc(doc(db, 'membres', X), { prenom: 'X' }));
});
test('notre adresse mais non vérifiée : tout est refusé', async () => {
  const db = base(A, false);
  await assertFails(getDoc(doc(db, 'notes', 'prive')));
  await assertFails(getDocs(collection(db, 'membres')));
  await assertFails(setDoc(doc(db, 'notes', 'n'), element(A, [A])));
});
test("élément privé : visible par son auteur, invisible pour l'autre", async () => {
  await assertSucceeds(getDoc(doc(base(A), 'notes', 'prive')));
  const db = base(B);
  await assertFails(getDoc(doc(db, 'notes', 'prive')));
  await assertFails(updateDoc(doc(db, 'notes', 'prive'), { titre: 'y' }));
  await assertFails(deleteDoc(doc(db, 'notes', 'prive')));
  const r = await assertSucceeds(visibles(db, B));
  if (r.docs.map((d) => d.id).join() !== 'commun') throw new Error("l'autre voit un élément privé");
});
test('élément partagé : lu, modifié et supprimé par les deux', async () => {
  for (const e of [A, B]) {
    await assertSucceeds(getDoc(doc(base(e), 'notes', 'commun')));
    await assertSucceeds(updateDoc(doc(base(e), 'notes', 'commun'), { titre: e }));
  }
  await assertSucceeds(deleteDoc(doc(base(B), 'notes', 'commun')));
});
test('une requête sans filtre « acces » est refusée', async () => {
  await assertFails(getDocs(collection(base(A), 'notes')));
});
test("seul l'auteur change le partage", async () => {
  await assertFails(updateDoc(doc(base(B), 'notes', 'commun'), { acces: [B] }));
  await assertFails(updateDoc(doc(base(B), 'notes', 'commun'), { auteur: B }));
  await assertSucceeds(updateDoc(doc(base(A), 'notes', 'commun'), { acces: [A] }));
  await assertSucceeds(updateDoc(doc(base(A), 'notes', 'prive'), { acces: [A, B] }));
});
test('création : auteur et accès honnêtes seulement', async () => {
  const db = base(A);
  await assertSucceeds(setDoc(doc(db, 'courses', '1'), element(A, [A, B])));
  await assertSucceeds(setDoc(doc(db, 'courses', '2'), element(A, [A])));
  await assertFails(setDoc(doc(db, 'courses', '3'), element(B, [A, B])));
  await assertFails(setDoc(doc(db, 'courses', '4'), element(A, [B])));
  await assertFails(setDoc(doc(db, 'courses', '5'), element(A, [A, X])));
  await assertFails(setDoc(doc(db, 'courses', '6'), { auteur: A }));
});
test('entraînements : le même document d’agenda se complète sans conflit, les inconnus sont refusés', async () => {
  const seance = { titre: 'Footing', pour: [A], auteur: A, acces: [A, B] };
  await assertSucceeds(setDoc(doc(base(A), 'entrainements', 'agenda_1'), seance, { merge: true }));
  await assertSucceeds(updateDoc(doc(base(B), 'entrainements', 'agenda_1'), { heurePerso: '18:30' }));
  await assertSucceeds(setDoc(doc(base(A), 'entrainements', 'agenda_1'), { ...seance, titre: 'Côtes' }, { merge: true }));
  const d = await getDoc(doc(base(A), 'entrainements', 'agenda_1'));
  if (d.data().heurePerso !== '18:30') throw new Error("l'heure choisie a été perdue");
  await assertFails(getDoc(doc(base(X), 'entrainements', 'agenda_1')));
});
test('événements : partagés visibles par les deux, privés par leur auteur seulement', async () => {
  await assertSucceeds(setDoc(doc(base(A), 'evenements', 'commun'), element(A, [A, B])));
  await assertSucceeds(setDoc(doc(base(A), 'evenements', 'prive'), element(A, [A])));
  await assertSucceeds(getDoc(doc(base(B), 'evenements', 'commun')));
  await assertFails(getDoc(doc(base(B), 'evenements', 'prive')));
  await assertFails(getDoc(doc(base(X), 'evenements', 'commun')));
  // Les couleurs sont réglables par les deux, sur le même document.
  await assertSucceeds(setDoc(doc(base(A), 'evenements', 'reglages'), { ...element(A, [A, B]), types: { rdv: { couleur: '#000000' } } }));
  await assertSucceeds(updateDoc(doc(base(B), 'evenements', 'reglages'), { 'types.rdv.couleur': '#ffffff' }));
  await assertFails(getDoc(doc(base(A), 'raccourcis', 'ancien')));
});
test('liste des membres non modifiable, collections inconnues refusées', async () => {
  const db = base(A);
  await assertSucceeds(getDocs(collection(db, 'membres')));
  await assertFails(setDoc(doc(db, 'membres', X), { prenom: 'X' }));
  await assertFails(deleteDoc(doc(db, 'membres', B)));
  await assertFails(getDoc(doc(db, 'autre', 'z')));
  await assertFails(setDoc(doc(db, 'autre', 'n'), element(A, [A])));
});
