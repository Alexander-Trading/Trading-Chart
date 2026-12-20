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


## Bitcoin Bottom Indicators (2026-12-20.1)

Seven independent indicators in the Bitcoin cycle category (search by name):
Mayer Multiple, Bitcoin Price Temperature (BPT), MVRV Ratio, each as a
historic percentile too, and Bitcoin Bottom Score. They use completed UTC
daily values regardless of visible timeframe. Prices use the same Coin Metrics
Community BTC/USD series as P2V; MVRV uses CapMVRVCur (market cap/realized cap)
from Coin Metrics Community. Community data is for non-commercial use; see
https://docs.coinmetrics.io/. Source/API availability is not guaranteed.

- Mayer = daily price / 200-day SMA; guide levels 0.8, 1, 2.4.
- BPT = (daily price − 1460-day SMA) / population standard deviation of
  those 1460 days; guide levels 0, 2, 6, 8. Incomplete consecutive price
  windows or zero variance return no value.
- MVRV = market cap / realized cap; reference levels 0.85, 1 and 3.
- Percentiles: expanding historical midrank against previous valid daily
  observations only, at least 365; 0–5 bottom region, 95–100 high region.
- Bottom Score = 100 − arithmetic mean of Mayer, BPT, MVRV and P2V
  percentiles. Equal weights, no fitting; fixed P2V defaults (m=1, n=365,
  hl=730), with its own 30-value rank warm-up. High score (80–100) means
  relative deep-value region, not probability or guarantee of a bottom.
  Unlike the existing cycle score, the direction is reversed. All four
  valid observations must share the identical UTC day; no partial scores.
- No look-ahead: data are available at the end of their UTC observation day;
  chart bars use only values known by their end (or now). No forward filling
  beyond the next day; missing/stale values remain blank.
- MVRV has independent six-hour local cache; price-only indicators continue
  on MVRV API failure. No paid APIs or keys.
- Model sources: https://studio.glassnode.com/charts/mayer-multiple ,
  https://studio.glassnode.com/charts/btc-bitcoin-price-temperature ,
  https://coverage.coinmetrics.io/asset-metrics/CapMVRVCur .
- Tests: node tests/bottom_history.cjs (synthetic historical replay and
  independent formula checks); optional --live replays public Coin Metrics
  actual data through 2025, reports fixed dates without asserting predictive
  returns. python tests/bottom_smoke.py tests UI/API pagination/cache/failure
  on desktop and mobile with deterministic fixtures.
