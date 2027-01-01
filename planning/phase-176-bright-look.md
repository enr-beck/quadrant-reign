# Phase 176: Hellerer Stil

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen mit 0.116.1 (Auftrag Enrico, 2027-01-01)

## Ausgangslage
Beim Entwurf einer helleren Detailseite für softcapgames.com gefiel Enrico der hellere Stil so gut, dass er ins Spiel selbst soll. Die Oberfläche ist sehr dunkel, Bilder von Schiffen, Einrichtungen und Rassen heben sich kaum vom Hintergrund ab. Freigegeben sind Vorschauen von Startbildschirm, Rassenwahl und Ansichten im Spiel in allen zehn Themes.

## Ziel & Scope
- Hellere Flächen und farbige Akzente in allen zehn Themes, Aufbau und Bedienung bleiben gleich.
- Zwei Pull Requests in derselben Version: erst Startbildschirm und Rassenwahl, dann die Ansichten im Spiel.
- **Nicht** im Scope: neue Themes, andere Rassenfarben, Spielregeln, die Website (ihre Bilder kommen später aus dem Spiel).

## Entscheidungen
- **Himmel als Theme-Variablen:** `sky-top`, `sky-bottom`, `sky-star`, `sky-title`, `planet-glow` und `planet-shade` stehen je Theme in `themes.ts`, gemischt aus dessen vorhandenen Farben. Ein Unit-Test sichert den Kontrast der Schrift darauf.
- **Startszene:** ein SVG hinter Menü und Schriftzug über die ganze Fensterbreite (`slice`), ohne Sterne hinter der Schrift. Auf schmalen Fenstern rücken Planet, Mond und Flotte per CSS über den Schriftzug.
- **Rassenkarten:** Flächen per `color-mix` aus `--race-color` und `--bg-panel`, damit sie in jedem Theme stimmen. Nachteile stehen in gemischtem Rot, weil reines `--bad` auf den Karten unter 4,5:1 läge. Ein Browser-Test misst alle Texte in allen Themes.
- **Ansichten im Spiel (zweiter Pull Request):** hellere Werte direkt in `THEMES`, nicht als CSS-Regel darüber, damit die Einstellung „Kontrast“ (Phase 164) weiter richtig rechnet. „Hoher Kontrast“ bleibt fast schwarz.
- **Köpfe der Panels:** in der Rassenfarbe, wie in der freigegebenen Vorschau; ohne Rassen-Stil in der Akzentfarbe. Wie kräftig, steht je Helligkeit in `--head-tint` (`data-scheme` am `<html>`).
- **Hervorgehobene Zeile:** Die Fläche hebt sich nur so weit ab, wie Rassennamen und Zustände darauf 4,5:1 erreichen; dazu kommt ein Streifen in der Akzentfarbe.
- **Version:** 0.116.0 (0.115.0 ist veröffentlicht), beide Teile zusammen; Protokollversion bleibt.
- **Website (0.116.1):** Inhalte und Bilder liefert das Spiel, das Aussehen macht softcapgames-website. Ausschnitte und Farbschemas werden aus den Screenshots der Anleitung geschnitten statt neu aufgenommen, damit Schrift und Inhalt gleich sind und die Bilder auch in der Cloud entstehen können.

## Arbeitspakete
- [x] Startszene und Himmel je Theme
- [x] Karten der Rassenwahl
- [x] Unit- und Browser-Tests, Desktop und Smartphone
- [x] Fällige Prüfung von Hilfe und Anleitung ([docs-review.md](docs-review.md))
- [x] Version 0.116.0, CHANGELOG, Neuigkeiten
- [x] Ansichten im Spiel: Flächen, Panel-Köpfe, aktiver Menüpunkt, Bilder auf farbigem Grund
- [x] Alle zehn Rassen, Rassen-Stil, Schneekappen, Allianz und Chat prüfen
- [x] Screenshots der Anleitung auf dem Entwicklungsrechner erneuert, Bilder der Rassen für die Website (ohne Text, deshalb auch in der Cloud möglich) ohne Rand der Karte
- [x] Nachtrag 0.116.1: Inhalte für die hellere Seite auf softcapgames.com (Startszene, Symbole, Embleme und Boni der Rassen, Ausschnitte, Farbschemas)

## Statuslog
- 2027-01-01: Phase angelegt, Startbildschirm und Rassenwahl umgesetzt. Typecheck, 2.155 Unit-Tests und Web-Build grün; Browser-Tests zu Start, Einstellungen, App, Bedienbarkeit und Beitritt lokal grün (`chromium`, `mobile`), `iphone` läuft auf GitHub.
- 2027-01-01: PR #74 gemergt. Ansichten im Spiel umgesetzt; gesamte Browser-Suite lokal in `chromium` und `mobile` gelaufen, Fehler behoben (Kontrast der hervorgehobenen Zeile; Testdaten für das Season-Ende in PR #75).
- 2027-01-01: PR #75 und #76 gemergt, E2E-Lauf 53065481496 auf `18c7692` voll und grün (alle drei Projekte). Screenshots erneuert; `website.shots.ts` nimmt jede Flotte als Kopie in fester Größe auf, weil sonst Rahmen und Ecken der neuen Rassenkarten am Bildrand zu sehen waren.
- 2027-01-01: PR #77 gemergt, `v0.116.0` getaggt: Übersicht, Einzelspiel und Prisma laufen damit, E2E-Lauf 53069351095 voll und grün. Enrico hat die Freigabe für Vega und Altair entschieden.
- 2027-01-01: 0.116.1 mit den Inhalten für die Website, Entwurf von Enrico freigegeben.

## Offene Punkte
- Seite und Karte selbst liegen in softcapgames-website (eigener Pull Request).
