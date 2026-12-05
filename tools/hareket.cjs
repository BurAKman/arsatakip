// HAREKET (5 Ara 2026): coin sağlam hacim aldığında yüzde kaç gitmiş? C="WLFI AERO NEAR"
// Binance USDT gunluk mumlar (en fazla 1000 gun) + 4s mumlar (son ~166 gun). Olay: hacim >= 2.5x (son 20 mum ortalamasi) ve yesil mum.
// Olcum: olay mumunun kendi hareketi (acilis->tepe), sonraki 3 / 7 mumda kapanistan en yuksek (tepe) ve en dusuk (dip).
const L = (process.env.C || "WLFI AERO NEAR").toUpperCase().split(/[ ,]+/).filter(Boolean), B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 700)); } return null; };
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length/2)] : NaN; }, p = x => (x >= 0 ? "+" : "") + x.toFixed(1) + "%";
(async () => {
  for(const C of L){
    for(const [iv, lim, ad, n1, n2] of [["1d", 1000, "GUNLUK", 3, 7], ["4h", 1000, "4 SAATLIK", 6, 18]]){
      const K = (await J(`${B}/klines?symbol=${C}USDT&interval=${iv}&limit=${lim}`)) || []; if(K.length < 30){ console.log(`=== ${C} ${ad}: veri yok`); continue; }
      const E = [];
      for(let i = 20; i < K.length - 1; i++){
        const o = +K[i][1], h = +K[i][2], c = +K[i][4], v = +K[i][7], ort = K.slice(i - 20, i).reduce((s, k) => s + +k[7], 0)/20, tb = +K[i][10]/v;
        if(v < 2.5*ort || c <= o) continue;
        const s1 = K.slice(i + 1, i + 1 + n1), s2 = K.slice(i + 1, i + 1 + n2);
        E.push({ t: new Date(+K[i][0] + 3*3600e3).toISOString().slice(0, iv === "1d" ? 10 : 13).replace("T", " "), x: v/ort, kendi: (h/o - 1)*100, gun: (c/o - 1)*100, t1: s1.length ? (Math.max(...s1.map(k => +k[2]))/c - 1)*100 : NaN, t2: s2.length ? (Math.max(...s2.map(k => +k[2]))/c - 1)*100 : NaN, d2: s2.length ? (Math.min(...s2.map(k => +k[3]))/c - 1)*100 : NaN, al: tb*100 });
      }
      const ilk = new Date(+K[0][0]).toISOString().slice(0, 10);
      console.log(`=== ${C} ${ad} (${ilk}'den beri, ${K.length} mum) · hacim>=2.5x yesil mum: ${E.length} olay`);
      if(!E.length) continue;
      const t2 = E.map(e => e.t2).filter(x => !isNaN(x));
      console.log(`  OZET: mumun kendi tepesi medyan ${p(med(E.map(e => e.kendi)))} · kapanisi medyan ${p(med(E.map(e => e.gun)))} · sonraki ${n1} mumda ek tepe medyan ${p(med(E.map(e => e.t1).filter(x => !isNaN(x))))} · ${n2} mumda ek tepe medyan ${p(med(t2))} · ${n2} mumda en derin dip medyan ${p(med(E.map(e => e.d2).filter(x => !isNaN(x))))}`);
      console.log(`  ${n2} mumda ek tepe dagilimi: <%5: ${t2.filter(x => x < 5).length} · %5-10: ${t2.filter(x => x >= 5 && x < 10).length} · %10-20: ${t2.filter(x => x >= 10 && x < 20).length} · %20+: ${t2.filter(x => x >= 20).length}`);
      E.slice(-12).forEach(e => console.log(`  ${e.t} hacim ${e.x.toFixed(1)}x al%${e.al.toFixed(0)} · mum tepe ${p(e.kendi)} kapanis ${p(e.gun)} · sonra ${n1}m tepe ${p(e.t1)} · ${n2}m tepe ${p(e.t2)} dip ${p(e.d2)}`));
    }
  }
})();
