// 吹奏楽のパート譜に似せた楽譜を自動で作る（評価用）。浄書は Verovio、音符の並びは乱数。
// 使い方: node tests/omr/parts.mjs <verovioのあるnode_modules> <出力先> <枚数> [乱数の種] [記号の形のJSON]
// 出力: 1枚ごとに PNG（白地に黒）と、段ごとの正解 JSON（五線の座標、記号の位置、読み取りの正解）
import fs from 'fs';import path from 'path';import {createRequire} from 'module';
const [mods,out,count,seed0,glyphs]=process.argv.slice(2),req=createRequire(import.meta.url);
const {default:create}=await import(path.resolve(mods,'verovio/dist/verovio-module.mjs'));const {VerovioToolkit}=await import(path.resolve(mods,'verovio/dist/verovio.mjs'));
const {chromium}=req('playwright');fs.mkdirSync(out,{recursive:true});
const shapes=glyphs?JSON.parse(fs.readFileSync(glyphs)):null; // ほかの書体の記号の形（書体名 → 符号 → 輪郭）
let seed=+(seed0||1)*7919+13;const rnd=()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/2**32},pick=a=>a[Math.floor(rnd()*a.length)],p=x=>rnd()<x;
const L='cdefgab',ORDER=[3,0,4,1,5,2,6];
// 1拍・2拍のかたまりを組み合わせて小節を作る。r=休符、.=付点
const ONE=[['4'],['4'],['4'],['8','8'],['8','8'],['8','8'],['8','r8'],['r8','8'],['r4'],['r4'],['16','16','16','16'],['8','16','16'],['16','16','8'],['8.','16'],['16','8','16'],['r16','16','8'],['r8','16','16'],['8','r16','16'],['r8.','16']],
 TWO=[['2'],['2'],['4.','8'],['4.','8'],['8','4.'],['8','4','8'],['r2'],['8','8','8','8'],['r8','8','8','8'],['r8','4.'],['4.','r8'],['r4.','8'],['8','8','r8','8'],['r8','8','r8','8'],['8','8','4'],['r8','4','8']],
 THREE=[['2.'],['4','2'],['2','4']],SIX8=[['4.'],['8','8','8'],['4','8'],['8','4'],['r4','8'],['8','r8','8'],['8','r4'],['r4.'],['8.','16','8']];
