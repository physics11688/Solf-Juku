// ハモり練習をスピーカーで使ったとき：和音がマイクに回り込んでも、黙っていれば点が入らず、歌えば正しいずれが出るか。
// 使い方: node tests/blend-bleed.cjs
const path=require('path'),R=path.join(__dirname,'..');for(const f of ['glyphs','theory','pitch'])require(path.join(R,'js',f+'.js'));globalThis.window={};require(path.join(R,'js/audio.js'));const SJ=globalThis.SJ,A=SJ.audio,sr=48000,N=4096,buf=new Float32Array(N);
const add=(m,g,t0,H)=>{const f=2*Math.PI*SJ.toHz(m,442)/sr;for(let i=0;i<N;i++){const t=i+t0;let v=0;for(let h=1;h<H.length;h++)v+=H[h]*Math.sin(f*h*t);buf[i]+=g*v}},V=[0,1,.6,.4,.25,.15,.1];
const run=(voice,off,level)=>{let n=0,hit=0,err=[];for(const kind of ['major','minor'])for(const part of [3,5])for(let pc=0;pc<12;pc+=1)for(const oct of voice?[-12,0,12]:[0]){const b=48+pc,T=SJ.TRIAD[kind],m=p=>b+T[p][0]+T[p][1]/100,o=8-part,J=new SJ.BlendJudge(),F=new SJ.ChordFilter([b,m(o)].flatMap(x=>A.PAD.slice(1).map((_,h)=>SJ.toHz(x,442)*(h+1))),sr,N);let q=null;const chord=t=>{add(b,.1*A.BASS*level,t,A.PAD);add(m(o),.1*level,t,A.PAD)};if(level)for(let k=0;k<10;k++){buf.fill(0);chord(k*3200);F.learn(buf)}
  for(let k=0;k<90&&!q?.done;k++){buf.fill(0);const t0=k*3200+7e4;chord(t0);if(voice)add(m(part)+oct+off/100,.1,t0,V);if(level)F.clean(buf);const r=SJ.detect(buf,sr,38,2100,.0025),c=r.conf>.82?SJ.centsFrom(m(part),SJ.toMidi(r.f,442)):null;q=J.push(1/15,c)}
  n++;if(q.done){hit++;if(voice)err.push(Math.abs(q.cents-off))}}return [hit,n,err.length?Math.max(...err):0]};
let bad=0;const s=run(false,0,1);console.log(`黙っているとき ${s[0]}/${s[1]}問で点が入る`);bad+=s[0];
for(const level of [0,.3,1])for(const off of [0,14]){const [h,n,e]=run(true,off,level);console.log(`歌うとき　回り込み${level*100}%　${off}セント高め：${h}/${n}問で点が入る　ずれの誤差は最大${e.toFixed(1)}セント`);if(h<n*.95||e>3)bad++}process.exitCode=bad?1:0;
