// Les blocs, dans l'ordre des onglets. Pour en ajouter un :
// 1. créer son fichier ici, 2. l'ajouter à cette liste,
// 3. ajouter le nom de sa collection dans « blocConnu » (firestore.rules).
import courses from './courses.js';
import travaux from './travaux.js';
import entrainement from './entrainement.js';
import guides from './guides.js';
import notes from './notes.js';
import calendrier from './calendrier.js';

export default [courses, travaux, entrainement, guides, notes, calendrier];