const B={'1':4,'2':2,'4':1,'8':.5,'16':.25},beats=v=>{const q=v.replace('r','');return B[q.replace('.','')]*(q.endsWith('.')?1.5:1)};
function bar(m){if(m==='6/8'){return p(.08)?['2.']:[...pick(SIX8),...pick(SIX8)]}const n=+m[0];if(n===4&&p(.07))return['1'];if(n===3&&p(.25))return pick(THREE);const o=[];let k=n;while(k>0){if(k>=2&&p(.55)){o.push(...pick(TWO));k-=2}else{o.push(...pick(ONE));k--}}return o}
const esc=s=>s.replace(/&/g,'&amp;');
function piece(){
 const clef=p(.68)?'treble':'bass',base=clef==='treble'?30:18,meter=pick(['4/4','4/4','4/4','4/4','C','2/2','3/4','2/4','6/8']),mm=meter==='C'?'4/4':meter==='2/2'?'4/4':meter,len=mm==='6/8'?3:+mm[0];
 let key=pick([0,1,1,2,2,3,4,5,-1,-1,-2,-2,-3,-4,-5,6,-6]),id=0;const N=new Map();let d=base+Math.floor(rnd()*8),body='',ctrl='';const nb=18+Math.floor(rnd()*22);
 const sig0=key===0?'0':Math.abs(key)+(key>0?'s':'f'),busy=rnd(),arts=pick([['acc'],['stacc'],['acc','stacc'],['ten','acc'],['marc','acc','stacc','ten']]),reh=rnd()<.8,wide=pick([1,1,2,3]);const late=[],when=new Map();let letter=0,open=null,tieFrom=null,lastPitch=null,ending=0;
 const alters=k=>{const a=Array(7).fill(0);for(let i=0;i<Math.abs(k);i++)k>0?a[ORDER[i]]=1:a[ORDER[6-i]]=-1;return a};
 const sig=k=>k===0?'0':Math.abs(k)+(k>0?'s':'f');
 const dir=(at,text,pl,st)=>{ctrl+=`<dir startid="#${at}" place="${pl}"><rend fontstyle="${st||'italic'}">${esc(text)}</rend></dir>`};
 for(let b=0;b<nb;b++){late[b]='';
  let pre='';if(b&&p(.09)){const nk=pick([0,1,2,3,4,5,-1,-2,-3,-4,-5].filter(x=>x!==key));key=nk;pre=`<scoreDef><staffGrp><staffDef n="1" lines="5" keysig="${sig(nk)}"/></staffGrp></scoreDef>`}
  const ks=alters(key),cur=new Map();let lay='',ct='',beam=false;const dbl=pre||p(.06);const left=p(.05)?' left="rptstart"':'',right=p(.05)?' right="rptend"':dbl&&b<nb-1?'':'';
  const many=!tieFrom&&p(.09),whole=!tieFrom&&!many&&p(.06);
  if(many||whole){const q='r'+(++id);if(many){lay=`<multiRest xml:id="${q}" num="${pick([2,2,3,4,4,5,6,7,8,8,12,15,16])}"/>`;N.set(q,{t:'many'})}else{lay=`<mRest xml:id="${q}"/>`;N.set(q,{t:'rest',dur:4,dot:false,bar:true})}
   ctrl='';if(reh&&p(.3))ctrl+=`<reh tstamp="0" place="above"><rend rend="box" fontweight="bold">${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[letter++%26]}</rend></reh>`;
   if(open){if(open!==lastN)late[when.get(open)]+=`<slur startid="#${open}" endid="#${lastN}"/>`;open=null}
   body+=pre+`<measure n="${b+1}"${left}${right}><staff n="1"><layer n="1">${lay}</layer></staff>${ctrl}@@${b}@@</measure>`;continue}
  const r=bar(mm);let pos=0;ctrl='';const ids=[];
  r.forEach((v,i)=>{const rest=v[0]==='r',q=v.replace('r',''),n=parseInt(q),dot=q.endsWith('.'),bt=beats(v),nid='n'+(++id),grp=mm==='6/8'?1.5:1;
   const can=x=>x!==undefined&&x[0]!=='r'&&parseInt(x)>=8;
   if(beam&&(pos%grp===0&&!(grp===1&&pos%2===1&&can(v)&&bt===.5&&wide>1)||!can(v))){lay+='</beam>';beam=false}
   if(!beam&&can(v)&&can(r[i+1])&&(pos+bt)%grp!==0&&p(.94)){lay+='<beam>';beam=true}
   if(rest){lay+=`<rest xml:id="${nid}" dur="${n}"${dot?' dots="1"':''}/>`;N.set(nid,{t:'rest',dur:B[n],dot});tieFrom=null}
   else{let same=tieFrom!==null||p(.18);if(!same||lastPitch===null)d=Math.max(base-(clef==='treble'?4:3),Math.min(base+12,d+pick([-3,-2,-1,-1,1,1,2,3,wide*2,-wide*2])));
    const l=d%7;let acc=null,vis='';const now=cur.has(d)?cur.get(d):tieFrom!==null?lastAlt:ks[l];let alt=now;if(tieFrom===null&&p(.08)){alt=pick([-1,0,1].filter(x=>x!==now));acc=alt;cur.set(d,alt)}
    if(acc===null&&tieFrom===null&&now!==ks[l])cur.set(d,now);
    const A=acc===null?'':` accid="${({'-1':'f',0:'n',1:'s'})[acc]}"`,ar=p(.1+busy*.35)?` artic="${pick(arts)}"`:'';
    const t={t:'note',d,acc,dur:B[n],dot,tie:false};
    lay+=`<note xml:id="${nid}" pname="${L[l]}" oct="${Math.floor(d/7)}" dur="${n}"${dot?' dots="1"':''}${A}${ar}/>`;N.set(nid,t);ids.push(nid);when.set(nid,b);
    if(tieFrom!==null){late[when.get(tieFrom)]+=`<tie startid="#${tieFrom}" endid="#${nid}"/>`;N.get(tieFrom).tie=true;t.tied=true;tieFrom=null}
    if(p(.13)&&!(i===r.length-1&&(b===nb-1))&&(r[i+1]===undefined?true:r[i+1][0]!=='r'))tieFrom=nid;
    lastPitch=d;lastAlt=alt;
    if(open&&open!==nid&&p(.35)){late[when.get(open)]+=`<slur startid="#${open}" endid="#${nid}"/>`;open=null}else if(!open&&p(.22))open=nid;lastN=nid}
   pos+=bt});
  if(beam)lay+='</beam>';if(p(.2)&&ids.length)ctrl+=`<dynam startid="#${pick(ids)}" place="below">${pick(['f','ff','mf','mp','p','pp','fp','sfz'])}</dynam>`;
  if(p(.1)&&ids.length>1)ctrl+=`<hairpin form="${pick(['cres','dim'])}" startid="#${ids[0]}" endid="#${ids.at(-1)}" place="below"/>`;
  if(reh&&p(.16))ctrl+=`<reh tstamp="0" place="above"><rend rend="box" fontweight="bold">${p(.7)?'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[letter++%26]:b+1}</rend></reh>`;
  if(p(.06)&&ids.length)dir(pick(ids),pick(['solo','dim.','rit.','cresc.','a tempo','div.','tutti','simile','Mute','Open','to Coda','D.S. al Coda','poco a poco','marcato']),pick(['above','below']));
  if(p(.05)&&ids.length)ctrl+=`<fermata startid="#${pick(ids)}" place="above"/>`;if(p(.04)&&ids.length)ctrl+=`<trill startid="#${pick(ids)}" place="above"/>`;
  if(p(.05)&&ids.length)ctrl+=`<harm startid="#${ids[0]}" place="above">${pick(['C','Am7','F','G7','B♭','Dm'])}</harm>`;
  if(b===0)ctrl+=`<tempo tstamp="1" place="above" midi.bpm="120"><rend fontweight="bold">${p(.5)?pick(['Allegro','Moderato','Maestoso','Swing','March tempo'])+' ':''}</rend><rend glyph.auth="smufl" fontfam="smufl">&#xECA5;</rend> = ${60+Math.floor(rnd()*130)}</tempo>`;
  const m=pre+`<measure n="${b+1}"${left}${right}><staff n="1"><layer n="1">${lay}</layer></staff>${ctrl}@@${b}@@</measure>`;
  body+=!ending&&p(.05)&&b<nb-3?`<ending n="${ending=1}">${m}</ending>`:ending===1?(ending=0,m):m;
 }
 body=body.replace(/@@(\d+)@@/g,(_,b)=>late[b]);body=body.replace(/<measure (?![\s\S]*<measure )/,'<measure right="end" ').replace(/(<measure right="end"[^>]*?) right="\w+"/,'$1');
 const ms=meter==='C'?'meter.sym="common"':`meter.count="${meter[0]}" meter.unit="${meter[2]}"`;
 return {clef,N,mei:`<?xml version="1.0" encoding="UTF-8"?><mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.0"><meiHead><fileDesc><titleStmt><title>x</title></titleStmt><pubStmt/></fileDesc></meiHead><music><body><mdiv><score><scoreDef keysig="${sig0}" ${ms}><staffGrp><staffDef n="1" lines="5" clef.shape="${clef==='treble'?'G':'F'}" clef.line="${clef==='treble'?2:4}"/></staffGrp></scoreDef><section>${body}</section></score></mdiv></body></music></mei>`};
}
let lastAlt=0,lastN='';
const browser=await chromium.launch(),page=await browser.newPage(),tk=new VerovioToolkit(await create());let staves=0;
for(let k=0;k<+count;k++){
 const s=piece();
 const look=pick(['Leipzig','Leipzig','Bravura','Bravura',...(shapes?['finalemaestro','finalemaestro','finalemaestro','leland','leland','sebastian','gootville','petaluma','finalebroadway','finaleash']:[])]),font=shapes?.[look]?pick(['Leipzig','Bravura']):look;
 tk.setOptions({inputFrom:'mei',font,pageWidth:Math.round(1500+rnd()*1100),pageHeight:3200,adjustPageHeight:true,scale:100,footer:'none',header:'none',breaks:'auto',spacingLinear:.2+rnd()*.14,spacingNonLinear:.5+rnd()*.12,spacingSystem:6+Math.floor(rnd()*6),multiRestStyle:pick(['auto','default','block']),multiRestThickness:1.2+rnd()*1.8,stemWidth:.1+rnd()*.14,staffLineWidth:.1+rnd()*.08,barLineWidth:.16+rnd()*.2,slurMidpointThickness:.3+rnd()*.5,tieMidpointThickness:.25+rnd()*.4,svgViewBox:true,mnumInterval:pick([0,0,1,5])});
 if(!tk.loadData(s.mei)){console.log('読めない',k);continue}
 for(let pg=1;pg<=Math.min(2,tk.getPageCount());pg++){const svg=tk.renderToSVG(pg).replace(/(<path id="(E[0-9A-F]{3})-[^"]*" transform="scale\(1,-1\)" d=")[^"]*/g,(a,b,c)=>shapes?.[look]?.[c]?b+shapes[look][c]:a);
  const r=await page.evaluate(async svg=>{document.body.style.margin='0';document.body.innerHTML=svg;const S=document.querySelector('svg');const vb=S.querySelector('svg.definition-scale')?.viewBox.baseVal;const sys=[...document.querySelectorAll('g.system')];S.style.width='1000px';S.style.height='auto';let box=S.getBoundingClientRect();
   const lines=g=>[...g.querySelectorAll(':scope > path')].slice(0,5).map(q=>q.getBoundingClientRect());let g0=document.querySelector('g.staff'),l=lines(g0),sp=(l[4].top-l[0].top)/4;const scale=16/sp;S.style.width=1000*scale+'px';box=S.getBoundingClientRect();
   const c=q=>{const b=q.getBoundingClientRect();return[+(b.x+b.width/2).toFixed(1),+(b.y+b.height/2).toFixed(1),+b.width.toFixed(1),+b.height.toFixed(1)]},uses=q=>[...q.querySelectorAll('use')],code=u=>(u.getAttribute('href')||u.getAttribute('xlink:href')||'').replace('#','').slice(0,4);
   const res=sys.map(y=>{const st=[...y.querySelectorAll('g.staff')];if(!st.length)return null;const a=lines(st[0]),z=lines(st.at(-1));const o={x0:a[0].left,x1:z[0].right,y:(a[0].top+a[0].bottom)/2,y4:(a[4].top+a[4].bottom)/2,it:[]};
    for(const m of y.querySelectorAll('g.note,g.rest,g.mRest,g.multiRest,g.keySig,g.clef,g.meterSig,g.barLine')){const k=m.classList[0];
     if(k==='note'){const h=m.querySelector('g.notehead');o.it.push([k,m.id,...c(h)])}
     else if(k==='rest'||k==='mRest'){const u=m.querySelector('use');if(u)o.it.push([k,m.id,...c(u)])}
     else if(k==='multiRest')o.it.push([k,m.id,...c(m)]);
     else if(k==='keySig')o.it.push([k,'',uses(m).map(u=>[code(u),...c(u)])]);
     else if(k==='barLine'){if(m.querySelector('path,rect,polygon'))o.it.push([k,m.getAttribute('class'),...c(m)])}
     else o.it.push([k,'',...c(m)])}
    return o}).filter(Boolean);return{w:Math.ceil(box.width),h:Math.ceil(box.height),res}},svg);
  await page.setViewportSize({width:Math.min(4000,r.w),height:Math.min(6000,r.h)});const name=`${String(seed0).padStart(3,'0')}-${String(k).padStart(4,'0')}-${pg}`;await page.screenshot({path:path.join(out,name+'.png')});
  for(const y of r.res)for(const q of y.it)if(s.N.has(q[1]))q.push(s.N.get(q[1]));staves+=r.res.length;fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({w:r.w,h:r.h,clef:s.clef,font:look,staves:r.res}))}
}
await browser.close();console.log(staves+'段');
