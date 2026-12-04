// PREPRINT · shared helpers for the api/ functions (files starting with _ are not endpoints on Vercel).

const UA = "PREPRINT research wire (preprint.fun)";

async function getText(url, ms = 9000, accept = "*/*") {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal, headers: { accept, "user-agent": UA } });
    if (!r.ok) return null;
    return await r.text();
  } catch (e) {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function getJSON(url, ms = 8000) {
  const txt = await getText(url, ms, "application/json");
  if (!txt) return null;
  try { return JSON.parse(txt); } catch (e) { return null; }
}

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
function decode(s) {
  return String(s || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&([a-z]+);/gi, (m, n) => (n.toLowerCase() in ENT ? ENT[n.toLowerCase()] : m));
}
const strip = (s) => decode(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

// All inner texts of <tag ...>...</tag> inside xml (tag may carry a namespace prefix, e.g. "dc:creator").
function tags(xml, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "gi");
  const out = [];
  let m;
  while ((m = re.exec(xml))) out.push(m[1]);
  return out;
}
const tag = (xml, t) => tags(xml, t)[0] || "";
const attrs = (xml, t, a) => {
  const re = new RegExp(`<${t}\\s[^>]*${a}="([^"]*)"`, "gi");
  const out = [];
  let m;
  while ((m = re.exec(xml))) out.push(m[1]);
  return out;
};

function send(res, status, body, maxAge = 300) {
  res.setHeader("Cache-Control", status === 200
    ? `public, max-age=60, s-maxage=${maxAge}, stale-while-revalidate=3600`
    : "no-store");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.status(status).json(body);
}

module.exports = { getText, getJSON, decode, strip, tags, tag, attrs, send, UA };
