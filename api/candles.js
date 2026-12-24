// Fonction serverless compatible Vercel.

// Définir TWELVE_API_KEY dans les variables d'environnement du projet.

const PAIRS = [

  "EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD", "EUR/JPY",

  "GBP/JPY", "USD/CAD", "USD/CHF", "NZD/USD", "EUR/GBP"

];

const INTERVALS = ["1min", "5min", "15min", "30min"];

module.exports = async (req, res) => {

  const symbol = req.query.symbol;

  const interval = req.query.interval;

  if (!PAIRS.includes(symbol) || !INTERVALS.includes(interval)) {

    return res.status(400).json({

      error: "Marché ou timeframe non pris en charge."

    });

  }

  const key = process.env.TWELVE_API_KEY;

  if (!key) {

    return res.status(500).json({

      error: "Configuration serveur incomplète : TWELVE_API_KEY manquante."

    });

  }

  try {

    const url = new URL("https://api.twelvedata.com/time_series");

    url.searchParams.set("symbol", symbol);

    url.searchParams.set("interval", interval);

    url.searchParams.set("outputsize", "300");

    url.searchParams.set("timezone", "UTC");

    url.searchParams.set("apikey", key);

    const response = await fetch(url.toString());

    const data = await response.json();

    if (!response.ok || !Array.isArray(data.values)) {

      const message = data.message || data.code ||

        "Données de marché indisponibles.";

      return res.status(502).json({ error: String(message) });

    }

    const candles = data.values.slice().reverse().map(v => ({

      time: Date.parse(v.datetime.replace(" ", "T") + "Z") / 1000,

      open: Number(v.open),

      high: Number(v.high),

      low: Number(v.low),

      close: Number(v.close)

    })).filter(c => Number.isFinite(c.time) &&

      [c.open, c.high, c.low, c.close].every(Number.isFinite));

    res.setHeader("Cache-Control", "s-maxage=20, stale-while-revalidate=40");

    return res.status(200).json({ symbol, interval, candles });

  } catch (error) {

    return res.status(502).json({

      error: "Impossible de contacter le fournisseur de données."
