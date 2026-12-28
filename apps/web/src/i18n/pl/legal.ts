/** Privacy policy and imprint (phase 138). Part of the Polish texts, assembled in ../pl.ts. */
import type { Messages } from '../de.ts';

export const legal: Messages['legal'] = {
  privacyLink: 'Prywatność',
  imprintLink: 'Nota prawna',
  licensesLink: 'Licencje',
  versionLabel: (version: string) => `Wersja ${version}`,
  updated: 'Stan na 24 grudnia 2026',
  backToStart: 'Powrót do startu',
  backToGame: 'Powrót do gry',
  loading: 'Wczytywanie danych …',
  missing: 'Dane operatora nie zostały jeszcze skonfigurowane na tym serwerze.',
  emailLabel: 'E-mail',
  privacy: {
    title: 'Polityka prywatności',
    intro:
      'Quadrant Reign to prywatny, niekomercyjny projekt hobbystyczny. Nie ma reklam, śledzenia, usług analitycznych ani plików cookie. Dane osobowe są przetwarzane tylko w zakresie, w jakim potrzebuje ich gra. Ta strona wyjaśnia, jakie to dane, w jakim celu i jak długo są przechowywane.',
    controllerTitle: 'Administrator',
    controllerIntro: 'Administratorem odpowiedzialnym za przetwarzanie danych (art. 4 pkt 7 RODO) jest:',
    sections: [
      {
        title: 'Hosting i szyfrowanie',
        paragraphs: [
          'Strona internetowa i serwer gry działają na serwerze Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen, Niemcy, w centrum danych w UE. Hetzner przetwarza dane jako podmiot przetwarzający zgodnie z art. 28 RODO; zawarto umowę powierzenia przetwarzania danych.',
          'Wszystkie połączenia są szyfrowane za pomocą TLS (HTTPS i WSS).',
        ],
      },
      {
        title: 'Odwiedzanie strony',
        paragraphs: [
          'Gdy odwiedzasz stronę, twoja przeglądarka przesyła technicznie niezbędne dane, przede wszystkim twój adres IP, aby strona mogła zostać dostarczona. Serwer WWW nie prowadzi przy tym dzienników dostępu. Podstawą prawną jest art. 6 ust. 1 lit. f RODO (prawnie uzasadniony interes w dostarczaniu strony).',
          'Dawny adres w github.io wyświetla jedynie informację, że gra się przeprowadziła. Prowadzi go GitHub Inc. (USA); GitHub przetwarza adresy IP przy dostępie zgodnie z własnym oświadczeniem o ochronie prywatności (docs.github.com/site-policy/privacy-policies). Przekazanie danych do USA opiera się na ramach ochrony danych UE-USA (EU-US Data Privacy Framework). Informacja ta przenosi dane gry zapisane w twojej przeglądarce pod nowy adres wewnątrz linku; ta część linku nigdy nie jest wysyłana do żadnego serwera.',
        ],
      },
      {
        title: 'Pamięć w twojej przeglądarce',
        paragraphs: [
          'Gra przechowuje to, czego potrzebuje do działania, w pamięci twojej przeglądarki (localStorage): twoją grę jednoosobową, twoje logowanie online, ustawienia takie jak język i wygląd oraz znaczniki przeczytania (np. przeczytane wiadomości i raporty). Dane te pozostają na twoim urządzeniu; gra jednoosobowa działa w całości w przeglądarce. Podstawą jest § 25 ust. 2 pkt 2 niemieckiej ustawy TDDDG, ponieważ przechowywanie jest bezwzględnie niezbędne do gry, o którą prosisz. Możesz je w każdej chwili usunąć w ustawieniach przeglądarki.',
        ],
      },
      {
        title: 'Gra online i konto',
        paragraphs: [
          'Do gry online zakładasz konto. Serwer przechowuje twoją nazwę użytkownika, twoje hasło wyłącznie w postaci nieodwracalnego skrótu (hash) oraz logowania twoich urządzeń, również tylko jako skróty; logowanie wygasa po 30 dniach. Adres e-mail nie jest zbierany. Najlepiej nie używaj swojego prawdziwego imienia i nazwiska jako nazwy użytkownika.',
          'Gra obejmuje twoje imperium z jego nazwą, herbem, rasą i wszystkimi działaniami w grze. Inni gracze widzą nazwę twojego imperium, twój herb i twoje wyniki, na przykład w rankingu. Podstawą prawną jest art. 6 ust. 1 lit. b RODO (udostępnianie gry, z której chcesz korzystać).',
          'Stan gry danego sezonu jest przechowywany do końca sezonu. Następnie ranking końcowy (nazwa imperium, rasa, herb, punkty) oraz archiwum stanu gry są przechowywane na stałe jako publiczny wynik sezonu (art. 6 ust. 1 lit. f RODO).',
          'Serwer zapisuje też przy koncie twoje osiągnięcia: jakie stopnie zdobyto, kiedy i w którym świecie, twoje najlepsze wartości i miejsca na koniec sezonów. Są przechowywane do usunięcia konta (art. 6 ust. 1 lit. b RODO).',
        ],
      },
      {
        title: 'Powiadomienia push',
        paragraphs: [
          'Jeśli włączysz powiadomienia push w ustawieniach, twoja przeglądarka tworzy subskrypcję w usłudze push swojego producenta (np. Google Firebase Cloud Messaging w Chrome i Edge na Androidzie, Mozilla w Firefoksie, Apple w Safari, Microsoft w Edge na Windows). Serwer zapisuje adres tej subskrypcji wraz z jej kluczami, twoim kontem, twoim zalogowaniem na urządzeniu oraz wybranymi rodzajami zdarzeń i ich tekstami. Podstawą prawną jest art. 6 ust. 1 lit. a RODO (twoja zgoda wyrażona przez włączenie).',
          'Gdy wybrane zdarzenie nastąpi, kiedy nie jesteś połączony, serwer wysyła zaszyfrowaną wiadomość do usługi push, która dostarcza ją na twoje urządzenie. Usługa push widzi adres subskrypcji, czas i rozmiar, ale nie treść. Część dostawców ma siedzibę w USA; przekazanie opiera się na ramach ochrony danych UE-USA (Data Privacy Framework).',
          'Subskrypcja jest usuwana, gdy wyłączysz push, usuniesz konto lub usługa push zgłosi ją jako nieważną; wygasa też wraz z końcem zalogowania (wylogowanie, zmiana hasła, po 30 dniach bez użycia). Zgodę możesz w każdej chwili wycofać w ustawieniach gry lub przeglądarki.',
        ],
      },
      {
        title: 'Czat, zgłoszenia i raporty bitewne',
        paragraphs: [
          'Wiadomości czatu są widoczne dla odbiorców w danym kanale. Są usuwane po 90 dniach, także po zakończeniu sezonu. Jeśli zgłosisz wiadomość, obsługa gry widzi zgłoszenie wraz z kontekstem; zgłoszenia są usuwane 90 dni po ich dokonaniu.',
          'Raporty z bitew i szpiegostwa, a także dziennik tych zdarzeń dla obsługi gry, są usuwane po 90 dniach w trakcie trwania sezonu. Po zakończeniu sezonu raporty są usuwane; dziennik zostaje zachowany wraz z nazwami imperiów jako część archiwum sezonu (art. 6 ust. 1 lit. f RODO).',
        ],
      },
      {
        title: 'Opinie',
        paragraphs: [
          'Jeśli wyślesz opinię, serwer przechowuje twój tekst i dane techniczne (wersja, język, otwarty widok, szerokość ekranu), a przy grze online także twoją nazwę użytkownika i imperium. Służy to ulepszaniu gry (art. 6 ust. 1 lit. f RODO). Jeśli usuniesz konto, opinia zostaje zachowana bez żadnego powiązania z tobą.',
        ],
      },
      {
        title: 'Bezpieczeństwo i dziennik serwera',
        paragraphs: [
          'W celu ochrony przed nadużyciami (zbyt wiele połączeń, prób logowania lub wiadomości) serwer krótkotrwale przetwarza twój adres IP w pamięci operacyjnej. Przy rejestracji, zmianie hasła, usunięciu konta i odrzuconych logowaniach zapisuje twój adres IP i nazwę użytkownika w swoim dzienniku. Zapisuje tam również podejrzane żądania (nieprawidłowe wiadomości, niedozwolone lub nietypowo często odrzucane akcje w grze), w podsumowaniu według rodzaju i liczby, wraz z twoją nazwą użytkownika i imperium albo, bez zalogowania, z adresem IP; ich treści nie zapisuje. Dziennik jest usuwany po 14 dniach. Podstawą prawną jest art. 6 ust. 1 lit. f RODO (bezpieczeństwo gry).',
          'Serwer co godzinę tworzy kopię zapasową danych gry. Kopie zapasowe są usuwane po dwóch dniach; do tego czasu mogą jeszcze zawierać dane, które zostały już usunięte. Przed przywróceniem kopii zapasowej, co zdarza się rzadko, zabezpieczany jest również bieżący stan, który jest usuwany najpóźniej po 14 dniach. Ponadto codziennie zaszyfrowana kopia tych kopii zapasowych jest zapisywana na komputerze operatora i usuwana po 14 dniach.',
        ],
      },
      {
        title: 'Usuwanie konta i eksport danych',
        paragraphs: [
          'W zakładce „Konto” możesz w każdej chwili pobrać swoje dane i usunąć konto. Po usunięciu twoje imperia we wszystkich światach przejmuje SI pod nową nazwą, twoje wiadomości czatu zostają usunięte, także te z wcześniejszych sezonów, a opinie i zarchiwizowane rankingi tracą powiązanie z twoim kontem. Nazwy imperiów w rankingach końcowych minionych sezonów pozostają jako wyniki gry. W pozostałych światach dzieje się to kilka sekund później; świat, który akurat nie działa, nadrabia to przy następnym uruchomieniu. W tym celu serwer zapamiętuje wewnętrzny numer usuniętego konta oraz czas jego założenia i usunięcia, ale nie nazwę.',
        ],
      },
      {
        title: 'Odbiorcy',
        paragraphs: [
          'Dane nie są sprzedawane ani przekazywane osobom trzecim. Jedynym odbiorcą jest dostawca hostingu jako podmiot przetwarzający. Nie ma zautomatyzowanego podejmowania decyzji ani profilowania.',
          'Jeśli włączysz powiadomienia push, dodatkowo usługa push twojej przeglądarki otrzymuje zaszyfrowane wiadomości (zob. „Powiadomienia push”).',
        ],
      },
      {
        title: 'Twoje prawa',
        paragraphs: [
          'Masz prawo dostępu do danych (art. 15 RODO), ich sprostowania (art. 16), usunięcia (art. 17), ograniczenia przetwarzania (art. 18), przenoszenia danych (art. 20) oraz sprzeciwu wobec przetwarzania opartego na prawnie uzasadnionych interesach (art. 21). Skontaktuj się w tym celu z podanym wyżej adresem.',
          'Możesz także wnieść skargę do organu nadzorczego ds. ochrony danych, w szczególności w państwie członkowskim UE, w którym mieszkasz.',
        ],
      },
    ],
  },
  imprint: {
    title: 'Nota prawna',
    lead: 'Informacje zgodnie z § 5 DDG (niemiecka ustawa o usługach cyfrowych)',
    note: 'Quadrant Reign to prywatny, niekomercyjny projekt hobbystyczny.',
  },
  licenses: {
    title: 'Licencje',
    intro: 'Gra korzysta z tych bibliotek open source. Poniżej znajdują się ich noty o prawach autorskich i teksty licencji w oryginale angielskim.',
  },
};
