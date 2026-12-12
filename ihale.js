/* =====================================================================================
   IHALE AVCISI (13 Ara 2026): eski Piyasalar kodundan ayrildi, tek basina calisir.
   Veri: bulut botunun gunde bir taradigi Hazine (Milli Emlak) satis ihaleleri -> piyasa_bot.durum.ihale (Supabase).
   Ekranlar: Ihale Avcisi sayfasi, PC Genel Bakis'taki ihale kutusu, telefonda ana menude Ihale Avcisi seridi, PC sol seritte Ihale tusu.
   ===================================================================================== */
const pzLS = { oku(k, v){ try{ const x = localStorage.getItem(k); return x ? JSON.parse(x) : v; }catch(e){ return v; } }, yaz(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} } };
const PZ = { bot:null };
let PZ_SAHIP = null, IH_YUK = null;
async function pzSahipId(){ if(ME?.role !== "yonetici") return ME?.id; if(PZ_SAHIP) return PZ_SAHIP;
  try{ const { data } = await sb.from("profiles").select("id").eq("role", "admin").order("created_at").limit(1); PZ_SAHIP = data?.[0]?.id || null; }catch(e){}
  return PZ_SAHIP || ME?.id; }
// sadece ihale verisi okunur (eski botun kasalari / sinyalleri artik kullanilmiyor)
async function pzBotYukle(zorla){
  if(!ME?.id) return PZ.bot; if(!zorla && PZ.bot && Date.now() - PZ.bot.t < 10*60000) return PZ.bot; if(IH_YUK) return IH_YUK;
  IH_YUK = (async () => { try{ const SID = await pzSahipId(); const r = await sb.from("piyasa_bot").select("durum").eq("user_id", SID).maybeSingle(); if(r.error) throw r.error;
      const ih = r.data?.durum?.ihale || null; PZ.bot = { row:{ durum:{ ihale:ih } }, t:Date.now() }; try{ pzIhaleBildir(ih); }catch(e){} }
    catch(e){ PZ.bot = { row:null, t:Date.now(), hata:String(e?.message || e) }; }
    finally { IH_YUK = null; } return PZ.bot; })();
  return IH_YUK; }
