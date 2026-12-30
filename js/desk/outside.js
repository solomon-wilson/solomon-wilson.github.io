// The view through the window: a rainy night over the Freetown hills, out of focus, with headlights passing on the road below.
import { AdditiveBlending, Group, Mesh, PlaneGeometry, ShaderMaterial } from '../../vendor/three.min.js';

export function createOutside(width, height, { night, lamps }) {
  const group = new Group();
  const uniforms = { base: { value: night }, lights: { value: lamps }, time: { value: 0 }, power: { value: 1 } };
  const view = new Mesh(new PlaneGeometry(34, 17), new ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `
      uniform sampler2D base, lights; uniform float time, power; varying vec2 v;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      void main(){
        vec3 c = texture2D(base,v).rgb;
        float cell = h(floor(v*vec2(170.,85.)));
        float twinkle = .8+.2*sin(time*(1.+cell*3.)+cell*40.);
        float grid = mix(step(.86,cell), 1., power);   // in a power cut only the generators stay on
        c += texture2D(lights,v).rgb*twinkle*grid*1.5;
        for(int i=0;i<6;i++){ float n=float(i), way=mod(n,2.)<1.?1.:-1., go=fract(h(vec2(n,2.))+way*time*(.022+.012*h(vec2(n,5.)))), y=.078+(way>0.?0.:.016);
          vec2 q=(v-vec2(go*1.3-.15,y))*vec2(2.,1.); float d=min(length(q),length(q-vec2(.026,0.))); c+=(way>0.?vec3(1.,.86,.66):vec3(1.,.10,.05))*smoothstep(.0118,.0092,d)*(way>0.?.62:.42); }
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  view.position.set(0, 2.9, -12);
  group.add(view);

  const rain = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { time: uniforms.time, ratio: { value: width / height } },
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `
      uniform float time, ratio; varying vec2 v;
      float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float streak(vec2 p, float n, float speed){
        p.x += p.y*.045; p.x*=n; float id=floor(p.x); float o=h(vec2(id,3.));
        float y=fract(p.y*.8+time*speed*(.8+o*.5)+o*9.);
        float x=abs(fract(p.x)-.5);
        return smoothstep(.075,.0,x)*smoothstep(.0,.03,y)*smoothstep(.2,.03,y)*step(.42,h(vec2(id,8.)));
      }
      float beads(vec2 p, float n){
        vec2 q=p*n, id=floor(q); float o=h(id); vec2 c=fract(q)-.5-vec2(h(id+4.)-.5,h(id+9.)-.5)*.6;
        float s=.05+.13*o; float d=length(c*vec2(1.,.8));
        return smoothstep(s,s*.55,d)*(.25+smoothstep(-.02,.1,c.y))*step(.5,o);
      }
      float runner(vec2 p){
        p.x*=11.; float id=floor(p.x), o=h(vec2(id,1.)); if(o<.45) return 0.;
        float t=fract(time*(.035+o*.05)+o*7.); float y=1.08-t*1.2;
        float x=fract(p.x)-.5+sin(p.y*17.+o*20.)*.09;
        float head=smoothstep(.1,.03,length(vec2(x,(p.y-y)*8.)));
        float tail=smoothstep(.045,.0,abs(x))*step(y,p.y)*smoothstep(.45,.0,p.y-y)*.28;
        return head*.8+tail;
      }
      void main(){
        vec2 p=vec2(v.x*ratio,v.y);
        float a=streak(p,60.,1.5)*.05+streak(p+3.,34.,2.)*.04;
        a+=beads(p,34.)*.045+beads(p+7.,61.)*.05+runner(p)*.17;
        gl_FragColor=vec4(vec3(.72,.82,1.)*a,1.);
        #include <colorspace_fragment>
      }`,
  });
  const glass = new Mesh(new PlaneGeometry(width, height), rain);
  glass.position.z = -0.12;
  group.add(glass);

  return {
    group,
    setPower(v) { uniforms.power.value = v; },
    update(t) { uniforms.time.value = t; },
  };
}
