// Calendrier commun : week-ends, rendez-vous… avec un code couleur réglable et partagé.
import { h, vide, formulaire, fenetre, confirmer, champ, choix, choixPartage, ajoutRapide } from '../ui.js';
import { EFFACER } from '../donnees.js';
import { jour, plus, lundi, ecrire, semaine, majuscule, nomMois, moisVoisin, touche, minutes, navigation, vueSemaine, vueMois } from './planning.js';

const VUE = 'calendrier-vue';
const REGLAGES = 'reglages'; // document qui garde les types et leurs couleurs
const TYPES = {
  weekend: { nom: 'Week-end', couleur: '#f06aa0', ordre: 1 },
  rdv: { nom: 'Rendez-vous', couleur: '#1557d6', ordre: 2 },
  vacances: { nom: 'Vacances', couleur: '#1f9d78', ordre: 3 },
  fete: { nom: 'Fête, anniversaire', couleur: '#f2b134', ordre: 4 },
  autre: { nom: 'Autre', couleur: '#8a94a8', ordre: 5 },
};
const SANS_TYPE = { nom: 'Sans type', couleur: '#8a94a8' };

// Texte foncé ou blanc, selon la couleur choisie.
function encre(couleur) {
  const [r, v, b] = [1, 3, 5].map((i) => parseInt(couleur.slice(i, i + 2), 16));
  return r * 0.299 + v * 0.587 + b * 0.114 > 140 ? '#13203a' : '#ffffff';
}

const court = (date) => ecrire(date, { weekday: 'short', day: 'numeric', month: 'short' });
function quand(e) {
  if (e.fin > e.date) return `${[court(e.date), e.heure].filter(Boolean).join(' ')} → ${[court(e.fin), e.heureFin].filter(Boolean).join(' ')}`;
  return [court(e.date), [e.heure, e.heureFin].filter(Boolean).join(' – ')].filter(Boolean).join(' · ');
}

