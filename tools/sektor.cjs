// SEKTOR (10 Ara 2026): Midas coinlerini sektorlere ayirir; her sektorun 24s / 7g / 30g ortalama getirisi,
// yukselen coin orani ve hacim degisimi (24s / 7g ort) -> "para hangi sektore akiyor". Her sektorde en guclu 3 coin.
const B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 400)); } return null; };
const SEK = {
  "AI / Yapay zeka": "TAO,FET,RENDER,VIRTUAL,AIXBT,KAITO,IO,ARKM,GRASS,SAHARA,0G,COAI,AR,THETA,VVV,NMR,WLD,SKYAI,ACT,GOAT",
  "Oyun / Metaverse": "IMX,GALA,RON,AXS,SAND,MANA,BEAM,ENJ,SUPER,MAGIC,XAI,APE,YGG,PIXEL,GMT,HMSTR,CATI",
  "DeFi": "UNI,AAVE,CRV,PENDLE,LDO,COMP,MORPHO,SNX,SUSHI,1INCH,DYDX,JUP,RAY,CAKE,AERO,ENA,ETHFI,SYRUP,COW,ORCA,UMA,EIGEN",
  "RWA / Gercek varlik": "ONDO,PLUME,CFG,PAXG,OM,SKY,USUAL,GPS",
  "Katman 1": "SOL,AVAX,SUI,APT,NEAR,SEI,TIA,INJ,ATOM,DOT,ADA,ALGO,HBAR,TRX,TON,KAS,EGLD,CKB,S,BERA,MOVE,KAIA,FLR,XDC,ICP,HYPE,MNT",
  "Katman 2 / Olcekleme": "ARB,OP,POL,STRK,ZK,LINEA,MANTA,METIS,SCR,MERL,BB,ZETA,TAIKO,W,AXL,ZRO",
  "Meme": "DOGE,SHIB,PEPE,BONK,WIF,FLOKI,TRUMP,PENGU,FARTCOIN,BOME,MEME,TURBO,MOG,BRETT,NEIRO,PNUT,MOODENG,DOGS,NOT,SPX,MEW",
  "Gizlilik / ZK": "ZEN,ZKC,MINA,ROSE,ZEC,XMR,ALEO,NAORIS,H",
  "Altyapi / Oracle / Depolama": "LINK,PYTH,API3,BAND,GRT,FIL,AR,STORJ,TRB,ANKR,LPT,SKL,WAL,AUDIO,RAD,CTSI",
  "Borsa / Odeme": "BNB,OKB,CRO,XRP,XLM,LTC,BCH,TWT,NEXO,ACH,COTI,HUMA,ASTER"
};
const ort = a => a.length ? a.reduce((s, x) => s + x, 0)/a.length : 0;
(async () => {
  const T = await J(`${B}/ticker/24hr`); if(!T){ console.log("HATA sektor ticker yok"); return; }
  const M = new Map(T.filter(x => /USDT$/.test(x.symbol)).map(x => [x.symbol.slice(0, -4), x]));
  const out = [];
  for(const [ad, liste] of Object.entries(SEK)){
    const R = [];
    for(const c of [...new Set(liste.split(","))]){
      const t = M.get(c); if(!t || +t.quoteVolume < 1e6) continue;
      const D = await J(`${B}/klines?symbol=${c}USDT&interval=1d&limit=31`); if(!D || D.length < 8) continue;
      const P = +t.lastPrice, g7 = (P/+D[D.length - 8][4] - 1)*100, g30 = (P/+D[0][4] - 1)*100;
      const q7 = D.slice(-8, -1).reduce((s, x) => s + +x[7], 0)/7, hv = q7 ? +t.quoteVolume/q7 : 0;
      R.push({ c, g24:+t.priceChangePercent, g7, g30, hv });
    }
    if(!R.length) continue;
    out.push({ ad, n:R.length, g24:ort(R.map(x => x.g24)), g7:ort(R.map(x => x.g7)), g30:ort(R.map(x => x.g30)), hv:ort(R.map(x => x.hv)), yuk:R.filter(x => x.g7 > 0).length/R.length*100, ilk:R.sort((a, b) => b.g7 - a.g7).slice(0, 3) });
  }
  out.sort((a, b) => b.g7 - a.g7);
  const f = v => (v >= 0 ? "+" : "") + v.toFixed(1) + "%";
  console.log("SEKTOR · 7 gune gore sirali (ortalama getiri · yukselen orani · hacim 24s/7g ort)");
  for(const s of out) console.log(`SEKTOR ${s.ad.padEnd(28)} 24s ${f(s.g24).padStart(7)} · 7g ${f(s.g7).padStart(7)} · 30g ${f(s.g30).padStart(7)} · 7g yukselen %${Math.round(s.yuk)} · hacim ${s.hv.toFixed(1)}x · ${s.n} coin · en iyi: ${s.ilk.map(x => `${x.c} ${f(x.g7)}`).join(", ")}`);
  console.log("SEKTOR BITTI");
})();
