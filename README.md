Kategori: Verktyg och checkers (5)
Tagline: Read the paper before the market does.
Plattform: pump.fun
CA: HdguE2684MrVBrK5ojw8cJCB1p1AzXkLvPfyqsS6pump   Domän: preprint.fun   X: @PreprintWire

# PREPRINT ($PREPRINT)

En live-terminal som läser all ny kryptoforskning (arXiv quant-ph + cs.CR och IACR ePrint) och ger varje paper en poäng 0–99 för hur mycket den kan röra marknaden: Shor-genvägar, attacker mot secp256k1/ed25519, sprickor i ML-KEM/ML-DSA. BTC-kurvan ligger bredvid så man ser vilka papers som rörde priset.

Krok (dec 2026): rykten om Anthropics lattice-papers tryckte BTC under 58 000 $ före publiceringen (30 nov), NSA + åtta techbolag varnade 2 dec och BTC föll till runt 51 000 $ den 3 dec.

Stil: ljus "forskningsjournal" (krämvitt papper, Newsreader-serif, IBM Plex Mono/Sans, preprint-röd accent) med The Wire som en mörk terminalpanel. Logga: ett kraftigt † (fotnotstecknet).

## Vad som är riktigt / larp

Riktigt (gratis data, inga nycklar):
- **The Wire:** dagens arXiv-utskick (quant-ph + cs.CR, nya + cross-lists) och nya ePrint-papers, poängsatta. Uppdateras var 5:e minut.
- **Papers scanned today:** antal papers i senaste arXiv-utskicket + ePrint senaste 24 h.
- **Check a paper:** klistra in en arXiv- eller ePrint-länk/ID och få rapport: abstract med markerade nyckelord, poäng uppdelad på Target/Claim/Market, BTC vid publicering, 24 h efter och sedan dess.
- **Fig. 1:** BTC/USD (CoinGecko, reserv Coinbase) med papers ≥40 som numrerade fotnoter och marknadshändelser som rutor. 7D/14D/30D.
- **Delningskort 1200×630:** ladda ner, posta på X, kopiera länk (`?p=<id>` öppnar rapporten).

Märkt som beta/next på sajten:
- **AI threat level** (beta): skrivs i dag utifrån poängen, inte av en modell.
- **Alert desk på X + Telegram** (next) och 24 h-diagrammet efter varje stort paper (dag 2).

## Fyll i vid launch

Överst i det sista `<script>` i `index.html`:

```js
const CONFIG = {
  ca: "",                // $PREPRINT mint (slutar på "pump")
  x: "https://x.com/",   // t.ex. https://x.com/PreprintWire
  site: "",              // "preprint.fun" när domänen är kopplad. Tom = adressen besökaren är på
  dexscreener: "",       // valfritt
  theme: "paper",        // "paper" (ljus) eller "ink" (mörk)
};
```

Tom `ca` visar "posted here and on X at launch". Köpknappen går till `https://pump.fun/coin/<ca>`.

Under CONFIG finns:
- `FEES`: avgiftsfördelningen (just nu 70 % buyback, 20 % wire + larmbot, 10 % utveckling). Ändra siffrorna där.
- `PINNED`: stora releaser som inte går via arXiv/ePrint (Anthropics lattice-papers ligger där).
- `EVENTS`: marknadshändelser på figuren (ryktesdippen 30 nov, NSA-uttalandet 2 dec).
- `ARCHIVE`: äldre papers som ska ligga kvar på figuren när de fallit ur flödena.

Poängmodellen ligger i `score.js` (samma fil används av sajten och av `api/`).

## Filer

- `index.html`: hela sajten
- `score.js`: poängmodellen (Target upp till 60, Claim upp till 40, Market upp till 10, max 99, 70+ flaggas)
- `api/wire.js`: läser arXiv RSS + ePrint RSS och poängsätter (cache 5 min)
- `api/paper.js`: ett paper via arXiv API eller ePrint (OAI, annars sidans meta-taggar) + BTC vid tidpunkten (Coinbase, reserv CoinGecko)
- `api/btc.js`: BTC-kurvan (CoinGecko, reserv Coinbase 6 h)
- `fonts/`: typsnitten, självhostade
- `og.png`, `fav.png`
- `grafik/`: pfp, pfp-paper (alternativ), banner, launch, og, x-kit.md

## Deploy

GitHub → Vercel, Framework: **Other**, ingen build command, output = roten.

## Kolla efter deploy

1. Typsnitten: rubriken i Newsreader (serif), data i Plex Mono.
2. `/api/wire` svarar med `papers` och `today`. Lampan uppe till höger säger "live · arXiv · ePrint".
3. `/api/btc?days=30` svarar med `prices`. Bildtexten under Fig. 1 säger CoinGecko eller Coinbase, inte snapshot.
4. `/api/paper?id=2603.28846` och `/api/paper?id=2026/3020` ger titel, `sc` och `btc`.
5. Klistra in länken i X: `og.png` ska synas.
6. Testa exemplen under sökfältet, ladda ner ett kort och öppna en `?p=`-länk.

Not financial advice.