// v2.7 Ihale avcisi: Milli Emlak (Hazine) satis ihaleleri (bot gunde 1 kez tarar) + UYAP / ilan.gov.tr kisayollari
// v2.8: tum iller + il/ilce/tur/fiyat/m2 filtresi, mahalle arama, siralama, "daha fazla", gorulemeyen kaynaklarin aciklamasi
function pzIhaleHtml(I){ if(!I?.liste) return ""; const ilgi = I.iller || [], D = I.detay || {}, f = pzLS.oku("pzIhaleF", { il:"", ilce:"", cins:"", maks:"", minM2:"", ara:"", sira:"fiyat", adet:50 });
  const tl = v => v == null ? "—" : Math.round(v).toLocaleString("tr-TR") + " ₺", key = x => x.no || `${x.il}|${x.ilce}|${x.mah}|${x.fiyat}`, m2 = v => v ? Math.round(v).toLocaleString("tr-TR") : "—";
  const tarihMs = t => { const m = String(t || "").match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? new Date(+m[3], +m[2] - 1, +m[1]).getTime() : Infinity; };
  const kucuk = v => String(v || "").toLocaleLowerCase("tr");
  const yakin = I.liste.filter(x => ilgi.includes(x.il)).map(x => ({ ...x, d:D[key(x)] || {} })).filter(x => isFinite(tarihMs(x.d.tarih)) && tarihMs(x.d.tarih) >= Date.now() - 86400000).sort((a, b) => tarihMs(a.d.tarih) - tarihMs(b.d.tarih));
  const say = {}; I.liste.forEach(x => { say[x.il] = (say[x.il] || 0) + 1; });
  const trS = (a, b) => String(a ?? "").localeCompare(String(b ?? ""), "tr");
  const iller = Object.keys(say).filter(x => x && x !== "undefined").sort(trS), ilceler = f.il ? [...new Set(I.liste.filter(x => x.il === f.il).map(x => x.ilce).filter(Boolean))].sort(trS) : [];
  const cinsler = [...new Set(I.liste.map(x => x.cins).filter(Boolean))].sort(trS);
  const sirala = { fiyat:(a, b) => (a.fiyat || 0) - (b.fiyat || 0), fiyatA:(a, b) => (b.fiyat || 0) - (a.fiyat || 0), m2:(a, b) => m2Of(b) - m2Of(a), birim:(a, b) => ((fyOf(a) || 1e18)/(m2Of(a) || 1e-9)) - ((fyOf(b) || 1e18)/(m2Of(b) || 1e-9)), yer:(a, b) => trS(`${a.il}${a.ilce}${a.mah}`, `${b.il}${b.ilce}${b.mah}`) };
  const m2Of = x => D[key(x)]?.m2 || x.m2 || 0, fyOf = x => D[key(x)]?.bedel ?? x.fiyat ?? 0;
  const uy = I.liste.filter(x => (!f.il || x.il === f.il) && (!f.ilce || x.ilce === f.ilce) && (!f.cins || x.cins === f.cins) && (!f.maks || (x.fiyat || 0) <= +f.maks) && (!f.minM2 || m2Of(x) >= +f.minM2) && (!f.ara || kucuk(x.mah + " " + x.ilce + " " + x.cins + " " + x.imar).includes(kucuk(f.ara)))).sort(sirala[f.sira] || sirala.fiyat);
  const adet = Math.max(50, +f.adet || 50), tum = uy.slice(0, adet);
  const yaz = (ad, deger, ek = "") => `const o = pzLS.oku('pzIhaleF', {}); o['${ad}'] = ${deger}; ${ek} o.adet = 50; pzLS.yaz('pzIhaleF', o); pzIhaleYenile()`;
  const sec = (ad, L, v, bos, etiket = x => x, ek = "") => `<select onchange="${yaz(ad, "this.value", ek)}"><option value="">${bos}</option>${L.map(x => `<option value="${esc(x)}"${x === v ? " selected" : ""}>${esc(etiket(x))}</option>`).join("")}</select>`;
  const eksik = I.toplam && I.liste.length < I.toplam;
  return `<details class="pzBistS ihale" data-tip="ihale"${pzLS.oku("pzSinAcik", {}).ihale ? " open" : ""} ontoggle="const o = pzLS.oku('pzSinAcik', {}); o.ihale = this.open; pzLS.yaz('pzSinAcik', o)">
    <summary class="pzBistSB"><b>🏛️ İhale avcısı <em class="pzSinRoz ihale">${yakin.length ? yakin.length + " yaklaşan" : "takipte"}</em></b><span>${I.liste.length.toLocaleString("tr-TR")} ihale · ${iller.length} il ▾</span></summary>
    <div class="pzBistSA">Hazine (Milli Emlak) taşınmaz satış ihaleleri · bot günde 1 kez tarar · son tarama: ${new Date(I.t).toLocaleString("tr-TR", { dateStyle:"short", timeStyle:"short" })}${eksik ? ` · <b class="az">e-Devlet ${I.toplam.toLocaleString("tr-TR")} kayıt diyor, ${I.liste.length.toLocaleString("tr-TR")} tanesi okunabildi (kalan bir sonraki taramada)</b>` : ` · e-Devlet'teki listenin tamamı`}</div>
    ${yakin.length ? `<div class="pzBistSF"><b>Takip ettiğin illerde yaklaşan ihaleler</b> <small>(${esc(ilgi.join(", "))})</small>${pzIhTablo(yakin, D)}</div>`
      : `<div class="pzBistSF"><small>Takip ettiğin illerde (${esc(ilgi.join(", "))}) şu an yaklaşan Hazine ihalesi yok.</small></div>`}
    <div class="pzBistSF"><b>Tüm Türkiye · ${uy.length.toLocaleString("tr-TR")} ihale ${f.il || f.ilce || f.cins || f.maks || f.minM2 || f.ara ? `<button class="pzIhaleT" onclick="pzLS.yaz('pzIhaleF', {}); pzIhaleYenile()">filtreyi temizle ✕</button>` : ""}</b>
      <div class="pzIhaleF">${sec("il", iller, f.il, `tüm iller (${iller.length})`, x => `${x} (${say[x]})`, "o.ilce = '';")}${f.il ? sec("ilce", ilceler, f.ilce, "tüm ilçeler") : ""}${sec("cins", cinsler, f.cins, "tüm türler")}
        <input type="search" placeholder="mahalle / köy ara" value="${esc(f.ara || "")}" onchange="${yaz("ara", "this.value.trim()")}">
        <input type="number" placeholder="en az m²" value="${esc(f.minM2 || "")}" onchange="${yaz("minM2", "this.value")}">
        <input type="number" placeholder="en fazla ₺" value="${esc(f.maks || "")}" onchange="${yaz("maks", "this.value")}">
        <select onchange="${yaz("sira", "this.value")}">${[["fiyat", "en ucuz"], ["fiyatA", "en pahalı"], ["birim", "₺/m² en düşük"], ["m2", "en büyük"], ["yer", "il/ilçe sırası"]].map(([v, a]) => `<option value="${v}"${(f.sira || "fiyat") === v ? " selected" : ""}>sırala: ${a}</option>`).join("")}</select></div>
      ${pzIhTablo(tum, D)}
      ${uy.length > tum.length ? `<button class="pzIhaleT genis" onclick="${yaz("adet", adet + 100).replace("o.adet = 50;", "")}">${(uy.length - tum.length).toLocaleString("tr-TR")} ihale daha var · 100 tane daha göster</button>` : ""}
      <small class="pzIhaleN">Satıra dokun: ada/parsel, teminat, ihale tarihi ve "haritada gör" açılır. Ada/parsel bilgisi bot her turda biraz daha tamamlıyor (${Object.keys(D).length.toLocaleString("tr-TR")}/${I.liste.length.toLocaleString("tr-TR")} hazır).</small></div>
    <details class="pzIhaleK"><summary>🔗 Bu listede OLMAYAN ihaleler · neleri göremiyoruz?</summary>
      <p>Bot sadece <b>Hazine'nin (Milli Emlak)</b> sattığı taşınmazları okuyabiliyor. Şunlar bu listede yok, çünkü bu siteler botların okumasını engelliyor; elle bakman gerekiyor:</p>
      <ul><li><b>İcra satışları</b> (borç yüzünden haczedilen tarla, arsa, ev) → <a href="https://esatis.uyap.gov.tr/" target="_blank" rel="noopener">UYAP e-Satış</a>. Piyasanın altında fiyata en çok burada denk gelinir, ama tapudaki şerhleri ve işgalci durumunu mutlaka kontrol et.</li>
        <li><b>Gazete ilanlı ihaleler</b>: icra/iflas, belediye arsa satışları, vakıf ve diğer kamu kurumlarının satışları → <a href="https://www.ilan.gov.tr/ilan/kategori/9/icra-ve-iflas-mudurlukleri" target="_blank" rel="noopener">ilan.gov.tr</a></li>
        <li><b>Milli Emlak'ın kendi sayfası</b> (ayrıntılar, şartname, ihale yeri) → <a href="https://www.turkiye.gov.tr/csb-tasinmaz-satis-ilanlari-ihaleye-cikanlar" target="_blank" rel="noopener">e-Devlet</a></li>
        <li>TOKİ, Özelleştirme İdaresi, banka/varlık yönetim şirketi satışları ve kiralama ihaleleri de listede yok.</li></ul></details></details>`; }
// v2.9.2 ihale tablo satiri (yer · ada/parsel · tur/imar · m² · fiyat + ₺/m² · ihale tarihi), satira dokununca ayrinti penceresi
const pzIhKey = x => x.no || `${x.il}|${x.ilce}|${x.mah}|${x.fiyat}`;
const pzIhImar = (x, d) => { const v = String(d?.imar || x.imar || "").toLocaleLowerCase("tr"); return /evet|var|imarl/.test(v) ? true : /hay|yok|imars/.test(v) ? false : null; };
function pzIhTablo(L, D){ const tl = v => v == null ? "—" : Math.round(v).toLocaleString("tr-TR") + " ₺";
  if(!L.length) return `<div class="pzIhBos">Filtreye uyan ihale yok.</div>`;
  return `<table class="pzIhT"><thead><tr><th>Yer</th><th>Ada / Parsel</th><th>Tür · imar</th><th>m²</th><th>Fiyat</th><th>İhale</th></tr></thead><tbody>${L.map(x => { const d = D[pzIhKey(x)] || {}, m2 = d.m2 || x.m2, fy = d.bedel ?? x.fiyat, im = pzIhImar(x, d);
    return `<tr class="pzIhS" data-k="${esc(pzIhKey(x))}" onclick="pzIhaleAc(this.dataset.k)"><td><b>${esc(x.il)} / ${esc(x.ilce)}</b><small>${esc(x.mah || "")}</small></td>
      <td>${d.ada || d.parsel ? `<b class="mono">${esc(d.ada || "—")} / ${esc(d.parsel || "—")}</b>` : `<small class="soluk">${(I => I && ((I.dene || {})[pzIhKey(x)] || 0) >= 4)(PZ.bot?.row?.durum?.ihale) ? "okunamadı" : "sırada"}</small>`}</td>
      <td><span class="pzIhCins">${esc(x.cins || "—")}</span>${im === null ? "" : `<em class="pzImar ${im ? "evet" : "hayir"}">${im ? "İmarlı" : "İmarsız"}</em>`}${d.imarOz ? `<small>${esc(d.imarOz)}</small>` : ""}</td>
      <td class="mono">${m2 ? Math.round(m2).toLocaleString("tr-TR") : "—"}</td>
      <td><b class="mono">${tl(fy)}</b>${m2 && fy ? `<small class="mono">${Math.round(fy/m2).toLocaleString("tr-TR")} ₺/m²</small>` : ""}</td>
      <td>${d.tarih ? `<b>${esc(d.tarih.split(" ")[0])}</b>${d.tarih.split(" ")[1] ? `<small>${esc(d.tarih.split(" ")[1])}</small>` : ""}` : "—"}</td></tr>`; }).join("")}</tbody></table>`; }
function pzIhaleAc(k){ const I = PZ.bot?.row?.durum?.ihale; if(!I) return; const x = I.liste.find(y => pzIhKey(y) === k); if(!x) return; const d = (I.detay || {})[k] || {};
  const tl = v => v == null ? "—" : Math.round(v).toLocaleString("tr-TR") + " ₺", m2 = d.m2 || x.m2, fy = d.bedel ?? x.fiyat, im = pzIhImar(x, d);
  const sat = (a, v) => v ? `<div><small>${a}</small><b>${v}</b></div>` : "";
  document.getElementById("pzIhMod")?.remove();
  document.body.insertAdjacentHTML("beforeend", `<div id="pzIhMod" class="pzIhMod" onclick="if(event.target === this) this.remove()"><div class="pzIhKut">
    <button class="pzIhKapat" onclick="document.getElementById('pzIhMod').remove()">✕</button>
    <small class="pzIhUst">Hazine (Milli Emlak) satış ihalesi${d.no || x.no ? ` · taşınmaz no ${esc(d.no || x.no)}` : ""}</small>
    <h3>${esc(x.il)} / ${esc(x.ilce)} · ${esc(x.mah || "")}</h3>
    <div class="pzIhRoz"><span class="pzIhCins">${esc(x.cins || "")}</span>${im === null ? "" : `<em class="pzImar ${im ? "evet" : "hayir"}">${im ? "İmarlı" : "İmarsız"}</em>`}${d.imarOz ? `<em class="pzImar">${esc(d.imarOz)}</em>` : ""}</div>
    <div class="pzIhIz">${sat("Ada / parsel", d.ada || d.parsel ? esc(`${d.ada || "—"} / ${d.parsel || "—"}`) + (d.pafta ? ` <small>pafta ${esc(d.pafta)}</small>` : "") : "")}${sat("Yüzölçümü", m2 ? Math.round(m2).toLocaleString("tr-TR") + " m²" : "")}
      ${sat("Tahmini bedel", tl(fy))}${sat("m² fiyatı", m2 && fy ? Math.round(fy/m2).toLocaleString("tr-TR") + " ₺/m²" : "")}${sat("Geçici teminat", d.teminat ? tl(d.teminat) : "")}${sat("İhale tarihi", d.tarih ? esc(d.tarih) : "")}
      ${sat("Hazine hissesi", d.hisse && d.hisse !== "0" ? esc(d.hisse) + (d.satilacakM2 ? ` · satılacak ${Math.round(d.satilacakM2).toLocaleString("tr-TR")} m²` : "") : "")}${sat("Yasal dayanak", d.dayanak ? esc(d.dayanak) : "")}</div>
    ${d.ada || d.parsel ? "" : `<p class="pzIhNot">Bu ilanın ada/parsel ayrıntısı henüz okunmadı; bot her turda yenilerini çekiyor.</p>`}
    <div class="pzIhTus"><button class="btn" onclick="pzIhaleHarita('${esc(k)}')">🗺️ ${d.parsel ? "Parseli haritada gör (TKGM)" : "Köyü haritada aç (ada/parsel gelince parsel açılır)"}</button>
      <button class="btn ghost" onclick="window.open('https://www.turkiye.gov.tr/csb-tasinmaz-satis-ilanlari-ihaleye-cikanlar?ilan=Sorgulama', '_blank')">🌐 e-Devlet ilan sayfası</button>
      <button class="btn ghost" onclick="navigator.clipboard.writeText(${esc(JSON.stringify([x.il + " / " + x.ilce + " · " + (x.mah || ""), d.ada || d.parsel ? "Ada/parsel: " + (d.ada || "") + "/" + (d.parsel || "") : "", (d.no || x.no) ? "Taşınmaz no: " + (d.no || x.no) : "", fy ? "Bedel: " + tl(fy) : "", d.teminat ? "Teminat: " + tl(d.teminat) : "", d.tarih ? "İhale: " + d.tarih : ""].filter(Boolean).join("\n")))}).then(() => toast('Kopyalandı'))">📋 Bilgileri kopyala</button></div>
    <p class="pzIhNot">e-Devlet bu ilanlara tek tek kalıcı link vermiyor. Sayfada <b>İlan Filtrele</b>'den il ve ilçeyi seçince bu ilan listede çıkar; "Detay" ile şartname ve ihale yerini görürsün. Taşınmaz numarası: <b>${esc(d.no || x.no || "—")}</b></p></div></div>`); }
async function pzIhaleHarita(k){ const I = PZ.bot?.row?.durum?.ihale, x = I?.liste.find(y => pzIhKey(y) === k), d = (I?.detay || {})[k] || {}; if(!x) return;
  document.getElementById("pzIhMod")?.remove(); go("harita"); toast("TKGM'de aranıyor: " + x.il + " / " + x.ilce + " · " + (x.mah || "") + " " + (d.ada || "") + "/" + d.parsel);
  const mah = String(x.mah || "").replace(/\s+(köyü|mahallesi|mah\.?|mh\.?)$/i, "");
  const ok1 = await secenekSec("hil", x.il), ok2 = ok1 && await secenekSec("hilce", x.ilce), ok3 = ok2 && await secenekSec("hmah", mah);
  const a = document.getElementById("hada"), p = document.getElementById("hpar"); if(a) a.value = String(d.ada || "").replace(/\D/g, ""); if(p) p.value = String(d.parsel || "").replace(/\D/g, "");
  if(ok3 && p?.value) document.getElementById("sor")?.click(); else if(ok3 && !d.parsel) toast("Köy seçildi; ada/parsel henüz okunmadığı için parseli elle yazabilirsin"); else toast("İl / ilçe / köy listede tam eşleşmedi; eksik olanı elle seçip Sorgula'ya bas"); }
function pzIhaleYenile(){ const el = document.querySelector('details.pzBistS[data-tip="ihale"]'); if(!el || !PZ.bot?.row?.durum?.ihale) return; el.outerHTML = pzIhaleHtml(PZ.bot.row.durum.ihale); }
function pzIhaleBildir(I){ if(!I?.liste) return; const o = pzLS.oku("pzIhaleBildir", null), ilgi = I.iller || [];
  const ids = I.liste.filter(x => ilgi.includes(x.il)).map(x => x.no || `${x.il}|${x.ilce}|${x.mah}|${x.fiyat}`);
  if(o){ const yeni = I.liste.filter(x => ilgi.includes(x.il) && !o.includes(x.no || `${x.il}|${x.ilce}|${x.mah}|${x.fiyat}`)); if(yeni.length){ const m = `Yeni Hazine ihalesi: ${yeni.slice(0, 3).map(x => `${x.il}/${x.ilce} ${x.cins}`).join(", ")}${yeni.length > 3 ? ` (+${yeni.length - 3})` : ""}`;
      try{ toast("🏛️ " + m); }catch(e){} try{ if(window.Notification && Notification.permission === "granted") new Notification("Arsa Takip · İhale avcısı", { body:m }); }catch(e){} } }
  pzLS.yaz("pzIhaleBildir", ids); }
const v46Tm = t => { const m = String(t || "").match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? new Date(+m[3], +m[2] - 1, +m[1]).getTime() : NaN; };
async function v46IhaleOzet(){ const k = document.getElementById("v46Ih"); if(!k) return; let b = null; try{ b = await pzBotYukle(); }catch(e){} const I = b?.row?.durum?.ihale || PZ.bot?.row?.durum?.ihale, el = document.getElementById("v46Ih"); if(!el) return;
  if(!I?.liste){ el.innerHTML = `<div class="pcBos">İhale listesi henüz gelmedi (bot günde bir kez tarar).</div>`; return; }
  const key = x => x.no || `${x.il}|${x.ilce}|${x.mah}|${x.fiyat}`, Y = I.liste.filter(x => (I.iller || []).includes(x.il)).map(x => ({ x, d:(I.detay || {})[key(x)] || {} })).filter(o => v46Tm(o.d.tarih) >= Date.now() - 86400000).sort((a, b) => v46Tm(a.d.tarih) - v46Tm(b.d.tarih)).slice(0, 6);
  el.innerHTML = Y.length ? `<div class="v46IhL">${Y.map(o => `<button onclick="go('ihale')"><em class="v46IhT">${esc(o.d.tarih.split(" ")[0])}</em><b>${esc(o.x.il)} / ${esc(o.x.ilce)} · ${esc(o.x.mah || "")}</b><small>${esc(o.x.cins || "")} · ${o.d.m2 || o.x.m2 ? Math.round(o.d.m2 || o.x.m2).toLocaleString("tr-TR") + " m² · " : ""}${Math.round(o.d.bedel ?? o.x.fiyat).toLocaleString("tr-TR")} ₺</small></button>`).join("")}</div>`
    : `<div class="pcBos">Takip ettiğin illerde yaklaşan Hazine ihalesi yok · Türkiye geneli ${I.liste.length.toLocaleString("tr-TR")} ilan</div>`; }
ekranlar.ihale = async function(){ app.innerHTML = head("İhale Avcısı", "go('ana')") + `<div class="v46IhSay" id="v46IhSay"><div class="spin"></div></div>`; let b = null; try{ b = await pzBotYukle(); }catch(e){} const k = document.getElementById("v46IhSay"); if(!k) return;
  const I = b?.row?.durum?.ihale || PZ.bot?.row?.durum?.ihale; if(!I){ k.innerHTML = `<div class="pcBos">İhale listesi henüz gelmedi.</div>`; return; } try{ const o = pzLS.oku("pzSinAcik", {}); o.ihale = true; pzLS.yaz("pzSinAcik", o); }catch(e){} k.innerHTML = pzIhaleHtml(I); };
if(typeof PC_AD !== "undefined"){ PC_AD.ihale = "İhale Avcısı"; try{ PC_AILE.ihale = "ana"; }catch(e){} }
// telefon ana menusu: ARSA basligi + Ihale Avcisi seridi
{ const eski = anaMenu; anaMenu = async function(){ const r = await eski.apply(this, arguments);
    try{ if(pcAcik()) return r; const v = app.querySelector(".vitrin"); if(!v || v.querySelector(".ihSerit")) return r; v.querySelector(".kurSerit")?.remove();
      if(!v.querySelector(".v46MBas")) v.insertAdjacentHTML("afterbegin", `<div class="v46MBas">🏞️ ARSA</div>`);
      v.insertAdjacentHTML("beforeend", `<button class="serit koz ihSerit" onclick="go('ihale')"><div class="sDoku"></div><div class="sCizgi"></div><span class="sIkon">${svg("muhur")}</span><div class="sIcerik"><b>İhale Avcısı</b><small>Hazine satış ihaleleri</small></div><span class="sOk">${svg("chevron")}</span></button>`); }catch(e){} return r; };
  ekranlar.ana = anaMenu; }
// PC sol serit: Araziler'in altina Ihale tusu
function ihRay(){ try{ const ray = document.getElementById("pcRay"); if(!ray) return; if(!ray.querySelector('button[data-r="ihale"]')) ray.querySelector('button[data-r="araziler"]')?.insertAdjacentHTML("afterend", `<button class="arsa" data-r="ihale" title="Hazine satış ihaleleri" onclick="pcGit('ihale')">${svg("muhur")}<span>İhale</span></button>`);
    ray.querySelectorAll('button[data-r="ihale"]').forEach(b => b.classList.toggle("on", typeof PC_SIMDI !== "undefined" && PC_SIMDI?.r === "ihale")); }catch(e){} }
{ const eski = ekraniCiz; ekraniCiz = function(){ const r = eski.apply(this, arguments); setTimeout(ihRay, 0); return r; }; }
setTimeout(ihRay, 1500);
{ const st = document.createElement("style"); st.textContent = `.v46MBas{font-size:11px;letter-spacing:.16em;font-weight:800;color:#9A98A0;margin:14px 4px 6px}.vitrin > .v46MBas:first-child{margin-top:2px}
.pzBistS{margin:0 0 12px;padding:12px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.03);font-size:12.5px;color:#D9D7DC}
.pzBistS.bekle{border-color:rgba(224,85,85,.45);background:rgba(224,85,85,.06)}
.pzBistS.haz{border-color:rgba(230,180,60,.5);background:rgba(230,180,60,.06)}
.pzBistS.gir{border-color:rgba(70,190,120,.55);background:rgba(70,190,120,.07)}
.pzBistS.ihale{border-color:rgba(91,141,239,.45);background:rgba(91,141,239,.06)}
.pzIhaleF{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 6px}
.pzIhaleF select,.pzIhaleF input{background:rgba(0,0,0,.3);color:#D9D7DC;border:1px solid rgba(255,255,255,.15);border-radius:6px;padding:4px 6px;font-size:12px}
.pzIhaleF input{width:110px}
.pzBistSN a{color:#9DB8F5}
.pzIhT{width:100%;border-collapse:collapse}
.pzIhT th{font-size:11px;color:#8E8C93;font-weight:600;text-align:left;padding:6px 8px;border-bottom:1px solid rgba(255,255,255,.1);white-space:nowrap}
.pzIhT td{padding:8px;border-bottom:1px solid rgba(255,255,255,.06);vertical-align:top}
.pzIhT td small{display:block;color:#8E8C93;font-size:11px;margin-top:1px}
.pzIhT td b{color:#fff}
.pzIhS{cursor:pointer}
.pzIhS:hover{background:rgba(91,141,239,.12)}
.pzIhCins{font-weight:700;color:#E6E4EA;margin-right:6px}
.pzImar{font-style:normal;font-size:10.5px;font-weight:800;padding:1px 7px;border-radius:999px;background:rgba(255,255,255,.1);color:#ccc;white-space:nowrap;display:inline-block;margin:1px 4px 1px 0}
.pzImar.evet{background:rgba(70,190,120,.22);color:#6BE39C}
.pzImar.hayir{background:rgba(255,255,255,.08);color:#A9A7AE}
.pzIhBos{color:#8E8C93;padding:8px}
.pzIhaleF select,.pzIhaleF input{width:auto!important;flex:1 1 150px;max-width:260px;min-height:0}
.pzIhKut h3{text-transform:none!important;letter-spacing:0!important;color:#fff!important}
.pzIhMod{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px}
.pzIhKut{position:relative;width:min(560px,100%);max-height:90vh;overflow:auto;background:#15171C;border:1px solid rgba(91,141,239,.45);border-radius:16px;padding:18px 18px 14px;color:#D9D7DC;box-shadow:0 20px 60px rgba(0,0,0,.5)}
.pzIhKut h3{margin:4px 0 8px;font-size:18px;color:#fff}
.pzIhUst{color:#8E8C93}
.pzIhKapat{position:absolute;top:10px;right:10px;background:none;border:0;color:#aaa;font-size:18px;cursor:pointer}
.pzIhRoz{margin-bottom:10px}
.pzIhIz{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:10px}
.pzIhIz div{background:rgba(255,255,255,.04);border-radius:10px;padding:8px 10px}
.pzIhIz small{display:block;color:#8E8C93;font-size:11px}
.pzIhIz b{color:#fff;font-size:14px}
.pzIhTus{display:flex;flex-direction:column;gap:8px;margin:6px 0}
.pzIhNot{color:#9E9CA3;font-size:12px;line-height:1.5;margin:8px 0 0}
@media (max-width:700px){.pzIhT thead{display:none}}
@media (max-width:700px){.pzIhT tr{display:grid;grid-template-columns:1fr auto;gap:2px 10px;padding:8px 4px;border-bottom:1px solid rgba(255,255,255,.08)}}
@media (max-width:700px){.pzIhT td{border:0;padding:0}}
@media (max-width:700px){.pzIhT td:nth-child(2){text-align:right}}
@media (max-width:700px){.pzIhT td:nth-child(4){display:none}}
@media (max-width:700px){.pzIhT td:nth-child(5){text-align:right}}
@media (max-width:700px){.pzIhT td:nth-child(6){grid-column:1/-1;display:flex;gap:6px;align-items:baseline}}
@media (max-width:700px){.pzIhT td:nth-child(6):before{content:"ihale:";color:#8E8C93;font-size:11px}}
@media (max-width:700px){.pzIhIz{grid-template-columns:1fr 1fr}}
.pzSinRoz{font-style:normal;font-size:12px;font-weight:900;letter-spacing:.04em;padding:3px 9px;border-radius:999px;margin-left:6px;vertical-align:2px;color:#111}
.pzSinRoz.gir{background:#46BE78}
.pzSinRoz.haz{background:#F0B946}
.pzSinRoz.bekle{background:#E8565F;color:#fff}
.pzSinRoz.ihale{background:#7FA4F2}
.pzSinyaller details.pzBistS[data-tip]:not([open]){display:none}
.pzSinyaller details.pzBistS[data-tip] > summary{display:none}
.pzSinyaller details.pzBistS[data-tip][open]{animation:pzSinAc .18s ease-out}
details.pzBistS.pzSinParla{box-shadow:0 0 0 3px rgba(255,255,255,.55);transition:box-shadow .3s}
.pzIhaleT{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18);color:#D9D7DC;border-radius:8px;padding:3px 9px;font-size:11.5px;cursor:pointer;margin-left:8px}
.pzIhaleT.genis{display:block;width:100%;margin:8px 0 0;padding:8px}
.pzIhaleF input[type=search]{width:150px}
.pzIhaleN{display:block;color:#8E8C93;margin-top:6px}
.pzIhaleK{margin-top:8px;padding:8px 10px;border-radius:8px;background:rgba(0,0,0,.25)}
.pzIhaleK summary{cursor:pointer;font-weight:700;color:#D9D7DC}
.pzIhaleK p,.pzIhaleK li{color:#B9B7BE;line-height:1.5}
.pzIhaleK ul{margin:6px 0 0 18px;padding:0}
.pzIhaleK a{color:#9DB8F5}
@media (max-width:700px){.pzIhaleF select,.pzIhaleF input,.pzIhaleF input[type=search]{flex:1 1 45%;width:auto;min-width:0}}
.pzSinyaller .pzBistS{margin:0}
.pzBistSB{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:4px;cursor:pointer;list-style:none}
.pzBistSB::-webkit-details-marker{display:none}
details.pzBistS:not([open]) .pzBistSB{margin-bottom:0}
.pzBistSB b{font-size:14px;color:#fff}
.pzBistSB span{color:#8E8C93;font-size:12px}
.pzBistSA{color:#B9B7BE;margin-bottom:8px}
.pzBistSL{display:flex;flex-direction:column;gap:3px;margin-bottom:8px}
.pzBistSL > div{display:grid;grid-template-columns:18px 1fr auto;gap:6px;align-items:baseline}
.pzBistSL i{font-style:normal;font-weight:700}
.pzBistSL .ok i{color:#46BE78}
.pzBistSL .no i{color:#E05555}
.pzBistSL small{color:#8E8C93;text-align:right}
.pzBistSN{padding:7px 10px;border-radius:8px;background:rgba(0,0,0,.25);margin-bottom:8px}
.pzBistSF > b{display:block;margin:4px 0 2px;color:#fff}
.pzBistSF > small{display:block;color:#8E8C93;margin-bottom:4px}
.pzBistSF table{width:100%;border-collapse:collapse;font-size:12px;color:inherit}
.pzBistSF td:not(:last-child){white-space:nowrap}
.pzBistSF th{text-align:left;color:#8E8C93;font-weight:500;padding:3px 6px;border-bottom:1px solid rgba(255,255,255,.08)}
.pzBistSF td{padding:4px 6px;border-bottom:1px solid rgba(255,255,255,.05)}
.pzBistSF tr[onclick]{cursor:pointer}
.pzBistSF tr[onclick]:hover{background:rgba(255,255,255,.05)}
.pzBistSF .art{color:#46BE78}
.pzBistSF .az{color:#E05555}
.pzBistSZ{margin-top:6px;color:#77757C;font-size:11px}
@media (max-width:700px){.pzBistSF table:not(.frs){display:block;overflow-x:auto;-webkit-overflow-scrolling:touch}}
@media (max-width:700px){.pzBistSF table.frs thead{display:none}}
@media (max-width:700px){.pzBistSF table.frs tr{display:grid;grid-template-columns:auto auto 1fr 1fr;gap:2px 8px;padding:7px 2px;border-bottom:1px solid rgba(255,255,255,.07)}}
@media (max-width:700px){.pzBistSF table.frs td{border:0!important;padding:0!important;white-space:nowrap}}
@media (max-width:700px){.pzBistSF table.frs td:nth-child(5){display:none}}
@media (max-width:700px){.pzBistSF table.frs td:nth-child(6){grid-column:1/-1;white-space:normal}}
@media (max-width:700px){.pzBistSL > div{grid-template-columns:18px 1fr}}
@media (max-width:700px){.pzBistSL small{grid-column:2;text-align:left}}
.v46IhL{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:8px}
.v46IhL button{display:flex;flex-direction:column;align-items:flex-start;gap:3px;text-align:left;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);color:#E6E4EA;font:inherit;cursor:pointer}
.v46IhL button:hover{border-color:rgba(255,74,85,.45)}
.v46IhL small{color:#9A98A0;font-size:12px}
.v46IhT{font-style:normal;font-size:11.5px;color:#FF7A82;font-weight:700}
.v46IhL b{font-size:13.5px;line-height:1.35}
.v46IhSay{padding:4px 0}
.v46IhSay .pzBistS{margin:0}
`; document.head.appendChild(st); }
