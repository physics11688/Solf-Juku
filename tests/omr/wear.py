# parts.mjs が作ったパート譜に、傾き・ぼけ・影・ノイズを加えて eval.cjs の形にする。使い方: python tests/omr/wear.py <parts.mjsの出力> <出力先> <枚数>
import json,os,sys,random,numpy as np;from PIL import Image,ImageFilter
src,out,n=sys.argv[1],sys.argv[2],int(sys.argv[3]);os.makedirs(out,exist_ok=True);random.seed(4);F=sorted(x for x in os.listdir(src) if x.endswith('.json'));N={'E262':1,'E260':-1,'E261':0}
k=0
for f in random.sample(F,len(F)):
    if k>=n:break
    d=json.load(open(src+'/'+f));st=d['staves']
    if not 2<=len(st)<=5:continue
    T=[];cur=None;first=None
    for s in st:
        for i in s['it']:
            if i[0]=='keySig':
                v=sum(N.get(q[0],0) for q in i[2])
                if first is None and not any(x['type']!='bar' for x in T):first=cur=v
                elif v!=cur:cur=v;T.append(dict(type='key',fifths=v))
            elif i[0]=='barLine':
                if T and T[-1]['type'] not in('bar','key'):T.append(dict(type='bar'))
            elif len(i)>6:
                q=dict(i[6]);t=q.pop('t')
                T.append(dict(type='rest',dur=4,dot=False,many=True) if t=='many' else dict(type=t,**q))
            elif i[0]=='multiRest':T.append(dict(type='rest',dur=4,dot=False,many=True))
            elif i[0]=='mRest':T.append(dict(type='rest',dur=4,dot=False,many=True))
    im=Image.open(src+'/'+f.replace('.json','.png')).convert('L');im=im.rotate(random.uniform(-1.2,1.2),fillcolor=255,resample=Image.BICUBIC).resize((1512,int(1512*im.height/im.width)),Image.BILINEAR).filter(ImageFilter.GaussianBlur(random.uniform(.3,1)))
    a=np.asarray(im).astype(float);h,w=a.shape;y,x=np.mgrid[:h,:w];a=40+a*.72;a*=1-.35*(x/w*random.random()+y/h*random.random());a+=np.random.normal(0,5,a.shape);a=a.clip(0,255).astype('u1');b=f[:-5];a.tofile(f'{out}/{b}.gray');json.dump(dict(w=w,h=h,clef=d['clef'],fifths=first or 0,kind='パート譜',truth=T,font=d['font']),open(f'{out}/{b}.json','w'));k+=1
print(k)
