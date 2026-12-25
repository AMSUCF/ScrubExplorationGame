import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { POND } from '../data/pond';
import type { Weather } from '../systems/weather';
import type { landscapeLighting } from './landscape';

const mirrorLayer = 3;

// Only the nearby shore, sky, bot and lights are visible to the reflection
// camera. The rest of the preserve never needs a second draw.
export function reflectInPond(o: T.Object3D) {
  o.traverse((part) => part.layers.enable(mirrorLayer));
}

const waterShader = {
  name: 'Cypress water',
  uniforms: {
    tDiffuse: { value: null },
    color: { value: null },
    textureMatrix: { value: null },
    time: { value: 0 },
    rain: { value: 0 },
    wind: { value: new T.Vector2() },
    sun: { value: new T.Vector3() },
    tint: { value: new T.Color() },
    air: { value: new T.Color() },
    strength: { value: 1 },
    haze: { value: 0.02 },
    available: { value: 0 },
  },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 reflected;
    varying vec3 world;
    varying vec2 local;
    void main() {
      local=vec2(position.x,-position.y);
      world=(modelMatrix * vec4(position,1.)).xyz;
      reflected=textureMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
  fragmentShader: `
    varying vec4 reflected;
    varying vec3 world;
    varying vec2 local;
    uniform float time, rain, strength, haze, available;
    uniform vec2 wind;
    uniform vec3 sun, tint, air;
    uniform sampler2D tDiffuse;
    float hash(vec2 p) {
      vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    // Each cell contains one impact. Its wave dies out before reaching the edge.
    vec2 ring(vec2 p, float clock) {
      vec2 cell=floor(p);
      float h=hash(cell);
      float life=fract(h+clock);
      vec2 d=fract(p)-.5+.19*vec2(h-.5,hash(cell+11.)-.5);
      float r=length(d);
      float f=r-.395*life;
      float pulse=sin(f*122.)*exp(-abs(f)*32.)*(1.-life)*smoothstep(0.,.11,life);
      return vec2(d/max(.001,r))*pulse;
    }
    void main() {
      vec3 view=cameraPosition-world;
      float dist=length(view);
      view/=dist;
      float t=time;
      vec2 p=world.xz;
      float gust=length(wind);
      vec2 q=p-wind*t*.34;
      // Crossing wave trains break up the reflection without moving the banks.
      float a=dot(q,vec2(3.7,13.3))+t*1.13+sin(q.x*3.+t*.34);
      float b=dot(q,vec2(16.2,-6.1))-t*1.55+cos(q.y*2.7);
      float c=dot(q,vec2(9.2,32.1))+t*2.2+sin(q.x*8.);
      vec2 ripple=vec2(sin(b)+.34*cos(a), cos(a)+.52*sin(c)+.26*cos(b));
      ripple+=(.41*vec2(cos(14.*q.x+13.*q.y+t),sin(31.*q.y+sin(15.*q.x)-t*2.)));
      ripple*=.009+.024*gust;
      vec2 impact=ring(p*.52,t*.64);
      if(rain>0.) impact+=rain*(ring(p*1.52,t*1.57)+ring(p*2.47+3.,t*2.14));
      ripple+=impact*.23;
      vec3 normal=normalize(vec3(ripple.x,1.,ripple.y));
      float fresnel=pow(1.-clamp(dot(view,normal),0.,1.),3.);
      vec2 uv=reflected.xy/max(.001,reflected.w);
      vec2 duv=(view.xz*.36+vec2(.25,1.))*ripple*.6;
      vec3 mirror=texture2D(tDiffuse,clamp(uv+duv,vec2(.002),vec2(.998))).rgb;
      mirror=mix(air*.42,mirror,available);
      float r=length(local/vec2(${POND.rx},${POND.rz}));
      float edge=smoothstep(.7,1.06,r);
      vec3 water=mix(vec3(.012,.077,.099),vec3(.198,.12,.046),edge);
      float wake=dot(impact,impact);
      // Sun flecks on the fine capillary waves at the edges of the larger ripples.
      float flecks=smoothstep(1.42,1.91,sin(c+sin(a)*2.)+.94*sin(b*1.84+sin(c)));
      float path=pow(max(0.,dot(normalize(view.xz+.0001),-normalize(sun.xz))),13.);
      vec3 col=mix(water*strength,mirror*vec3(.84,.99,.96),.57+.41*fresnel-.21*edge);
      float spec=max(0.,dot(reflect(-view,normal),sun));
      col+=tint*(pow(spec,900.)*3.8+pow(spec,58.)*.22+flecks*path*(.1+.47*fresnel));
      col+=vec3(.78,.97,1.)*wake*.9*strength;
      // The crossing shades the tea-coloured shallows under the deck.
      col*=.55+.45*smoothstep(.54,1.48,abs(local.y-1.));
      col=mix(col,air,1.-exp(-haze*haze*dist*dist));
      gl_FragColor=vec4(col,.98-edge*.33);
      #include <colorspace_fragment>
    }`,
};

export function pondWater(lite: boolean) {
  const pool = new Reflector(new T.PlaneGeometry(POND.rx * 2.29, POND.rz * 2.29), {
    textureWidth: lite ? 320 : 704,
    textureHeight: lite ? 200 : 448,
    multisample: 0,
    shader: waterShader,
    clipBias: 0.002,
  });
  pool.camera.layers.set(mirrorLayer);
  // The color target works on mobile devices without float render buffers.
  pool.getRenderTarget().texture.type = T.UnsignedByteType;
  pool.position.set(POND.x, POND.water, POND.z);
  pool.rotation.x = -Math.PI / 2;
  pool.renderOrder = -3;
  const material = pool.material as T.ShaderMaterial;
  material.transparent = true;
  const u = material.uniforms;
  u.textureMatrix.value.identity();
  const draw = pool.onBeforeRender;
  let last = -Infinity;
  const eye = new T.Vector3(),
    facing = new T.Quaternion();
  pool.onBeforeRender = function (renderer, scene, camera, geometry, mat, group) {
    // Keep ripples fluid over a cached reflection between camera movements.
    if (u.available.value === 0) return;
    if (
      u.time.value - last < (lite ? 0.2 : 0.07) &&
      camera.position.equals(eye) &&
      facing.equals(camera.quaternion)
    )
      return;
    eye.copy(camera.position);
    facing.copy(camera.quaternion);
    draw.call(pool, renderer, scene, camera, geometry, mat, group);
    last = u.time.value;
  };
  function animate(
    t: number,
    distance: number,
    w: Weather,
    rain: number,
    light: ReturnType<typeof landscapeLighting>,
  ) {
    u.time.value = t;
    u.available.value = 1 - T.MathUtils.smoothstep(distance, lite ? 5.8 : 6.8, lite ? 8.6 : 10.5);
    u.air.value.copy(light.fog.color);
    u.haze.value = light.fog.density;
    u.wind.value.set(w.wind.x, w.wind.y).multiplyScalar(w.windSpeed);
    u.rain.value = rain;
    u.strength.value = Math.min(1.2, light.hemi.intensity * 0.68);
    u.sun.value.copy(light.sky.material.uniforms.sunDir.value);
    u.tint.value.copy(light.sun.color).multiplyScalar(light.sun.intensity * 0.55);
  }
  return { pool, animate };
}
