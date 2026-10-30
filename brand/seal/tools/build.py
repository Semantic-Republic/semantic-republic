import numpy as np, os
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps
OUT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src=Image.open(f'{OUT}/source/seal-master-render.jpg').convert('RGB')
cx,cy,r=639.5756,356.0804,355.7688
R=r+1.0
# crop square on white canvas (circle touches top edge)
pad=20
canvas=Image.new('RGB',(src.width+2*pad,src.height+2*pad),(255,255,255)); canvas.paste(src,(pad,pad))
box=(cx-R+pad,cy-R+pad,cx+R+pad,cy+R+pad)
N=4096
crop=canvas.resize((N,N),Image.LANCZOS,box=box)
# anti-aliased disc mask (4x supersample distance)
yy,xx=np.mgrid[0:N,0:N].astype(np.float32)
c=(N-1)/2; rad=N/2*(r/R)
dist=np.hypot(xx-c,yy-c)
disc=np.clip(rad-dist+0.5,0,1)
rgb=np.asarray(crop).astype(np.float32)
L=0.299*rgb[...,0]+0.587*rgb[...,1]+0.114*rgb[...,2]
PAPER,INK=238.0,40.0
ink=np.clip((PAPER-L)/(PAPER-INK),0,1)**0.9*disc
os.makedirs(f'{OUT}/png',exist_ok=True)
SIZES=[4096,2048,1024,512,256]
def save_rgba(name,arr_rgb,alpha):
    a=(np.clip(alpha,0,1)*255).astype(np.uint8)
    im=Image.fromarray(np.dstack([np.clip(arr_rgb,0,255).astype(np.uint8),a]),'RGBA')
    for s in SIZES:
        (im if s==N else im.resize((s,s),Image.LANCZOS)).save(f'{OUT}/png/seal-{name}-{s}.png',optimize=True)
    return im
def solid(hexc):
    h=hexc.lstrip('#'); col=np.array([int(h[i:i+2],16) for i in (0,2,4)],np.float32)
    return np.broadcast_to(col,(N,N,3)).copy()
save_rgba('fullcolor',rgb,disc)
save_rgba('sepia',solid('#3B2A1A'),ink)
blk=save_rgba('black',solid('#000000'),ink)
save_rgba('white',solid('#FFFFFF'),ink)
save_rgba('gold',solid('#B8912F'),ink)
# wax red with emboss: shade from alpha gradient, light from top-left
a_s=np.asarray(Image.fromarray((ink*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))).astype(np.float32)/255
gy,gx=np.gradient(a_s)
shade=np.clip(1+(-gx-gy)*6.0,0.6,1.5)
red=solid('#7A1E1E')*shade[...,None]
save_rgba('wax-red',red,ink)
# one-color stamp: threshold + slight bold
th=(ink>0.42).astype(np.uint8)*255
st=Image.fromarray(th).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(1.2))
stamp=np.asarray(st).astype(np.float32)/255*disc
save_rgba('stamp',solid('#000000'),stamp)
Image.fromarray(255-th).save(f'{OUT}/trace-input.pbm')  # ink as black on white for potrace
print('ok')
