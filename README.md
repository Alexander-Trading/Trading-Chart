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
