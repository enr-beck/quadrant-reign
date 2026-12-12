/** Beide Sprachen samt Neuigkeiten vorab hinterlegen: Im Spiel werden sie erst bei Bedarf nachgeladen (i18n.ts). */
import { de } from '../src/i18n/de';
import { newsEntries as deNews } from '../src/i18n/de/newsEntries';
import { en } from '../src/i18n/en';
import { newsEntries as enNews } from '../src/i18n/en/newsEntries';
import { registerMessages, registerNewsEntries } from '../src/i18n/i18n';

registerMessages('de', de);
registerMessages('en', en);
registerNewsEntries('de', deNews);
registerNewsEntries('en', enNews);
