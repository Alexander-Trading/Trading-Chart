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
