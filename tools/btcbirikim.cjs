// BTC BIRIKIM TESTI (12 Ara 2026): aylik katki ile BTC biriktirme kurallari, 2018 sonrasi.
// Veri: Binance BTCUSDT gunluk (2017-08'den), USDTTRY gunluk (Binance'te listelendigi tarihten). SMA200 icin >=200 gun isinma.
// Kollar (her ayin ilk UTC gunu katki; islem o gunun ACILIS fiyatindan = onceki kapanistan sonraki ilk alinabilir fiyat):
//  A  : katkiyi hemen BTC'ye cevir.
//  B  : katkiyi yalniz onceki gun kapanisi > SMA200 (o kapanis dahil) ise BTC'ye cevir; degilse bekleyen nakitte tut. Mevcut BTC'yi SATMA.
//       Bekleyen bakiye kosulun ilk saglandigi gunun acilisinda toptan cevrilir.
//  C  : butun bakiye ile SMA200 gecisi (ustunde tamami BTC, altinda tamami nakit). Yeni katki duruma uyar.
//  D1 : USDT nakit (katki USDT'ye cevrilir, bekler). D2: TL nakit (faizsiz; sadece TL bazli rapor).
// Para birimi: "USDT modu" tum donem (katki 100 USDT/ay). "TL modu" USDTTRY verisi olan donem (katki 1.000 TL/ay, o gunun kuru).
// Masraf: her BTC alim/satiminda %0,25 (komisyon + makas vekili). Son gun acik BTC tum kollarda son kapanistan degerlenir (satis masrafi dusulur).
// Baslangiclar: SMA200 hazir olduktan sonraki her ay basi; vadeler 12/24/36/60 ay. Raporlanan: son deger/yatirilan, para agirlikli yillik getiri (XIRR),
// katkidan arindirilmis max dusus (zaman agirlikli birim deger), beklemede gecen gun, toplam masraf.
const B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 5; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 600 + i*700)); } return null; };
const MAS = 0.25/100, GUNMS = 86400e3;
async function gunluk(s, bas){ let out = [], t = bas; while(true){ const k = await J(`${B}/klines?symbol=${s}&interval=1d&startTime=${t}&limit=1000`); if(!k || !k.length) break; out = out.concat(k); t = +k.at(-1)[0] + GUNMS; if(k.length < 1000) break; }
  return out.filter(k => +k[6] < Date.now()).map(k => ({ t: +k[0], o: +k[1], c: +k[4] })); }
function xirr(akis){ // [{t, v}] v: yatirim negatif, son deger pozitif
  const f = r => akis.reduce((a, x) => a + x.v/Math.pow(1 + r, (x.t - akis[0].t)/(365.25*GUNMS)), 0);
  let lo = -0.99, hi = 10; if(f(lo)*f(hi) > 0) return NaN; for(let i = 0; i < 200; i++){ const m = (lo + hi)/2; if(f(lo)*f(m) <= 0) hi = m; else lo = m; } return (lo + hi)/2; }
