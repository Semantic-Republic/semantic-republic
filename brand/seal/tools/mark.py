import numpy as np, os
from PIL import Image, ImageDraw, ImageFilter
OUT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cx,cy,r=639.5756,356.0804,355.7688; R=r+1.0; pad=20; N=4096
box=(cx-R+pad,cy-R+pad,cx+R+pad,cy+R+pad)
sx=lambda x:(x+pad-box[0])/(box[2]-box[0])*N
sy=lambda y:(y+pad-box[1])/(box[3]-box[1])*N
sep=Image.open(f'{OUT}/png/seal-sepia-4096.png')
poly=[(431,289),(470,286),(530,284),(590,286),(630,289),(630,455),(619,500),(593,534),(530,563),(467,534),(441,500),(431,455)]
P=[(sx(x),sy(y)) for x,y in poly]
bx0,by0=int(min(p[0] for p in P)),int(min(p[1] for p in P)); bx1,by1=int(max(p[0] for p in P)),int(max(p[1] for p in P))
m=Image.new('L',(N,N),0); ImageDraw.Draw(m).polygon(P,fill=255); m=m.filter(ImageFilter.GaussianBlur(2))
sh=sep.crop((bx0,by0,bx1,by1)); a=np.asarray(sh.getchannel('A'),np.float32)*np.asarray(m.crop((bx0,by0,bx1,by1)),np.float32)/255
sh.putalpha(Image.fromarray(a.astype(np.uint8)))
M=1024; BR=(59,42,26,255); PARCH=(244,235,221,255)
h=int(M*0.60); w=int(sh.width*h/sh.height); ox,oy=(M-w)//2,(M-h)//2+8
Q=[((x-bx0)/(bx1-bx0)*w+ox,(y-by0)/(by1-by0)*h+oy) for x,y in P]
mk=Image.new('RGBA',(M,M),(0,0,0,0)); d=ImageDraw.Draw(mk)
d.ellipse((8,8,M-8,M-8),fill=PARCH,outline=BR,width=44)
mk.alpha_composite(sh.resize((w,h),Image.LANCZOS),(ox,oy))
d=ImageDraw.Draw(mk); d.line(Q+[Q[0]],fill=BR,width=22,joint='curve')
os.makedirs(f'{OUT}/mark',exist_ok=True)
for s in [1024,512,256,180,128,64]: mk.resize((s,s),Image.LANCZOS).save(f'{OUT}/mark/mark-detailed-{s}.png')
sm=Image.new('RGBA',(M,M),(0,0,0,0)); d=ImageDraw.Draw(sm)
d.ellipse((8,8,M-8,M-8),fill=BR); d.polygon(Q,fill=PARCH)
midx=(Q[0][0]+Q[5][0])/2; yq=oy+h*0.42
# quarterly: fill upper-left and lower-right quarters (clipped to the shield)
q=Image.new('L',(M,M),0); dq=ImageDraw.Draw(q)
dq.rectangle((0,0,midx,yq),fill=255); dq.rectangle((midx,yq,M,M),fill=255)
sh_m=Image.new('L',(M,M),0); ImageDraw.Draw(sh_m).polygon(Q,fill=255)
inner=sh_m.filter(ImageFilter.MinFilter(41))
qm=Image.fromarray((np.asarray(q,np.float32)*np.asarray(inner,np.float32)/255).astype(np.uint8))
sm.paste(Image.new('RGBA',(M,M),BR),(0,0),qm)
for s in [1024,512,256,180,64,48,32,16]: sm.resize((s,s),Image.LANCZOS).save(f'{OUT}/mark/mark-simple-{s}.png')
os.makedirs(f'{OUT}/web',exist_ok=True)
sm.resize((256,256),Image.LANCZOS).save(f'{OUT}/web/favicon.ico',sizes=[(16,16),(32,32),(48,48)])
at=Image.new('RGBA',(180,180),PARCH); at.alpha_composite(mk.resize((164,164),Image.LANCZOS),(8,8)); at.convert('RGB').save(f'{OUT}/web/apple-touch-icon.png')
print('ok')
