// アプリのアイコンと、URLを貼ったときの画像（OGP）を、ゲームと同じ絵から作る。
// 使い方: node scripts/make_icons.cjs <node_modules>（Playwright と @fontsource/mochiy-pop-one, zen-maru-gothic が必要）
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), nm = process.argv[2];
const b64 = f => fs.readFileSync(f).toString('base64'), face = (n, p) => `@font-face{font-family:${n};src:url(data:font/woff2;base64,${b64(path.join(nm, '@fontsource', p))})}`;
const html = `<style>${face('Pop', 'mochiy-pop-one/files/mochiy-pop-one-japanese-400-normal.woff2')}${face('Maru', 'zen-maru-gothic/files/zen-maru-gothic-japanese-700-normal.woff2')}body{margin:0}</style><canvas></canvas><script>${fs.readFileSync(path.join(R, 'js/theory.js'))}\n${fs.readFileSync(path.join(R, 'js/pitch.js'))}\n${fs.readFileSync(path.join(R, 'js/sprites.js'))}
const c=document.querySelector('canvas'),g=c.getContext('2d'),T=Math.PI*2;
function bg(w,h,cut,z){g.fillStyle='#ff2e7e';g.fillRect(0,0,w,h);g.fillStyle='#12c8ff';g.beginPath();g.moveTo(w*cut[0],0);g.lineTo(w,0);g.lineTo(w,h);g.lineTo(w*cut[1],h);g.fill();
 g.fillStyle='#2b1248';for(let y=0,r=0;y<h+z;y+=z*.87,r++)for(let x=(r%2)*z/2;x<w+z;x+=z){const q=(y/h-.45)*z*.5;if(q>.5){g.globalAlpha=.9;g.beginPath();g.arc(x,y,q,0,T);g.fill()}}g.globalAlpha=1}
// 白いシール風のふち
function sticker(draw,w){const t=document.createElement('canvas');t.width=c.width;t.height=c.height;const k=t.getContext('2d');draw(k);const m=document.createElement('canvas');m.width=c.width;m.height=c.height;const q=m.getContext('2d');for(let i=0;i<48;i++)q.drawImage(t,Math.cos(i/48*T)*w,Math.sin(i/48*T)*w);q.globalCompositeOperation='source-in';q.fillStyle='#fff';q.fillRect(0,0,m.width,m.height);g.drawImage(m,0,0);g.drawImage(t,0,0)}
function icon(n){c.width=c.height=n;bg(n,n,[.72,.3],n/13);sticker(k=>SJ.hero(k,n*.475,n*.575,n*.255,{t:1,sing:true}),n*.03)}
async function og(){await Promise.all([document.fonts.load('90px Pop','ソルフェー塾'),document.fonts.load('36px Maru','吹奏楽')]);c.width=1200;c.height=630;bg(1200,630,[.66,.5],40);
 sticker(k=>{SJ.monster(k,0,660,505,74,{t:1,sing:true});SJ.monster(k,6,1092,505,66,{t:1,sing:true});SJ.hero(k,885,350,165,{t:1,sing:true})},13);
 g.textAlign='left';g.lineJoin='round';const t=(s,x,y,z,f,col,w,o)=>{g.font=z+'px '+f;g.lineWidth=w;g.strokeStyle=o;g.strokeText(s,x,y);g.fillStyle=col;g.fillText(s,x,y)};
 g.save();g.translate(50,235);g.rotate(-.05);t('ソルフェー塾',8,8,98,'Pop','#2b1248',26,'#2b1248');t('ソルフェー塾',0,0,98,'Pop','#ffe347',16,'#2b1248');g.restore();
 t('自分の楽器のドレミで歌う、',62,330,36,'Maru','#fff',12,'#2b1248');t('吹奏楽の音程ゲーム',62,384,36,'Maru','#fff',12,'#2b1248')}
</script>`;
(async () => { const b = await chromium.launch(), p = await b.newPage(); await p.setContent(html); const save = async (f) => fs.writeFileSync(path.join(R, 'assets', f), Buffer.from((await p.evaluate(() => c.toDataURL('image/png'))).split(',')[1], 'base64'));
  for (const n of [32, 180, 192, 512]) { await p.evaluate(n => icon(n), n); await save(`icon-${n}.png`); } await p.evaluate(() => og()); await save('og.png'); await b.close(); })();
