// Planning d'entraînement de la semaine, calendrier du mois, historique et ressenti.
// Un entraînement concerne une personne ou les deux (« pour »), et reste visible par les deux.
import { h, ligne, vide, formulaire, fenetre, champ, choix, toast } from '../ui.js';
import * as agenda from './agenda.js';
import { jour, plus, lundi, ecrire, semaine, majuscule, nomMois, moisVoisin, touche, minutes, apres, navigation, vueSemaine, vueMois } from './planning.js';

const ACTIVITES = ['Course à pied', 'Vélo', 'Natation', 'Renforcement', 'Musculation', 'Yoga', 'Pilates', 'Marche', 'Randonnée', 'Étirements'];
const HUMEURS = ['😫', '😩', '😣', '😕', '😐', '🙂', '😊', '😄', '💪', '🤩'];
const VUE = 'entrainement-vue';

const dureeLisible = (min) => (!min ? '' : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${String(min % 60).padStart(2, '0')}` : ''}`);
// Un point séparerait deux champs dans Firestore : on le remplace dans l'adresse.
const cle = (email) => email.replace(/\./g, '_');

const heure = (e) => e.heurePerso || e.heure || '';
const duree = (e) => e.dureePerso || e.duree || 0;
// « 07:15 – 08:30 », ou seulement le début si la durée est inconnue.
const horaire = (e) => (heure(e) && duree(e) ? `${heure(e)} – ${apres(heure(e), duree(e))}` : heure(e));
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
  let mode = 'semaine'; // ou 'calendrier', 'historique'
  let parMois = false; // calendrier : grille horaire de la semaine, ou mois entier
  let debut = lundi(jour(new Date())); // premier jour de la semaine affichée
  let mois = jour(new Date()).slice(0, 7); // mois affiché dans le calendrier, AAAA-MM
  let occupe = false;
  let actif = true;

  const qui = h('div', { class: 'puces', role: 'group', 'aria-label': 'Personne' });
  const vues = h('div', { class: 'bascule', role: 'group', 'aria-label': 'Affichage' });
  const barre = h('div', { class: 'semaine' });
  const zone = h('div', { class: 'zone' });
  const pied = h('div', { class: 'actions' });
  el.append(qui, vues, barre, zone, pied);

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

  // Début, fin et durée se tiennent à jour entre eux. Seuls le début et la durée sont enregistrés.
  function champsHoraires(nomDebut, nomDuree, libelle, debutSaisi, dureeSaisie, parDefaut = '') {
    const de = h('input', { type: 'time', name: nomDebut, value: debutSaisi || '' });
    const a = h('input', { type: 'time' });
    const min = h('input', { type: 'number', name: nomDuree, min: 0, max: 1440, inputmode: 'numeric', value: dureeSaisie || '' });
    const depart = () => de.value || parDefaut;
    const suivre = () => {
      a.disabled = !depart();
      a.value = depart() && Number(min.value) ? apres(depart(), Number(min.value)) : '';
    };
    de.oninput = min.oninput = suivre;
    a.oninput = () => { min.value = a.value ? (minutes(a.value) - minutes(depart()) + 1440) % 1440 || '' : ''; };
    suivre();
    return [h('div', { class: 'deux' }, champ(libelle, de), champ('Heure de fin', a)), champ('Durée (minutes)', min)];
  }

  function editer(e, date) {
    const deAgenda = e?.source === 'agenda';
    const pourDepart = e ? (e.pour.length > 1 ? 'tous' : e.pour[0]) : vue === 'tous' ? moi : vue;
    const champs = deAgenda ? [
      h('p', { class: 'discret' }, [ecrire(e.date, { weekday: 'long', day: 'numeric', month: 'long' }), dureeLisible(e.duree)].filter(Boolean).join(' · ')),
      e.detail && h('p', { class: 'programme' }, e.detail),
      champsHoraires('heurePerso', 'dureePerso', 'Mon heure de début', e.heurePerso, duree(e), e.heure),
      h('p', { class: 'discret' }, `Dans l’agenda : ${e.heure || 'pas d’heure'}, ${dureeLisible(e.duree) || 'pas de durée'}. Vos choix les remplacent ici, sans modifier l’agenda. Videz un champ pour y revenir.`),
    ] : [
      champ('Activité', h('input', { name: 'titre', value: e?.titre || '', required: true, list: 'activites', autocomplete: 'off' })),
      h('datalist', { id: 'activites' }, ACTIVITES.map((a) => h('option', { value: a }))),
      champ('Pour', choix('pour', [...personnes.map((p) => [p.email, p.prenom]), ['tous', 'Les 2']], pourDepart)),
      champ('Date', h('input', { type: 'date', name: 'date', value: e?.date || date, required: true })),
      champsHoraires('heure', 'duree', 'Heure de début', e?.heure, e?.duree),
      champ('Détails', h('textarea', { name: 'detail', value: e?.detail || '' })),
    ];
    if (e?.pour.includes(moi)) champs.push(choixRessenti(e));

    formulaire(deAgenda ? e.titre : e ? 'Entraînement' : 'Nouvel entraînement', champs.flat().filter(Boolean), ({ ressenti, pour, ...v }) => {
      if (deAgenda) {
        // Une durée identique à celle de l'agenda continue de le suivre.
        v.dureePerso = Number(v.dureePerso) === e.duree ? 0 : Number(v.dureePerso) || 0;
      } else {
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
      fait: e.fait, titre: [horaire(e), e.titre].filter(Boolean).join(' · '),
      details: [
        vue === 'tous' && h('span', { class: 'pastille' + (e.pour.length === 1 && e.pour[0] !== moi ? ' autre' : '') }, e.pour.length > 1 ? 'Ensemble' : prenom(e.pour[0])),
        [dureeLisible(duree(e)), e.source === 'agenda' && 'Agenda', ...avis(e)].filter(Boolean).join(' · '),
      ],
      cocher: (fait) => col.modifier(e.id, { fait }), ouvrir: () => editer(e),
    });
    return li;
  };
  const visibles = () => tous.filter((e) => (vue === 'tous' || e.pour.includes(vue)) && !(e.source === 'agenda' && agenda.horsSport(e.titre)));

  function dessinerSemaine() {
    const aujourdhui = jour(new Date());
    return Array.from({ length: 7 }, (_, i) => plus(debut, i)).map((date) => {
      const seances = visibles().filter((e) => e.date === date).sort(parHeure);
      const nom = ecrire(date, { weekday: 'long', day: 'numeric' });
      return h('section', { class: 'groupe jour' + (date === aujourdhui ? ' aujourdhui' : ''), 'data-date': date },
        h('header', {}, h('h2', {}, majuscule(nom), date === aujourdhui && ' · aujourd’hui'),
          h('button', { class: 'lien', 'aria-label': `Ajouter le ${nom}`, onclick: () => editer(null, date) }, 'Ajouter')),
        seances.length > 0 && h('ul', {}, seances.map(rangee)));
    });
  }

  const couleur = (e) => (e.pour.length > 1 ? 'ensemble' : e.pour[0] === moi ? 'moi' : 'autre');
  function ouvrirJour(date) {
    mode = 'semaine';
    debut = lundi(date);
    afficher();
    zone.querySelector(`[data-date="${date}"]`)?.scrollIntoView({ block: 'center' });
  }
  const pourPlanning = () => visibles().sort(parHeure).map((e) => ({
    date: e.date, fin: e.date, debut: heure(e), duree: duree(e), titre: e.titre,
    classe: couleur(e) + (e.fait ? ' faite' : ''),
    etiquette: [ecrire(e.date, { weekday: 'long', day: 'numeric' }), horaire(e) || 'sans heure', e.titre, e.pour.map(prenom).join(' et ')].join(', '),
    ouvrir: () => editer(e),
  }));
  // Vue d'ensemble : toucher un jour ouvre sa semaine détaillée.
  const dessinerMois = () => [vueMois({ mois, elements: pourPlanning(), surJour: ouvrirJour }), dessinerLegende()];
  function dessinerGrille() {
    const elements = pourPlanning();
    return [
      vueSemaine({ debut, elements, surJour: ouvrirJour, sansHeure: 'Sans heure' }),
      elements.some((e) => !e.debut && e.date >= debut && e.date <= plus(debut, 6)) && h('p', { class: 'discret' }, 'Touchez une séance sans heure pour choisir son heure de début.'),
      dessinerLegende(),
    ].filter(Boolean);
  }

  function dessinerLegende() {
    const legende = [['moi', prenom(moi)], ...personnes.filter((p) => p.email !== moi).map((p) => ['autre', p.prenom]), ['ensemble', 'Ensemble']];
    return h('p', { class: 'legende' }, legende.map(([c, t]) => h('span', {}, h('i', { class: `barre ${c}` }), t)), h('span', {}, 'Pâle : fait'));
  }

  function dessinerHistorique() {
    const passes = visibles().filter((e) => e.date < jour(new Date()) || (e.fait && e.date === jour(new Date())));
    if (!passes.length) return [vide('Pas encore d’entraînement passé.')];
    const parSemaine = Map.groupBy
      ? Map.groupBy(passes, (e) => lundi(e.date))
      : passes.reduce((m, e) => m.set(lundi(e.date), [...(m.get(lundi(e.date)) || []), e]), new Map());
    return [...parSemaine].sort(([a], [b]) => b.localeCompare(a)).map(([l, seances]) => {
      const faits = seances.filter((e) => e.fait);
      const resume = [`${faits.length} sur ${seances.length} fait`, dureeLisible(faits.reduce((t, e) => t + duree(e), 0))].filter(Boolean).join(' · ');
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
    vues.replaceChildren(...[['semaine', 'Semaine'], ['calendrier', 'Calendrier'], ['historique', 'Historique']].map(([v, t]) =>
      h('button', {
        type: 'button', 'aria-pressed': String(mode === v),
        onclick: () => {
          mode = v;
          parMois = false;
          afficher();
        },
      }, t)));

    const actuelle = lundi(jour(new Date()));
    barre.hidden = mode === 'historique';
    // Du mois à la semaine et retour, on reste sur la période regardée.
    const moisDe = (l) => (l === actuelle ? jour(new Date()) : plus(l, 3)).slice(0, 7);
    const basculer = mode === 'calendrier' && h('button', {
      class: 'lien', onclick: () => {
        parMois = !parMois;
        if (touche(debut, mois)) { /* même période : rien à changer */ } else if (parMois) mois = moisDe(debut);
        else debut = mois === jour(new Date()).slice(0, 7) ? actuelle : lundi(`${mois}-01`);
        afficher();
      },
    }, parMois ? 'Semaine' : 'Mois');
    if (mode === 'semaine' || (mode === 'calendrier' && !parMois)) {
      barre.replaceChildren(...navigation('Semaine', debut === actuelle && !basculer ? `Cette semaine, ${semaine(debut)}` : semaine(debut),
        (n) => { debut = n ? plus(debut, 7 * n) : actuelle; afficher(); }), ...(basculer ? [basculer] : []));
    } else if (mode === 'calendrier') {
      barre.replaceChildren(...navigation('Mois', nomMois(mois),
        (n) => { mois = n ? moisVoisin(mois, n) : jour(new Date()).slice(0, 7); afficher(); }), basculer);
    }
    if (charge) zone.replaceChildren(...{ semaine: dessinerSemaine, calendrier: parMois ? dessinerMois : dessinerGrille, historique: dessinerHistorique }[mode]());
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
