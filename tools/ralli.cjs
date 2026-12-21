// RALLI SAATI (21 Ara 2026): Midas coinlerinde son 30 gunde ralliler TR saatiyle kacta basliyor?
// Ralli = saatlik acilistan sonraki 3 saat icinde tepe >= +%8 VE o ilk saat zaten >= +%3 kapanis ve hacim >= onceki 24s ortalamasinin 2 kati. Ayni coinde 6 saat icinde tek sayilir.
// Ayrica devam: baslangic saatinin KAPANISINDAN girilse sonraki 3 saatte tepe / son fiyat ne oldu (gec kalmis girisin hali).
const AV = require("../bot/av-cekirdek.js"), B = "https://data-api.binance.vision/api/v3", G = "https://api.gateio.ws/api/v4/spot";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); if(r.status === 400) return null; }catch(e){} await new Promise(r => setTimeout(r, 700)); } return null; };
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length/2)] : 0; };
(async () => {
  const oz = (process.env.C || "RITUAL").toUpperCase().split(/[ ,]+/), L = [...AV.MIDAS].filter(b => !AV.HARIC.test(b)), R = []; let nB = 0, nG = 0;
  for(let i = 0; i < L.length; i += 8){ await Promise.all(L.slice(i, i + 8).map(async b => {
    let d = await J(`${B}/klines?symbol=${b}USDT&interval=1h&limit=744`), K;
    if(Array.isArray(d) && d.length > 100 && Date.now() - d[d.length - 1][0] < 2*36e5){ nB++; K = d.map(k => ({ t:+k[0], o:+k[1], h:+k[2], c:+k[4], v:+k[7] })); }
    else { d = await J(`${G}/candlesticks?currency_pair=${b}_USDT&interval=1h&limit=744`); if(!Array.isArray(d) || d.length < 100) return; nG++; K = d.map(k => ({ t:+k[0]*1e3, o:+k[5], h:+k[3], c:+k[2], v:+k[1] })); }
    let son = -99; for(let j = 24; j < K.length - 4; j++){ if(j - son < 6) continue; const k = K[j], ort = K.slice(j - 24, j).reduce((a, x) => a + x.v, 0)/24;
      if(k.v < 5e4 || k.v < 2*ort || k.c/k.o < 1.03 || Math.max(...K.slice(j, j + 3).map(x => x.h))/k.o < 1.08) continue;
      son = j; R.push({ b, h:(new Date(k.t).getUTCHours() + 3)%24, t:k.t, top:Math.max(...K.slice(j, j + 3).map(x => x.h))/k.o - 1, sT:Math.max(...K.slice(j + 1, j + 4).map(x => x.h))/k.c - 1, sK:K[j + 3].c/k.c - 1 }); }
  })); await new Promise(r => setTimeout(r, 250)); }
  console.log(`RALLI · ${nB} Binance + ${nG} Gate coini · 30 gun · ${R.length} ralli · saat basina ortalama ${(R.length/24).toFixed(1)}`);
  for(const [ad, a, b] of [["00-03", 0, 3], ["03-06", 3, 6], ["06-09", 6, 9], ["09-12", 9, 12], ["12-15", 12, 15], ["15-18", 15, 18], ["18-21", 18, 21], ["21-24", 21, 24]]){ const X = R.filter(r => r.h >= a && r.h < b); console.log(`RALLI ${ad} · ${X.length} adet (ortalamanin ${(X.length/(R.length/8)).toFixed(1)} kati) · farkli gun ${new Set(X.map(x => new Date(x.t + 3*36e5).toISOString().slice(0, 10))).size}/30 · medyan boy +%${(med(X.map(x => x.top))*100).toFixed(1)} · 1 saat gec girene: tepe +%${(med(X.map(x => x.sT))*100).toFixed(1)}, 3s sonra %${(med(X.map(x => x.sK))*100).toFixed(1)}`); }
  for(const o of oz){ const X = R.filter(r => r.b === o); console.log(`RALLI ${o}: ${X.length} · ` + X.map(x => `${new Date(x.t + 3*36e5).toISOString().slice(5, 16).replace("T", " ")} +%${(x.top*100).toFixed(0)}`).join(" | ")); }
})();
