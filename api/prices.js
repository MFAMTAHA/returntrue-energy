

const INSTRUMENTS = [
  { id: "brent", symbol: "BZ=F", unit: "USD/bbl" },
  { id: "wti", symbol: "CL=F", unit: "USD/bbl" },
  { id: "heatingOil", symbol: "HO=F", unit: "USD/gal" },
  { id: "rbob", symbol: "RB=F", unit: "USD/gal" },
  { id: "natGas", symbol: "NG=F", unit: "USD/MMBtu" },
];

let cache = { at: 0, payload: null };
let pricesInFlight = null;
const CACHE_MS = 60 * 1000;

async function fetchInstrument(inst) {
  const url =
    "https://query1.finance.yahoo.com/v8/finance/chart/" +
    encodeURIComponent(inst.symbol) +
    "?interval=15m&range=1d";
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (ReturnTrue energy platform)" },
  });
  if (!res.ok) throw new Error(inst.symbol + " HTTP " + res.status);
  const json = await res.json();
  const result = json && json.chart && json.chart.result && json.chart.result[0];
  if (!result || !result.meta) throw new Error(inst.symbol + " empty response");
  const meta = result.meta;
  const price = meta.regularMarketPrice;
  const prevClose = meta.chartPreviousClose || meta.previousClose;
  if (typeof price !== "number") throw new Error(inst.symbol + " no price");
  const closes =
    (result.indicators &&
      result.indicators.quote &&
      result.indicators.quote[0] &&
      result.indicators.quote[0].close) ||
    [];
  const spark = closes.filter((v) => typeof v === "number").slice(-24);
  return {
    id: inst.id,
    symbol: inst.symbol,
    unit: inst.unit,
    price,
    changePct:
      typeof prevClose === "number" && prevClose !== 0
        ? ((price - prevClose) / prevClose) * 100
        : null,
    currency: meta.currency || "USD",
    updatedAt: meta.regularMarketTime
      ? new Date(meta.regularMarketTime * 1000).toISOString()
      : null,
    spark,
  };
}

async function getPrices() {
  const now = Date.now();
  if (cache.payload && now - cache.at < CACHE_MS) return cache.payload;
  if (pricesInFlight) return pricesInFlight;
  pricesInFlight = fetchPrices(now);
  try { return await pricesInFlight; } finally { pricesInFlight = null; }
}
async function fetchPrices(now) {
  const settled = await Promise.allSettled(INSTRUMENTS.map(fetchInstrument));
  const prices = settled
    .filter((s) => s.status === "fulfilled")
    .map((s) => s.value);
  if (prices.length === 0) {
    const reasons = settled.map((s) => String(s.reason && s.reason.message || s.reason));
    const err = new Error("All price sources failed: " + reasons.join("; "));
    err.code = "PRICE_SOURCE_UNAVAILABLE";
    throw err;
  }
  const payload = {
    ok: true,
    source: "Yahoo Finance",
    fetchedAt: new Date().toISOString(),
    prices,
  };
  cache = { at: now, payload };
  return payload;
}

module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  try {
    const payload = await getPrices();
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=120");
    res.statusCode = 200;
    res.end(JSON.stringify(payload));
  } catch (err) {
    res.setHeader("Cache-Control", "no-store");
    res.statusCode = 502;
    res.end(
      JSON.stringify({
        ok: false,
        error: "price_source_unavailable",
        message: String(err && err.message || err),
        fetchedAt: new Date().toISOString(),
      })
    );
  }
};

module.exports.getPrices = getPrices;
module.exports.INSTRUMENTS = INSTRUMENTS;
