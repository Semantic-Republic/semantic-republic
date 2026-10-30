import os
from PIL import Image, ImageDraw, ImageFont
F='/usr/share/fonts/truetype/sand-box/google/'
import glob, io, subprocess
OUT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(OUT); os.makedirs("mockups", exist_ok=True)
cinzel=glob.glob(F+'Cinzel/*.ttf')[0]; garam=glob.glob(F+'EB Garamond/*.ttf')[0]
# letterhead (US Letter width at 300 dpi = 2550)
W,H=2550,560
lh=Image.new('RGBA',(W,H),(255,255,255,255))
seal=Image.open('png/seal-sepia-1024.png').resize((380,380),Image.LANCZOS)
lh.alpha_composite(seal,(150,90))
d=ImageDraw.Draw(lh)
f1=ImageFont.truetype(cinzel,104); f1.set_variation_by_axes([600]) if hasattr(f1,'set_variation_by_axes') else None
d.text((600,170),'THE SEMANTIC REPUBLIC',font=f1,fill=(59,42,26))
f2=ImageFont.truetype(garam,46)
d.text((606,310),'Civis liber et sapiens  ·  Sui ipsius rector  ·  Civis ex veritate',font=f2,fill=(110,90,70))
d.line((150,520,W-150,520),fill=(184,145,47),width=4)
lh.convert('RGB').save('mockups/letterhead-header.png',dpi=(300,300))
# contact sheet
vars_=['fullcolor','sepia','black','white','gold','wax-red','stamp']
T=300; pad=30; lab=40
cols=len(vars_)+2
sheet=Image.new('RGBA',(cols*(T+pad)+pad, 2*(T+pad+lab)+pad+60),(255,255,255,255))
d=ImageDraw.Draw(sheet); fl=ImageFont.truetype(garam,26)
d.rectangle((0,T+pad+lab+pad//2+30,sheet.width,sheet.height),fill=(28,28,30,255))
png_bytes=subprocess.run(['convert','-density','30','vector/seal-black.pdf','-background','white','-flatten','png:-'],check=True,capture_output=True).stdout
vec=Image.open(io.BytesIO(png_bytes)).convert('L').resize((T,T),Image.LANCZOS)
vecA=Image.new('RGBA',(T,T),(0,0,0,255)); vecA.putalpha(Image.eval(vec,lambda v:255-v))
items=[(v,Image.open(f'png/seal-{v}-512.png').resize((T,T),Image.LANCZOS)) for v in vars_]+[('vector (pdf)',vecA),('mark',Image.open('mark/mark-detailed-512.png').resize((T,T),Image.LANCZOS))]
for row in range(2):
    y=pad+30+row*(T+pad+lab+30)
    for i,(n,im) in enumerate(items):
        x=pad+i*(T+pad)
        sheet.alpha_composite(im,(x,y))
        d.text((x,y+T+6),n,font=fl,fill=(40,40,40) if row==0 else (220,220,220))
d.text((pad,4),'Seal kit: light background (top), dark background (bottom)',font=fl,fill=(40,40,40))
sheet.convert('RGB').save('mockups/contact-sheet.png')
print(sheet.size)
