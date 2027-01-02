const test=require('node:test'),assert=require('node:assert');
require('../js/theory.js');require('../js/pitch.js');const S=globalThis.SJ;
test('移調：代表的な楽器の記譜ドの実音',()=>{
 const want={'bb-trumpet':'B♭','bb-clarinet':'B♭','eb-clarinet':'E♭','alto-sax':'E♭','baritone-sax':'E♭','tenor-sax':'B♭','f-horn':'F','flute':'C','double-bass':'C'};
 for(const [id,n] of Object.entries(want))assert.equal(S.concertName(60-S.instrument(id).shift),n,id);
 assert.equal(60-S.instrument('alto-sax').shift,51);assert.equal(60-S.instrument('eb-clarinet').shift,63);
});
test('移調：半音数と音名の段数が食い違わない',()=>{for(const i of S.INSTRUMENTS){const d=28-i.steps,diff=(60-i.shift)-S.midiOf(d);assert.ok(Math.abs(diff)<=1,i.id)}});
test('綴りは全調・全音域でMIDIに戻る',()=>{for(let f=-7;f<=7;f++)for(let m=24;m<100;m++){const s=S.spell(m,f);assert.equal(S.midiOf(s.d,s.alter),m);assert.ok(Math.abs(s.alter)<=1)}});
test('主音',()=>{const names=['ド♭','ソ♭','レ♭','ラ♭','ミ♭','シ♭','ファ','ド','ソ','レ','ラ','ミ','シ','ファ♯','ド♯'];for(let f=-7;f<=7;f++)assert.equal(S.solfa(S.spell(S.tonicMidiNear(f,60),f)),names[f+7])});
test('楽譜の移調は鳴る高さを変えず、往復で元に戻る',()=>{
 const items=[];for(let d=24;d<40;d++){items.push({type:'note',d,acc:d%3?null:d%2?1:-1,dur:1});if(d%4===0)items.push({type:'bar'})}
 for(let f=-6;f<=6;f++)for(const i of S.INSTRUMENTS){const a={fifths:f,items},b=S.transposeScore(a,i.shift,i.steps);
  assert.ok(Math.abs(b.fifths)<=6);
  assert.deepEqual(S.timeline(b,i.shift).map(r=>r.concert),S.timeline(a,0).map(r=>r.concert),f+i.id);}
 const c=S.transposeScore({fifths:-2,items:[{type:'note',d:27,acc:null,dur:1}]},2,1);assert.equal(c.fifths,0);assert.deepEqual([c.items[0].d,c.items[0].acc],[28,null]);
});
test('臨時記号は小節線まで効く',()=>{const r=S.timeline({fifths:0,items:[{type:'note',d:31,acc:1,dur:1},{type:'note',d:31,acc:null,dur:1},{type:'bar'},{type:'note',d:31,acc:null,dur:1}]},0);assert.deepEqual(r.map(x=>x.written),[66,66,65])});
test('出題は範囲と跳躍を守る',()=>{for(const l of S.LESSONS)for(let k=0;k<200;k++){const q=S.makeQuestions(l,60,0,10);let p=0;q.forEach((n,i)=>{assert.ok(l.degs.includes(n.deg));if(i)assert.notEqual(n.deg,p);assert.ok(Math.abs(n.deg-p)<=l.leap);p=n.deg;assert.equal(S.midiOf(n.d,n.alter),n.midi)})}});
const tone=(f,sr,n,h,noise=0)=>Float32Array.from({length:n},(_,i)=>{let v=0;h.forEach((a,k)=>{if(f*(k+1)<sr/2)v+=a*Math.sin(2*Math.PI*f*(k+1)*i/sr+k*1.3)});return v*.2+noise*(Math.random()-.5)});
test('音程検出：声と楽器の音域で5セント以内',()=>{
 const voice=[1,.7,.5,.35,.2,.1],weakF0=[.12,1,.7,.4,.3],odd=[1,.05,.6,.05,.35];let worst=0;
 for(const sr of [44100,48000])for(const h of [voice,weakF0,odd,[1]])for(let m=36;m<=93;m+=.37){const f=S.toHz(m,442),r=S.detect(tone(f,sr,4096,h,.01),sr);
  const e=Math.abs((S.toMidi(r.f,442)-m)*100);assert.ok(r.conf>.8&&e<5,`sr${sr} m${m} err${e} conf${r.conf}`);worst=Math.max(worst,e)}
 console.log('  最大誤差',worst.toFixed(2),'セント')});
