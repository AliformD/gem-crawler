"""Stand-in pictures for the Shard Furnace and the Great Monument, put together from other
painted buildings: python tools/late_village_art.py. Needs pillow, numpy and scipy."""
from PIL import Image, ImageFilter, ImageEnhance
import numpy as np, colorsys
from pathlib import Path
V=str(Path(__file__).resolve().parent.parent/'styles'/'village')+'/'
op=lambda f:Image.open(V+f+'.webp').convert('RGBA')
def violet(im):
    a=np.asarray(im.convert('RGBA')).astype(float)/255
    r,g,b=a[...,0],a[...,1],a[...,2]
    mx=a[...,:3].max(-1);mn=a[...,:3].min(-1);sat=(mx-mn)/np.maximum(mx,1e-6)
    m=np.clip((sat-.72)/.12,0,1)*np.clip((mx-.62)/.12,0,1)*(r>=b)
    # fire: keep brightness, turn to violet
    t=np.stack([.55*mx+.45*g*.9, .25*mx+.75*g*.55, np.ones_like(mx)*np.minimum(1,mx*1.05)],-1)
    a[...,:3]=a[...,:3]*(1-m[...,None])+t*m[...,None]
    return Image.fromarray((np.clip(a,0,1)*255).astype('uint8'),'RGBA')
s1,s2,c3=op('smithy-1'),op('smithy-2'),op('crystal_spring-3')
def crystals(im,boxes):
    im=im.copy()
    for box,pos,scale in boxes:
        p=c3.crop(box);p=p.resize((int(p.width*scale),int(p.height*scale)),Image.LANCZOS);im.alpha_composite(p,pos)
    return im
out={}
out['furnace-1']=violet(s1);out['furnace-2']=violet(s2);out['furnace-3']=violet(s2)
from scipy import ndimage as nd
def crystal(box):
    p=np.asarray(c3.crop(box)).copy().astype(float)
    r,g,b,a=[p[...,i] for i in range(4)]
    m=(b>r*1.12)&(b>g*1.35)&(a>120)
    m=nd.binary_closing(m,iterations=3);lab,n=nd.label(m)
    if n: sizes=nd.sum(m,lab,range(1,n+1));m=lab==1+int(np.argmax(sizes))
    m=nd.binary_fill_holes(nd.binary_dilation(m,iterations=2))
    p[...,3]=np.where(m,a,0);return Image.fromarray(p.astype('uint8'),'RGBA')
big=crystal((392,118,486,322));small=crystal((380,312,440,400))
def put(im,p,x,y,s=1,flip=False):
    if flip:p=p.transpose(0)
    p=p.resize((int(p.width*s),int(p.height*s)),Image.LANCZOS)
    q=Image.new('RGBA',im.size);q.paste(p,(int(x-p.width/2),int(y-p.height)));return Image.alpha_composite(im,q)
f3=put(Image.new('RGBA',s2.size),big.crop((0,0,94,172)),428,215,1.0);f3=put(f3,big.crop((0,0,94,172)),95,250,.8,True);f3.alpha_composite(violet(s2))
f3=put(f3,small,62,420,1.1,True);f3=put(f3,small,392,428,1.0)
out['furnace-3']=f3
st=op('stoneyard-3')
R=op('ruins-2')
lion=st.crop((346,290,496,432))
from PIL import ImageDraw
poly=[(8,580),(18,428),(255,348),(283,330),(270,285),(288,200),(305,100),(345,60),(430,14),(520,16),(600,58),(657,125),(692,215),(717,285),(762,345),(777,410),(772,470),(804,500),(801,650),(620,717),(350,814),(5,700)]
mk=Image.new('L',lion.size);S=8
m8=Image.new('L',(150*S,142*S));ImageDraw.Draw(m8).polygon([(x/6*S,y/6*S) for x,y in poly],fill=255);mk=m8.resize(lion.size,Image.LANCZOS)
L=lion.copy();L.putalpha(Image.fromarray(np.minimum(np.asarray(mk),np.asarray(lion)[...,3])))
def gold(im):
    a=np.asarray(im).astype(float)/255;l=a[...,:3]@[.3,.59,.11]
    ramp=np.array([[.10,.04,.02],[.45,.22,.05],[.85,.55,.12],[1,.82,.35],[1,.97,.75]]);x=np.clip(l*1.12,0,1)*4;i=np.minimum(x.astype(int),3);f=(x-i)[...,None]
    c=ramp[i]*(1-f)+ramp[i+1]*f
    H=im.height;y=np.arange(H)[:,None]/H;X=np.arange(im.width)[None]/im.width
    # only the lion is gold, not the block: above the line of the block's top
    line=np.interp(X,[0,.10,.2,.45,.62,.9,1],[.5,.55,.655,.705,.64,.56,.55]);t=np.clip((line-y)/.03,0,1)*np.clip((X-(.14))/.02,0,1)
    left=(X<.31)&(y<.44);t=np.where(left,0,t)
    a[...,:3]=a[...,:3]*(1-t[...,None])+c*t[...,None]
    return Image.fromarray((np.clip(a,0,1)*255).astype('uint8'),'RGBA')
big8=lambda p,s:p.resize((int(p.width*s),int(p.height*s)),Image.LANCZOS).filter(ImageFilter.UnsharpMask(2,70,2))
def base(im):
    q=Image.new('RGBA',(520,500));r=im.resize((520,459),Image.LANCZOS);q.alpha_composite(r,(0,41));return q
B=base(R)
def shadow(im,x,y,w,h):
    q=Image.new('RGBA',im.size);ImageDraw.Draw(q).ellipse((x-w/2,y-h/2,x+w/2,y+h/2),fill=(8,4,14,150));return Image.alpha_composite(im,q.filter(ImageFilter.GaussianBlur(9)))
def statue(L,s,x=285,y=412):
    im=shadow(B,x+8,y-40*s,150*s,75*s);return put(im,big8(L,s),x,y)
G=gold(L)
bigc=big.crop((0,0,94,172))
out['monument-1']=B
out['monument-2']=statue(L,1.15,285,395)
out['monument-3']=statue(L,1.9,285,440)
out['monument-4']=statue(G,1.9,285,440)
m5=B
m5=put(m5,big8(bigc,1.0),392,300);m5=put(m5,big8(bigc,.9),170,300,1,True)
m5=shadow(m5,293,360,330,150);m5=put(m5,big8(G,2.25),285,462);out['monument-5']=m5
for k,v in out.items():v.save(V+k+'.webp',quality=88,method=6)
