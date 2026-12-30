# Reads the packed MakeHuman data in the npm package ara3d-data@1.4.0 (CC0 1.0).
# Set MH_ASSETS to that package's assets folder: npm pack ara3d-data@1.4.0 && tar xf ara3d-data-1.4.0.tgz
import gzip,json,struct,numpy as np
import os
A=os.path.join(os.environ['MH_ASSETS'],'')
T={'Float32Array':'<f4','Uint32Array':'<u4','Uint8Array':'u1','Uint16Array':'<u2','Int16Array':'<i2','Int32Array':'<i4','Int8Array':'i1'}
def pack(f):
    b=gzip.decompress(open(A+f,'rb').read()); n=struct.unpack('<I',b[4:8])[0]; h=json.loads(b[8:8+n]); o=8+n
    return h['meta'],{a['name']:np.frombuffer(b,T[a['type']],a['length'],o+a['offset']) for a in h['arrays']}
