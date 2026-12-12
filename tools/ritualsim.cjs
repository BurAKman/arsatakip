// RITUAL SIM (12 Ara 2026): hedeflere varis suresi. Gate 1s mumlar (listelenmeden beri).
// (A) Ampirik ilk-varis: gecmisteki her saatten, fiyatin +x%'e ilk varisi kac saat surdu (7 gun ufuk). Pompa haftasi (2-5 Ara) haric ve dahil.
// (B) Monte Carlo: son 7 gunun saatlik log getirileri, TR saat dilimine gore (Asya 03-11, Avrupa 11-17, ABD 17-24, Gece 00-03) torbalara ayrilir;
//     simdiki saatten baslayarak her saat kendi diliminin torbasindan rastgele cekilir. Mum ici tepe icin her saate ayni dilimden "tepe/kapanis" orani eklenir.
//     10.000 yol, 168 saat. Hedef: ilk varis saati; once 2,62 (saatlik kapanis) gelirse yol "cizgi" sayilir.
// C="RITUAL|2.95,3.04,3.12|2.60" -> coin | hedefler | cizgi (opsiyonel)
const [C0, H0, Z0] = (process.env.C || "").split("|"); const C = C0 && C0 !== "x" ? C0 : "RITUAL";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 500)); } return null; };
(async () => {
  const kur = +((await J("https://data-api.binance.vision/api/v3/ticker/price?symbol=USDTTRY"))?.price || 51.2);
  const K = await J(`https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=${C}_USDT&interval=1h&limit=1000`);
  if(!Array.isArray(K)){ console.log("veri yok"); return; }
  const H = K.map(k => ({ t: +k[0]*1000, c: +k[2]*kur, h: +k[3]*kur, l: +k[4]*kur })).sort((a, b) => a.t - b.t);
  const n = H.length, S = H[n - 1].c;
  const HED = H0 ? H0.split(",").map(Number) : [2.97, 3.10, 3.17, 3.50, 4.25], CIZ = Z0 ? +Z0 : 2.62;
  console.log(`SIM ${C} · ${n} saat · simdi ${S.toFixed(3)} TL · ilk ${new Date(H[0].t).toISOString().slice(0, 13)}`);
  // A) ampirik
  const pompa = t => t >= Date.UTC(2026, 11, 2) && t < Date.UTC(2026, 11, 6);
  for(const haric of [true, false]){
    console.log(`-- AMPIRIK (${haric ? "pompa haftasi haric" : "tum gecmis"}) · 168s ufuk --`);
    for(const hd of HED){ const r = hd/S; const ts = []; let tot = 0, cizOnce = 0;
      for(let i = 0; i + 1 < n; i++){ if(haric && pompa(H[i].t)) continue; tot++; const st = H[i].c*(CIZ/S);
        for(let j = i + 1; j < Math.min(n, i + 169); j++){ if(haric && pompa(H[j].t)) break; if(H[j].h >= H[i].c*r){ ts.push(j - i); break; } if(H[j].c < st){ cizOnce++; break; } } }
      ts.sort((a, b) => a - b); const q = p => ts.length ? ts[Math.floor(p*(ts.length - 1))] : "-";
      console.log(`  ${hd} (+${((r - 1)*100).toFixed(1)}%): ulasti %${(ts.length/tot*100).toFixed(0)} · once cizgi %${(cizOnce/tot*100).toFixed(0)} · sure saat medyan ${q(0.5)} (ceyrek ${q(0.25)}-${q(0.75)})`);
    }
  }
  // B) Monte Carlo
  const dil = t => { const h = (new Date(t).getUTCHours() + 3) % 24; return h >= 3 && h < 11 ? 0 : h >= 11 && h < 17 ? 1 : h >= 17 ? 2 : 3; };
  const ad = ["ASYA", "AVRUPA", "ABD", "GECE"];
  const T = [[], [], [], []]; const cut = H[n - 1].t - 7*24*3600e3;
  for(let i = 1; i < n; i++){ if(H[i].t < cut) continue; T[dil(H[i].t)].push({ r: Math.log(H[i].c/H[i - 1].c), u: Math.log(H[i].h/H[i].c) }); }
  console.log("-- TORBALAR (son 7g) -- " + T.map((b, k) => `${ad[k]} n=${b.length} ort %${(b.reduce((a, x) => a + x.r, 0)/Math.max(1, b.length)*100).toFixed(2)}/saat`).join(" · "));
  const N = 10000, U = 168, hit = HED.map(() => []), cz = HED.map(() => 0); let t0 = H[n - 1].t;
  for(let s = 0; s < N; s++){ let p = Math.log(S); const done = HED.map(() => false); let cizgi = false;
    for(let k = 1; k <= U; k++){ const b = T[dil(t0 + k*3600e3)]; if(!b.length) continue; const x = b[Math.floor(Math.random()*b.length)];
      p += x.r; const c = Math.exp(p), hi = Math.exp(p + x.u);
      HED.forEach((hd, z) => { if(!done[z] && !cizgi && hi >= hd){ done[z] = true; hit[z].push(k); } });
      if(!cizgi && c < CIZ){ cizgi = true; HED.forEach((hd, z) => { if(!done[z]) cz[z]++; }); }
      if(done.every(Boolean)) break; } }
  console.log(`-- MONTE CARLO (10.000 yol, simdiden 168 saat, cizgi ${CIZ} saatlik kapanis) --`);
  HED.forEach((hd, z) => { const a = hit[z].sort((x, y) => x - y); const q = p => a.length ? a[Math.floor(p*(a.length - 1))] : "-";
    const by = h => (a.filter(x => x <= h).length/N*100).toFixed(0);
    console.log(`  ${hd}: 168s icinde %${(a.length/N*100).toFixed(0)} · once cizgi %${(cz[z]/N*100).toFixed(0)} · 6s %${by(6)} 12s %${by(12)} 24s %${by(24)} 48s %${by(48)} 72s %${by(72)} · ulasanlarda medyan ${q(0.5)} saat (ceyrek ${q(0.25)}-${q(0.75)})`); });
})();