(async () => {
  const btc = await gunluk("BTCUSDT", Date.UTC(2017, 7, 1)), kur = await gunluk("USDTTRY", Date.UTC(2017, 0, 1));
  if(!btc.length){ console.log("BTC yok"); return; }
  const n = btc.length, sma = new Array(n).fill(null); { let s = 0; for(let i = 0; i < n; i++){ s += btc[i].c; if(i >= 200) s -= btc[i-200].c; if(i >= 199) sma[i] = s/200; } }
  const ust = i => i > 0 && sma[i-1] != null ? btc[i-1].c > sma[i-1] : null; // gun i acilisinda bilinen durum
  const kurM = new Map(kur.map(x => [x.t, x.o]));
  const ayBasi = []; for(let i = 1; i < n; i++){ const d = new Date(btc[i].t); if(d.getUTCDate() === 1 || (new Date(btc[i-1].t).getUTCMonth() !== d.getUTCMonth())) ayBasi.push(i); }
  const ilkHazir = btc.findIndex((x, i) => ust(i) !== null);
  console.log(`BTC BIRIKIM · BTC gunluk ${new Date(btc[0].t).toISOString().slice(0, 10)} -> ${new Date(btc.at(-1).t).toISOString().slice(0, 10)} · SMA200 hazir ${new Date(btc[ilkHazir].t).toISOString().slice(0, 10)} · USDTTRY ${kur.length ? new Date(kur[0].t).toISOString().slice(0, 10) : "yok"} · masraf %${MAS*100} islem basi`);
  // tek simulasyon: bas (gun indeksi), ay sayisi, mod
  function sim(basAy, ay, mod){
    const katkiGun = ayBasi.slice(basAy, basAy + ay); if(katkiGun.length < ay) return null;
    const bitGun = basAy + ay < ayBasi.length ? ayBasi[basAy + ay] - 1 : n - 1; // vade sonu: sonraki ay basindan onceki gun
    if(mod === "TL" && katkiGun.some(i => !kurM.has(btc[i].t))) return null; if(mod === "TL" && !kurM.has(btc[bitGun].t) && !kur.length) return null;
    const kurBit = mod === "TL" ? (kurM.get(btc[bitGun].t) ?? kur.find(x => x.t >= btc[bitGun].t)?.o) : 1; if(mod === "TL" && !kurBit) return null;
    const S = {}; for(const k of ["A", "B", "C", "D1"]) S[k] = { btc: 0, nakit: 0, masraf: 0, bekle: 0, birim: 1, adet: 0, tepe: 1, mdd: 0 };
    let tlKasa = 0; const akis = { A: [], B: [], C: [], D1: [], D2: [] }; let yatirilan = 0;
    const kSet = new Set(katkiGun);
    for(let i = katkiGun[0]; i <= bitGun; i++){
      const px = btc[i].o, durum = ust(i);
      // gun basi deger (onceki kapanis bazli birim deger icin)
      if(kSet.has(i)){ const tl = 1000, usdt = mod === "TL" ? tl/kurM.get(btc[i].t) : 100; yatirilan += mod === "TL" ? tl : usdt; tlKasa += tl;
        for(const k of ["A", "B", "C", "D1"]){ const s = S[k]; const deger = s.btc*px + s.nakit; s.birim = s.adet ? deger/s.adet : 1; s.adet += usdt/(s.birim || 1); s.nakit += usdt; akis[k].push({ t: btc[i].t, v: -(mod === "TL" ? tl : usdt) }); }
        akis.D2.push({ t: btc[i].t, v: -tl }); }
      // kurallar (acilis fiyatindan)
      { const s = S.A; if(s.nakit > 0){ s.masraf += s.nakit*MAS; s.btc += s.nakit*(1 - MAS)/px; s.nakit = 0; } }
      { const s = S.B; if(s.nakit > 0){ if(durum){ s.masraf += s.nakit*MAS; s.btc += s.nakit*(1 - MAS)/px; s.nakit = 0; } else s.bekle++; } }
      { const s = S.C; if(durum && s.nakit > 0){ s.masraf += s.nakit*MAS; s.btc += s.nakit*(1 - MAS)/px; s.nakit = 0; } else if(durum === false && s.btc > 0){ const v = s.btc*px; s.masraf += v*MAS; s.nakit += v*(1 - MAS); s.btc = 0; } if(s.nakit > 0 && !durum) s.bekle++; }
      // gun sonu degerleme -> birim deger, dusus
      for(const k of ["A", "B", "C", "D1"]){ const s = S[k]; const v = s.btc*btc[i].c + s.nakit; const b = s.adet ? v/s.adet : 1; s.tepe = Math.max(s.tepe, b); s.mdd = Math.min(s.mdd, b/s.tepe - 1); }
    }
    const pxSon = btc[bitGun].c, out = { yatirilan, bas: btc[katkiGun[0]].t, bit: btc[bitGun].t };
    for(const k of ["A", "B", "C", "D1"]){ const s = S[k]; let v = s.btc*pxSon*(1 - MAS) + s.nakit; if(s.btc) s.masraf += s.btc*pxSon*MAS; const vSon = mod === "TL" ? v*kurBit : v;
      out[k] = { son: vSon, oran: vSon/yatirilan, irr: xirr([...akis[k], { t: btc[bitGun].t, v: vSon }]), mdd: s.mdd*100, bekle: s.bekle, masraf: mod === "TL" ? s.masraf*kurBit : s.masraf }; }
    out.D2 = { son: tlKasa, oran: 1, irr: 0, mdd: 0, bekle: 0, masraf: 0 };
    return out;
  }
  const basAyIlk = ayBasi.findIndex(i => i >= ilkHazir);
  const p = x => (x >= 0 ? "+" : "") + x.toFixed(1);
  const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length/2)] : NaN; }, q = (a, f) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1)*f)] : NaN; };
  for(const mod of ["USDT", "TL"]){
    console.log(`\n=== MOD ${mod} · katki ${mod === "TL" ? "1.000 TL" : "100 USDT"}/ay ===`);
    for(const ay of [12, 24, 36, 60]){
      const R = []; for(let b = basAyIlk; b < ayBasi.length; b++){ const r = sim(b, ay, mod); if(r) R.push(r); }
      if(!R.length){ console.log(` vade ${ay} ay: baslangic yok`); continue; }
      console.log(` vade ${ay} ay · ${R.length} farkli baslangic (${new Date(R[0].bas).toISOString().slice(0, 7)} .. ${new Date(R.at(-1).bas).toISOString().slice(0, 7)}) · ortusen pencereler, bagimsiz degil`);
      for(const k of ["A", "B", "C", "D1", "D2"]){ if(mod === "USDT" && k === "D2") continue; const o = R.map(r => r[k].oran), irr = R.map(r => r[k].irr*100).filter(x => !isNaN(x)), dd = R.map(r => r[k].mdd), bk = R.map(r => r[k].bekle);
        console.log(`   ${k.padEnd(3)} son/yatirilan medyan ${med(o).toFixed(2)} [%10 ${q(o, 0.1).toFixed(2)} · %90 ${q(o, 0.9).toFixed(2)}] · kayipli bitis %${Math.round(o.filter(x => x < 1).length/o.length*100)} · XIRR medyan ${p(med(irr))}% · birim max dusus medyan ${p(med(dd))}% en kotu ${p(Math.min(...dd))}% · bekleme gunu medyan ${Math.round(med(bk))}`); }
      const kaz = (a, b) => Math.round(R.filter(r => r[a].son > r[b].son).length/R.length*100);
      console.log(`   kiyas (son deger): B>A %${kaz("B", "A")} · C>A %${kaz("C", "A")} · A>D1 %${kaz("A", "D1")} · B>D1 %${kaz("B", "D1")} · C>D1 %${kaz("C", "D1")}${mod === "TL" ? ` · A>D2 %${kaz("A", "D2")} · D1>D2 %${kaz("D1", "D2")}` : ""}`);
    }
    // tek uzun pencere: ilk uygun baslangictan bugune
    const tum = ayBasi.length - (mod === "TL" ? (ayBasi.findIndex(i => kurM.has(btc[i].t) && i >= ilkHazir)) : basAyIlk) - 1;
    const b0 = mod === "TL" ? ayBasi.findIndex(i => kurM.has(btc[i].t) && i >= ilkHazir) : basAyIlk; const r = sim(b0, tum, mod);
    if(r) console.log(` TEK UZUN PENCERE ${new Date(r.bas).toISOString().slice(0, 10)} -> ${new Date(r.bit).toISOString().slice(0, 10)} · yatirilan ${r.yatirilan.toFixed(0)} · ${["A", "B", "C", "D1", "D2"].filter(k => !(mod === "USDT" && k === "D2")).map(k => `${k} ${r[k].son.toFixed(0)} (x${r[k].oran.toFixed(2)}, XIRR ${p(r[k].irr*100)}%, dusus ${p(r[k].mdd)}%, masraf ${r[k].masraf.toFixed(0)})`).join(" · ")}`);
  }
  const i = n - 1; console.log(`\nSIMDI: BTC kapanis ${btc[i].c.toFixed(0)} · SMA200 ${sma[i].toFixed(0)} · ${btc[i].c > sma[i] ? "USTUNDE" : "ALTINDA"} (%${((btc[i].c/sma[i] - 1)*100).toFixed(1)}) · not: bu bir alim sinyali degil, kuralin bugunku durumu`);
})();