test('雑音と無音は音とみなさない',()=>{for(let k=0;k<40;k++)assert.ok(S.detect(Float32Array.from({length:4096},()=>Math.random()-.5),48000).conf<.7);assert.equal(S.detect(new Float32Array(4096),48000).f,0)});
test('オクターブ違い',()=>{assert.equal(Math.round(S.centsFrom(70,58.1)),10);assert.equal(Math.round(S.centsFrom(70,58.1,false)),-1190)});
const feed=(j,ms,c,t0=0)=>{let r;for(let t=t0;t<=t0+ms;t+=16){r=j.push(t,typeof c==='function'?c(t):c);if(r.done||r.wrong)return r}return r};
test('保持の判定',()=>{
 let r=feed(new S.HoldJudge(),900,8);assert.ok(r.done);assert.equal(S.gradeOf(r.cents).id,'hana');
 r=feed(new S.HoldJudge(),900,t=>20+30*Math.sin(t/28));assert.ok(r.done);assert.equal(S.gradeOf(r.cents).id,'double');
 const j=new S.HoldJudge();r=feed(j,2000,-195);assert.equal(r.wrong,-2);assert.equal(j.slips,1);assert.ok(feed(j,900,0,2100).done);
 assert.ok(!feed(new S.HoldJudge(),3000,t=>t%700<300?0:null).done);
});
test('通し演奏の採点',()=>{const rows=[{type:'note',concert:60,t0:0,t1:.5},{type:'note',concert:62,t0:.5,t1:1},{type:'note',concert:64,t0:1,t1:1.5}],frames=[];for(let t=0;t<1;t+=.02)frames.push({t,midi:t<.5?48.05:62.4});for(let t=1;t<1.5;t+=.02)frames.push({t,midi:null});
 assert.deepEqual(S.scorePerformance(rows,frames).map(r=>r.grade.id),['hana','maru','miss'])});

test('ドイツ音名を自分の楽器のドレミにする',()=>{const f=(id,n)=>S.solfa(S.germanFor(S.instrument(id)).find(x=>x.name===n));
 assert.deepEqual(['F♯','E♭','B♭','A♭','B'].map(n=>f('alto-sax',n)),['レ♯','ド','ソ','ファ','ソ♯']);assert.deepEqual(['F♯','E♭','B♭','A♭','B'].map(n=>f('bb-trumpet',n)),['ソ♯','ファ','ド','シ♭','ド♯']);assert.deepEqual(['F♯','E♭','B♭'].map(n=>f('f-horn',n)),['ド♯','シ♭','ファ']);assert.equal(f('trombone','F♯'),'ファ♯');
 for(const i of S.INSTRUMENTS){const l=S.germanFor(i);assert.ok(l.length>=10,i.id);for(const n of l){assert.equal(n.midi,S.midiOf(n.d,n.alter));assert.ok(Math.abs(n.alter)<=1)}}assert.equal(S.solfa(S.twin(S.germanFor(S.instrument('alto-sax')).find(x=>x.name==='F♯'))),'ミ♭')});

test('ライブと収録曲は、どの楽器でも移調譜で、実音は同じ',()=>{require('../js/livedata.js');require('../js/songs.js');const pc=m=>S.mod(m,12);
 for(const i of S.INSTRUMENTS){for(const v of S.LIVES){const f=S.transposeKey(v.fifths,i.shift),w=S.tonicMidiNear(f,i.base),c=S.tonicMidiNear(v.fifths,60);assert.ok(Math.abs(f)<=6);for(const [,q] of v.phrases)for(const [d] of q)assert.equal(pc(S.degreeNote(w,f,d).midi-i.shift),pc(S.degreeNote(c,v.fifths,d).midi),i.id+v.title)}
  for(const {id} of S.SONGS){const s=S.songScore(id,i,i.fifths);assert.equal(s.clef,i.clef);for(const n of S.timeline(s,i.shift))if(n.type==='note')assert.equal(n.written-n.concert,i.shift)}}});

