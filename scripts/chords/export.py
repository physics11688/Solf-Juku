# 学習したモデルを、1値1バイトに丸めて js/chordnet.js に書き出す
import torch,base64,sys,json,numpy as np
from train import C
s,_=torch.load(sys.argv[2]);out=[]
for k in s:
    a=s[k].numpy();m=float(np.abs(a).max())/127;out.append([k,list(a.shape),float('%.6g'%m),base64.b64encode(np.round(a/m).clip(-127,127).astype('int8').tobytes()).decode()])
open(sys.argv[1],'w').write("// 旋律に付ける和音を選ぶ小さなモデル（scripts/chords/ で学習）。人が和音を付けた旋律（民謡など約2万曲：IrishMAN、ポップス約780曲：POP909-CL、どちらもMIT）から学んだ値。\nglobalThis.SJ = globalThis.SJ || {};\nSJ.chordNet = "+json.dumps({'chords':C,'w':out},separators=(',',':'))+";\n")
