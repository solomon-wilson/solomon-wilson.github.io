// The sky photograph, the light it gives, the haze in the air and the sea. Straight ahead is -z; the sun comes up a little to the right of it.
import {
  BackSide, DataTexture, EquirectangularReflectionMapping, FloatType, LinearFilter, Mesh, PlaneGeometry, RGBAFormat, ShaderChunk, ShaderMaterial, SphereGeometry, Vector3,
} from '../../vendor/three.min.js';
import { picture } from './models.js';

export const SUN = new Vector3(0.155, 0.1, -1).normalize(), SEA = -2.1;
const v3 = (v) => `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`;

// Haze is mauve over the hills and glows orange toward the sun. Every material with fog uses it.
export const haze = `
vec3 hazeColour(vec3 d){ float s=dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(${SUN.x.toFixed(4)},0.,${SUN.z.toFixed(4)}))); vec3 c=mix(vec3(.235,.20,.265),vec3(.44,.335,.335),smoothstep(-.4,.75,s)); return mix(c,vec3(.86,.50,.27),smoothstep(.78,1.,s)*.7); }`;
ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogWay;\n#endif';
ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogWay = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz;\n#endif';
ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\nuniform vec3 fogColor; uniform float fogDensity; varying vec3 vFogWay;\n${haze}\n#endif`;
ShaderChunk.fog_fragment = '#ifdef USE_FOG\n{ float far = length(vFogWay); float k = 1. - exp(-fogDensity * fogDensity * far * far); gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(hazeColour(vFogWay / far), 1.)).rgb, k); }\n#endif';

export const tail = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
// The photograph covers 118 degrees to each side, from 2 below the sea line to 42 above it.
const lookUp = `uniform sampler2D photo;
vec3 sky(vec3 d, float blur){ float az=atan(d.x,-d.z)*57.29578, el=asin(clamp(d.y,-1.,1.))*57.29578; vec2 p=vec2(clamp(az/236.+.5,.002,.998),clamp((el+2.)/44.,.052,.995));
  vec3 c=textureLod(photo,p,blur).rgb; c=mix(c,vec3(.30,.235,.33),smoothstep(36.,60.,el)); float l=max(c.r,c.g); return c*(1.+.5*smoothstep(.85,1.,l)); }`;

export async function loadSky() {
  const photo = await picture('world/sky.webp');
  const dome = new Mesh(new SphereGeometry(900, 48, 24), new ShaderMaterial({ side: BackSide, depthWrite: false, uniforms: { photo: { value: photo } }, vertexShader: 'varying vec3 w; void main(){ w=position; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
    fragmentShader: `${lookUp} varying vec3 w; void main(){ gl_FragColor=vec4(sky(normalize(w),0.),1.); ${tail} }` }));
  dome.frustumCulled = false; dome.renderOrder = -2; return { photo, dome };
}

// A small copy of the photograph with the sun's real brightness put back, used to light everything.
export async function loadLight(pmrem) {
  const { image } = await picture('world/light.webp'), w = image.width, h = image.height, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0); const px = g.getImageData(0, 0, w, h).data, out = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (y * w + x) * 4, b = ((h - 1 - y) * w + x) * 4; for (let k = 0; k < 3; k++) out[b + k] = (px[a + k] / 255) ** 2.2 * 8; out[b + 3] = 1; }
  const t = new DataTexture(out, w, h, RGBAFormat, FloatType); t.mapping = EquirectangularReflectionMapping; t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true;
  const env = pmrem.fromEquirectangular(t).texture; t.dispose(); return env;
}

export async function makeSea(photo, time, shoreGlsl) {
  const waves = await picture('world/water-n.webp', { colour: false, repeat: true });
  const sea = new Mesh(new PlaneGeometry(1800, 1800, 1, 1), new ShaderMaterial({ transparent: true, uniforms: { photo: { value: photo }, waves: { value: waves }, time }, vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `${lookUp} ${haze} ${shoreGlsl} uniform sampler2D waves; uniform float time; varying vec3 w;
      void main(){ vec3 v=w-cameraPosition; float far=length(v); v/=far; vec2 p=w.xz; float out_=offShore(p);
        vec3 a=texture2D(waves,p*.021+vec2(.004,.012)*time).xyz, b=texture2D(waves,p.yx*.057+vec2(-.011,.008)*time).xyz, c=texture2D(waves,p*.19+vec2(.03,.021)*time).xyz;
        vec2 t=(a.xy-.5)*.95+(b.xy-.5)*.50+(c.xy-.5)*.20; t*=.62/(1.+far*.010); vec3 n=normalize(vec3(t.x,1.,t.y)); float up=max(dot(-v,n),0.02);
        vec3 r=reflect(v,n); r.y=abs(r.y)+.02; float f=.02+.98*pow(1.-up,5.); f=mix(f,min(f,.72),smoothstep(30.,300.,far));
        float deep=smoothstep(0.,26.,out_); vec3 body=mix(vec3(.115,.135,.115),vec3(.010,.036,.050),deep); vec3 c0=mix(body,sky(normalize(r),3.2),f);
        float g=max(dot(r,${v3(SUN)}),0.); c0+=vec3(1.,.55,.24)*(pow(g,420.)*2.2+pow(g,60.)*.10);
        // Small breakers run up the sand and leave lace behind them.
        float n1=a.z, wob=(texture2D(waves,p*.012).z-.5)*5., run=out_+wob, swash=1.6+1.5*sin(time*.42+p.y*.05); float foam=0.;
        for(int i=0;i<3;i++){ float q=fract(time*.045+float(i)/3.), at=mix(17.,swash-1.2,q), d=run-at; foam+=smoothstep(-.12,.10,d)*exp(-max(d,0.)*mix(2.6,.75,q))*smoothstep(0.,.3,q)*(1.-smoothstep(.93,1.,q)); }
        float lace=smoothstep(.34,.72,c.z*.55+b.z*.55); foam=clamp(foam*(lace*.9+.25),0.,1.)+smoothstep(.9,.2,abs(run-swash))*lace*.55; c0=mix(c0,vec3(.86,.74,.70),clamp(foam,0.,.92));
        float k=1.-exp(-pow(far*.0034,2.)); c0=mix(c0,hazeColour(v),k*.75); float alpha=smoothstep(swash-1.5,swash+.4,run)*mix(.62,1.,smoothstep(0.,9.,out_)); gl_FragColor=vec4(c0,max(alpha,clamp(foam,0.,1.)*step(swash-1.4,run))); ${tail} }` }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = SEA; sea.renderOrder = -1; return sea;
}
