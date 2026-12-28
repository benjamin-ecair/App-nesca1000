// Planning d'entraînement de la semaine, historique et ressenti.
// Un entraînement concerne une personne ou les deux (« pour »), et reste visible par les deux.
import { h, ligne, vide, formulaire, fenetre, champ, choix, toast } from '../ui.js';
import * as agenda from './agenda.js';

const ACTIVITES = ['Course à pied', 'Vélo', 'Natation', 'Renforcement', 'Musculation', 'Yoga', 'Pilates', 'Marche', 'Randonnée', 'Étirements'];
const HUMEURS = ['😫', '😩', '😣', '😕', '😐', '🙂', '😊', '😄', '💪', '🤩'];
const VUE = 'entrainement-vue';

// Dates au format AAAA-MM-JJ, calculées à midi pour éviter les pièges de l'heure d'été.
const jour = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plus = (date, n) => { const d = new Date(date + 'T12:00'); d.setDate(d.getDate() + n); return jour(d); };
const lundi = (date) => plus(date, -((new Date(date + 'T12:00').getDay() + 6) % 7));
const ecrire = (date, options) => new Date(date + 'T12:00').toLocaleDateString('fr-FR', options);
const semaine = (l) => `${ecrire(l, { day: 'numeric', month: 'short' })} – ${ecrire(plus(l, 6), { day: 'numeric', month: 'short' })}`;
const dureeLisible = (min) => (!min ? '' : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${String(min % 60).padStart(2, '0')}` : ''}`);
// Un point séparerait deux champs dans Firestore : on le remplace dans l'adresse.
const cle = (email) => email.replace(/\./g, '_');

const heure = (e) => e.heurePerso || e.heure || '';
const parHeure = (a, b) => (heure(a) || '99').localeCompare(heure(b) || '99');

