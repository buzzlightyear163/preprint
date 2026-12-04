// PREPRINT · /api/paper?id=<arXiv id | ePrint id | link>
// Reads one paper from arXiv or IACR ePrint, scores it, and adds what BTC did: at posting, 24 h later and now.

const { getText, getJSON, strip, tags, tag, attrs, send } = require("./_lib");
const { score } = require("../score.js");

function parseId(raw) {
  const s = String(raw || "").trim();
  let m = s.match(/eprint\.iacr\.org\/(\d{4})\/(\d{3,5})/i) || s.match(/^(?:eprint\s*)?(\d{4})\/(\d{3,5})$/i);
  if (m) return { src: "ePrint", id: `${m[1]}/${m[2]}` };
  m = s.match(/(\d{4}\.\d{4,5})(v\d+)?/);
  if (m) return { src: "arXiv", id: m[1] };
  m = s.match(/([a-z-]+(?:\.[A-Z]{2})?\/\d{7})/);
  if (m) return { src: "arXiv", id: m[1] };
  return null;
}

function metaTags(html) {
  return (n) => {
    const re = new RegExp(`<meta[^>]+(?:name|property)="${n}"[^>]+content="([^"]*)"`, "gi");
    const out = []; let m; while ((m = re.exec(html))) out.push(strip(m[1])); return out;
  };
}

async function arxiv(id, trace) {
  const xml = await getText(`https://export.arxiv.org/api/query?id_list=${encodeURIComponent(id)}&max_results=1`, 8000, "application/atom+xml", trace);
  const e = xml ? tag(xml, "entry") : "";
  const title = e && !/<title>Error<\/title>/i.test(e) ? strip(tag(e, "title")) : "";
  if (!title) {
    // fallback: the abstract page carries citation meta tags
    const html = await getText(`https://arxiv.org/abs/${id}`, 9000, "text/html", trace);
    if (!html) return null;
    const meta = metaTags(html);
    const t2 = meta("citation_title")[0];
    if (!t2) return null;
    const date = meta("citation_online_date")[0] || meta("citation_date")[0];
    const prim = strip((html.match(/primary-subject[^>]*>([^<]+)</) || [])[1] || "");
    return {
      id, src: "arXiv", cat: (prim.match(/\(([^)]+)\)/) || [])[1] || "",
      t: new Date(Date.parse((date || "").replace(/\//g, "-")) || Date.now()).toISOString(),
      title: t2, abs: meta("citation_abstract")[0] || meta("og:description")[0] || "",
      authors: meta("citation_author").map((a) => a.split(",").reverse().join(" ").trim()).join(", "),
      url: `https://arxiv.org/abs/${id}`,
    };
  }
  const primary = attrs(e, "arxiv:primary_category", "term")[0] || attrs(e, "category", "term")[0] || "";
  return {
    id, src: "arXiv", cat: primary,
    t: new Date(Date.parse(strip(tag(e, "published")))).toISOString(),
    title, abs: strip(tag(e, "summary")),
    authors: tags(e, "author").map((a) => strip(tag(a, "name"))).join(", "),
    url: `https://arxiv.org/abs/${id}`,
  };
}

async function eprint(id, trace) {
  // 1) OAI-PMH record (Dublin Core)  2) the paper page's citation meta tags
  const oai = await getText(`https://eprint.iacr.org/oai?verb=GetRecord&metadataPrefix=oai_dc&identifier=oai:eprint.iacr.org:${id}`, 9000, "*/*", trace);
  if (oai && /<dc:title>/i.test(oai)) {
    const dates = tags(oai, "dc:date").map(strip).sort();
    return {
      id, src: "ePrint", cat: strip(tags(oai, "dc:subject")[0] || ""),
      t: new Date(Date.parse(dates[0] || Date.now())).toISOString(),
      title: strip(tag(oai, "dc:title")), abs: strip(tag(oai, "dc:description")),
      kw: tags(oai, "dc:subject").map(strip).join(", "),
      authors: tags(oai, "dc:creator").map(strip).join(", "),
      url: `https://eprint.iacr.org/${id}`,
    };
  }
  const html = await getText(`https://eprint.iacr.org/${id}`, 9000, "text/html", trace);
  if (!html) return null;
  const meta = metaTags(html);
  const title = meta("citation_title")[0] || strip((html.match(/<h3[^>]*>([\s\S]*?)<\/h3>/) || [])[1]);
  if (!title) return null;
  const absBlock = (html.match(/Abstract<\/h5>\s*<p[^>]*>([\s\S]*?)<\/p>/i) || [])[1];
  const date = meta("citation_publication_date")[0] || meta("citation_date")[0] || (html.match(/(20\d\d-\d\d-\d\d)/) || [])[1];
  return {
    id, src: "ePrint", cat: strip((html.match(/Category[\s\S]{0,80}?<\/(?:dt|strong|b)>\s*(?:<dd[^>]*>)?([^<]+)/i) || [])[1] || ""),
    t: new Date(Date.parse(date || Date.now())).toISOString(),
    title, abs: absBlock ? strip(absBlock) : (meta("og:description")[0] || meta("description")[0] || ""),
    kw: meta("citation_keywords").join(", "),
    authors: meta("citation_author").join(", "),
    url: `https://eprint.iacr.org/${id}`,
  };
}

// BTC/USD close nearest to unix second t (Coinbase hourly candles; CoinGecko as a fallback).
async function btcAt(t) {
  const s = new Date((t - 3600) * 1000).toISOString(), e = new Date((t + 3600) * 1000).toISOString();
  const cb = await getJSON(`https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=3600&start=${s}&end=${e}`);
  if (Array.isArray(cb) && cb.length) {
    const best = cb.reduce((a, c) => (Math.abs(c[0] - t) < Math.abs(a[0] - t) ? c : a));
    return best[4];
  }
  const cg = await getJSON(`https://api.coingecko.com/api/v3/coins/bitcoin/market_chart/range?vs_currency=usd&from=${t - 7200}&to=${t + 7200}`);
  if (cg && Array.isArray(cg.prices) && cg.prices.length) {
    const best = cg.prices.reduce((a, c) => (Math.abs(c[0] / 1000 - t) < Math.abs(a[0] / 1000 - t) ? c : a));
    return best[1];
  }
  return null;
}
async function btcNow() {
  const cb = await getJSON("https://api.exchange.coinbase.com/products/BTC-USD/ticker");
  if (cb && cb.price) return +cb.price;
  const cg = await getJSON("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd");
  return cg && cg.bitcoin ? cg.bitcoin.usd : null;
}

module.exports = async (req, res) => {
  const q = parseId((req.query && (req.query.id || req.query.p)) || "");
  if (!q) return send(res, 400, { error: "That isn't an arXiv or ePrint ID. Try 2603.28846 or 2026/3020." });
  const trace = [];
  const p = q.src === "arXiv" ? await arxiv(q.id, trace) : await eprint(q.id, trace);
  if (!p) return send(res, 404, { error: `${q.src} has no paper ${q.id}, or it didn't answer. Try again in a moment.`, trace });

  const t = Math.floor(Date.parse(p.t) / 1000);
  const nowS = Math.floor(Date.now() / 1000);
  const [b0, b24, bn] = await Promise.all([btcAt(t), t + 86400 < nowS ? btcAt(t + 86400) : null, btcNow()]);
  send(res, 200, { ...p, sc: score(p), btc: { at: b0, after24: b24, now: bn } }, 3600);
};
