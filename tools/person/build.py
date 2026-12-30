# Builds models/ for the site. Needs numpy and Pillow. Run: MH_ASSETS=<package>/assets python3 tools/person/build.py models
# Builds person.bin + textures from CC0 MakeHuman data. Usage: python3 build.py OUTDIR [outfit] [hair] [shoes]
import sys,re
from mh import *
from PIL import Image
out=sys.argv[1]; outfit=sys.argv[2] if len(sys.argv)>2 else 'male_elegantsuit01'; hair=sys.argv[3] if len(sys.argv)>3 else 'short04'; shoes=sys.argv[4] if len(sys.argv)>4 else 'shoes01'
os.makedirs(out,exist_ok=True)
meta,b=pack('base.pack'); V=b['positions'].reshape(-1,3).astype('f8').copy()
tm,t=pack('targets.pack')
def target(name,w=1.0):
    o,n,s=tm['targets'][name]
    if n==0: return
    i=t['idx'][o:o+n].astype(int)
    d=np.stack([(t[a+'lo'][o:o+n].astype('u2')|(t[a+'hi'][o:o+n].astype('u2')<<8)) for a in 'xyz'],1)
    d=np.cumsum(d.astype('i8'),0).astype('u2').view('i2').astype('i4')  # stored as running differences
    if DELTA: i=np.cumsum(i)
    if i.max()>=len(V): raise SystemExit('idx decode')
    V[i]+=d*s*w
o,n,s=tm['targets']['macrodetails/african-male-young']; i=t['idx'][o:o+n]
DELTA=not (np.diff(i.astype(int))>0).all()
r=[(t['x'+'lo'][o:o+n].astype('u2')|(t['x'+'hi'][o:o+n].astype('u2')<<8))][0]
ZIG=(r>32768).mean()<0.05
print('delta',DELTA,'zigzag',ZIG,'n',n,'first idx',i[:8],'raw',r[:8])
for k,w in [('macrodetails/african-male-young',1),('macrodetails/universal-male-young-averagemuscle-averageweight',1),('macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions',.5)]+[(f'eyes/{q}-eye-height2-decr',.75) for q in 'lr']:
    if k in tm['targets']: target(k,w); print('applied',k)
    else: print('missing',k,[x for x in tm['targets'] if x.startswith('macrodetails/'+k.split('/')[1][:9])][:5])
J={k:V[v].mean(0) for k,v in meta['joints'].items()}
bones=meta['bones']; names=[x['name'] for x in bones]; par={x['name']:x['parent'] for x in bones}
keep=['root','spine03','spine01','neck01','head']
for S in 'LR':
    keep+=[f'{x}.{S}' for x in ['clavicle','upperarm01','lowerarm01','lowerarm02','wrist','upperleg01','lowerleg01','foot']]
    keep+=[f'finger{f}-{j}.{S}' for f in range(1,6) for j in (1,2,3)]
keep=[k for k in names if k in keep]
order=[];
def depth(k): return 0 if not par[k] else 1+depth(par[k])
keep.sort(key=depth)
def up(k):
    while k and k not in keep: k=par[k]
    return k or 'root'
bmap=np.array([keep.index(up(n)) for n in names]); 
print(len(keep),'bones')
# dense weights of base verts
W=np.zeros((len(V),len(keep)),'f4')
for v in range(len(V)):
    a,z=b['wOff'][v],b['wOff'][v+1]
    np.add.at(W[v],bmap[b['wBone'][a:z]],b['wVal'][a:z])
W/=np.maximum(W.sum(1,keepdims=True),1e-6)
groups=[]
def addgroup(name,P,w,sizes,fv,fu,uv,keepface=None):
    tris=[];o=0
    fv=fv.astype(int);fu=fu.astype(int)
    for k,s in enumerate(int(z) for z in sizes):
        f=fv[o:o+s];u=fu[o:o+s];o+=s
        if keepface is not None and not keepface(f): continue
        if s==4 and f[3]==f[0]: s=3
        for j in range(1,s-1): tris.append(((f[0],u[0]),(f[j],u[j]),(f[j+1],u[j+1])))
    N=np.zeros_like(P); T=np.array([[c[0] for c in x] for x in tris])
    fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
    for j in range(3): np.add.at(N,T[:,j],fn)
    N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
    ids={};pos=[];nor=[];uvs=[];sk=[];ix=[]
    for x in tris:
        for c in x:
            if c not in ids: ids[c]=len(ids);pos.append(P[c[0]]);nor.append(N[c[0]]);uvs.append(uv[c[1]]);sk.append(w[c[0]])
            ix.append(ids[c])
    groups.append((name,np.array(pos),np.array(nor),np.array(uvs),np.array(sk),np.array(ix)))
    print(name,len(tris),'tris',len(pos),'verts')
