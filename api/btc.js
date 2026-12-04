// PREPRINT · /api/btc?days=30
// BTC/USD for the figure. CoinGecko first (hourly for 2–90 days), Coinbase 6 h candles if CoinGecko is rate-limited.
// Returns { src, prices: [[unix seconds, close], ...] } oldest first.

const { getJSON, send } = require("./_lib");

module.exports = async (req, res) => {
  const days = Math.max(2, Math.min(90, parseInt((req.query && req.query.days) || "30", 10) || 30));
  const cg = await getJSON(`https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=usd&days=${days}`);
  if (cg && Array.isArray(cg.prices) && cg.prices.length > 10) {
    const prices = cg.prices.map(([ms, p]) => [Math.floor(ms / 1000), Math.round(p * 100) / 100]);
    return send(res, 200, { src: "CoinGecko", prices }, 120);
  }
  const cb = await getJSON("https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=21600");
  if (Array.isArray(cb) && cb.length) {
    const from = Date.now() / 1000 - days * 86400;
    const prices = cb.filter((c) => c[0] >= from).map((c) => [c[0], c[4]]).sort((a, b) => a[0] - b[0]);
    const tick = await getJSON("https://api.exchange.coinbase.com/products/BTC-USD/ticker");
    if (tick && tick.price) prices.push([Math.floor(Date.now() / 1000), +tick.price]);
    return send(res, 200, { src: "Coinbase", prices }, 120);
  }
  send(res, 502, { error: "No BTC price source answered" });
};
