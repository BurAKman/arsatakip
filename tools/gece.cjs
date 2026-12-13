// GECE (13 Ara 2026): coinlerin gece penceresinde (TR 21:30 -> 09:00) tarihsel en yuksek / en dusuk hareket dagilimi. C="BARD,XPL", GUN=90.
const L=(process.env.C||"BARD,XPL").split(","),B="https://data-api.binance.vision/api/v3",N=+(process.env.GUN||90);
const J=async u=>{for(let i=0;i<3;i++){try{const r=await fetch(u);if(r.ok)return r.json()}catch(e){}await new Promise(r=>setTimeout(r,400))}return null};
const q=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(p*(s.length-1))]};
(async()=>{for(const c of L){let rows=[],t=Date.now()-(N+1)*864e5;while(t<Date.now()){const k=await J(`${B}/klines?symbol=${c}USDT&interval=30m&startTime=${t}&limit=1000`);if(!k||!k.length)break;rows.push(...k);t=+k.at(-1)[0]+18e5;if(k.length<1000)break}
 const m=rows.map(x=>({t:+x[0],o:+x[1],h:+x[2],l:+x[3],c:+x[4]}));const U=[],D=[],C=[];
 for(let i=0;i<m.length;i++){const d=new Date(m[i].t);if(!(d.getUTCHours()===18&&d.getUTCMinutes()===30))continue;const w=m.slice(i,i+23);if(w.length<23)continue;const o=w[0].o;U.push(Math.max(...w.map(x=>x.h))/o-1);D.push(Math.min(...w.map(x=>x.l))/o-1);C.push(w.at(-1).c/o-1)}
 const p=x=>(x*100).toFixed(1)+"%";console.log(`${c} · ${U.length} gece · en yuksek: medyan ${p(q(U,.5))} %75 ${p(q(U,.75))} %90 ${p(q(U,.9))} max ${p(Math.max(...U))} · en dusuk: medyan ${p(q(D,.5))} %25 ${p(q(D,.25))} %10 ${p(q(D,.1))} · 09:00 kapanis medyan ${p(q(C,.5))}`);
 for(const th of [.03,.05,.08,.10,.15])console.log(`   +${th*100}% gorme orani ${p(U.filter(x=>x>=th).length/U.length)} · -${th*100}% gorme ${p(D.filter(x=>x<=-th).length/D.length)}`)}})();