// Page Google Agenda préremplie : rien n'est enregistré tant qu'on ne valide pas chez Google.
export function lienGoogle(e) {
  const compact = (d) => jour(d).replaceAll('-', '') + (e.heure ? `T${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}00` : '');
  const de = new Date(`${e.date}T${e.heure || '12:00'}`);
  const a = new Date(`${e.fin}T${e.heure ? e.heureFin || e.heure : '12:00'}`);
  // Google attend le lendemain du dernier jour. Sans heure de fin, on compte une heure.
  if (!e.heure) a.setDate(a.getDate() + 1);
  else if (!e.heureFin) a.setHours(a.getHours() + 1);
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: 'TEMPLATE', text: e.titre, dates: `${compact(de)}/${compact(a)}`, location: e.lieu, details: e.detail,
    ctz: Intl.DateTimeFormat().resolvedOptions().timeZone,
  })}`;
}

function monter(el, { collection, moi, autre, membres }) {
  const col = collection('evenements');
  const personnes = [...membres].sort((a, b) => a.prenom.localeCompare(b.prenom));
  const prenom = (email) => membres.find((m) => m.email === email)?.prenom || email;
  let tous = [];
  let reglages = null;
  let charge = false;
  let vue = localStorage.getItem(VUE);
  if (!membres.some((m) => m.email === vue)) vue = 'tous';
  let mode = 'mois'; // ou 'semaine', 'liste'
  let debut = lundi(jour(new Date()));
  let mois = jour(new Date()).slice(0, 7);

  const qui = h('div', { class: 'puces', role: 'group', 'aria-label': 'Personne' });
  const vues = h('div', { class: 'bascule', role: 'group', 'aria-label': 'Affichage' });
  const barre = h('div', { class: 'semaine' });
  const zone = h('div', { class: 'zone' });
  el.append(h('button', { class: 'principal', onclick: () => editer() }, 'Nouvel événement'), qui, vues, barre, zone);

  // --- Types et couleurs ---
  const types = () => reglages?.types || TYPES;
  const listeTypes = () => Object.entries(types()).map(([id, t]) => ({ id, ...t })).sort((a, b) => a.ordre - b.ordre);
  const typeDe = (e) => types()[e.type] || SANS_TYPE;
  function changerType(id, champs) {
    if (!reglages) {
      const copie = structuredClone(TYPES);
      if (champs) copie[id] = { ...copie[id], ...champs }; else delete copie[id];
      return col.ajouter({ types: copie }, { id: REGLAGES });
    }
    col.modifier(REGLAGES, champs
      ? Object.fromEntries(Object.entries(champs).map(([k, v]) => [`types.${id}.${k}`, v]))
      : { [`types.${id}`]: EFFACER });
  }
  let suivre = () => {}; // met à jour la fenêtre des couleurs ouverte
  function reglerCouleurs() {
    const ul = h('ul', {});
    const d = fenetre('Codes couleur',
      h('p', { class: 'discret' }, `Touchez une couleur ou un nom pour le changer. Les réglages sont communs avec ${autre}.`), ul,
      ajoutRapide('Ajouter un type', (nom) => changerType(crypto.randomUUID().slice(0, 8), { nom, couleur: '#7a5cd6', ordre: Date.now() })));
    suivre = () => {
      const liste = listeTypes();
      // Ne pas redessiner pendant qu'on choisit une couleur ou qu'on écrit un nom.
      if (ul.contains(document.activeElement) && ul.children.length === liste.length) return;
      ul.replaceChildren(...liste.map((t) => h('li', { class: 'ligne type' },
        h('input', { type: 'color', value: t.couleur, 'aria-label': `Couleur de ${t.nom}`, onchange: (e) => changerType(t.id, { couleur: e.target.value }) }),
        h('input', { value: t.nom, 'aria-label': 'Nom du type', onchange: (e) => { const nom = e.target.value.trim(); if (nom) changerType(t.id, { nom }); else e.target.value = t.nom; } }),
        liste.length > 1 && h('button', {
          type: 'button', class: 'lien danger', 'aria-label': `Retirer ${t.nom}`,
          onclick: async () => { if (await confirmer(`Retirer « ${t.nom} » ? Ses événements restent, en gris.`, 'Retirer')) changerType(t.id, null); },
        }, 'Retirer'))));
    };
    d.addEventListener('close', () => { suivre = () => {}; });
    suivre();
  }

  // --- Fiche d'un événement ---
  function editer(e, date = jour(new Date())) {
    const du = h('input', { type: 'date', name: 'date', value: e?.date || date, required: true });
    const au = h('input', { type: 'date', name: 'fin', value: e?.fin || date, required: true });
    const de = h('input', { type: 'time', name: 'heure', value: e?.heure || '' });
    const a = h('input', { type: 'time', name: 'heureFin', value: e?.heureFin || '' });
    let avant = du.value;
    const verifier = () => {
      au.setCustomValidity(au.value && au.value < du.value ? 'La fin est avant le début.' : '');
      a.setCustomValidity(a.value && !de.value ? 'Indiquez aussi l’heure de début.'
        : a.value && au.value === du.value && a.value <= de.value ? 'L’heure de fin est avant le début.' : '');
    };
    du.addEventListener('input', () => {
      // La fin suit le début : l'événement garde sa longueur.
      if (du.value && avant && au.value) au.value = plus(au.value, Math.round((new Date(du.value) - new Date(avant)) / 86400000));
      if (du.value) avant = du.value;
    });
    [du, au, de, a].forEach((i) => i.addEventListener('input', verifier));

    const connus = listeTypes().map((t) => [t.id, t.nom]);
    if (e && !types()[e.type]) connus.push([e.type, SANS_TYPE.nom]);
    const lire = ({ pour, partage, ...v }) => ({ ...v, pour: pour === 'tous' ? personnes.map((p) => p.email) : [pour] });
    const partageModifiable = !e || e.auteur === moi;
    formulaire(e ? 'Événement' : 'Nouvel événement', [
      champ('Titre', h('input', { name: 'titre', value: e?.titre || '', required: true, autocomplete: 'off' })),
      h('div', { class: 'deux' },
        champ('Type', choix('type', connus, e?.type || connus[0][0])),
        champ('Pour', choix('pour', [...personnes.map((p) => [p.email, p.prenom]), ['tous', 'Les 2']], e ? (e.pour.length > 1 ? 'tous' : e.pour[0]) : vue))),
      h('div', { class: 'deux' }, champ('Début', du), champ('Heure (facultatif)', de)),
      h('div', { class: 'deux' }, champ('Fin', au), champ('Heure (facultatif)', a)),
      champ('Lieu', h('input', { name: 'lieu', value: e?.lieu || '', autocomplete: 'off' })),
      champ('Détails', h('textarea', { name: 'detail', class: 'court', value: e?.detail || '' })),
      choixPartage(e ? e.acces.length > 1 : true, autre, partageModifiable),
      // L'iPhone n'en a pas l'usage ici : le bouton n'y est pas proposé.
      e && !/iPhone|iPad/.test(navigator.userAgent) && h('a', {
        class: 'secondaire', target: '_blank', rel: 'noopener', href: lienGoogle(e),
        onclick: (ev) => {
          const f = ev.currentTarget.closest('form');
          if (!f.reportValidity()) return ev.preventDefault();
          ev.currentTarget.href = lienGoogle(Object.fromEntries(new FormData(f)));
        },
      }, 'Ajouter à Google Agenda'),
    ].filter(Boolean), (v) => {
      const donnees = lire(v);
      if (!e) return col.ajouter(donnees, { partage: v.partage === 'oui' });
      col.modifier(e.id, { ...donnees, ...(v.partage && { acces: col.acces(v.partage === 'oui') }) });
    }, e && (() => col.supprimer(e.id)));
  }

  // --- Affichage ---
  const ordre = (a, b) => (a.date + (a.heure || '')).localeCompare(b.date + (b.heure || '')) || a.cree - b.cree;
  const visibles = () => tous.filter((e) => vue === 'tous' || e.pour.includes(vue)).sort(ordre);
  const teinte = (couleur) => `background:${couleur};color:${encre(couleur)}`;
  const versPlanning = (e) => ({
    date: e.date, fin: e.fin, debut: e.heure, arret: e.heureFin || '', titre: e.titre, style: teinte(typeDe(e).couleur),
    duree: e.heure && e.heureFin && e.fin === e.date ? minutes(e.heureFin) - minutes(e.heure) : 0,
    etiquette: [e.titre, quand(e), e.lieu, typeDe(e).nom].filter(Boolean).join(', '),
    ouvrir: () => editer(e),
  });

  const rangee = (e, ouvrir = () => editer(e)) => h('li', { class: 'ligne' },
    h('i', { class: 'point', style: teinte(typeDe(e).couleur) }),
    h('button', { type: 'button', class: 'texte', onclick: ouvrir },
      h('span', { class: 'titre' }, e.titre),
      h('span', { class: 'details' }, [quand(e), e.lieu].filter(Boolean).join(' · ')),
      h('span', { class: 'details' },
        h('span', { class: 'pastille' }, e.pour.length > 1 ? 'Les 2' : prenom(e.pour[0])), typeDe(e).nom,
        e.acces.length === 1 && h('span', { class: 'pastille prive' }, 'Privé'))));

  function ouvrirJour(date) {
    const duJour = visibles().filter((e) => e.date <= date && e.fin >= date);
    const d = fenetre(majuscule(ecrire(date, { weekday: 'long', day: 'numeric', month: 'long' })),
      duJour.length ? h('ul', {}, duJour.map((e) => rangee(e, () => { d.close(); editer(e); }))) : h('p', { class: 'discret' }, 'Rien de prévu ce jour.'),
      h('button', { type: 'button', class: 'principal', onclick: () => { d.close(); editer(null, date); } }, 'Ajouter ce jour-là'));
  }

  const legende = () => h('p', { class: 'legende' },
    listeTypes().map((t) => h('span', {}, h('i', { class: 'barre', style: teinte(t.couleur) }), t.nom)),
    h('button', { class: 'lien', onclick: reglerCouleurs }, 'Changer les couleurs'));

  function dessinerListe() {
    const aVenir = visibles().filter((e) => e.fin >= jour(new Date()));
    if (!aVenir.length) return [vide('Rien de prévu pour le moment.')];
    const parMois = new Map();
    aVenir.forEach((e) => { const m = e.date.slice(0, 7); parMois.set(m, [...(parMois.get(m) || []), e]); });
    return [...parMois].map(([m, liste]) => h('section', { class: 'groupe' }, h('h2', {}, nomMois(m)), h('ul', {}, liste.map((e) => rangee(e)))));
  }

  function afficher() {
    qui.replaceChildren(...[...personnes.map((p) => [p.email, p.prenom]), ['tous', 'Les 2']].map(([v, t]) =>
      h('button', { type: 'button', class: 'puce', 'aria-pressed': String(vue === v), onclick: () => { vue = v; localStorage.setItem(VUE, v); afficher(); } }, t)));
    const actuelle = lundi(jour(new Date()));
    const moisDe = (l) => (l === actuelle ? jour(new Date()) : plus(l, 3)).slice(0, 7);
    vues.replaceChildren(...[['mois', 'Mois'], ['semaine', 'Semaine'], ['liste', 'À venir']].map(([v, t]) =>
      h('button', {
        type: 'button', 'aria-pressed': String(mode === v),
        onclick: () => {
          // Du mois à la semaine et retour, on reste sur la période regardée.
          if (v === 'mois' && mode === 'semaine' && !touche(debut, mois)) mois = moisDe(debut);
          if (v === 'semaine' && mode === 'mois' && !touche(debut, mois)) debut = mois === moisDe(actuelle) ? actuelle : lundi(`${mois}-01`);
          mode = v;
          afficher();
        },
      }, t)));
    barre.hidden = mode === 'liste';
    if (mode === 'semaine') {
      barre.replaceChildren(...navigation('Semaine', semaine(debut), (n) => { debut = n ? plus(debut, 7 * n) : actuelle; afficher(); }));
    } else if (mode === 'mois') {
      barre.replaceChildren(...navigation('Mois', nomMois(mois), (n) => { mois = n ? moisVoisin(mois, n) : moisDe(actuelle); afficher(); }));
    }
    if (!charge) return;
    const elements = visibles().map(versPlanning);
    zone.replaceChildren(...(mode === 'liste' ? dessinerListe()
      : [mode === 'mois' ? vueMois({ mois, elements, surJour: ouvrirJour }) : vueSemaine({ debut, elements, surJour: ouvrirJour, sansHeure: 'Jour entier' })]), legende());
  }

  afficher();
  return col.ecouter((docs) => {
    reglages = docs.find((d) => d.id === REGLAGES) || null;
    tous = docs.filter((d) => d.id !== REGLAGES);
    charge = true;
    afficher();
    suivre();
  });
}

export default { id: 'calendrier', nom: 'Calendrier', icone: 'calendrier', monter };
