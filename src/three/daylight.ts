import * as T from 'three';
import { hash2 } from '../systems/rng';
import type { Weather } from '../systems/weather';
import type { Season } from '../systems/calendar';
import { clamp } from './shapes';
import type { landscapeLighting } from './landscape';

// Shallow banks of maritime cumulus, thinning at the horizon. Work in linear
// light so the same sky can be sampled in the cypress pond's reflection.
export function skyDome() {
  const sky = new T.Mesh(
    new T.SphereGeometry(104, 32, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        zenith: { value: new T.Color(0x1687ce) },
        horizon: { value: new T.Color(0xfff1ce) },
        cloud: { value: new T.Color(0xfffef3) },
        shade: { value: new T.Color(0x9eb8c9) },
        sunDir: { value: new T.Vector3(-0.5, 0.45, -0.7).normalize() },
        drift: { value: new T.Vector2() },
        cover: { value: 0.22 },
        sun: { value: 0.7 },
      },
      vertexShader: `
      varying vec3 ray;
      void main(){
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 ray;
      uniform vec3 horizon, zenith, cloud, shade, sunDir;
      uniform vec2 drift;
      uniform float cover, sun;
      float noise(vec2 p) {
        vec2 a=floor(p), b=fract(p);
        b=b*b*(3.-2.*b);
        vec4 k=vec4(0.,1.,61.,62.)+dot(a,vec2(1.,61.));
        vec4 h=fract(sin(k)*43758.545);
        return mix(mix(h.x,h.y,b.x),mix(h.z,h.w,b.x),b.y);
      }
      void main(){
        vec3 d=normalize(ray);
        float alt=max(d.y,0.);
        vec3 sky=mix(horizon,zenith,1.-exp(-alt*5.7));
        float facing=max(dot(d,sunDir),0.);
        vec2 p=d.xz*1.76/(.135+alt)-drift;
        float n=noise(p)*.51+noise(p*2.22)*.265+noise(p*5.03)*.142+noise(p*11.22)*.065+noise(p*25.7)*.037;
        float edge=n-.655+cover*.39;
        float mask=smoothstep(-.028,.048,edge)*smoothstep(.003,.105,alt);
        float lit=clamp(.53+edge*1.2+alt*.76-noise(p+sunDir.xz*.34)*.83,0.,1.);
        vec3 clouds=mix(shade,cloud,lit);
        clouds+=cloud*max(0.,1.-abs(edge)*10.)*sun*(.16+.58*facing);
        vec3 c=mix(sky,clouds,mask);
        c+=sun*vec3(1.,.76,.4)*(.24*pow(facing,8.)+.69*pow(facing,92.)+1.3*pow(facing,640.)+
            4.*smoothstep(.99952,.99986,facing))*(1.-mask*.79);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  // Draw the sky last in the opaque pass. Early depth tests can reject
  // every costly cloud sample hidden by sand, a tree or the pod.
  sky.renderOrder = 1;
  return sky;
}

/** The field clock follows the same remaining-day fraction as dusk and frost. */
export function daylight(
  light: ReturnType<typeof landscapeLighting>,
  weather: Weather,
  season: Season,
  charge: number,
  seed: number,
  day: number,
  t: number,
  flash: number,
) {
  const { sun, hemi, back, fog, sky } = light;
  const { kind, windSpeed, wind } = weather;
  const skyU = sky.material.uniforms;
  const storm = kind === 'storm' || kind === 'hurricane',
    mist = kind === 'fog';
  const rain = kind === 'hurricane' ? 1 : storm ? 0.89 : kind === 'rain' ? 0.66 : 0;
  const heat = kind === 'heat',
    cool = kind === 'cold';
  const morning = T.MathUtils.smoothstep(charge, 0.68, 1);
  const dusk = 1 - T.MathUtils.smoothstep(charge, 0.01, 0.46);
  const twilight = 1 - T.MathUtils.smoothstep(charge, 0, 0.16);
  const amber = cool ? dusk : Math.max(0.58 * morning, dusk);
  const variation = hash2(seed, day, 314);
  const clear = 1 - Math.max(rain, mist ? 0.81 : 0);
  const clouds = mist ? 0.8 : rain || (heat ? 0.06 : 0.16 + 0.36 * variation);
  // Wind moves cloud shadows slowly, with less contrast on overcast days.
  const breakInClouds = 1 - clouds * 0.21 * (0.5 + 0.5 * Math.sin(t * 0.29 + variation * 31));
  const angle = (charge - 0.5) * 2.76 - 0.56 + (variation - 0.5) * 0.64;
  const high = 0.13 + (season === 'winter' ? 0.74 : 1.19) * Math.sin(charge * Math.PI);
  skyU.sunDir.value.set(Math.sin(angle), Math.tan(high), -Math.cos(angle)).normalize();
  skyU.sun.value = clear * (1 - twilight) * (heat ? 1.24 : 0.94);
  skyU.drift.value.set(variation * 13 + t * wind.x * (0.009 + 0.061 * windSpeed), t * wind.y * 0.07 * windSpeed);
  skyU.cover.value = clouds;
  skyU.zenith.value
    .set(heat ? 0x429bd5 : 0x0b73c2)
    .lerp(new T.Color(0x565798), dusk)
    .lerp(new T.Color(mist ? 0xc1d6dc : 0x516a86), Math.max(rain, mist ? 1 : 0));
  fog.color
    .set(cool ? 0xe3f4ff : 0xe2eff1)
    .lerp(new T.Color(0xffae6c), amber)
    .lerp(new T.Color(0x987099), twilight)
    .lerp(new T.Color(mist ? 0xdcebed : 0x869fae), mist ? 1 : rain);
  fog.density = mist ? 0.071 + 0.009 * Math.sin(t * 0.87) : storm ? 0.043 : rain ? 0.034 : heat ? 0.029 : 0.0205;
  skyU.horizon.value.copy(fog.color);
  skyU.cloud.value
    .set(0xfffef9)
    .lerp(new T.Color(0xffbc7f), amber)
    .lerp(new T.Color(0xd8e5e6), rain)
    .multiplyScalar(1 + flash);
  skyU.shade.value.set(0x91aec6).lerp(new T.Color(0x805885), dusk).lerp(new T.Color(0x364962), rain);

  sun.color.set(cool ? 0xfff9e6 : heat ? 0xffe299 : 0xfff2d6).lerp(new T.Color(0xff9c50), amber * 0.92);
  sun.intensity = (3.24 + 0.73 * amber) * clear * breakInClouds * (1 - 0.83 * twilight);
  sun.shadow.intensity = 0.92 * (0.6 + 0.4 * clear);
  hemi.color.set(cool ? 0xc2e1ff : 0xd4eaff).lerp(new T.Color(0xaaa1ee), dusk);
  hemi.groundColor.set(0xeace9c).lerp(new T.Color(0x907396), dusk);
  hemi.intensity = (1.34 + (mist ? 0.36 : 0.34 * rain) - (storm ? 0.39 : 0)) * (1 - dusk * 0.38) + flash * 1.8;
  back.color.copy(sun.color).lerp(hemi.color, 0.5);
  back.intensity = 0.54 * (1 - 0.65 * rain) * (1 - 0.35 * twilight);
  // Clamp the grazing angle of cast shadows so short shrubs still fit in the map.
  light.direction.set(Math.sin(angle), clamp(Math.tan(high), 0.66, 3.5), -Math.cos(angle)).setLength(23);
  return dusk;
}
