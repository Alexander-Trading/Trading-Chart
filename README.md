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

## Optionale Dropbox-Synchronisierung der Zeichnungen (2026-12-25.7)

Unter Menü → Zeichnungen sichern gibt es eine optionale Verbindung mit Dropbox. Die vorhandene manuelle JSON-Sicherung bleibt unabhängig davon verfügbar.

**Einmalige Einrichtung im eigenen Dropbox-Konto:** In der [Dropbox-App-Konsole](https://www.dropbox.com/developers/apps) eine „Scoped access“-App mit **App folder** erstellen; nur die Berechtigungen `account_info.read`, `files.content.read`, `files.content.write` aktivieren. Als OAuth-Redirect-URI exakt `https://alexander-trading.github.io/Trading-Chart/` registrieren. Den öffentlichen App-Key (nicht App-Secret) in Chartwerk auf jedem Gerät eintragen und dasselbe Dropbox-Konto verbinden. Die erste Übertragung ausdrücklich bestätigen.

- OAuth 2.0 mit PKCE (S256), zufälligem State und kurzlebigem Access Token im Session-Speicher; keine Client-Secrets, Refresh Tokens oder dauerhaften Tokens. Nach Ablauf/Schließen der Browser-Sitzung erneut verbinden. Bei iOS-Home-App und externem Safari-Fenster kann die vollständige Rückgabe-URL einmalig zurück in die ursprüngliche Chartwerk-Sitzung kopiert werden.
- Ausschließlich `/Chartwerk-Zeichnungen.json` im App-Ordner. Keine Watchlists, Layouts, Alarme, Zugangsdaten oder Handelstransaktionen. Die Datei ist im privaten Dropbox-Ordner, nicht zusätzlich Ende-zu-Ende-verschlüsselt.
- Lokale Zeichnungen funktionieren offline weiter; nach Änderungen, bei Fokus/Online-Rückkehr und alle 30 Sekunden bei geöffneter angemeldeter App wird synchronisiert. Kein Hintergrund-Sync bei geschlossener Web-App.
- Drei-Wege-Abgleich auf Zeichnungs-ID-Basis und Dropbox-Revisionsprüfung (CAS, kein blindes Überschreiben). Unabhängige Änderungen werden vereinigt, konkurrierende Bearbeitungen als zwei Varianten erhalten; bei Bearbeitung gegen Löschung gewinnt die bearbeitete Zeichnung. Gewöhnliche Löschungen werden weitergegeben. Eine fehlende bereits synchronisierte Cloud-Datei wird nicht automatisch neu angelegt. Bei gleichzeitig geänderten Zeichenreihenfolgen bleibt die Cloud-Reihenfolge zuerst erhalten.
- Vor Änderungen werden bis zu fünf lokale Wiederherstellungspunkte mit lokalem und Cloud-Stand in IndexedDB behalten. Bei Fehlern vor erfolgreicher lokaler Speicherung kein Upload. Sicherungen können heruntergeladen und über die vorhandene JSON-Importfunktion wiederhergestellt werden. Wie alle Browserdaten können sie durch Löschen der Website-Daten verloren gehen; weiterhin externe Backups empfohlen.
- Tests simulieren Dropbox und zwei unabhängige Browser-Sitzungen einschließlich OAuth, CAS-Konflikten, Offline-Fehler, Löschungen, Sicherung und Tokenablauf. Ein Live-Test benötigt einen vom Benutzer registrierten App-Key und Dropbox-Autorisierung.
