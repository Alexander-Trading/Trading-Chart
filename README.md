# Chartwerk

Eigene Chart-App mit Live-Kursen – läuft im Browser auf iPhone und Mac.

**App öffnen:** https://alexander-trading.github.io/Trading-Chart/

## Aufs iPhone holen
Link in Safari öffnen → Teilen → „Zum Home-Bildschirm“. Danach startet Chartwerk wie eine normale App im Vollbild.

## Was drin ist
- Aufbau wie ein Profi-Terminal: Werkzeugleiste oben, Zeichenleiste links, Watchlist mit Details rechts, Zeitleiste unten (iPhone: kompakt mit Leiste unten)
- Kerzencharts mit Live-Kursen, 15 Zeiteinheiten (Favoriten), 8 Chartarten, Zeiträume 1T–Alle, log-/Prozent-Skala
- 49 Indikatoren in Kategorien (Durchschnitte, Bänder, Trend, Oszillatoren, Volumen, Volatilität) mit Favoriten, Eingaben und Stil je Linie
- 21 Zeichenwerkzeuge (Linien, Kanal, Fibonacci, Formen, Pinsel, Text, Long/Short, Messen), Magnet, Sperren, Ausblenden, Rückgängig/Wiederholen
- Liquidations-Heatmap im Stil von CoinGlass (Raster aus Binance-Futures-Open-Interest, kumulierte Kurven, Live-Liquidationen als Blasen)
- Kursalarme (solange die App offen ist), Countdown bis Kerzenschluss, Screenshot, hell/dunkel, Tastenkürzel

