// Nokta Kuşatma kuralları. Sunucu ve tarayıcı ortak kullanır; ağ ve ekran kodu buraya girmez.
// ad, en, boy, hedef, leke, altın, süre, çapraz başlangıç, açıklama, matematik kuralı, işlem karesi sayısı
export const PAGES=[
['Isınma',8,9,3,0,0,0,0,'3 puana ilk ulaşan alır'],
['Geniş sayfa',10,11,5,0,0,0,0,'Daha çok yer, 5 puan'],
['Mürekkep lekesi',10,11,5,8,0,0,0,'Lekelere nokta konmaz'],
['Altın nokta',10,11,8,0,4,0,0,'Altını kuşatan 3 puan alır'],
['Acele et',10,12,6,0,0,10,0,'Her hamleye 10 saniye'],
['Çapraz ateş',10,12,8,0,0,0,1,'Ortada noktalar hazır'],
['Dar koridor',7,13,6,4,2,0,0,'Kaçacak yer az'],
['Lekeli altın',11,13,10,8,4,0,0,'Leke de var, altın da'],
['Yıldırım',10,12,8,0,2,6,1,'Her hamleye 6 saniye'],
['Büyük defter',13,15,15,10,4,0,0,'Uzun kuşatmalar'],
['Karmaşa',12,14,14,10,6,12,1,'Hepsi bir arada'],
['Son sayfa',14,16,20,8,6,0,1,'Defterin finali, 20 puan'],
['Hedef kartları',8,10,10,0,0,0,0,'Esirlerin toplamı kartı tutsun','kart'],
['İşlem avı',8,10,10,0,0,0,0,'×2, +5 ve −3 kareleri','islem',6],
['Tam kare',9,11,12,0,0,0,0,'Kartlar 4, 9, 16 ve 25','kare'],
['Hızlı hesap',9,11,12,0,0,15,0,'Hedef kartları, 15 saniye','kart'],
['Büyük işlem',10,13,18,4,0,0,0,'Her köşede bir işlem','islem',10]];
export const MATH=12; // bu sıradan sonrası matematik defteri; iki defter ayrı ayrı ilerler
export const OPS=['','+5','−3','×2'];
export const nextIn=(won,math)=>{const a=math?MATH:0,b=math?PAGES.length:MATH;for(let i=a;i<b;i++)if(won[i]===undefined)return i;return b-1};
export const unlocked=(won,lv)=>won[lv]!==undefined||lv===nextIn(won,lv>=MATH);
export const NIBS=[['Nokta',0],['Halka',0],['Yıldız',15],['Kalp',40],['Çiçek',80],['Şimşek',140]];
export const RANKS=[[0,'Acemi'],[15,'Çırak'],[40,'Kurnaz'],[80,'Avcı'],[140,'Kuşatmacı'],[240,'Defter ustası']];
/* ---------- kurallar ---------- */
export const N4=(g,i)=>{const x=i%g.w,o=[];if(x)o.push(i-1);if(x<g.w-1)o.push(i+1);if(i>=g.w)o.push(i-g.w);if(i<g.w*(g.h-1))o.push(i+g.w);return o};
export function contour(g,R){ // kuşatılan bölgenin dış çeperindeki noktalar, sırayla
  const inn=(x,y)=>x>=0&&y>=0&&x<g.w&&y<g.h&&R.has(y*g.w+x),D=[[0,-1],[1,0],[0,1],[-1,0]];
  const s=Math.min(...R);let x=s%g.w,y=s/g.w|0,d=0,out=[];const x0=x,y0=y;
  for(let k=0;k<4000;k++){
    const c=(y+D[d][1])*g.w+x+D[d][0];if(out[out.length-1]!==c)out.push(c);
    const a=D[(d+1)%4],fx=x+a[0],fy=y+a[1];
    if(!inn(fx,fy))d=(d+1)%4;
    else if(inn(fx+D[d][0],fy+D[d][1])){x=fx+D[d][0];y=fy+D[d][1];d=(d+3)%4}
    else{x=fx;y=fy}
    if(x===x0&&y===y0&&d===0)break;
  }
  if(out.length>1&&out[0]===out[out.length-1])out.pop();
  return out;
}
export function grab(g,p){
  const q=3-p,n=g.w*g.h,wall=i=>g.dot[i]===p&&g.cap[i]!==q,seen=new Uint8Array(n),res=[];
  const flood=s=>{const st=[s],c=[s];seen[s]=1;while(st.length)for(const j of N4(g,st.pop()))if(!seen[j]&&!wall(j)){seen[j]=1;st.push(j);c.push(j)}return c};
  for(let i=0;i<n;i++){const x=i%g.w,y=i/g.w|0;if((!x||!y||x===g.w-1||y===g.h-1)&&!seen[i]&&!wall(i))flood(i)}
  for(let i=0;i<n;i++)if(!seen[i]&&!wall(i)){
    const c=flood(i);
    if(c.some(j=>g.cap[j]!==p&&(g.dot[j]===q||g.gold[j]))){
      const fresh=c.filter(j=>g.cap[j]!==p&&(g.dot[j]===q||g.gold[j])),ops=g.op?c.filter(j=>g.op[j]&&g.cap[j]!==p).map(j=>g.op[j]):[];
      c.forEach(j=>g.cap[j]=p);res.push({p,cells:c,fresh,ops});
    }
  }
  return res;
}
export const put=(g,i,p)=>{g.dot[i]=p;return[...grab(g,p),...grab(g,3-p)]};
export const score=(g,p)=>{let s=0;for(let i=0;i<g.dot.length;i++)if(g.cap[i]===p)s+=(g.dot[i]===3-p?1:0)+(g.gold[i]?3:0);return s+(g.bonus?g.bonus[p]:0)};
export const free=(g,i)=>!g.dot[i]&&!g.cap[i]&&!g.blot[i]&&!g.gold[i]&&!(g.op&&g.op[i]);
export function threats(g,p){ // p'nin bir hamlede kaybedebileceği noktalar
  const s=new Set();
  for(let i=0;i<g.dot.length;i++)if(free(g,i)&&N4(g,i).length){
    const t={w:g.w,h:g.h,dot:g.dot.slice(),cap:g.cap.slice(),gold:g.gold};t.dot[i]=3-p;
    for(const r of grab(t,3-p))r.fresh.forEach(j=>g.dot[j]===p&&s.add(j));
  }
  return s;
}
// first: ilk hamleyi yapacak oyuncu; bare: leke ve altın dağıtmadan
export function build(lv,first=1,bare=false){
  const[,w,h,target,bl,go,time,cross,,math,nop=0]=PAGES[lv],n=w*h,z=()=>Array(n).fill(0);
  const g={lv,w,h,target,time,dot:z(),cap:z(),blot:z(),gold:z(),op:z(),num:z(),math,bonus:[0,0,0],used:[0,0,0],polys:[],turn:first===2?2:1,moves:0,best:[0,0,0]};
  if(cross){const x=(w>>1)-1,y=(h>>1)-1;g.dot[y*w+x]=g.dot[(y+1)*w+x+1]=1;g.dot[y*w+x+1]=g.dot[(y+1)*w+x]=2}
  const pair=(arr,c,v=1)=>{for(let k=0,t=0;k<c&&t<500;t++){const i=(1+Math.random()*(h-2)|0)*w+(1+Math.random()*(w-2)|0),j=n-1-i;
    if(i!==j&&free(g,i)&&free(g,j)&&![...N4(g,i),...N4(g,j)].some(a=>g.gold[a]||g.dot[a])&&!N4(g,i).includes(j)){arr[i]=arr[j]=v;k+=2}}};
  if(bare)return g;
  const mix=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a},range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
  if(math==='kart'||math==='kare'){g.seq=[1,2,3,4].flatMap(()=>mix(range(1,9)));g.at=[0,0,0,0];
    g.slots=math==='kare'?[[4],[9],[16],[25]]:[mix(range(4,8)),mix(range(9,13)),mix(range(14,19))]}
  for(let k=0;k<nop;k+=2)pair(g.op,2,[1,2,3][k/2%3]);pair(g.gold,go);pair(g.blot,bl);return g;
}


