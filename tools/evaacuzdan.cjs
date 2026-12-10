// EVAA zincir ustu cuzdan takibi (TON, tonapi.io public API, anahtar gerekmez).
// Kullanim: C="<jetton adresi>" (bos ise EVAA). En buyuk sahipler + son transferlerde net giris/cikis,
// borsa etiketli adreslere gonderim (dagitim isareti) ve borsadan cekis (toplama isareti).
const J = (process.env.C || "").trim() || "EQBKMfjX_a_dsOLm-juxyVZytFP7_KKnzGv6J01kGc72gVBp";
const API = "https://tonapi.io/v2";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
async function g(path) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(API + path, { headers: { accept: "application/json" } });
      if (r.status === 429) { await sl(1500 * (i + 1)); continue; }
      if (!r.ok) throw new Error(r.status + " " + path);
      return await r.json();
    } catch (e) { if (i === 3) throw e; await sl(1000); }
  }
}
const kisa = (a) => (a ? a.slice(0, 6) + ".." + a.slice(-4) : "?");
const ad = (o) => (o && o.name ? o.name : kisa(o && o.address));
const BORSA = /(gate|bybit|okx|mexc|bitget|binance|kucoin|htx|huobi|bingx|lbank|bitmart|coinex|xt\.com|ston|dedust|exchange|cex)/i;

(async () => {
  const info = await g(`/jettons/${J}`);
  const dec = Number(info.metadata?.decimals || 9);
  const D = 10 ** dec;
  const toplam = Number(info.total_supply) / D;
  console.log(`=== EVAA CUZDAN · ${new Date().toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}`);
  console.log(`toplam arz ${Math.round(toplam).toLocaleString("tr-TR")} · sahip sayisi ${info.holders_count}`);

  const h = await g(`/jettons/${J}/holders?limit=40`);
  const list = (h.addresses || []).map((x) => ({ adr: x.owner?.address || x.address, isim: x.owner?.name || "", wallet: x.owner?.is_wallet, miktar: Number(x.balance) / D }));
  let top10 = 0;
  console.log(`--- EN BUYUK 40 SAHIP (arz %)`);
  list.forEach((x, i) => {
    if (i < 10) top10 += x.miktar;
    console.log(`${String(i + 1).padStart(2)} ${(x.isim || kisa(x.adr)).padEnd(28)} ${Math.round(x.miktar).toLocaleString("tr-TR").padStart(14)}  %${((x.miktar / toplam) * 100).toFixed(2)}${x.wallet === false ? " [kontrat]" : ""}${BORSA.test(x.isim) ? " [BORSA/HAVUZ]" : ""}`);
  });
  console.log(`ilk 10 toplam %${((top10 / toplam) * 100).toFixed(1)}`);

  const simdi = Date.now() / 1000;
  console.log(`--- ILK 20 SAHIPTE SON HAREKETLER (24s / 7g net, borsaya giden / borsadan gelen)`);
  const ozet = { borsayaGiden7: 0, borsadanGelen7: 0 };
  for (const x of list.slice(0, 20)) {
    await sl(1100);
    let ev;
    try { ev = await g(`/accounts/${x.adr}/jettons/${J}/history?limit=100`); } catch (e) { console.log(`${(x.isim || kisa(x.adr)).padEnd(28)} gecmis alinamadi`); continue; }
    let n24 = 0, n7 = 0, bG = 0, bA = 0, say = 0, son = 0;
    const karsi = {};
    for (const e of ev.events || []) {
      const t = e.timestamp;
      if (simdi - t > 7 * 86400) continue;
      for (const a of e.actions || []) {
        const tr = a.JettonTransfer; if (!tr) continue;
        const m = Number(tr.amount) / D;
        const giden = tr.sender?.address && x.adr && tr.sender.address.slice(-20) === x.adr.slice(-20) ? true : (tr.recipient?.address && tr.recipient.address.slice(-20) === x.adr.slice(-20) ? false : null);
        if (giden === null) continue;
        const k = giden ? tr.recipient : tr.sender;
        const sgn = giden ? -m : m;
        n7 += sgn; if (simdi - t <= 86400) n24 += sgn;
        say++; son = Math.max(son, t);
        const kn = ad(k); karsi[kn] = (karsi[kn] || 0) + sgn;
        if (BORSA.test(k?.name || "")) { if (giden) bG += m; else bA += m; }
      }
    }
    if (!BORSA.test(x.isim)) { ozet.borsayaGiden7 += bG; ozet.borsadanGelen7 += bA; }
    const enb = Object.entries(karsi).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3).map(([k, v]) => `${k} ${v > 0 ? "+" : ""}${Math.round(v).toLocaleString("tr-TR")}`).join(" | ");
    console.log(`${(x.isim || kisa(x.adr)).padEnd(28)} bakiye ${Math.round(x.miktar).toLocaleString("tr-TR").padStart(12)} · 24s net ${Math.round(n24).toLocaleString("tr-TR")} · 7g net ${Math.round(n7).toLocaleString("tr-TR")} · islem ${say}${son ? " · son " + Math.round((simdi - son) / 3600) + "s once" : ""} · borsaya ${Math.round(bG).toLocaleString("tr-TR")} / borsadan ${Math.round(bA).toLocaleString("tr-TR")}${enb ? " · karsi: " + enb : ""}`);
  }
  console.log(`CUZDAN OZET (borsa/havuz disi ilk 20): 7g borsaya giden ${Math.round(ozet.borsayaGiden7).toLocaleString("tr-TR")} · borsadan cekilen ${Math.round(ozet.borsadanGelen7).toLocaleString("tr-TR")} -> ${ozet.borsadanGelen7 > ozet.borsayaGiden7 * 1.2 ? "TOPLAMA egilimi" : ozet.borsayaGiden7 > ozet.borsadanGelen7 * 1.2 ? "DAGITIM egilimi" : "NOTR"}`);
})().catch((e) => { console.log("HATA evaacuzdan " + e.message); });