delete=set()
def proxy(f,name):
    m,a=pack(f); R=a['refs'].reshape(-1,3).astype(int);Q=a['weights'].reshape(-1,3)
    sc=np.array([abs(V[x[0]][k]-V[x[1]][k])/x[2] for k,x in enumerate(m['scale'])]) if m.get('scale') else np.ones(3)
    P=(V[R]*Q[...,None]).sum(1)+a['offsets'].reshape(-1,3)*sc
    w=(W[R]*np.clip(Q,0,None)[...,None]).sum(1); w/=np.maximum(w.sum(1,keepdims=True),1e-6)
    delete.update(a['deleteVerts'].astype(int).tolist())
    addgroup(name,P,w,a['faceSizes'],a['faceVerts'],a['faceUVs'],a['uvs'].reshape(-1,2))
proxy(f'proxies/outfit_{outfit}.pack','suit'); proxy(f'proxies/shoes_{shoes}.pack','shoes')
proxy('proxies/eyes_low-poly.pack','eyes'); proxy('proxies/eyebrows_eyebrow004.pack','brows')
sizes=np.diff(np.append(np.arange(0,len(b['faceVerts']),4),len(b['faceVerts'])))
addgroup('skin',V,W,sizes,b['faceVerts'],b['faceUVs'],b['uvs'].reshape(-1,2),lambda f:f.max()<13380 and not any(int(x) in delete for x in f))
lo=min(g[1].min() for g in groups);hi=max(g[1].max() for g in groups)
blob=b'';G=[]
def put(x):
    global blob
    blob+=b'\0'*(-len(blob)%4);o=len(blob);blob+=x.tobytes();return o
for name,p,n,u,w,ix in groups:
    q=np.round((p-lo)/(hi-lo)*65535).astype('<u2');nn=np.round(n*127).astype('i1')
    si=np.argsort(-w,1)[:,:4];sw=np.take_along_axis(w,si,1);sw/=sw.sum(1,keepdims=True);sb=np.round(sw*255).astype(int);sb[:,0]+=255-sb.sum(1)
    uq=np.round(np.clip(u%1.0000001,0,1)*65535).astype('<u2')
    G.append(dict(name=name,verts=len(p),index=len(ix),p=put(np.pad(q,((0,0),(0,1)))),n=put(np.pad(nn,((0,0),(0,1)))),u=put(uq),i=put(si.astype('u1')),w=put(sb.astype('u1')),x=put(ix.astype('<u2'))))
B=[dict(name=k,parent=keep.index(up(par[k])) if par[k] and k!='root' else -1,head=[round(float(x),4) for x in J[[x for x in bones if x['name']==k][0]['head']]]) for k in keep]
tips={k:[round(float(x),4) for x in J[k+'____tail']] for k in keep if k+'____tail' in J}
h=json.dumps(dict(lo=float(lo),hi=float(hi),groups=G,bones=B)).encode();h+=b' '*(-(len(h)+4)%4)
z=gzip.compress(struct.pack('<I',len(h))+h+blob,9,mtime=0); open(out+'/person.bin','wb').write(z); print('bin',len(blob)//1024,'KB, compressed',len(z)//1024)
def tex(src,dst,size,q=82):
    im=Image.open(A+'textures/'+src); im=im.convert('RGBA' if im.mode in('RGBA','LA','P') else 'RGB'); im.thumbnail((size,size),Image.LANCZOS); im.save(out+'/'+dst,quality=q); print(dst,im.size,os.path.getsize(out+'/'+dst)//1024,'KB')
def skin():
    from PIL import ImageDraw,ImageFilter
    im=Image.open(A+'textures/skin_young_african_male.jpg').convert('RGB').resize((1024,1024),Image.LANCZOS)
    # keep only pixels used by visible (head and hand) faces; everything under the clothes becomes one flat tone
    m=Image.new('L',(1024,1024),0);d=ImageDraw.Draw(m);g=[x for x in groups if x[0]=='skin'][0];u=g[3];ix=g[5].reshape(-1,3)
    for a in ix: d.polygon([(u[k][0]*1024,(1-u[k][1])*1024) for k in a],fill=255)
    m=m.filter(ImageFilter.MaxFilter(9)); o=Image.new('RGB',im.size,(112,66,44)); o.paste(im,(0,0),m); o.save(out+'/skin.webp',quality=84); o.save('/tmp/skin.png'); print('skin',os.path.getsize(out+'/skin.webp')//1024,'KB')
cat=json.load(open(A+'catalog.json'))
def dif(l,i): return [x for x in cat[l] if x['id']==i][0]['material']['diffuse']
skin(); tex(dif('outfits',outfit),'suit.webp',1024); tex(dif('shoes',shoes),'shoes.webp',256); tex('eyes_brown.png','eyes.webp',128); tex(dif('eyebrows','eyebrow004'),'brows.webp',256)
mn=min(g[1][:,1].min() for g in groups);mx=max(g[1][:,1].max() for g in groups);print('height',mn,mx,'head',J['head____head'],'eye',J['eye.L____head'],'wrist',J['wrist.L____head'])
