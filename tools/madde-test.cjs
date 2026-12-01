// GECICI: radar kartindaki madde sayisi / skor, sinyalin sonucunu ayirt ediyor mu? Kaynak: kalici otoKayit gunlugu (her radar sinyali + es kontrolu, isik kurali sonucu).
const SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, H = { apikey:KEY, Authorization:"Bearer " + KEY };
const ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + v.toFixed(2) + "%" : "-";
let tohum = 3; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
(async () => { let R = [], o = 0; while(true){ const r = await (await fetch(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.otoKayit&select=veri&order=created_at.asc&offset=${o}&limit=1000`, { headers:H })).json(); if(!Array.isArray(r)) { console.log(r); break; } R = R.concat(r.map(x => x.veri)); if(r.length < 1000) break; o += 1000; }
  const T = R.filter(x => x && !x.eski && x.net != null), S = T.filter(x => x.tur !== "kontrol"), K = new Map(T.filter(x => x.tur === "kontrol").map(x => [x.es, x]));
  console.log(`kayit ${R.length} · gecerli sinyal ${S.length} · kontrolu olan ${S.filter(x => K.has(x.id)).length} · donem ${new Date(Math.min(...S.map(x => x.t))).toISOString().slice(0, 10)} → ${new Date(Math.max(...S.map(x => x.t))).toISOString().slice(0, 10)}`);
  // kartta gorunen maddeler (botun sakladigi alanlardan; CoinGecko trend ve kucuk coin saklanmiyor -> skordan artik olarak)
  const madde = x => { let n = 0; if((x.hk || 0) >= 4) n++; if(x.dd7 != null && x.dd7 <= -25) n++; if(x.fon != null && (x.fon < -.03 || x.fon > .1)) n++; if(x.oi != null && x.oi >= 20){ n++; if(x.fon != null && x.fon < 0) n++; } return n; };
  for(const x of S){ x.mad = madde(x); x.gun = new Date(x.t + 3*3600e3).toISOString().slice(0, 10); const k = K.get(x.id); x.fark = k ? x.net - k.net : null; }
  const boot = m => { if(m.length < 8) return [NaN, NaN]; const B = []; for(let b = 0; b < 2000; b++){ const s = []; for(let i = 0; i < m.length; i++) s.push(m[Math.floor(rnd()*m.length)]); B.push(ort(s)); } B.sort((a, b) => a - b); return [B[50], B[1949]]; };
  const rap = (ad, X) => { if(X.length < 10) return console.log(`${ad.padEnd(34)} n${X.length} (az)`); const G = {}, GD = {}; for(const x of X){ (G[x.gun] = G[x.gun] || []).push(x.net); if(x.fark != null) (GD[x.gun] = GD[x.gun] || []).push(x.fark); }
    const g = Object.keys(G).sort(), m = g.map(k => ort(G[k])), gd = Object.keys(GD).sort().map(k => ort(GD[k])), ci = boot(gd), h = Math.floor(m.length/2);
    console.log(`${ad.padEnd(34)} n${String(X.length).padEnd(5)} ${String(g.length).padStart(3)} gun · net(gun) ${f2(ort(m)).padStart(7)} (yarilar ${f2(ort(m.slice(0, h)))} / ${f2(ort(m.slice(h)))}) · kontrole fark ${f2(ort(gd))} %95 [${f2(ci[0])}, ${f2(ci[1])}] · kazanan %${(X.filter(x => x.net > 0).length/X.length*100).toFixed(0)} · tepe ort. +%${ort(X.map(x => x.tepeY || 0)).toFixed(1)} · +%15 goren %${(X.filter(x => (x.tepeY || 0) >= 15).length/X.length*100).toFixed(0)}`); };
  console.log("\n== madde sayisi (botun sakladigi 5 madde) ==");
  for(const [a, b] of [[0, 0], [1, 1], [2, 2], [3, 9]]) rap(`madde ${a}${b > a ? "+" : ""}`, S.filter(x => x.mad >= a && x.mad <= b));
  console.log("\n== radar skoru (kartta yazan) ==");
  for(const [a, b] of [[0, 29], [30, 49], [50, 69], [70, 84], [85, 100]]) rap(`skor ${a}-${b}`, S.filter(x => x.skor != null && x.skor >= a && x.skor <= b));
  console.log("\n== tek tek maddeler ==");
  rap("hacim >= 4x", S.filter(x => (x.hk || 0) >= 4)); rap("hacim < 4x", S.filter(x => (x.hk || 0) < 4));
  rap("acik pozisyon 24s >= +%20", S.filter(x => x.oi != null && x.oi >= 20)); rap("acik pozisyon < +%20 (veri var)", S.filter(x => x.oi != null && x.oi < 20));
  rap("fonlama eksi (< -0,03)", S.filter(x => x.fon != null && x.fon < -.03)); rap("7 gunde >= %25 dusus sonrasi", S.filter(x => x.dd7 != null && x.dd7 <= -25));
  rap("4 saatte zaten +%15 ustu (m4)", S.filter(x => x.m4 != null && x.m4 >= 15)); rap("4 saatte +%15 alti", S.filter(x => x.m4 != null && x.m4 < 15));
  console.log("\n== tur ==");
  for(const t of [...new Set(S.map(x => x.tur))]) rap("tur " + t, S.filter(x => x.tur === t));
  rap("HEPSI", S); })();