test('ドイツ音名の正解は、譜面の枠に収まる高さでオクターブを並べる',()=>{require('../js/glyphs.js');require('../js/staff.js');for(const i of S.INSTRUMENTS)for(const n of [...S.germanFor(i),...Array.from({length:13},(_,k)=>({...S.spell(i.base-5+k,-1),midi:i.base-5+k,name:'移調'+k}))]){const o=S.octave(n,i.clef);assert.equal(Math.abs(o.midi-n.midi),12);assert.equal(S.midiOf(o.d,o.alter),o.midi);assert.equal(S.solfa(o),S.solfa(n));
 for(const q of [n,o]){const y=S.drawQuestion(q,i.clef,0,380,{H:185,s:12}).y;assert.ok(y>=48&&y<173,i.id+n.name+y)}
 assert.equal(S.drawQuestion(n,i.clef,0,380,{also:o}).inner.match(/class="target"/g).length,n.alter?4:2)}});
test('表記はアルファベット、読みはドイツ音名',()=>{const g=S.germanFor(S.instrument('concert')),f=n=>g.find(x=>x.name===n);for(const [n,r,pc] of [['B♭','ベー',10],['B','ハー',11],['F♯','フィス',6],['E♭','エス',3]]){assert.equal(f(n).read,r);assert.equal(S.mod(f(n).concert,12),pc)}for(const n of g)if(!/♯/.test(n.name))assert.equal(S.concertName(n.concert).replace('F♯','G♭').replace('C♯','D♭'),n.name);assert.equal(S.concertName(71),'B')});

test('どの実音にも読みがある',()=>{for(let m=48;m<72;m++)assert.ok(S.concertRead(S.concertName(m)),S.concertName(m));assert.equal(S.concertRead('B♭'),'ベー');assert.equal(S.concertRead('B'),'ハー')});

test('ライブの調は吹奏楽の♭系で、移調譜の調号が多くなりすぎない',()=>{for(const v of S.LIVES){assert.ok(v.fifths<=-1&&v.fifths>=-4,v.title);for(const [id,max] of [['bb-trumpet',2],['alto-sax',2],['f-horn',3]])assert.ok(Math.abs(S.transposeKey(v.fifths,S.instrument(id).shift))<=max,v.title+id)}});

require('../js/play.js');
test('今日の課題：達成でコイン、翌日は新しくなり連続日数が増える',()=>{const st={coins:0,own:[],look:{}},d='2027-01-31',n='2027-02-01',P=S.play;const ms=P.pickOf(d);assert.equal(ms.length,3);for(const [,,k,need] of ms)P.event(st,k,need,d);assert.equal(st.coins,40*3+60);for(const [,,k,need] of ms)P.event(st,k,need,d);assert.equal(st.coins,180,'同じ日に二度もらえない');assert.ok(P.missions(st,d).every(m=>m.done));assert.equal(P.streak(st,d),1);P.event(st,'run',1,n);assert.equal(P.streak(st,n),2);assert.ok(P.missions(st,n).every(m=>!m.done));assert.equal(P.streak(st,'2027-02-05'),0)});
test('着せ替え：コインが足りないと買えず、買った物は何度でも着られる',()=>{const P=S.play,st={coins:100,own:[],look:{}};assert.equal(P.wear(st,'extra','shade'),false);assert.equal(st.coins,100);assert.ok(P.wear(st,'hair','aqua'));assert.equal(st.coins,20);assert.ok(P.wear(st,'hair','pink'));assert.ok(P.wear(st,'hair','aqua'));assert.equal(st.coins,20);assert.equal(P.look(st).hair,'#12c8e6')});

