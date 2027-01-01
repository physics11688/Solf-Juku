// 正解つきの楽譜画像を作る。アプリとは別の浄書ソフト（Verovio）を使い、写真らしい歪みも加える。
// 使い方: node tests/omr/make.mjs <verovioのあるnode_modules> <出力先> [乱数の種]
import fs from 'fs';import path from 'path';import {createRequire} from 'module';
const [mods,out]=process.argv.slice(2),req=createRequire(import.meta.url);
const {default:create}=await import(path.join(mods,'verovio/dist/verovio-module.mjs'));const {VerovioToolkit}=await import(path.join(mods,'verovio/dist/verovio.mjs'));
const {chromium}=req('playwright');const tk=new VerovioToolkit(await create());fs.mkdirSync(out,{recursive:true});
let seed=+(process.argv[4]||7);const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2**32},pick=a=>a[Math.floor(rnd()*a.length)];
const RH=[[4,4,4,4],[2,4,4],[4,8,8,4,8,8],['4.',8,4,4],[8,8,8,8,2],[2,2],[1],['2.',4],[4,4,2],[8,8,4,'r4',4],['r2',4,4],[4,'r4',2],[16,16,16,16,4,4,4],['r8',8,4,2],[8,8,8,8,8,8,8,8]];
const KEYS={'-3':'bBEA','-2':'bBE','-1':'bB',0:'',1:'xF',2:'xFC',3:'xFCG'},L='CDEFGAB';
const beats=x=>{const s=String(x).replace('r',''),b=4/parseInt(s);return s.endsWith('.')?b*1.5:b};
function make(clef,fifths,nbars,chroma){
 const order=[3,0,4,1,5,2,6],ks=Array(7).fill(0);for(let i=0;i<Math.abs(fifths);i++)fifths>0?ks[order[i]]=1:ks[order[6-i]]=-1;
 const lo=clef==='treble'?28:16,hi=clef==='treble'?41:28;let d=clef==='treble'?33:22;const truth=[];let data='';
 for(let b=0;b<nbars;b++){const st=new Map();let beam=false,pos=0;const r=pick(RH);
  r.forEach((x,i)=>{const rest=String(x)[0]==='r',v=String(x).replace('r',''),n=parseInt(v),code=({1:'1',2:'2',4:'4',8:'8',16:'6'})[n]+(v.endsWith('.')?'.':'');const bt=beats(x);
   const beamable=q=>q!==undefined&&!String(q).startsWith('r')&&parseInt(q)>=8;
   if(beam&&(pos%1===0||!beamable(x))){data+='}';beam=false}
   if(!beam&&beamable(x)&&pos%1===0&&beamable(r[i+1])){data+='{';beam=true}
   if(rest){data+=code+'-';truth.push({type:'rest',dur:bt,dot:false})}
   else{d=Math.max(lo,Math.min(hi,d+pick([-3,-2,-1,-1,1,1,2,3,4])));const l=d%7,o=Math.floor(d/7);let acc=null;const cur=st.has(d)?st.get(d):ks[l];
    if(rnd()<chroma){const a=pick([-1,0,1].filter(q=>q!==cur));acc=a;st.set(d,a)}
    data+=(o>=4?"'".repeat(o-3):','.repeat(4-o))+code+(acc===null?'':({'-1':'b',0:'n',1:'x'})[acc])+L[l];truth.push({type:'note',d,acc,dur:v.endsWith('.')?4/n:bt,dot:v.endsWith('.')})}
   pos+=bt});
  if(beam)data+='}';data+=b===nbars-1?'//':'/';truth.push({type:'bar'})}
 return {pae:`@clef:${clef==='treble'?'G-2':'F-4'}\n@keysig:${KEYS[fifths]}\n@timesig:4/4\n@data:${data}`,truth,clef,fifths};
}
const browser=await chromium.launch(),page=await browser.newPage();
const KINDS=[{id:'scan'},{id:'photo',rot:1.5,shade:.35,blur:.7,noise:14,curve:5},{id:'hard',rot:-4,shade:.55,blur:1.3,noise:24,curve:12,persp:.06}];
let k=0;for(const font of ['Leipzig','Bravura','Petaluma'])for(const [clef,f] of [['treble',0],['bass',-2],['treble',2],['treble',-3],['bass',1]]){
 const s=make(clef,f,+(process.env.BARS||8),.1);tk.setOptions({font,pageWidth:1700,pageHeight:3000,adjustPageHeight:true,scale:60,footer:'none',header:'none',breaks:'auto'});tk.loadData(s.pae,{inputFrom:'pae'});
 tk.setOptions({inputFrom:'pae'});tk.loadData(s.pae);const svg=tk.renderToSVG(1);
 for(const q of KINDS){const r=await page.evaluate(async({svg,q})=>{const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);await img.decode();const W=1500,m=70,H=Math.round((W-2*m)*img.height/img.width+2*m),c=new OffscreenCanvas(W,H),x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);x.drawImage(img,m,m,W-2*m,H-2*m);const a=x.getImageData(0,0,W,H).data;
   const g=new Uint8Array(W*H),t=(q.rot||0)*Math.PI/180;for(let Y=0;Y<H;Y++)for(let X=0;X<W;X++){let u=X-W/2,v=Y-H/2;const p=1+(q.persp||0)*(v/H);u*=p;let sx=u*Math.cos(t)+v*Math.sin(t)+W/2,sy=-u*Math.sin(t)+v*Math.cos(t)+H/2;sy+=(q.curve||0)*Math.sin(sx/W*Math.PI*1.4);const B=q.blur||0;let s=0,n=0;for(const dy of B?[-B,0,B]:[0])for(const dx of B?[-B,0,B]:[0]){const ix=Math.round(sx+dx),iy=Math.round(sy+dy);s+=ix<0||iy<0||ix>=W||iy>=H?255:a[(iy*W+ix)*4];n++}
    let val=s/n;if(q.shade){val=(25+val*.82)*(1-q.shade*(X/W*.7+Y/H*.3))}if(q.noise)val+=(Math.random()+Math.random()-1)*q.noise;g[Y*W+X]=Math.max(0,Math.min(255,val))}
   const o=x.createImageData(W,H);for(let i=0;i<g.length;i++){o.data[i*4]=o.data[i*4+1]=o.data[i*4+2]=g[i];o.data[i*4+3]=255}x.putImageData(o,0,0);const bl=await c.convertToBlob({type:'image/png'});const b64=await new Promise(z=>{const f=new FileReader;f.onload=()=>z(f.result.split(',')[1]);f.readAsDataURL(bl)});let bin='';for(let i=0;i<g.length;i+=8192)bin+=String.fromCharCode(...g.subarray(i,i+8192));return {W,H,raw:btoa(bin),b64}},{svg,q});
  const name=String(k).padStart(2,'0')+'-'+font+'-'+clef+f+'-'+q.id;fs.writeFileSync(path.join(out,name+'.gray'),Buffer.from(r.raw,'base64'));fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(r.b64,'base64'));fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({w:r.W,h:r.H,clef,fifths:f,kind:q.id,truth:s.truth}))}
 k++}
await browser.close();console.log(k*KINDS.length+'枚');