export const SAY=['Hadi bakalım','Eyvah!','Güzel hamle','Acele et','Bunu görmedin'];
export const ended=g=>Math.max(score(g,1),score(g,2))>=g.target||!g.dot.some((_,j)=>free(g,j));
export const cardOf=(g,k)=>g.slots[k][g.at[k]%g.slots[k].length];
// Kuşatmanın puanı: her esir 1, altın 3; toplam karta uyarsa +3; içerideki işlemler önce +5/−3, sonra ×2
function settle(g,r){
  const esir=r.fresh.filter(j=>g.dot[j]===3-r.p),base=esir.length+3*r.fresh.filter(j=>g.gold[j]).length;
  let pts=base;r.nums=g.seq?esir.map(j=>g.num[j]):[];r.sum=r.nums.reduce((a,b)=>a+b,0);
  if(g.slots){const k=g.slots.findIndex((_,k)=>cardOf(g,k)===r.sum);if(k>=0){pts+=3;r.card=r.sum;g.at[k]++}}
  for(const o of r.ops)pts+=o===1?5:o===2?-3:0;
  for(const o of r.ops)if(o===3)pts*=2;
  g.bonus[r.p]+=pts-base;r.pts=pts;
}
const list=a=>a.flatMap((v,i)=>v?[i]:[]);
export const matchOf=(g,id,first,old)=>({id,lv:g.lv,first,blot:list(g.blot),gold:list(g.gold),mv:[],old,quit:0,...(g.seq&&{seq:g.seq,slots:g.slots}),...(g.math==='islem'&&{op:g.op.flatMap((v,i)=>v?[[i,v]]:[])})});
// Hamleyi uygular ve kuşatmaları döndürür; -1 süre dolduğu için pas demektir. Geçersiz hamlede false döner.
export function step(g,i,t=-1e9){
  if(i!==-1&&!free(g,i))return false;
  const p=g.turn;let ev=[];
  if(i>=0){
    g.last=i;g.moves++;if(g.seq)g.num[i]=g.seq[g.used[p]++%g.seq.length];
    ev=put(g,i,p);
    for(const r of ev){settle(g,r);const S=new Set(r.cells);g.polys=g.polys.filter(o=>!S.has(o.cells[0]));g.polys.push({p:r.p,cells:r.cells,loop:contour(g,S),t});g.best[r.p]=Math.max(g.best[r.p],r.pts)}
  }
  g.turn=3-p;return ev;
}
export function replay(m){
  const g=build(m.lv,m.first,true),n=g.w*g.h;g.id=m.id;
  for(const i of m.blot)if(i<n)g.blot[i]=1;for(const i of m.gold)if(i<n)g.gold[i]=1;
  for(const[i,k]of m.op||[])if(i<n)g.op[i]=k;
  if(m.seq){g.seq=m.seq;g.slots=m.slots;g.at=m.slots.map(()=>0)}
  for(const i of m.mv)step(g,i);
  return g;
}
