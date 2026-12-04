/* PREPRINT score model. One file, used by the site (window.PREPRINT_SCORE) and the api/ functions (require).
   A keyword model, not a cryptographer: it reads the title, abstract and keywords and asks three things.
   Target (up to 60): what does the paper go after?  Claim (up to 40): how strong is the result?
   Market (up to 10): does it name crypto assets?  Score = target + claim + market, capped at 99. 70+ is flagged. */
(function (root) {
  const TARGETS = [
    ["secp256k1", 55, /secp256k1/i],
    ["ECDLP", 52, /\becdlp\b|elliptic[- ]curve discrete[- ]log/i],
    ["ed25519", 48, /ed25519|curve25519|x25519/i],
    ["discrete log", 48, /discrete[- ]log/i],
    ["ECDSA", 44, /\becdsa\b|schnorr signature/i],
    ["elliptic curve", 36, /elliptic[- ]curves?/i],
    ["ML-KEM", 34, /ml-?kem|kyber/i],
    ["ML-DSA", 34, /ml-?dsa|dilithium/i],
    ["SHA-256", 26, /sha-?256|sha-?2\b/i],
    ["module lattice", 24, /module[- ]lattice|ring-?lwe|module-?lwe|\blwe\b|learning with errors/i],
    ["RSA", 22, /\brsa\b|integer factori|factoring/i],
    ["SVP", 18, /shortest vector|\bsvp\b/i],
    ["lattice", 16, /lattice[- ]based|lattice[- ]crypt|lattices? (problems?|reduction|sieving|attacks?|signatures?|schemes?|assumptions?)|(module|ideal|ring|structured|integral|knapsack|q-ary|ntru|low-density) lattices?/i],
    ["SLH-DSA", 12, /slh-?dsa|sphincs/i],
    ["post-quantum", 8, /post-?quantum|\bpqc\b/i],
    ["isogeny", 8, /isogen/i],
  ];
  const CLAIMS = [
    ["subexponential", 18, /sub-?exponential|quasi-?polynomial|polynomial[- ]time|p\^\{?o\(1\)/i],
    ["Shor", 16, /\bshor('s)?\b/i],
    ["quantum algorithm", 14, /quantum (algorithm|attack|cryptanaly)\w*/i],
    ["logical qubits", 12, /logical qubits?/i],
    ["key recovery", 12, /key[- ]recovery|recover(s|ing)? the (secret|private) key|private[- ]key recovery/i],
    ["resource estimate", 10, /resource estimat/i],
    ["qubits", 8, /qubits?/i],
    ["attack", 8, /\battacks?\b|cryptanaly/i],
    ["Toffoli", 5, /toffoli/i],
  ];
  const MARKET = [["crypto assets", 10, /bitcoin|blockchain|cryptocurrenc|ethereum|solana|crypto(-| )?assets?/i]];

  function score(p) {
    const T = p.title || "";
    const A = (p.abs || "") + " " + (p.kw || "");
    const hit = (list) => list
      .map(([k, w, re]) => (re.test(T) ? [k, w, 1] : re.test(A) ? [k, w * 0.75, 0] : null))
      .filter(Boolean);
    const tg = hit(TARGETS).sort((a, b) => b[1] - a[1]);
    const cl = hit(CLAIMS);
    const mk = hit(MARKET);
    const target = tg.length ? Math.min(60, tg[0][1] + 0.3 * tg.slice(1).reduce((s, x) => s + x[1], 0)) : 0;
    let claim = Math.min(40, cl.reduce((s, x) => s + x[1], 0));
    if (!tg.length) claim = claim * 0.5; // a strong claim about nothing a wallet depends on counts half
    if (/attacks and cryptanalysis/i.test(p.cat || "")) claim = Math.min(40, claim + 6);
    const market = Math.min(10, mk.reduce((s, x) => s + x[1], 0));
    const s = Math.min(99, Math.round(target + claim + (tg.length ? market : market * 0.5)));
    const keys = [...new Set([...tg, ...cl].sort((a, b) => b[2] - a[2] || b[1] - a[1]).map((x) => x[0]))];
    return {
      s,
      keys: keys.slice(0, 3),
      all: keys,
      parts: { target: Math.round(target), claim: Math.round(claim), market: Math.round(tg.length ? market : market * 0.5) },
      top: tg[0] ? tg[0][0] : null,
      claims: cl.map((x) => x[0]),
    };
  }

  const band = (s) => (s >= 70 ? "hi" : s >= 40 ? "mid" : "lo");
  const verdict = (s) => (s >= 70 ? "FLAGGED" : s >= 40 ? "WATCH" : "QUIET");

  /* Beta: the "AI threat level" and its one-line read are written from the score, not by a model yet. */
  function threat(sc) {
    const s = sc.s;
    const level = s >= 85 ? "SEVERE" : s >= 70 ? "ELEVATED" : s >= 40 ? "GUARDED" : "LOW";
    const t = sc.top || "";
    const c = sc.claims || [];
    const curve = ["secp256k1", "ECDLP", "ed25519", "ECDSA", "discrete log", "elliptic curve"].includes(t);
    const pq = ["ML-KEM", "ML-DSA", "module lattice", "lattice", "SVP", "SLH-DSA", "post-quantum"].includes(t);
    const quantum = c.some((x) => ["Shor", "quantum algorithm", "logical qubits", "qubits", "resource estimate"].includes(x));
    const fast = c.includes("subexponential");
    let read;
    if (s < 40) read = "Nothing here touches the keys that hold coins. Quiet.";
    else if (curve && quantum) read = "Lowers the bar for running Shor against the curve Bitcoin and Solana sign with. Traders read these as a Q-day clock.";
    else if (curve && fast) read = "Claims a faster classical route to the math behind wallet keys. If it holds up, this is the one that moves the chart.";
    else if (curve) read = "Goes after elliptic-curve math that wallets depend on. Worth reading before the timeline does.";
    else if (pq && quantum) read = "A quantum result against the post-quantum standards chains plan to migrate to. Slow burn, loud headlines.";
    else if (pq) read = "Pressure on the lattice schemes behind ML-KEM and ML-DSA. The migration story just got noisier.";
    else if (t === "RSA") read = "An RSA result. Indirect for crypto, but headlines rarely read that closely.";
    else if (t === "SHA-256") read = "Touches the hash that mining and addresses rest on. Rare, and markets notice rare.";
    else read = "Relevant cryptanalysis without a direct line to wallet keys. Keep it on the radar.";
    return { level, read };
  }

  const api = { score, band, verdict, threat, TARGETS, CLAIMS, MARKET };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PREPRINT_SCORE = api;
})(typeof self !== "undefined" ? self : this);