test('伴奏の残し方：声が大きいほど残り、回り込みが無ければ多めに残す',()=>{const f=(leak,voice)=>{const D=new S.Duck();for(let t=0;t<3;t+=.02)D.partner(t,leak);let d=1;for(let t=3;t<7;t+=.02){d=D.own(t,Math.hypot(voice,leak*d));D.set(t,d)}return[d,D.floor]};const [lo]=f(.1,.05),[mid,fl]=f(.1,.1),[hi]=f(.1,.3),[no]=f(.001,.1);assert.ok(lo<mid&&mid<hi&&hi<=.6);assert.ok(fl<.1);assert.equal(no,.6)});

require('../js/chordnet.js');require('../js/harmony.js');require('../js/songs.js');
test('和音：きらきら星に合う和音がつき、楽器を変えても実音の関係は同じ',()=>{const f=id=>{const i=S.instrument(id);return S.harmonize(S.songScore('twinkle',i,i.fifths),i.shift)},h=f('bb-trumpet');assert.deepEqual(h.map(c=>({0:'I',5:'IV',7:'V'})[c.root]).join(' '),'I IV I IV I V I I IV I V I IV I V I IV I IV I V I');for(const id of ['alto-sax','tuba','f-horn'])assert.deepEqual(f(id).map(c=>c.root),h.map(c=>c.root));assert.equal(S.mod(h[0].bass,12),10,'実音B♭');for(const c of h){assert.ok(c.bass>=41&&c.bass<53);assert.ok(c.notes.every(n=>n>=53&&n<=78))}});
test('和声：平行5度・8度がなく、導音は上へ、第7音は下へ進み、始めと終わりは根音が低音',()=>{for(const inst of ['flute','bb-trumpet','alto-sax','tuba'])for(const {id} of S.SONGS){const i=S.instrument(inst),h=S.harmonize(S.songScore(id,i,i.fifths),i.shift),v=h.map(c=>[c.bass,...c.notes]),m=x=>S.mod(x,12);
 for(const k of [0,h.length-1])assert.equal(m(v[k][0]),h[k].pc);
 for(let k=1;k<h.length;k++){const a=h[k-1],b=h[k],x=v[k-1],y=v[k];if(b.same)continue;for(let p=0;p<4;p++){const d=y[p]-x[p],q=m(x[p]-a.pc);if(a.third===4&&m(b.pc-a.pc)===5&&q===4)assert.ok(d===1||b.seventh&&d===-1,id+'導音');if(a.seventh&&q===10)assert.ok(d<=0&&d>=-2,id+'第7音');
  for(let r=p+1;r<4;r++){const g=m(x[r]-x[p]);assert.ok(!(d&&g===m(y[r]-y[p])&&(g===0||g===7)),id+'平行')}}}}});
test('和音：短調・休符だけ・小節線なし・空の楽譜でも壊れない',()=>{const n=(d,dur=1)=>({type:'note',d,acc:null,dur,dot:false}),r={type:'rest',dur:4,dot:false},B={type:'bar'},sc=items=>({fifths:0,clef:'treble',items});const m=S.harmonize(sc([n(33),n(35),n(37),n(35),B,n(34),n(36),n(32),n(34),B,n(33,4),B]),0);assert.deepEqual([m.at(-1).root,m.at(-1).third],[9,3]);assert.equal(S.harmonize(sc([r,B]),0).length,0);assert.ok(S.harmonize(sc([r,B,n(28),n(30)]),0).length);const long=S.harmonize(sc(Array.from({length:37},(_,i)=>n(28+i%5,.5))),0);assert.equal(long.at(-1).b1,18.5);for(let i=1;i<long.length;i++)assert.equal(long[i].b0,long[i-1].b1)});

test('出題：同じ高さの音が続かない',()=>{for(const f of [-5,0,5])for(const l of S.LESSONS)for(let k=0;k<40;k++){const q=S.makeQuestions(l,S.tonicMidiNear(f,60),f,10);q.forEach((n,i)=>assert.ok(!i||n.midi!==q[i-1].midi,l.title))}});

