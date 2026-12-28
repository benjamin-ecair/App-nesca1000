// Petites briques d'affichage partagées par le socle et les blocs.

// h('p', { class: 'x', onclick }, 'texte') : crée un élément. Le texte n'est jamais interprété comme du HTML.
export function h(balise, props = {}, ...enfants) {
  const el = document.createElement(balise);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'list' && k !== 'form') el[k] = v;
    else el.setAttribute(k === 'className' ? 'class' : k, v === true ? '' : v);
  }
  el.append(...enfants.flat(Infinity).filter((e) => e != null && e !== false));
  return el;
}

const TRACES = {
  plus: 'M12 5v14M5 12h14',
  points: 'M5 12h.01M12 12h.01M19 12h.01',
  profil: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 20c1-4 4-5.5 8-5.5s7 1.5 8 5.5',
  retour: 'M15 5l-7 7 7 7',
  courses: 'M3 4h2.5l2 11h10l2-8H6.5M9 20h.01M16 20h.01',
  travaux: 'M14 6a4 4 0 0 1 5-3l-2.5 2.5 2 2L21 5a4 4 0 0 1-5.5 5L8 17.5A2 2 0 0 1 5 14.5L13 8',
  entrainement: 'M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12',
  guides: 'M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2ZM12 6v14',
  calendrier: 'M4 6h16v14H4ZM4 10h16M8 3v5M16 3v5M8 14h2M14 14h2',
  notes: 'M6 3h9l4 4v14H6ZM9 11h7M9 15h7',
};
export function icone(nom) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icone');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', TRACES[nom]);
  svg.append(p);
  return svg;
}

let minuterie;
export function toast(message) {
  const el = document.getElementById('toast');
  // Une fenêtre ouverte passe devant tout le reste : on y place le message.
  ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(el);
  el.textContent = message;
  el.classList.add('visible');
  clearTimeout(minuterie);
  minuterie = setTimeout(() => el.classList.remove('visible'), 3000);
}

// Fenêtre en bas d'écran. Renvoie l'élément <dialog>.
export function fenetre(titre, ...contenu) {
  const d = h('dialog', { onclick: (e) => e.target === d && d.close() },
    h('div', { class: 'fenetre' },
      h('header', {}, h('h2', {}, titre),
        h('button', { type: 'button', class: 'lien', onclick: () => d.close() }, 'Fermer')),
      ...contenu));
  d.addEventListener('close', () => {
    document.body.append(document.getElementById('toast'));
    d.remove();
  });
  document.body.append(d);
  d.showModal();
  return d;
}

// Fenêtre avec formulaire. « valider » reçoit les valeurs ; « supprimer » est facultatif.
export function formulaire(titre, champs, valider, supprimer) {
  const d = fenetre(titre, h('form', {
    onsubmit: (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target));
      for (const k in v) v[k] = v[k].trim();
      d.close();
      valider(v);
    },
  }, champs,
  h('button', { class: 'principal' }, 'Enregistrer'),
  supprimer && h('button', {
    type: 'button', class: 'danger',
    onclick: async () => { if (await confirmer('Supprimer définitivement ?', 'Supprimer')) { d.close(); supprimer(); } },
  }, 'Supprimer')));
  return d;
}

export function confirmer(question, action) {
  return new Promise((repondre) => {
    let oui = false;
    const d = fenetre(question,
      h('button', { type: 'button', class: 'principal', onclick: () => { oui = true; d.close(); } }, action),
      h('button', { type: 'button', class: 'secondaire', onclick: () => d.close() }, 'Annuler'));
    d.addEventListener('close', () => repondre(oui));
  });
}

export const champ = (libelle, controle) => h('label', { class: 'champ' }, h('span', {}, libelle), controle);

export function choix(name, options, valeur) {
  const s = h('select', { name }, options.map(([v, t]) => h('option', { value: v }, t)));
  s.value = valeur;
  return s;
}

export const choixPartage = (partage, autre, modifiable = true) => modifiable
  ? champ('Visible par', choix('partage', [['oui', `Moi et ${autre}`], ['non', 'Moi uniquement']], partage ? 'oui' : 'non'))
  : h('p', { class: 'discret' }, `Partagé par ${autre}, qui peut seul en changer la visibilité.`);

const aujourdhui = () => {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
export function pastilleDate(date, fait) {
  if (!date) return null;
  const texte = new Date(date + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  const retard = !fait && date < aujourdhui();
  return h('span', { class: 'pastille' + (retard ? ' retard' : '') }, retard ? `En retard : ${texte}` : texte);
}

// Ligne à cocher. Toucher le texte ouvre le détail.
export const ligne = ({ fait, titre, details = [], cocher, ouvrir }) =>
  h('li', { class: 'ligne' + (fait ? ' fait' : '') },
    h('label', { class: 'case' }, h('input', {
      type: 'checkbox', checked: !!fait, 'aria-label': titre, onchange: (e) => cocher(e.target.checked),
    })),
    h('button', { type: 'button', class: 'texte', onclick: ouvrir },
      h('span', { class: 'titre' }, titre),
      details.some(Boolean) && h('span', { class: 'details' }, details)));

export const vide = (texte) => h('p', { class: 'vide' }, texte);

// Champ d'ajout rapide : reste en place quand la liste se met à jour.
export const ajoutRapide = (placeholder, ajouter, ...plus) =>
  h('form', {
    class: 'ajout',
    onsubmit: (e) => {
      e.preventDefault();
      const i = e.target.elements.texte;
      const t = i.value.trim();
      if (t) { ajouter(t); i.value = ''; }
      i.focus();
    },
  }, h('input', { name: 'texte', placeholder, 'aria-label': placeholder, autocomplete: 'off', enterkeyhint: 'done' }),
  ...plus, h('button', { class: 'rond', 'aria-label': 'Ajouter' }, icone('plus')));
