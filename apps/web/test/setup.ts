/** Alle Sprachen samt Neuigkeiten vorab hinterlegen: Im Spiel werden sie erst bei Bedarf nachgeladen (i18n.ts). */
import { de } from '../src/i18n/de';
import { newsEntries as deNews } from '../src/i18n/de/newsEntries';
import { en } from '../src/i18n/en';
import { newsEntries as enNews } from '../src/i18n/en/newsEntries';
import { es } from '../src/i18n/es';
import { fr } from '../src/i18n/fr';
import { pl } from '../src/i18n/pl';
import { pt } from '../src/i18n/pt';
import { ru } from '../src/i18n/ru';
import { tr } from '../src/i18n/tr';
import { registerMessages, registerNewsEntries } from '../src/i18n/i18n';

registerMessages('de', de);
registerMessages('en', en);
registerMessages('fr', fr);
registerMessages('es', es);
registerMessages('pl', pl);
registerMessages('pt', pt);
registerMessages('tr', tr);
registerMessages('ru', ru);
registerNewsEntries('de', deNews);
registerNewsEntries('en', enNews);
// Neuigkeiten gibt es nur auf Deutsch und Englisch, die übrigen Sprachen zeigen die englischen
for (const lang of ['fr', 'es', 'pl', 'pt', 'tr', 'ru'] as const) registerNewsEntries(lang, enNews);
