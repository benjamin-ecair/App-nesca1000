import test from 'node:test';
import assert from 'node:assert/strict';
import { dureeEcrite } from '../public/blocs/agenda.js';

test('durée lue dans le commentaire ou le titre', () => {
  for (const [titre, detail, attendu] of [
    ['LIT 10Km', 'Durée : 1h15', 75],
    ['LIT 10Km', 'Durée prévue : 1h 05min\nDistance : 10 km', 65],
    ['LIT 10Km', 'Distance : 10 km\nDurée: 01:15:00', 75],
    ['LIT 10Km', 'Durée : 45:00', 45],
    ['LIT 10Km', 'Durée : 1:15', 75],
    ['LIT 10Km', 'Durée\n50 min', 50],
    ['LIT 10Km', 'Course à pied\n⏱ 55\'\nSouple', 55],
    ['LIT 10Km', '2h', 120],
    ["LIT 4h00'", '', 240],
    ["LIT 1h30'", 'Durée : 1h40', 100],
    ["3*50' Tempo LT1 (seuil aérobie)/ r 10'", '', 0],
    ['LIT + HIT (30*15-45)', "Échauffement 20' puis 3 x 10 min, récup 2 min", 0],
    ['15km Tempo', 'Temps de récupération : 2 min', 0],
    ['LIT 10Km', 'Départ 8h devant la gare', 0],
    ['LIT 10Km', '10 km\n5:30 /km', 0],
  ]) assert.equal(dureeEcrite(titre, detail), attendu, `${titre} | ${detail}`);
});
