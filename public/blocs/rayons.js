// Classement automatique : l'expression la plus longue trouvée dans le nom décide du rayon.
const MOTS = {
  'Fruits et légumes': 'fruit, legume, pomme, poire, banane, orange, clementine, mandarine, citron, kiwi, fraise, framboise, myrtille, raisin, peche, abricot, nectarine, prune, cerise, melon, pasteque, ananas, mangue, avocat, tomate, salade, laitue, mache, roquette, endive, epinard, carotte, courgette, aubergine, poivron, concombre, radis, betterave, navet, poireau, oignon, echalote, ail, gingembre, chou, brocoli, haricot vert, petit pois, pomme de terre, patate, patate douce, potimarron, courge, butternut, champignon, persil, basilic, coriandre, ciboulette, menthe, aneth, thym, romarin, fenouil, celeri, artichaut, asperge',
  'Viande et poisson': 'viande, poulet, dinde, boeuf, steak, veau, porc, agneau, canard, jambon, lardon, saucisse, saucisson, chorizo, bacon, merguez, escalope, roti, viande hachee, poisson, saumon, truite, cabillaud, colin, lieu, merlan, crevette, moule, surimi, charcuterie',
  'Crèmerie': 'lait, beurre, creme, creme fraiche, yaourt, yogourt, skyr, fromage, fromage blanc, petit suisse, comte, emmental, gruyere, mozzarella, parmesan, feta, chevre, camembert, raclette, oeuf, margarine, lait sans lactose, creme dessert',
  'Boulangerie': 'pain, baguette, brioche, croissant, pain de mie, pain au chocolat, wrap, tortilla, viennoiserie, burger bun',
  'Épicerie salée': 'pate, riz, quinoa, semoule, boulgour, lentille, pois chiche, haricot rouge, farine, huile, vinaigre, sel, poivre, epice, curry, cumin, moutarde, ketchup, mayonnaise, sauce, sauce tomate, sauce soja, coulis, concentre de tomate, bouillon, soupe, conserve, thon, sardine, maquereau, olive, cornichon, chips, noix, amande, noix de cajou, lait de coco, polenta, tofu, crouton',
  'Épicerie sucrée': 'sucre, chocolat, cacao, confiture, miel, sirop d erable, pate a tartiner, nutella, biscuit, gateau, cereale, muesli, granola, flocon d avoine, compote, bonbon, levure, vanille, cafe, the, tisane, infusion, dessert',
  'Surgelés': 'surgele, glace, sorbet, frite, pizza, glacon',
  'Boissons': 'eau, eau gazeuse, jus, jus d orange, jus de pomme, soda, coca, limonade, sirop, biere, vin, champagne, cidre, lait d amande, lait d avoine, lait de soja, boisson, perrier',
  'Hygiène et beauté': 'savon, shampoing, shampooing, gel douche, dentifrice, brosse a dent, deodorant, coton, rasoir, mousse a raser, creme hydratante, creme solaire, creme visage, serviette hygienique, tampon, mouchoir, maquillage, parfum, pansement, papier toilette, pq',
  'Bébé': 'couche, lingette, petit pot, biberon, tetine, lait infantile, liniment, body',
  'Entretien': 'lessive, adoucissant, liquide vaisselle, tablette lave vaisselle, eponge, essuie tout, sopalin, sac poubelle, javel, vinaigre blanc, nettoyant, produit vitre, papier cuisson, aluminium, film alimentaire, bougie, balai, serpilliere',
  'Animaux': 'croquette, litiere, patee, chat, chien',
  'Bricolage et jardin': 'vis, clou, cheville, peinture, pinceau, rouleau, ampoule, pile, planche, tasseau, colle, joint, mastic, enduit, scotch, ruban adhesif, perceuse, foret, tournevis, marteau, cable, prise, interrupteur, multiprise, terreau, plante, graine, engrais, pot de fleur, silicone, papier de verre, carrelage, parquet, robinet, etagere, crochet, bache, eau de javel piscine',
};
export const DIVERS = 'Divers';
export const RAYONS = [...Object.keys(MOTS), DIVERS];

// « Crèmes fraîches » → « creme fraiche »
export const normaliser = (texte) => texte.toLowerCase()
  .replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, ' ').trim()
  .split(' ').map((m) => (m.length > 3 ? m.replace(/[sx]$/, '') : m)).join(' ');

// Nom sous lequel les habitudes d'un article sont retenues.
export const cle = (nom) => normaliser(nom).replace(/ /g, '_') || '_';

const INDEX = Object.entries(MOTS)
  .flatMap(([rayon, mots]) => mots.split(', ').map((m) => [normaliser(m), rayon]))
  .sort((a, b) => b[0].length - a[0].length);

export function trouverRayon(nom) {
  const texte = ` ${normaliser(nom)} `;
  if (/ surgelee? /.test(texte)) return 'Surgelés';
  return INDEX.find(([mot]) => texte.includes(` ${mot} `))?.[1] || DIVERS;
}

// « 2 kg pommes » → { quantite: '2 kg', nom: 'pommes' }
export function lireSaisie(texte) {
  const m = texte.match(/^(\d+(?:[.,]\d+)?\s*(?:kg|g|l|cl|ml|m²|m2|m|cm|mm|x)?)\s+(?:de\s+|d['’])?(.+)$/i);
  const nom = m ? m[2] : texte;
  return { quantite: m ? m[1] : '', nom: nom[0].toUpperCase() + nom.slice(1) };
}
