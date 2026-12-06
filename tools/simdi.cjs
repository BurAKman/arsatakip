// SIMDI (6 Ara 2026): su an kalkmakta olan tren var mi? Midas'taki butun TL coinleri, 15 dk mumlar.
// Son 1 saat (4 mum) hacmi / onceki 20 mum ortalamasi, son 1s ve 4s degisim, gun dibinden uzaklik, son 1s taker alici %.
const B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 400)); } return null; };
const HARIC = /^(USDC|FDUSD|TUSD|EUR|USDT|BUSD|DAI|PAXG|MOVR|PROM|GNS|MITO|MMT|BTTC|MUBARAK|ERA)$/, p = x => (x >= 0 ? "+" : "") + x.toFixed(1) + "%";
(async () => {
  const T = (await J(`${B}/ticker/24hr`)) || [], TRY = new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)));
  const U = T.filter(x => /USDT$/.test(x.symbol) && TRY.has(x.symbol.slice(0, -4)) && !HARIC.test(x.symbol.slice(0, -4)) && +x.quoteVolume >= 1e6).map(x => x.symbol.slice(0, -4)), R = [];
  for(let i = 0; i < U.length; i += 15) await Promise.all(U.slice(i, i + 15).map(async c => {
    const K = (await J(`${B}/klines?symbol=${c}USDT&interval=15m&limit=96`)) || []; if(K.length < 40) return;
    const n = K.length, son = K.slice(n - 4), once = K.slice(n - 24, n - 4), v1 = son.reduce((s, k) => s + +k[7], 0), vo = once.reduce((s, k) => s + +k[7], 0)/20*4;
    const cl = +K[n - 1][4], c1 = (cl/+son[0][1] - 1)*100, c4 = (cl/+K[n - 16][1] - 1)*100, dip = Math.min(...K.map(k => +k[3])), tb = son.reduce((s, k) => s + +k[10], 0)/v1*100, k15 = (cl/+K[n - 1][1] - 1)*100, v15 = +K[n - 1][7]/(vo/4);
    R.push({ c, x: v1/vo, c1, c4, dp: (cl/dip - 1)*100, tb, k15, v15, h: v1 });
  }));
  console.log(`SIMDI · ${new Date(Date.now() + 3*3600e3).toISOString().slice(11, 16)} TR · ${R.length} coin`);
  console.log("--- son 1 saatte hacmi patlayan ve yukselen (hacim >=2x, 1s >= +%1) ---");
  R.filter(r => r.x >= 2 && r.c1 >= 1).sort((a, b) => b.x - a.x).slice(0, 15).forEach(r => console.log(`  ${r.c.padEnd(8)} 1s hacim ${r.x.toFixed(1)}x · 1s ${p(r.c1)} · 4s ${p(r.c4)} · 24s dibinden ${p(r.dp)} · alici1s %${r.tb.toFixed(0)} · son15dk ${p(r.k15)} (${r.v15.toFixed(1)}x) · ${(r.h/1e3).toFixed(0)}k$`));
  console.log("--- en cok yukselen 4s (bilgi) ---");
  [...R].sort((a, b) => b.c4 - a.c4).slice(0, 8).forEach(r => console.log(`  ${r.c.padEnd(8)} 4s ${p(r.c4)} · 1s ${p(r.c1)} · hacim ${r.x.toFixed(1)}x · alici1s %${r.tb.toFixed(0)} · dibinden ${p(r.dp)}`));
})();
