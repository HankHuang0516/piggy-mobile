from pathlib import Path
from PIL import Image, ImageDraw
import hashlib,json,shutil,sys
root=Path(__file__).resolve().parents[1];brand=root/'branding';orig=brand/'original';brand.mkdir(exist_ok=True)
source=Path(__file__).resolve().parents[1]/'branding/h-watermark-general-italic.png'
h=brand/'h-watermark-general-italic.png'
if not h.exists():shutil.copy2(source,h)
mark=Image.open(h).convert('RGBA')
files=[root/'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png',*sorted((root/'android/app/src/main/res').glob('mipmap-*/*.png'))]
records=[];previews=[]
for path in files:
 rel=path.relative_to(root);o=orig/rel;o.parent.mkdir(parents=True,exist_ok=True)
 if not o.exists():shutil.copy2(path,o)
 base=Image.open(o).convert('RGBA');n=base.width
 # Fixed general H, proportionate scaling only; original canvas/artwork unchanged.
 w=round(n*0.16);height=round(w*mark.height/mark.width);x=round(n*.49);y=round(n*.805)
 overlay=Image.new('RGBA',base.size);overlay.alpha_composite(mark.resize((w,height),Image.Resampling.LANCZOS),(x,y));out=Image.alpha_composite(base,overlay)
 outside=sum(1 for a,b,m in zip(base.getdata(),out.getdata(),overlay.getchannel('A').getdata()) if a!=b and m==0)
 adaptive='foreground' in path.name
 r=n*.5;cx=cy=n/2  # adaptive drawable maps this whole image into the 66dp safe zone
 clipping=sum(1 for yy in range(n) for xx in range(n) if overlay.getpixel((xx,yy))[3]>0 and (xx+.5-cx)**2+(yy+.5-cy)**2>r*r)
 dest=brand/'candidates-v2'/rel;dest.parent.mkdir(parents=True,exist_ok=True);out.convert('RGB').save(dest)
 records.append({'path':str(rel),'candidate':str(dest.relative_to(root)),'original_sha256':hashlib.sha256(o.read_bytes()).hexdigest(),'size':n,'h_box':[x,y,w,height],'outside_h_changed_pixels':outside,'conservative_mask_clipped_h_pixels':clipping,'adaptive':adaptive})
 if n in (1024,192):
  for size in (32,48,64,192):
   im=out.resize((size,size),Image.Resampling.LANCZOS);mask=Image.new('L',(size,size));d=ImageDraw.Draw(mask)
   if adaptive:
    d.ellipse((0,0,size-1,size-1),fill=255)
   elif 'round' in path.name:d.ellipse((0,0,size-1,size-1),fill=255)
   else:d.rounded_rectangle((0,0,size-1,size-1),radius=size*.22,fill=255)
   im.putalpha(mask);previews.append((f'{rel.name} {size}px'+(' adaptive SAFE' if adaptive else ''),im))
canvas=Image.new('RGB',(960,((len(previews)+3)//4)*250),'#dedede');draw=ImageDraw.Draw(canvas)
for idx,(label,im) in enumerate(previews):
 x=(idx%4)*240;y=(idx//4)*250;canvas.paste(im,(x+20,y+35),im);draw.text((x+10,y+10),label,fill='black')
canvas.save(brand/'candidate-v2-contact-sheet.png');(brand/'candidate-v2-audit.json').write_text(json.dumps(records,indent=2))
if '--apply' in sys.argv:
 assert all(r['outside_h_changed_pixels']==0 and r['conservative_mask_clipped_h_pixels']==0 for r in records)
 for r in records:shutil.copy2(root/r['candidate'],root/r['path'])
print('Generated',len(records),'files; applied:', '--apply' in sys.argv)
