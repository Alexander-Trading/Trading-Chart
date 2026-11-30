# Chartwerk

Eigene Chart-App mit Live-Kursen – läuft im Browser auf iPhone und Mac.

**App öffnen:** https://alexander-trading.github.io/Trading-Chart/

## Aufs iPhone holen
Link in Safari öffnen → Teilen → „Zum Home-Bildschirm“. Danach startet Chartwerk wie eine normale App im Vollbild.

## Was drin ist (Version 1)
- Kerzencharts mit Live-Kursen (WebSocket), Zeiteinheiten 1m bis 1M
- Automatisches Nachladen älterer Kerzen beim Zurückscrollen
- Indikatoren: 4 gleitende Durchschnitte (SMA/EMA), Bollinger-Bänder, Volumen, RSI, MACD
- Zeichenwerkzeuge: Trendlinie, Strahl, horizontale/vertikale Linie, Rechteck, Fibonacci (verschieben, umfärben, löschen, Magnet)
- Untere Leiste: Zeiteinheiten mit Favoriten, Chartart (Kerzen, Balken, Heikin Ashi, Linie, Fläche), Zeiträume, log/%-Skala
- Watchlist mit Live-Kursen, Suche über alle Binance-Spot-Paare (USDT, USDC, EUR, BTC …)
- Einstellungen bleiben auf dem Gerät gespeichert

## Technik
- Reine Web-App ohne Server, gehostet auf GitHub Pages
- Kursdaten: öffentliche Marktdaten-Schnittstelle von Binance (`data-api.binance.vision`, Rückfall `api.binance.com`)
- Charts: [TradingView Lightweight Charts™](https://www.tradingview.com/lightweight-charts/) v5.2.1, Apache License 2.0 (`lib/`)
- Indikatoren werden in der App selbst berechnet

Keine Anlageberatung.