test('移調クイズ：実音が変わらず、コツの段数とも合う',()=>{const B={treble:30,bass:18};
 for(const i of S.INSTRUMENTS)for(const s of S.SOURCES)for(let cf=-5;cf<=1;cf++){const f=S.transposeKey(cf,s.shift),t=S.tonicMidiNear(f,s.base),q=S.readAs({clef:s.clef,fifths:f,items:[-3,0,2,8].map(x=>({type:'note',d:S.degreeNote(t,f,x).d,acc:null,dur:1}))},s,i),tip=S.readTip(s,i),src=S.withAlters(q.from),to=S.withAlters(q.to);
  src.forEach((n,k)=>{const c=S.midiOf(n.d,n.alter)-s.shift;assert.equal(S.mod(c-q.concert[k],12),0);assert.equal(S.midiOf(to[k].d,to[k].alter)-i.shift,q.concert[k]);assert.equal(q.labels[k],S.solfa(to[k]));if(q.to.fifths===f+tip.keys)assert.equal(S.mod(n.d-B[s.clef]+B[i.clef]+tip.step-to[k].d,7),0,i.id+s.id+cf)})}
 const tp=S.instrument('bb-trumpet'),b=S.SOURCES[0];assert.deepEqual(S.readAs({clef:'bass',fifths:-2,items:[20,22,24].map(d=>({type:'note',d,acc:null,dur:1}))},b,tp).labels,['ド','ミ','ソ']);assert.deepEqual(S.readTip(b,tp),{step:3,keys:2});assert.deepEqual(S.readTip(b,S.instrument('alto-sax')),{step:0,keys:3});
});
test('高さ：チューバの最低音域（F♯1・G1）も聴きとる',()=>{for(const sr of [44100,48000])for(const m of [30,31,33]){const f=S.toHz(m,442),r=S.detect(tone(f,sr,4096,[.4,1,.9,.7,.5,.3]),sr);assert.ok(r.conf>.82&&Math.abs(1200*Math.log2(r.f/f))<8,sr+' '+m+' '+r.f)}});

test('B♭をドと読む楽器：名前だけが変わり、譜面の音は変わらない',()=>{const names=id=>{const i=S.instrument(id);S.readInB(!!i.doB);return [-2,0,2,3,5,7,9].map(k=>S.solfa(S.spell(60+k,-2)))};
 try{for(const id of ['trombone','euphonium','tuba'])assert.deepEqual(names(id),S.SOLFA,id);for(const id of ['bassoon','double-bass','flute'])assert.equal(names(id)[0],'シ♭',id);
  S.readInB(true);for(let m=40;m<64;m++)for(const f of [-5,-2,0,3]){const n=S.spell(m,f),x=S.solfa(n),l=S.SOLFA.findIndex(q=>x.startsWith(q)&&/^[♭♯♮𝄪𝄫]?$/u.test(x.slice(q.length)));assert.equal(S.mod(S.NAT[l]+({'♭':-1,'♯':1,'♮':1,'𝄪':2,'𝄫':-2}[x.slice(S.SOLFA[l].length)]||0),12),S.mod(m+2,12),x)}
  for(const [m,w] of [[59,'ド♮'],[58,'ド'],[52,'ファ♮'],[51,'ファ'],[54,'ソ♯'],[56,'シ♭'],[61,'レ♯']])assert.equal(S.solfa(S.spell(m,[54,61].includes(m)?1:-3)),w);const H=S.germanFor(S.instrument('trombone')).find(n=>n.name==='B');assert.equal(S.solfa(H),'ド♮');
  {const g=(n,k=S.askKey())=>(S.drawQuestion(n,'bass',k,343,{H:128,s:8}).inner.match(/<path|<use/g)||[]).length,b=S.spell(58,-1),h=S.spell(59,-1);assert.equal(S.askKey(),-2);assert.equal(g(h)-g(b),1,'♮だけが増える');S.readInB(false);assert.equal(S.askKey(),0);S.readInB(true)}
  assert.equal(S.letterOf(0),6);const tp=S.SOURCES.find(s=>s.id==='bb');assert.deepEqual(S.readAs({clef:'treble',fifths:0,items:[28,30,32].map(d=>({type:'note',d,acc:null,dur:1}))},tp,S.instrument('trombone')).labels,['ド','ミ','ソ'])}finally{S.readInB(false)}});

