// bot fonksiyonlarini (bistFK, ozelHisse) kuru calistirir; Supabase'e yazmaz
const fs = require("fs"); let s = fs.readFileSync("bot/piyasa-bot.js", "utf8"); const kes = s.indexOf("let BULUT = null;"); s = s.slice(0, kes);
const fn = new Function("require", "process", s + "\nreturn { bistFK, ozelHisse, yahoo };"); const B = fn(require, process);
(async () => { const simdi = Date.now(), tr = new Date(simdi + 3*3600000), gun = tr.toISOString().slice(0, 10), tg = t => new Date(t*1000 + 3*3600000).toISOString().slice(0, 10);
  // gecen is gunu gibi davran: XU100'un son gunu
  const XY = await B.yahoo("XU100.IS", "1d", "1mo"), sg = tg(XY.t[XY.t.length - 1]); console.log("son seans", sg, "bugun", gun);
  const A = {}; await B.bistFK(A, { simdi, gun:sg, dk:1200, hg:2, tg }); console.log("FK", JSON.stringify(A.fk).slice(0, 2500));
  await B.ozelHisse(A, { simdi, gun:sg, dk:1200, hg:2, tg }); for(const x of A.ozel?.L || []) console.log("OZEL", JSON.stringify(x).slice(0, 2500)); })().catch(e => console.log("HATA", e.stack));
