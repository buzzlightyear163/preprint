// PREPRINT · /api/wire
// The live wire: today's arXiv mailing for quant-ph + cs.CR and the newest IACR ePrint papers, each scored.
// Browsers can't read these feeds directly (no CORS), so this small Vercel function reads them and the CDN caches the answer.

const { getText, strip, tags, tag, send } = require("./_lib");
const { score } = require("../score.js");

const ARXIV = "https://rss.arxiv.org/rss/quant-ph+cs.CR";
const EPRINT = "https://eprint.iacr.org/rss/rss.xml";
const DAY = 864e5;

function arxivItems(xml) {
  if (!xml) return null;
  return tags(xml, "item").map((it) => {
    const link = strip(tag(it, "link"));
    const id = (link.match(/(\d{4}\.\d{4,5})/) || link.match(/abs\/(.+?)(v\d+)?$/) || [])[1] || link;
    const type = strip(tag(it, "arxiv:announce_type")) || "new";
    const cats = tags(it, "category").map(strip);
    const cat = cats.includes("quant-ph") && cats.includes("cs.CR") ? "quant-ph · cs.CR" : cats.includes("quant-ph") ? "quant-ph" : cats.includes("cs.CR") ? "cs.CR" : cats[0] || "";
    const desc = strip(tag(it, "description"));
    const abs = desc.replace(/^.*?Abstract:\s*/i, "");
    const authors = strip(tag(it, "dc:creator"));
    const d = Date.parse(strip(tag(it, "pubDate")));
    return { id, src: "arXiv", cat, cats, type, t: new Date(isNaN(d) ? Date.now() : d).toISOString(), title: strip(tag(it, "title")), abs, authors, url: `https://arxiv.org/abs/${id}` };
  }).filter((p) => p.type === "new" || p.type === "cross");
}

function eprintItems(xml) {
  if (!xml) return null;
  return tags(xml, "item").map((it) => {
    const link = strip(tag(it, "link")) || strip(tag(it, "guid"));
    const id = (link.match(/(\d{4}\/\d{3,5})/) || [])[1] || link;
    const d = Date.parse(strip(tag(it, "pubDate")));
    const authors = tags(it, "dc:creator").map(strip).join(", ");
    return { id, src: "ePrint", cat: strip(tag(it, "category")), t: new Date(isNaN(d) ? 0 : d).toISOString(), title: strip(tag(it, "title")), abs: strip(tag(it, "description")), authors, url: `https://eprint.iacr.org/${id}` };
  });
}

module.exports = async (req, res) => {
  const [ax, ep] = await Promise.all([getText(ARXIV), getText(EPRINT)]);
  const a = arxivItems(ax);
  const e = eprintItems(ep);
  if (!a && !e) return send(res, 502, { error: "arXiv and ePrint did not answer" });

  const now = Date.now();
  // ePrint's feed also carries revisions of old papers: keep the ones first posted in the last 14 days.
  const eNew = (e || []).filter((p) => now - Date.parse(p.t) < 14 * DAY);
  const all = [...(a || []), ...eNew].map((p) => {
    const sc = score(p);
    // keep the payload small: abstracts only where the paper scores, trimmed
    return { ...p, cats: undefined, abs: sc.s >= 30 ? p.abs.slice(0, 1400) : "", authors: p.authors.slice(0, 220), sc };
  });
  all.sort((x, y) => Date.parse(y.t) - Date.parse(x.t) || y.sc.s - x.sc.s);

  const today = {
    arxiv: a ? a.length : null,                                      // latest arXiv mailing, new + cross-lists
    eprint: e ? e.filter((p) => now - Date.parse(p.t) < DAY).length : null, // ePrint, last 24 h
  };
  today.total = (today.arxiv || 0) + (today.eprint || 0);

  send(res, 200, {
    at: new Date(now).toISOString(),
    sources: { arxiv: !!a, eprint: !!e },
    mailing: ax ? strip(tag(ax, "pubDate")) || strip(tag(ax, "lastBuildDate")) : null,
    today,
    papers: all,
  }, 300);
};