test('ビートの伴奏：答えの音とも、和音の中どうしでも、半音でぶつからない',()=>{require('../js/band.js');const G=S.band;for(let home=0;home<12;home++){let c=G.chordFor(home,home);for(let k=0;k<240;k++){const pc=k%12;c=G.chordFor(pc,home,c,G.ROADS[(k>>2)%4][k%4]);assert.ok(!c.notes.some(x=>G.rub(x,pc)));assert.ok(!G.rub(c.root,pc));assert.ok(!c.notes.some(x=>c.notes.some(y=>G.rub(x,y))))}}});
test('ビートの伴奏：問題の音は必ず和音に入り、鳴る音はすべてその和音の音',()=>{require('../js/band.js');const G=S.band;for(let pc=0;pc<12;pc++)for(let home=0;home<12;home++){let c=null;for(let k=0;k<8;k++){c=G.chordFor(pc,home,c,G.ROADS[k%4][k%4]);assert.ok(c.tones.includes(pc));assert.ok(c.notes.every(m=>c.tones.includes(m%12)));assert.ok([...c.notes,c.root].some(m=>m%12===pc));assert.equal(c.bass%12,c.root);
 for(const seats of [0,1,2,3,4,5])for(let n=0;n<16;n++)for(const [what,v,m,len] of G.part(n,seats,c,k,k)){assert.ok(v>0&&v<=1);if(['bass','keys','pad','pluck','lead'].includes(what)){assert.ok(len>0);assert.ok(what==='bass'?[0,7,12].includes(m-c.bass):c.tones.includes(m%12));assert.ok(m>=33&&m<=98,what+m)}else assert.ok(m===undefined||what==='tom')}}}
 const n=s=>Array.from({length:16},(_,i)=>G.part(i,s,G.chordFor(0,0)).length).reduce((a,b)=>a+b);for(let s=1;s<=5;s++)assert.ok(n(s)>n(s-1))});

test('通し演奏：0.2秒の歌い遅れは減点せず、違う音と無音は通さない',()=>{const rows=[60,62,64,65].map((c,i)=>({type:'note',concert:c,t0:i*.3,t1:i*.3+.3})),sing=(d,off=0)=>Array.from({length:90},(_,i)=>{const t=i/50,r=rows.find(x=>t-d>=x.t0&&t-d<x.t1);return {t,midi:r?r.concert+off:null}}),ids=(f,late)=>S.scorePerformance(rows,f,{late}).map(x=>x.grade.id);
 for(const d of [0,.1,.2])assert.deepEqual(ids(sing(d),S.LATE),['hana','hana','hana','hana'],'遅れ'+d);assert.notDeepEqual(ids(sing(.2),0),['hana','hana','hana','hana']);
 assert.deepEqual(ids(sing(0,1),S.LATE).filter(x=>x!=='miss'),[]);assert.deepEqual(ids(sing(0).map(f=>({...f,midi:null})),S.LATE),['miss','miss','miss','miss'])});

test('描画の間引き：120Hzは約60回、遅い端末だけ細かさを下げ、効かなければ戻す',()=>{const fs=require('fs'),vm=require('vm'),src=fs.readFileSync(__dirname+'/../js/sprites.js','utf8');
 const mk=()=>{const g={devicePixelRatio:3};g.globalThis=g;g.SJ={};vm.createContext(g);vm.runInContext(src,g);return g.SJ};
 const go=(S,ms,sec)=>{let n=0,t=0,c=0;const turn=S.pacer(()=>c++);while(t<sec*1000){if(turn(t))n++;t+=ms(S)}return[n/sec,c]};
 let S=mk(),r=go(S,()=>1000/120,10);assert.ok(r[0]>55&&r[0]<62);assert.equal(S.fine(),2);S=mk();r=go(S,()=>1000/60,10);assert.ok(r[0]>59);assert.equal(r[1],0);
 S=mk();go(S,S=>15*S.fine(),20);assert.ok(S.fine()<2&&15*S.fine()<=22.6);S=mk();r=go(S,()=>33,20);assert.equal(S.fine(),2);assert.equal(r[1],2)});