## Technik
- Reine Web-App ohne Server, gehostet auf GitHub Pages
- Kursdaten: öffentliche Marktdaten-Schnittstelle von Binance (`data-api.binance.vision`, Rückfall `api.binance.com`)
- Charts: [TradingView Lightweight Charts™](https://www.tradingview.com/lightweight-charts/) v5.2.1, Apache License 2.0 (`lib/`)
- Indikatoren werden in der App selbst berechnet (`js/indicators.js`)

Keine Anlageberatung.

- **Bitcoin-Zyklus**: Zyklus-Linien (200-Wochen-Linie, 2-Jahres-MA ×1/×5, Pi Cycle Top/Bottom, Halving-Phasen), Zyklus-Score 0–100 als Indikator, Zyklus-Board mit allen Einzelwerten und Alarm bei Boden-/Top-Zone. Daten: blockchain.com, Binance, BGeometrics, alternative.me.
- **Zeichnen wie bei den großen Chart-Apps**: 45 Werkzeuge in 7 Gruppen (Linien, Kanäle, Fibonacci, Muster, Prognose, Formen, Text). Am iPhone Zeichnen-Blatt mit Favoriten und Fadenkreuz-Cursor (Finger schiebt den Cursor, Tippen setzt den Punkt, Schritt-Banner). Schwebende Bearbeitungsleiste (Farbe, Deckkraft, Stärke, Linienart, Alarm, Sperren), Einstellungen mit Stil/Text/Koordinaten/Sichtbarkeit, Vorlagen, Objektbaum, Kontextmenü, Kopieren/Einfügen, Magnet schwach/stark, Zeichenmodus beibehalten, Shift rastet Winkel ein.

## Arbeitsplätze (Version 2026-12-18.1)

- Layout-Menü: 1, 2, 4 oder 6 Charts. Der Hauptchart bleibt die vollständige
  Analysefläche. Die Zusatzcharts erhalten eigene Binance-Spot-Symbole, Intervalle
  und wahlweise EMA 20, SMA 50, RSI 14 oder Volumen; das Symbol und das Fadenkreuz
  können synchronisiert werden. Mit ↗ lässt sich ein Zusatzchart in den Hauptchart übernehmen.
- Benannte Layouts speichern Symbol, Intervall, Chartart, Skala, Chart-Einstellungen,
  Indikatoren, Vergleichssymbole und Zusatzcharts lokal; optional automatisch.
  Der sichtbare Zeitraum wird wiederhergestellt, soweit die Kursdaten verfügbar sind.
  Zeichnungen, Alarme und Watchlists bleiben vom Layout unabhängig.
- Vergleich von bis zu drei Spot-Symbolen auf der Prozent-Skala relativ zum ersten
  sichtbaren Kurs. Vergleichslinien werden für Zeitpunkte mit Hauptchart-Daten geladen.
- Watchlists mit Namen, Gruppen, Sortierung und eigener Reihenfolge. Die bestehende
  Watchlist wird übernommen. Die Desktop-Seitenleiste lässt sich ein-/ausblenden
  und in der Breite anpassen. Datenfenster mit OHLC und Indikatorwerten.
- Objektbaum mit Zeichnungsgruppen und Indikator-Steuerung. Zusätzliche Optionen für
  Chart-Hintergrund, Gitter, Skala, Achsen-Schrift und Kerzen.
- Auf dem iPhone: Layouts, Vergleich und Datenfenster im Menü. Alle neuen Daten
  bleiben im lokalen Browser-Speicher; keine geräteübergreifende Synchronisierung.
- Zusatzcharts werden über denselben Binance-WebSocket aktualisiert. Tests:
  `python tests/workspace_smoke.py` mit Playwright/Chromium und simulierten Binance-Daten.


## Zeichnungen übertragen & logarithmischer Zykluskanal (2026-12-19.1)

- iPhone: Menü → Arbeitsplatz → Zeichnungen sichern & übertragen → Datei speichern
  oder Teilen / iCloud. In iCloud Drive ablegen oder per AirDrop an den Mac senden.
- Mac: Layout/Arbeitsplatz → Zeichnungen sichern & übertragen → JSON-Datei auswählen.
  „Zusammenführen“ aktualisiert gleiche Zeichnungs-IDs und behält andere Zeichnungen;
  „Alle ersetzen“ übernimmt nach Bestätigung exakt den Dateistand (vorher sichern).
  Es werden alle Symbole, Punkte, Farben, Texte, Gruppen und Zeichnungsstile übertragen.
  Alarme, Watchlists und Layouts sind nicht enthalten. Es bleibt ein manueller
  Transfer, keine automatische Gerätesynchronisierung.
- Unter Indikatoren → Bitcoin-Zyklus: „Logarithmischer Zykluskanal“ und
  „Logarithmischer Zyklusoszillator“. Für BTC den Wochenchart (1W) und die
  logarithmische Preisskala verwenden. Beide Indikatoren mit denselben Einstellungen
  (Standard 104 Kerzen, Bandbreite 2) betreiben.
- Eigenes preisbezogenes Modell, **nicht** ERFM/Bitcoin Ceiling: über die letzten
  n Schlusskurse werden Mittelwert μ und Standardabweichung σ ihrer natürlichen
  Logarithmen berechnet. Grenzen exp(μ ± max(0,05, k·σ)).
  Der Oszillator ist 50 + 30·(ln(Kurs)−μ)/max(0,05,k·σ), begrenzt auf 0–100;
  20/80 sind exakt die Bandgrenzen, 50 die geometrische Mitte.
  Keine On-Chain-Daten, keine historische Kalibrierung und keine Prognosegarantie.
  Die ersten n−1 Kerzen bleiben leer. Berechnung nur aus aktuellen/früheren Kerzen.


## Mobile Chartansicht (2026-12-19.2)

- Eine kompakte Dock-Leiste unten mit Symbol, Intervall, Zeichnen, Indikatoren,
  Watchlist und Analyse. Die Chartfläche erhält mehr Höhe; Desktop bleibt unverändert.
- Aktiver Zeichenmodus ersetzt das Dock durch Werkzeugwechsel, Zurück, Magnet,
  Zeichenmodus beibehalten, Ausblenden und Sperren. Favoriten und Zeichnungsstile
  bleiben erhalten.
- Analyse-Menü mit gruppierten Kacheln für Layout, Datei-Backup, Einstellungen,
  Screenshot, Indikatoren, Vergleich, Zeichnungen, Alarme, Märkte, Zyklus und
  Skalenoptionen. Zeitintervalle samt Favoriten sind direkt über das Dock erreichbar.
- Größere Watchlist-Zeilen mit Kurs und Veränderung untereinander, Details optional
  aufklappbar, Rückkehr zum aktiven Chart über die Fußleiste. Keine neuen
  Datenanbieter oder automatisch synchronisierten Konten.

## P2V Percentile (2026-12-19.3)

- Unter Indikatoren → Zyklus (Bitcoin) → **P2V Percentile (BTC • Tagesdaten-Näherung)**.
  Der Oszillator hat eine feste Skala 0–100; bei ≤5 grün, bei ≥95 rot, dazwischen
  blau. Der Tageschart (1T) ist empfohlen; auf anderen Intervallen wird der
  letzte bereits abgeschlossene UTC-Tag zum Kerzenschluss verwendet (laufende
  Kerze: höchstens der aktuelle Zeitpunkt). Der BTC/USD-Rang ist auf BTC-Spot-
  Paaren verfügbar, nicht auf Altcoins. Legende zeigt drei Dezimalstellen.
- Eigenständige Näherung an Plan Cs veröffentlichte Grundformel
  V = (m ln(P/A) + ln(P/ATH)) / σ. Standardgewicht m=1 ist **unsere Annahme**,
  kein bestätigter Parameter der Originalserie. A = arithmetischer Mittelwert
  der verfügbaren Tagesabschlüsse im zurückliegenden halben Bitcoin-Alter
  (Kalenderzeit ab Genesis), ATH = höchster bisheriger Tagesabschluss. σ ist
  die Wurzel der exponentiell geglätteten 365-Tage-Varianz täglicher logarithmischer
  Renditen (730 Tage Halbwertszeit). Einstellungen sind änderbar.
- Perzentil = Anteil der strikt niedrigeren früheren V-Werte ab Juli 2011.
  Mind. 30 frühere Rangwerte, mindestens 90 % beobachtete Tagesrenditen im
  Volatilitätsfenster. Keine künftigen Werte, keine künstlich gefüllten Preise;
  bei fehlender Historie, Zeitlücken oder Quelle wird kein Wert erfunden.
- Daten: Coin Metrics Community (CC, nicht-kommerziell), BTC PriceUSD,
  UTC-Tagesabschluss ab Juli 2010. Öffentliche API ohne Schlüssel; lokale
  6-Stunden-Zwischenspeicherung ausschließlich dieser Indikator-Historie.
  Quellen: https://docs.coinmetrics.io/ und
  https://x.com/TheRealPlanC/status/2132500961054622099 .
  Die Hauptchart-Historie verwendet Binance und, bei BTC/USDT auf Tages- bis Monatsebene, ältere Bitstamp-Kerzen; Werte vor dem verfügbaren
  Kurschart werden nicht abgebildet.
- **Nicht** die Original-Stundenserie mit Bitstamp, Coin Metrics und
  Blockzeit: keine stündliche Spannweite, keine identischen historischen
  Extremwerte und keine geprüfte Übereinstimmung mit dem Referenzdiagramm.
  Die genaue Gewichtung/Volatilitätsmethode ist nicht verifiziert.
  Ein niedriger/hoher Rang garantiert keinen Boden/kein Hoch.

## Mobile Wischgesten (2026-12-19.4)

Alle mobilen Dialoge, die Watchlist und die Auswahl-Popups (z. B. Zeitintervall)
lassen sich am grauen Griff oder freien Bereich des Fensterkopfes nach unten
ziehen. Kurze oder seitliche Bewegungen schließen nichts; die Oberfläche
federt zurück. Listen und Formulare können weiterhin normal bedient und
gescrollt werden, der Chart behält seine eigenen Gesten. Wischen in einem
Bearbeitungsdialog entspricht „Abbrechen“ (inkl. Rücknahme unbestätigter
Änderungen); die vorhandenen Schließen- und OK-Tasten bleiben erhalten.
Auf dem Desktop wird kein Griff eingeblendet. Reduzierte Bewegung wird
berücksichtigt.


## Längere Bitcoin-Historie (2026-12-19.5)

- BTC/USDT-Hauptchart: Binance bleibt die Live- und primäre historische Quelle.
  Ältere Bitstamp BTC/USD-Tageskerzen (ab August 2011, soweit abrufbar) ergänzen
  die Historie ab Binance-Start rückwärts. Bei 3T, 1W und 1M werden echte
  OHLCV-Werte periodengerecht aggregiert. Binance-Kerzen haben Vorrang.
- USD ist eine Näherung für USDT; Volumina stammen von unterschiedlichen
  Börsen und sind nicht direkt vergleichbar. Die Chartlegende nennt die Quelle
  des betrachteten Datenpunkts. Keine erfundenen Kerzen oder Kursinterpolation.
- Bei 1T lädt die App beim Zurückscrollen weitere Daten; bei 1W/1M ist
  die lange Historie direkt abrufbar. „Alle“ zeigt die gesamte Monats-Historie.
  Andere Paare und Intraday bleiben unverändert. Bei API-Ausfall bleibt
  Binance benutzbar; erneutes Zurückscrollen versucht den Abruf erneut.

## Version 2026-12-20.2

Die sieben in 2026-12-20.1 hinzugefügten Mayer-, BPT-, MVRV- und
Bottom-Score-Indikatoren wurden auf Wunsch entfernt. P2V Percentile,
die früheren Zyklusindikatoren, übrigen Werkzeuge und Bitcoin-Historie
bleiben unverändert. Gespeicherte Arbeitsplätze und Favoriten werden
nur von den sieben entfernten Einträgen bereinigt; Zeichnungen und übrige
Einstellungen bleiben erhalten.


## Mobile Chart-Fokus (2026-12-23.1)

Zweimal kurz in den freien Plot des Hauptcharts oder eines unteren
Indikatorfensters tippen: Die separaten unteren Fenster klappen gemeinsam ein.
Erneuter Doppeltipp oder die kleine Pfeiltaste im Chart stellt sie wieder her.
Kurs-Overlays, Zeichnungen, Einstellungen, Daten und der sichtbare Zeitraum
bleiben erhalten. Die Ansicht ist temporär, nicht in Arbeitsplätzen gespeichert.
Wischen, Pinch-Zoom, Achsen, Menü-/Dialogbedienung und Zeichenwerkzeuge haben
Vorrang. Desktop-Maus-Doppelklick bleibt unverändert.

## Chartwerk Studio (2026-12-25.1)
Eigenständige, kompakte Chart-Oberfläche mit Schieferblau und Cyan, klaren aktiven
Werkzeugen, durchgehender Chartfläche auf Mobilgeräten, Settings direkt im mobilen
Kopfbereich und vereinheitlichten Dialogen/Watchlist. Hellmodus und benutzerdefinierte
Chartfarben bleiben verfügbar; gespeicherte Zeichnungen und Indikatoren werden nicht
migriert oder verändert. Der Browser-Test prüft zusätzlich 320, 390 und 1440 Pixel,
Touch-Ziele, Theme-Wechsel und den Reset der Chart-Hintergrundfarbe.

## Zeichnungspreise auf der Skala (2026-12-25.2)
Preisetiketten von Zeichnungen sind standardmäßig ausgeblendet, auch bei bereits
gespeicherten Zeichnungen. Einstellungen → Statuszeile und Skala → Zeichnungspreise
an der Skala ermöglicht das Wiedereinblenden. Aktueller Kurs, Countdown, Alarme,
Indikatorwerte und Zeichnungen bleiben unverändert.

## Stabiler Chart-Fokus (2026-12-25.3)
Doppeltipp baut nicht mehr den Hauptchart neu auf: Es werden nur die unteren
Indikatorserien entfernt und wieder ergänzt. Hauptchart, Kerzen, Zeichnungen,
Overlays und Vergleichsserien bleiben bestehen; Zeitraum und manuelle Kursskala
werden bewahrt. Browser-Tests prüfen wiederholte Touch-Gesten, unveränderte
Chart-Instanz und tatsächlich gezeichnete Kerzen in Chromium und WebKit.

Studio Schwarz: tiefschwarze Chart- und Watchlist-Flächen, graphitefarbene
Bedienelemente, klar getrennte Kurszeilen mit Symbol, Name, 24-h-Änderung
und direktem Rücksprung zum Chart. Eigene Chartfarben und Hellmodus bleiben.

## EMA Rainbow und RSI + Stochastik (2026-12-25.4)

- EMA Rainbow (EMA Ribbon): EMA 20/25/30/35/40/45/50/200, acht konfigurierbare Perioden und Linienfarben. Keine zusätzlichen Preisschilder.
- RSI + Stochastik (Kombi): Wilder-RSI (14) mit 70/30 und klassische langsame Kurs-Stochastik (14, 3, 3) mit 80/20, gemeinsam auf einer linearen 0–100-Skala. Keine Stochastik des RSI. Eingaben, Linien und Grenzen sind einstellbar.
- Beide sind optionale Indikatoren; bestehende Layouts und P2V bleiben erhalten. Berechnung nach Standardformeln, keine Übernahme eines fremden Skripts.
- Mobile Chart-Studio-Optik: abgerundetes Bedienfeld, reduzierte OHLC-Anzeige außerhalb des Fadenkreuzes, kompakte Indikator-Legenden und eigene mintfarbene Akzente. Desktop-Design unverändert.

## Gemeinsamer Schalter für Indikator-Beschriftungen (2026-12-25.5)

- Der Pfeil im Hauptchart blendet die Beschriftungen und Werte aller Indikatoren gemeinsam ein und aus, einschließlich der unteren Fenster.
- Chart, Indikatorlinien und Fenster bleiben unverändert. Der separate Doppeltipp für die unteren Fenster bleibt unabhängig.
- Auch bei ausschließlich unteren Indikatoren ist der Schalter verfügbar, und der Zustand bleibt nach einem Neustart gespeichert.

## Watchlist Studio und Tagesveränderung (2026-12-25.6)

- Mobile Watchlist mit klaren Kurszeilen, größeren Symbolzeichen, eigener schwarzer Studio-Oberfläche und kompaktem ausgewähltem Markt samt Mini-Verlauf aus den letzten 24 vorhandenen Chartkerzen.
- Suchfeld, Listenauswahl und Zeitraum bleiben direkt erreichbar. Über Ansicht und Sortierung sind Filter, Sortierung und Bearbeitung zugänglich; gespeicherte Symbole können dort weiterhin über den Stern entfernt werden.
- Standard ist „Heute (UTC)“: Vergleich des aktuellen Kurses mit dem tatsächlichen Schlusskurs der vorherigen abgeschlossenen Binance-Tageskerze. Umschaltung auf rollierende 24 h bleibt möglich; Auswahl wird gespeichert. Fehlende Tagesreferenzen werden als „–“ angezeigt, nicht durch 24-h-Werte ersetzt.
- Vorige Tagesschlusskurse werden nur für den ausgewählten Markt bzw. angezeigte Watchlist-Symbole mit begrenzter Parallelität geladen und tagesweise zwischengespeichert. Die Sortierung nach Veränderung nutzt denselben Zeitraum. Das Mini-Diagramm zeigt kein synthetisches Kursmaterial.

## Aktien, ETFs und deutsche Indizes (2026-12-28.1)

- Kompakte Chartwerk-Symbolsuche: Krypto, DAX (40), MDAX (50), SDAX (70), Aktien, ETFs und Indizes. Mitgliedschafts-Snapshot zum 21.12.2026 (STOXX Dezember-Überprüfung und öffentliche Mitgliederlisten), keine automatische Index-Rebalancierung. ISIN und bei deutschen ISINs die enthaltene WKN durchsuchbar. Zusätzliche Xetra-Symbole aus dem EODHD-Katalog auf ausdrücklichen Abruf.
- Kostenloser **persönlicher** EODHD-Key: Registrierung unter https://eodhd.com/register; Schlüssel nur im Session-Speicher des Browsers, keine Daten oder Schlüssel im öffentlichen Repository und keine Weitergabe an Dritte. Keine kommerzielle Nutzung oder öffentliche Kursverteilung. Anbieter-Lizenz: https://eodhd.com/help/personal-use und https://eodhd.com/help/commercial. Ein persönlicher Key ist für jeden Nutzer erforderlich.
- Tagesdaten (1 Jahr im Gratis-Tarif), Wochen-/Monatskerzen aus echten Handelstagen aggregiert. Roh-OHLC ohne Split- oder Dividendenanpassung. Letzter verfügbarer Handelsschluss, Datum im Chart und Watchlist; Prozentveränderung gegenüber dem vorherigen vorhandenen Handelsschluss, niemals rollierende 24h. Keine Intraday- oder Echtzeitpreise, keine künstlichen Wochenendkerzen. Für Indizes wird nur ein exakter ISIN-Treffer mit dem EODHD-Indexkatalog akzeptiert; wenn der Tarif oder die Datenzuordnung nicht passt, werden keine Kurse dargestellt.
- Abruf auf Auswahl/Aktualisieren, 20 pro UTC-Tag pro Browserprofil; serverseitige kontoweite Limits gelten zusätzlich. In-Memory-Cache für den aktuellen Tag, keine periodischen Massenabfragen. Fehlende/ungültige Kurse werden nicht als 0 dargestellt. Kurse im Menü manuell aktualisieren. Persönlicher Key nach Ende der Sitzung erneut erforderlich.
- Referenzen: https://eodhd.com/help/plans, https://eodhd.com/financial-apis/covered-tickers-eodhd, https://eodhd.com/lp/historical-eod-api, https://stoxx.com/stoxx-gibt-neuzusammensetzung-der-dax-blue-chip-indizes-bekannt-3-dez-2026/, https://www.finanzen.net/index/mdax/werte, https://www.finanzen.net/index/sdax/werte und https://celsmar.com/de/aktien/dax-40. Öffentliche 15-Minuten-Dateien der Deutschen Börse (https://mds.deutsche-boerse.com/mds-en/real-time-data/Delayed-data) sind kurzfristig verfügbar, aber kein zuverlässiger historischer Browser-Feed; nicht integriert. Yahoo-Endpunkte werden nicht abgegriffen.
- Vor der Freigabe Live-Abruf und CORS mit einem eigenen Key prüfen. Browser-Tests nutzen ausschließlich simulierte API-Daten; tatsächliche Verfügbarkeit einzelner Wertpapiere/Indexserien im kostenlosen Tarif wird nicht garantiert.

## Xetra ohne API-Key (2026-12-28.2)

- Symbolsuche → DAX/MDAX/SDAX/Aktien/ETFs → Bedingungen lesen und Xetra aktivieren. Quelle: https://mds.deutsche-boerse.com/mds-en/real-time-data/Delayed-data und https://mfs.deutsche-boerse.com/DETR-posttrade. Kostenlos für nichtkommerzielle Nutzung gemäß Anbieterbedingungen; keine öffentliche Datenverteilung. EODHD bleibt optional und wird bei verbundenem Key bevorzugt; Indexstände benötigen weiterhin eine separate Indexquelle.
- Direkter Abruf aus dem offiziellen Dateidienst nach Aktivierung, höchstens drei noch nicht gespeicherte Tagesdateien und drei neueste Minuten je Abruf; automatischer Versuch alle 15 Minuten bei sichtbarer App. Kein Proxy, keine Zugangsumgehung. Falls CORS/Download blockiert: auf der offiziellen Seite Datei herunterladen, in Chartwerk „Dateien importieren“ wählen (GZ oder entpacktes NDJSON mit Originalnamen).
- Lokales IndexedDB-Archiv pro Browserprofil; gleiche Datei ersetzt bestehende, Tagesdatei ersetzt Minutenstichproben desselben Tages. XETR / EUR / ISIN, tatsächliche Trades, UTC-Zeit und Berliner Handelstag. Fehlende Daten werden nicht ergänzt; Teilkurse sind unvollständig, Tagesvergleich nur mit vorhandener konsolidierter Referenz. Rohdaten ohne Split-/Dividendenanpassung und keine Garantie für amtlichen Schlusskurs, lückenlose Handelsabdeckung oder nachträgliche Trade-Korrekturen. 1T/1W/1M.
- Anbieter hält Dateien nur bis zum folgenden Geschäftstag vor. Keine historische Rückfüllung über Jahre, kein Sammeln bei geschlossener App, keine geräteübergreifende Synchronisierung; Browserdaten löschen entfernt das Archiv. Kein Datenmaterial in GitHub.
- Dateiliste und Schema anhand der veröffentlichten Dokumentation https://signal-lab.qdt.ai/datasets/deutsche-boerse-mifid-delayed; echter Browser-CORS-/Downloadpfad nicht live verifiziert. Browser-Tests verwenden ausschließlich synthetische Testdateien (keine echten Börsendaten).

## Mobil: Market Explorer (2026-12-28.3)

- Vollflächige mobile Symbolsuche mit leichtem Suchfeld, festem Kategorienband und eigenständig scrollender Liste. Standard „Alle“ zeigt zunächst die persönliche Watchlist, danach weitere Kryptomärkte. Suche nach Namen, Symbol, ISIN oder WKN; Kategorie- und Favoritenaktionen bleiben verfügbar.
- Symbolkacheln, Name, vorhandener Kurs, absolute und prozentuale Veränderung sowie Quelle. Tagesreferenzen werden begrenzt geladen; fehlende Werte bleiben „–“. Keine neuen Datenprovider und keine erfundenen Indexkurse; Xetra-/EODHD-Verbindung weiterhin separat.
- Chart-Kopfzeile, dezente Achsenränder und untere Chartwerk-Leiste platzsparend gestaltet. Keine Änderung an gespeicherten Zeichnungen, Indikatoren, Preisformaten oder Zeitintervallen. Desktop-Chartlayout bleibt unverändert.
- Stabilitätskorrektur für schnelle Layoutwechsel: nach dem Entfernen eines Lightweight-Charts-Widgets dürfen keine bereits eingereihten Canvas-Paints mehr ausgeführt werden. Lokaler, dokumentierter Patch an v5.2.1.

## Mobil: Chartwerk Flow (2026-12-28.4)

- Eigene mobile Chartoberfläche mit deutlich sichtbar umgestaltetem Markt-/Intervallblock und separatem Werkzeugblock in Mineralglas-Optik. Die Marktidentität sitzt im unteren Deck, oben stehen der aktuelle Kurs und die ausgewählte Vergleichsänderung. Die redundante Symbol-/Intervallbeschriftung in der Chart-Legende ist bei Einzelcharts mobil verborgen; Kursquelle und Crosshair-OHLC bleiben sichtbar. Kein Kopieren einer fremden App-Oberfläche.
- Vollflächige Marktsuche mit größeren runden Symbolen, klareren zweizeiligen Kurszeilen, Quellen im Untertitel und eigener Kategorienleiste. Die Favoritensterne im allgemeinen/Krypto-Finder lassen sich über „Merken“ einblenden; Aktienkategorien behalten die direkten Sterne. Keine Änderung der Börsendatenquellen.
- Wiedererkennbare schwarze Dialoge und Zeichen-/Indikator-Werkzeuge, sichere Touchflächen und Glasmaterial auch bei Hellmodus. Desktop-Chartlayout, vorhandene Speicherformate, Chartbibliothek und Zeichenobjekte unverändert.

## Internationale Aktien & ETFs (2026-12-28.5)

- Neue Kategorien USA und International, mit Startsymbolen für große US-Aktien und US-ETFs. British American Tobacco separat als BTI (NYSE, ADR, USD), BATS (London, GBX/Pence) und BMT (Xetra, EUR). Keine Umrechnung oder Zusammenführung der Notierungen: eigene Symbol-IDs, Watchlist und Zeichnungen.
- Ohne API-Key: Xetra-Stammdaten aus der offiziellen Liste aktiver Instrumente (EUR-Aktien/ETFs, Name/ISIN/WKN/Kürzel). Nach Zustimmung Datei direkt auf das Gerät laden oder CSV lokal importieren (Browser-CORS kann den direkten Abruf verhindern). Kurse stammen weiterhin ausschließlich aus den verzögerten offiziellen Handelsdateien bzw. dem lokalen Archiv. Angezeigte Kurse für alle identifizierten archivierten Titel; keine Kursdatenverteilung durch Chartwerk. Fehlende Daten werden nicht simuliert.
- Originalbörsen: eigener kostenloser EODHD-Key (privat, 20 Abfragen pro Tag, ein Jahr Tagesdaten im kostenlosen Tarif). US-Katalog sowie auswählbare internationale Börsenkataloge, explizite Online-Suche nach Name/Kürzel/ISIN. Der Katalog wird nicht automatisch bei jedem Tastendruck geladen. Notierungen und Währungen werden getrennt, ausstehende Preise bleiben „–“. Explizite Watchlist-Aktualisierung: maximal 8 Titel pro Aktion und verbleibendes Tageslimit. Verfügbarkeit einzelner Börsen/Titel hängt vom Anbieter und Tarif ab.
- Daten-/Katalogquellen: https://www.cashmarket.deutsche-boerse.com/cash-en/trading/Tradable-Instruments-Xetra/xetra ; https://www.cashmarket.deutsche-boerse.com/resource/blob/1528/b52ea43a2edac92e8283d40645d1c076/data/t7-xetr-allTradableInstruments.csv ; https://eodhd.com/financial-apis/exchanges-api-list-of-tickers-and-trading-hours ; https://eodhd.com/financial-apis/search-api-for-stocks-etfs-mutual-funds ; https://eodhd.com/lp/historical-eod-api ; https://www.bat.com/investors-and-reporting/shareholder-information/faq . Keine Yahoo-/Stooq-Scrapes.
- Tests: deterministische Börsen-, Katalog- und Kurstestdaten in Chromium/WebKit, keine echten API-Schlüssel. Die Nutzer müssen die Originaldatenquellen selbst verbinden; keine Garantie für einen konkreten Live-Kurs oder CORS.

## Mobil: größere Chartfläche & Direktkurse (2026-12-28.6)

- Einzelchart nutzt am iPhone die gesamte Fläche zwischen Statusleiste und Dock. Kurs/Favorit/Einstellungen liegen als kompakte bedienbare Überlagerung im oberen Chartbereich; die Preisachse bleibt frei, die Legende startet darunter. Der zusätzliche 14-Pixel-Abstand im Home-Bildschirm-Modus entfällt. Desktop und Mehrchart-Layouts behalten die eigene Kopfzeile.
- Modernisierte mobile Dialoge (Zeichnen, Indikatoren, Einstellungen): Werkzeugsuche, gruppierte Auswahl, separate native Favoriten-Schaltflächen, geräumige Kacheln/Listenzeilen und konsistente Formulare. Swipe-to-dismiss bleibt erhalten.
- **Ersetzt die EODHD-Anbindung aus früheren Versionen.** Nur direkte Quellen ohne API-Key: bestehende öffentliche Kryptodaten und offizielle verzögerte Xetra-Handelsdateien. EODHD-Key/Quota werden lokal entfernt, keine Anfragen mehr an diesen Anbieter. Alte Watchlist-, Layout- und Zeichnungs-IDs bleiben erhalten; bisherige Originalbörsen-/Indexnotierungen ohne Direktfeed werden nicht mehr in der Marktsuche angeboten und zeigen keine erfundenen Kurse.
- USA/International: Xetra-EUR-Notierungen aus dem offiziellen Instrumentenkatalog. Einmalige Zustimmung zu den Nutzungsbedingungen startet Katalog- und Kurssynchronisierung gemeinsam. Bei weiterer Nutzung werden verfügbare Dateien gesammelt abgerufen, nicht pro Aktie. Suchalias für bekannte US-Symbole (AAPL, MSFT, NVDA, TSLA, AMZN, GOOGL, META) und BAT (BTI/BATS → BMT/Xetra). Offizielle Originaldateien als Import-Fallback, wenn der Browser einen direkten Download blockiert. Verzögerung mindestens 15 Minuten, lokale Historie wächst ab Abruf; keine Echtzeitkurse oder erfundenen Indexstände.
- Neue Startsymbole anhand der öffentlichen Stammdaten: https://live.deutsche-boerse.com/equity/amazon-com-inc ; https://live.deutsche-boerse.com/equity/tesla-inc ; https://live.deutsche-boerse.com/equity/alphabet-inc-class-a ; https://live.deutsche-boerse.com/equity/meta-platforms . Keine Daten werden von Chartwerk weiterverteilt.

### Chartwerk Pro (2026-12-31.1)

- Einstellungen → Oberfläche: Pro oder Klassisch, ohne Änderung an Zeichnungen, Kursquellen oder Indikator-Konfigurationen.
- Kompakte mobile Watchlist; unter Ansichtsoptionen zwischen Kompakt und Detail wechseln.
- Untere Indikatorfenster und Legendensichtbarkeit werden lokal gespeichert. Zeitfenster werden pro Symbol und Intervall wiederhergestellt, sofern die benötigte Historie bereits geladen ist.


### Chartwerk Pro 2.0 (2026-12-31.2)
- Mobile: transparent price overlay, compact controls, unified floating dock and maximized canvas.
- A compact drawing sheet expands upward via its grip or the accessible arrow; search, tool favorites and downward dismissal remain available.
- Analysis hub, watchlist and settings share Chartwerk's own visual language. Classic stays selectable; the existing storage keys and drawings remain unchanged.
- Browser regression tests cover sheet expansion, search, favorites, hub, classic mode and persisted chart range/pane state.


### Compact Chartwerk (2026-12-31.3)
- Mobile: 13px regular quote, 12px daily change, compact symbol identity, no redundant Binance legend row; equity source disclosure retained.
- 14px overlay icons with 44px interaction targets; compact indicator disclosure and icon-only floating dock.
- Single interface: legacy classic preference is migrated, with other user data unchanged.
- Opaque iOS standalone safe-area boundary; browser regression checks cover font size, visibility, mobile geometry and upgrade persistence. Existing iOS-installed system chrome may still be controlled by the operating system.


### Chart-Vorlagen (2027-01-02.1)
- Das Ebenen-Symbol öffnet unabhängige Vorlagen. Neu: leere Vorlage, aktiven Stand duplizieren, umbenennen, löschen (mit Bestätigung) und einzelne Vorlagen als JSON übertragen.
- Standard verwendet die bisherigen lokalen Daten unverändert; die Standard-Vorlage bleibt als Originaldatenschutz erhalten. Andere Vorlagen speichern Daten getrennt und automatisch. Wechsel lädt die Seite neu, um alte Chartoperationen sauber zu isolieren.
- Indikatoren, Zeichnungen aller Symbole, Symbol/Intervall, Chart-Einstellungen, horizontaler Ausschnitt, Pane-Größen und Arbeitsplätze sind vorlagenbezogen. Watchlists, Alarme und Werkzeugfavoriten bleiben gemeinsam.
- Import erzeugt eine neue Vorlage, überschreibt keine vorhandene. Speichergrenzen des Browsers gelten weiterhin. Export regelmäßig sichern.


### Chart-Vorlagen speichern (2027-01-02.2)
- Beim Neustart öffnet sich die zuletzt ausgewählte Vorlage. Die bisherige „Standard“-Vorlage wird ohne Datenkopie zur gewöhnlichen Vorlage „Meine Vorlage“; ein bereits geänderter Name bleibt erhalten.
- „Speichern“ schreibt den vollständigen aktiven Chartzustand explizit; „Speichern unter …“ erstellt eine unabhängige Kopie. Automatische Sicherung bleibt aktiv.
- Jede Vorlage kann umbenannt oder nach Bestätigung gelöscht werden, sofern eine andere verwendbare Vorlage vorhanden ist. Eine gelöschte ursprüngliche Vorlage wird nicht erneut angelegt.
- Vorlagen-Import entfernt; Export als Sicherung und die separate Zeichnungsübertragung bleiben verfügbar.

### 2027-01-02.3 — Vollständige Mehrfachcharts und Studio-Menüs
Zusatzcharts verwenden dieselbe Chartwerk-Oberfläche und Chart-Engine wie der Hauptchart, einschließlich Zeichenwerkzeugen, Indikatoren, Chartgesten und unabhängigem Zoom. Pro Vorlage und Chartposition bleiben die Einstellungen und Zeichnungen lokal erhalten. Bestehende Zusatzchart-Symbole, Intervalle und gewählte Einzelindikatoren werden übernommen. Zusatzcharts können vergrößert werden. Indikator-, Zeichen- und Analysemenüs verwenden neutrale Studio-Farben; Kursfarben bleiben unverändert.

### 2027-01-02.4 — Aktiver Chart auf dem iPhone
In Mehrfachlayouts wählt ein Fingertipp oder die Chart-Schaltfläche den aktiven Chart. Die gemeinsame mobile Werkzeugleiste übernimmt Symbol und Intervall dieses Charts. Menüs öffnen sich bei Bedarf groß und kehren danach automatisch zur Mehrfachansicht zurück. Indikatoren lassen sich direkt im Indikatoren-Menü einblenden, bearbeiten und entfernen. Die eingebetteten Charts nutzen ausschließlich ihren eigenen Viewport, nicht die Standalone-iPhone-Bildschirmhöhe.

### 2027-01-02.5 — Aufgeräumte Watchlist
Die automatische Liste der umsatzstärksten Coins entfällt aus der Watchlist. Gespeicherte Symbole, Gruppen und die Suche bleiben erhalten; die Umsatzrangliste bleibt in der separaten Marktübersicht verfügbar.

### 2027-01-02.6 — Bitcoin Halving · P2V
Neue unabhängige, einmalig lokal angelegte Vorlage mit BTC/USDT im Wochenchart (logarithmisch), P2V Percentile und 20 editierbaren vertikalen Linien: vier historische Halvings und die Schätzung 13.04.2028, jeweils +150/+500/+550 Kalendertage. Historische Termine in UTC, zukünftige Linien gestrichelt und als geschätzt beschriftet. Bestehende aktive Vorlage, Zeichnungen und Watchlists bleiben unverändert; eine gelöschte Vorlage wird nicht neu angelegt.
