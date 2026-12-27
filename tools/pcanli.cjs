// PCANLI: patlama testindeki kurali (5 dk mumu +%3-6, hacim 4 saatlik ortancanin >=15 kati, 2 saatlik tepe kirilimi) canli arar, "patlama" dalina yazar. Yalniz piyasa verisi
const H=require("../hikaye-cekirdek.js"),fs=require("fs"),{execSync}=require("child_process"),J=H.J,C=(process.env.C||"").split(","),son=Date.now()+162*6e4,bekle=ms=>new Promise(r=>setTimeout(r,ms));
const sh=a=>{try{return execSync(a,{stdio:"pipe",timeout:25e3}).toString();}catch(e){console.log("sh",a.slice(0,40),String(e.stderr||e.message).slice(0,200));return null;}},med=a=>{const s=[...a].sort((x,y)=>x-y);return s[s.length>>1]||1;},sa=ms=>new Date(ms+108e5).toISOString().slice(11,19);
(async()=>{sh('git config user.name "tek-bot"; git config user.email "tek-bot@users.noreply.github.com"');sh("git checkout -q --orphan patlama");sh("git rm -rfq --cached .");let ilk=true,kur=0,kurT=0;const P={},O=new Map(),S=new Set(C.map(c=>c+"_USDT"));
while(Date.now()<son){const t0=Date.now();try{
if(Date.now()-kurT>6e4){kur=+(await J(`${H.B}/ticker/price?symbol=USDTTRY`)).price||kur;kurT=Date.now();}
const T=(await J(`${H.G}/tickers`)).filter(x=>S.has(x.currency_pair)),aday=[];
for(const x of T){const c=x.currency_pair.replace("_USDT",""),f=+x.last,L=P[c]=(P[c]||[]).filter(a=>t0-a[0]<66e4);L.push([t0,f]);const mn=Math.min(...L.map(a=>a[1]));if(f/mn>=1.022)aday.push([c,f/mn]);}
aday.sort((a,b)=>b[1]-a[1]);
for(const[c]of aday.slice(0,12)){const K=(await J(`${H.G}/candlesticks?currency_pair=${c}_USDT&interval=5m&limit=90`)).map(k=>({t:+k[0],o:+k[5],h:+k[3],l:+k[4],c:+k[2],v:+k[1]})).sort((a,b)=>a.t-b.t),n=K.length;
for(const i of[n-2,n-1]){const s=K[i],canli=i===n-1,m=med(K.slice(Math.max(0,i-48),i).map(x=>x.v)),y=(s.c/s.o-1)*100,hx=s.v/m,tepe=Math.max(...K.slice(i-24,i).map(x=>x.h));if(y>=2.5&&hx>=8&&s.c>tepe){const a=c+s.t,dip=(s.c/Math.min(...K.slice(Math.max(0,i-72),i+1).map(x=>x.l))-1)*100,tam=y>=3&&y<6&&hx>=8&&(hx>=15||dip<8),e=O.get(a);O.set(a,{c,t:s.t,ilk:e?.ilk||t0,y,hx,g:s.c*kur,tam,dip,canli,tepe:tepe*kur});}}}
for(const[k,v]of O)if(t0-v.ilk>54e5)O.delete(k);
const son1=c=>P[c]?.[P[c].length-1]?.[1]*kur;
const Y=[`PATLAMA ${sa(t0)} okunan ${T.length} aday ${aday.slice(0,6).map(a=>a[0]+" +%"+((a[1]-1)*100).toFixed(1)).join(", ")||"yok"}`,...[...O.values()].sort((a,b)=>b.ilk-a.ilk).slice(0,12).map(v=>`${v.tam?"★ TAM"+(v.dip<8?"+":""):"  yakin"} ${v.c} mum ${sa(v.t*1e3).slice(0,5)}${v.canli?" CANLI":" kapandi"} ilk ${sa(v.ilk)} | mum +%${v.y.toFixed(1)} hacim ${v.hx.toFixed(0)}x | mum fiyati ${v.g.toPrecision(5)} simdi ${(son1(v.c)||0).toPrecision(5)} TL | kirilan ${v.tepe.toPrecision(5)} | 6s dipten +%${v.dip.toFixed(1)}`)];
fs.writeFileSync("patlama.txt",Y.join("\n")+"\n");sh("git add -f patlama.txt");sh(`git commit -q ${ilk?"":"--amend "}--allow-empty -m patlama`);if(sh("git push -q -f origin HEAD:refs/heads/patlama")!==null)ilk=false;
}catch(e){console.log("hata",e.message);}await bekle(Math.max(1e3,2e4-(Date.now()-t0)));}})();