test('お手本：小節に分け、まねは手本と自分を交互に。音のない小節では歌わせない',()=>{require('../js/demo.js');const n=d=>({type:'note',d,acc:null,dur:2,dot:false}),B={type:'bar'},R={type:'rest',dur:4,dot:false},score={clef:'treble',fifths:0,items:[n(28),n(29),B,n(30),n(31),B,R,B,R,B,n(28)]};
 const {bars}=S.demo.measures(score,2);assert.deepEqual(bars.map(b=>[b.m,b.b0,b.b1]),[[0,0,4],[1,4,8],[2,8,12],[3,12,16],[4,16,18]]);assert.deepEqual(S.demo.turns(bars,true).map(t=>[t.b0,t.b1,t.mine]),[[0,8,false],[0,8,true],[8,16,false],[16,18,false],[16,18,true]]);assert.deepEqual(S.demo.turns(bars,false).map(t=>[t.b0,t.b1]),[[0,18]]);assert.deepEqual(S.demo.turns([],true),[])});

test('公開の版：index.html の番号と sw.js のキャッシュ名がそろい、読み込む部品はすべてオフライン用にも入る',()=>{const fs=require('fs'),rd=f=>fs.readFileSync(__dirname+'/../'+f,'utf8'),h=rd('index.html'),w=rd('sw.js'),v=w.match(/solfejuku-(\d+)/)[1],list=[...h.matchAll(/(?:src|href)="((?:js|css)\/[^"?]+)(?:\?v=(\d+))?"/g)];assert.ok(list.length>15);for(const [,f,n] of list){assert.equal(n,v,f);assert.ok(w.includes(`'${f}'`),f)}});

// ---------- 途中の転調・タイ・三連符・1小節の休み
const N=(d,dur=1,o={})=>({type:'note',d,acc:null,dur,...o}),B={type:'bar'},K=f=>({type:'key',fifths:f});
test('途中で転調しても、どの楽器へ移しても実音は同じ',()=>{const a={clef:'treble',fifths:1,items:[N(31),N(34,1,{acc:-1}),B,K(4),N(31),N(32,1,{acc:0}),N(32),B,K(-3),N(34),N(33,1,{tie:true}),B,N(33),N(33)]},w=S.timeline(a,0).map(r=>r.concert);
 assert.deepEqual(w.slice(0,5),[66,70,66,67,67]);for(const i of S.INSTRUMENTS){const b=S.transposeScore(a,i.shift,i.steps);assert.deepEqual(S.timeline(b,i.shift).map(r=>r.concert),w,i.id);assert.ok(b.items.every(n=>n.type!=='note'||Math.abs(n.acc??0)<=1));assert.deepEqual(b.items.filter(n=>n.type==='key').map(n=>n.fifths),[S.transposeKey(4,i.shift),S.transposeKey(-3,i.shift)])}});
test('タイは1つの長い音。小節をまたいでも臨時記号が続く',()=>{const s={clef:'treble',fifths:0,items:[N(31,1,{acc:1,tie:true}),B,N(31,2),N(31),{type:'rest',dur:4,full:3},N(30)]},r=S.timeline(s,0);assert.deepEqual(r.map(x=>[x.i,x.start,x.beats,x.concert]),[[0,0,3,66],[3,3,1,65],[4,4,3,undefined],[5,7,1,64]]);
 const d=S.drawScore(s,360);assert.equal((d.svg.match(/class="tie"/g)||[]).length,1);assert.equal(d.pos.length,6);assert.ok(!/NaN|undefined/.test(d.svg));assert.ok(S.harmonize(s,0).length)});
test('三連符は3つで1拍、上に3を書く',()=>{const s={clef:'treble',fifths:0,items:[N(31,.5,{tri:true}),N(32,.5,{tri:true}),N(33,.5,{tri:true}),N(34)]},r=S.timeline(s,0);assert.ok(Math.abs(r[3].start-1)<1e-9);assert.equal((S.drawScore(s,360).svg.match(/class="tri"/g)||[]).length,1)});
test('転調は、行の途中なら調号を書き、行の頭なら新しい調号だけ。元の楽譜は変えない',()=>{const s={clef:'bass',fifths:2,items:[N(20,4),B,K(0),N(20,4),B,K(-2),N(20,4),B]},c=JSON.stringify(s);for(const w of [150,360,700]){const d=S.drawScore(s,w);assert.ok(!/NaN|undefined/.test(d.svg),w);assert.equal(d.pos.filter(Boolean).length,8)}assert.equal(JSON.stringify(s),c)});
// 読み取りの後半：記号の列 → 楽譜データ
require('../js/omr.js');const q=(rhythm,pitch='.',lift='_',slur='_')=>({rhythm,pitch,lift,slur});
test('読み取った記号を楽譜にする：調号のぶんは書かず、タイ・三連符・休みを整理',()=>{const [a,b]=S.omr.compose([[q('clef_G2'),q('keySignature_1'),q('timeSignature/4'),q('note_4','F4','#'),q('note_4','G4'),q('note_4','F4','_'),q('barline'),q('note_2.','B4','_','slurStart'),q('barline'),q('note_4','B4','_','slurStop'),q('note_12','C5'),q('note_12','D5'),q('note_12','C5'),q('note_8G','A4'),q('note_4','A4'),q('chord'),q('note_4','F4','#'),q('barline'),q('rest_2m'),q('doublebarline'),q('keySignature_-2')],[q('clef_G2'),q('keySignature_-2'),q('note_4','B4','b'),q('note_4','A4','_'),q('repeatEnd')]]);
 assert.deepEqual([a.clef,a.fifths,b.fifths],['treble',1,-2]);const t=a.items.map(n=>n.type==='note'?[n.d,n.acc,n.dur,!!n.tri,!!n.tie].join():n.type==='rest'?'r'+n.full:n.type==='key'?'k'+n.fifths:'|');
 assert.deepEqual(t,['31,,1,false,false','32,,1,false,false','31,0,1,false,false','|','34,,2,false,true','|','34,,1,false,false','35,,0.5,true,false','36,,0.5,true,false','35,,0.5,true,false','33,,1,false,false','|','r3','|','k-2']);assert.deepEqual(b.items.map(n=>n.acc),[null,null,undefined]);assert.ok(!a.items.some(n=>n.odd))});
test('ハモり：純正律の比と、採点の中心',()=>{const r=(k,p)=>{const [n,c]=S.TRIAD[k][p];return 2**((n+c/100)/12)};for(const [k,p,x] of [['major',3,5/4],['minor',3,6/5],['major',5,3/2],['minor',5,3/2]])assert.ok(Math.abs(r(k,p)-x)<1e-9);
 const go=(c,sec=9,w=10)=>{const J=new S.BlendJudge(w);for(let t=0;t<sec;t+=1/60){const q=J.push(1/60,c(t));if(q.done)return q}return null};assert.equal(go(()=>3).grade.id,'hana');assert.equal(go(()=>14).grade.id,'double');assert.equal(go(()=>-40).grade.id,'maru');assert.equal(go(()=>18,9,20).grade.id,'hana');assert.equal(go(()=>30,9,20).grade.id,'double');assert.equal(go(()=>80),null);assert.equal(go(()=>null),null);assert.equal(go(t=>t<2?30:2).grade.id,'hana','探してから合わせる');assert.equal(go(t=>8*Math.sin(t*36)).grade.id,'hana','ビブラート')});