function monter(el, { collection, moi, membres }) {
  const col = collection('entrainements');
  // Même ordre sur les deux téléphones.
  const personnes = [...membres].sort((a, b) => a.prenom.localeCompare(b.prenom));
  const prenom = (email) => membres.find((m) => m.email === email)?.prenom || email;
  let tous = [];
  let charge = false;
  let vue = localStorage.getItem(VUE);
  if (!membres.some((m) => m.email === vue)) vue = 'tous';
  let historique = false;
  let debut = lundi(jour(new Date()));
  let occupe = false;
  let actif = true;

  const qui = h('div', { class: 'puces', role: 'group', 'aria-label': 'Personne' });
  const barre = h('div', { class: 'semaine' });
  const zone = h('div', { class: 'zone' });
  const pied = h('div', { class: 'actions' });
  el.append(qui, barre, zone, pied);

  // --- Fiche d'un entraînement ---
  const choixRessenti = (e) => h('fieldset', { class: 'ressenti' },
    h('legend', {}, 'Mon ressenti (1 : très dur, 10 : au top)'),
    HUMEURS.map((humeur, i) => h('label', {},
      h('input', { type: 'radio', name: 'ressenti', value: i + 1, checked: e?.ressentis?.[cle(moi)] === i + 1 }),
      h('span', {}, humeur, h('small', {}, String(i + 1))))));
  const avis = (e) => e.pour.filter((p) => e.ressentis?.[cle(p)]).map((p) => {
    const n = e.ressentis[cle(p)];
    return `${HUMEURS[n - 1]} ${n}/10${e.pour.length > 1 ? ` ${prenom(p)}` : ''}`;
  });

  function editer(e, date) {
    const deAgenda = e?.source === 'agenda';
    const pourDepart = e ? (e.pour.length > 1 ? 'tous' : e.pour[0]) : vue === 'tous' ? moi : vue;
    const champs = deAgenda ? [
      h('p', { class: 'discret' }, [ecrire(e.date, { weekday: 'long', day: 'numeric', month: 'long' }), dureeLisible(e.duree)].filter(Boolean).join(' · ')),
      e.detail && h('p', { class: 'programme' }, e.detail),
      champ('Mon heure de début', h('input', { type: 'time', name: 'heurePerso', value: e.heurePerso || '' })),
      h('p', { class: 'discret' }, `Dans l’agenda : ${e.heure || 'pas d’heure'}. Votre heure la remplace ici, sans modifier l’agenda. Videz le champ pour y revenir.`),
    ] : [
      champ('Activité', h('input', { name: 'titre', value: e?.titre || '', required: true, list: 'activites', autocomplete: 'off' })),
      h('datalist', { id: 'activites' }, ACTIVITES.map((a) => h('option', { value: a }))),
      champ('Pour', choix('pour', [...personnes.map((p) => [p.email, p.prenom]), ['tous', 'Les 2']], pourDepart)),
      champ('Date', h('input', { type: 'date', name: 'date', value: e?.date || date, required: true })),
      h('div', { class: 'deux' },
        champ('Heure de début', h('input', { type: 'time', name: 'heure', value: e?.heure || '' })),
        champ('Durée (minutes)', h('input', { type: 'number', name: 'duree', min: 0, max: 1440, inputmode: 'numeric', value: e?.duree || '' }))),
      champ('Détails', h('textarea', { name: 'detail', value: e?.detail || '' })),
    ];
    if (e?.pour.includes(moi)) champs.push(choixRessenti(e));

    formulaire(deAgenda ? e.titre : e ? 'Entraînement' : 'Nouvel entraînement', champs.filter(Boolean), ({ ressenti, pour, ...v }) => {
      if (!deAgenda) {
        v.duree = Number(v.duree) || 0;
        v.pour = pour === 'tous' ? personnes.map((p) => p.email) : [pour];
      }
      if (!e) return col.ajouter({ ...v, source: 'appli', fait: false, ressentis: {} });
      // Donner son ressenti, c'est aussi dire que la séance est faite.
      if (ressenti && Number(ressenti) !== e.ressentis?.[cle(moi)]) { v[`ressentis.${cle(moi)}`] = Number(ressenti); v.fait = true; }
      col.modifier(e.id, v);
    }, e && !deAgenda && (() => col.supprimer(e.id)));
  }

  // --- Agenda Google ---
  async function actualiser(manuel) {
    if (occupe || !agenda.relie()) return;
    occupe = true;
    dessinerPied();
    try {
      const du = plus(lundi(jour(new Date())), -7), au = plus(du, 41);
      const programme = await agenda.lireProgramme(du, au);
      if (!actif) return;
      const connus = new Map(tous.map((e) => [e.id, e]));
      for (const { id, ...e } of programme) {
        const ancien = connus.get(id);
        // Seuls les champs venus de l'agenda sont écrits : heure choisie et ressenti sont conservés.
        if (!ancien || Object.keys(e).some((k) => ancien[k] !== e[k])) col.fusionner(id, { ...e, pour: [moi] });
      }
      // Séance retirée du programme : on l'enlève si elle est à venir, l'historique reste.
      // Un agenda soudain vide ressemble plus à une panne : on ne supprime rien.
      const recus = new Set(programme.map((e) => e.id));
      if (recus.size) tous.filter((e) => e.source === 'agenda' && e.auteur === moi && e.date >= jour(new Date()) && e.date <= au && !e.fait && !recus.has(e.id))
        .forEach((e) => col.supprimer(e.id));
      if (manuel) toast(programme.length ? 'Programme à jour' : 'Aucune séance trouvée dans cet agenda');
    } catch (err) {
      console.error(err);
      if (manuel || navigator.onLine) toast(err.message);
    } finally {
      occupe = false;
      if (actif) dessinerPied();
    }
  }

  function reglerAgenda() {
    if (agenda.relie()) {
      const d = fenetre('Agenda Google',
        h('p', { class: 'discret' }, 'Les séances sont relues à chaque ouverture de cet onglet, une fois par quart d’heure au plus.'),
        h('button', { type: 'button', class: 'principal', onclick: () => { d.close(); actualiser(true); } }, 'Actualiser maintenant'),
        h('button', { type: 'button', class: 'danger', onclick: () => { agenda.delier(); d.close(); dessinerPied(); toast('L’agenda n’est plus relié sur ce téléphone'); } }, 'Ne plus relier'));
      return;
    }
    formulaire('Relier mon agenda Google', [
      h('p', { class: 'discret' }, 'Collez le lien de votre script Google. Il reste sur ce téléphone.'),
      champ('Lien du script', h('input', { type: 'url', name: 'lien', required: true, autocomplete: 'off', placeholder: 'https://script.google.com/macros/s/…/exec' })),
    ], ({ lien }) => {
      if (!agenda.lienValide(lien)) return toast('Ce lien doit commencer par https://script.google.com/macros/s/ et finir par /exec');
      agenda.relier(lien);
      actualiser(true);
    });
  }

  function dessinerPied() {
    const quand = agenda.derniereLecture();
    pied.replaceChildren(h('button', { class: 'lien', onclick: reglerAgenda, disabled: occupe },
      occupe ? 'Lecture de l’agenda…' : !agenda.relie() ? 'Relier mon agenda Google'
        : quand ? `Agenda : lu le ${new Date(quand).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Agenda : à actualiser'));
  }

  // --- Affichage ---
  const rangee = (e) => {
    const li = ligne({
      fait: e.fait, titre: [heure(e), e.titre].filter(Boolean).join(' · '),
      details: [
        vue === 'tous' && h('span', { class: 'pastille' + (e.pour.length === 1 && e.pour[0] !== moi ? ' autre' : '') }, e.pour.length > 1 ? 'Ensemble' : prenom(e.pour[0])),
        [dureeLisible(e.duree), e.source === 'agenda' && 'Agenda', ...avis(e)].filter(Boolean).join(' · '),
      ],
      cocher: (fait) => col.modifier(e.id, { fait }), ouvrir: () => editer(e),
    });
    return li;
  };
  const visibles = () => tous.filter((e) => vue === 'tous' || e.pour.includes(vue));

  function dessinerSemaine() {
    const aujourdhui = jour(new Date());
    return Array.from({ length: 7 }, (_, i) => plus(debut, i)).map((date) => {
      const seances = visibles().filter((e) => e.date === date).sort(parHeure);
      const nom = ecrire(date, { weekday: 'long', day: 'numeric' });
      return h('section', { class: 'groupe jour' + (date === aujourdhui ? ' aujourdhui' : '') },
        h('header', {}, h('h2', {}, nom[0].toUpperCase() + nom.slice(1), date === aujourdhui && ' · aujourd’hui'),
          h('button', { class: 'lien', 'aria-label': `Ajouter le ${nom}`, onclick: () => editer(null, date) }, 'Ajouter')),
        seances.length > 0 && h('ul', {}, seances.map(rangee)));
    });
  }

  function dessinerHistorique() {
    const passes = visibles().filter((e) => e.date < jour(new Date()) || (e.fait && e.date === jour(new Date())));
    if (!passes.length) return [vide('Pas encore d’entraînement passé.')];
    const parSemaine = Map.groupBy
      ? Map.groupBy(passes, (e) => lundi(e.date))
      : passes.reduce((m, e) => m.set(lundi(e.date), [...(m.get(lundi(e.date)) || []), e]), new Map());
    return [...parSemaine].sort(([a], [b]) => b.localeCompare(a)).map(([l, seances]) => {
      const faits = seances.filter((e) => e.fait);
      const resume = [`${faits.length} sur ${seances.length} fait`, dureeLisible(faits.reduce((t, e) => t + (e.duree || 0), 0))].filter(Boolean).join(' · ');
      return h('section', { class: 'groupe' }, h('h2', {}, `Semaine du ${semaine(l)}`), h('p', { class: 'discret resume' }, resume),
        h('ul', {}, seances.sort((a, b) => b.date.localeCompare(a.date) || parHeure(a, b)).map((e) => {
          const li = rangee(e);
          li.querySelector('.titre').prepend(`${ecrire(e.date, { weekday: 'short', day: 'numeric' })} · `);
          return li;
        })));
    });
  }

  function afficher() {
    const puce = (texte, enfonce, onclick) => h('button', { type: 'button', class: 'puce', 'aria-pressed': String(enfonce), onclick }, texte);
    qui.replaceChildren(...[...personnes.map((p) => [p.email, p.prenom]), ['tous', 'Les 2']].map(([v, t]) =>
      puce(t, vue === v, () => { vue = v; localStorage.setItem(VUE, v); afficher(); })));
    const actuelle = lundi(jour(new Date()));
    const aller = (n) => () => { debut = plus(debut, n); afficher(); };
    barre.replaceChildren(...(historique ? [h('strong', {}, 'Historique'), h('button', { class: 'lien', onclick: () => { historique = false; afficher(); } }, 'Voir la semaine')] : [
      h('button', { class: 'fleche', 'aria-label': 'Semaine précédente', onclick: aller(-7) }, '‹'),
      h('button', { class: 'dates', title: 'Revenir à cette semaine', onclick: () => { debut = actuelle; afficher(); } }, debut === actuelle ? `Cette semaine, ${semaine(debut)}` : semaine(debut)),
      h('button', { class: 'fleche', 'aria-label': 'Semaine suivante', onclick: aller(7) }, '›'),
      h('button', { class: 'lien', onclick: () => { historique = true; afficher(); } }, 'Historique'),
    ]));
    if (charge) zone.replaceChildren(...(historique ? dessinerHistorique() : dessinerSemaine()));
  }

  afficher();
  dessinerPied();
  const arreter = col.ecouter((docs) => {
    tous = docs;
    afficher();
    if (!charge) {
      charge = true;
      afficher();
      if (Date.now() - agenda.derniereLecture() > 15 * 60000) actualiser(false);
    }
  });
  return () => { actif = false; arreter(); };
}

export default { id: 'entrainement', nom: 'Entraînement hebdo', court: 'Sport', icone: 'entrainement', monter };
