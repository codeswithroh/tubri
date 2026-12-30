import { CircleGeometry, Mesh, ShaderMaterial, Vector3 } from 'three'
import type { ClockUniforms } from './clock'
import { DISC } from './layout'
import { INK } from './palette'
import { NOISE } from './shaders'

export const MAX_LIGHTS = 48

const vertexShader = /* glsl */ `
varying vec2 vSpot;
void main() {
  vSpot = (modelMatrix * vec4(position, 1.0)).xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const fragmentShader = /* glsl */ `
#define LIGHTS ${MAX_LIGHTS}
varying vec2 vSpot;
uniform float uNight;
uniform float uClock;
uniform vec3 uLights[LIGHTS];
uniform int uLightCount;
uniform vec3 uCream, uCobalt, uNightInk, uMarigold;
${NOISE}
void main() {
  float r = length(vSpot);
  float turn = abs(atan(vSpot.x, vSpot.y));
  float wobble = noise(vSpot / max(r, 0.5) * 2.6 + r * 0.05) * 2.4;
  float ring = 0.5 + 0.5 * sin((r + wobble) * 1.05);
  vec2 along = vec2(turn * 13.0, r * 1.7);
  float stroke = layers(along) * 0.62 + layers(vec2(turn * 60.0, r * 5.0)) * 0.38;
  float grain = noise(vSpot * 9.0);
  float close = 1.0 - smoothstep(0.05, 0.5, fwidth(r) * 2.5);
  float texture = ring * 0.42 + stroke * 0.5 + mix(0.5, grain, close) * 0.16;

  float light = 0.0;
  for (int i = 0; i < LIGHTS; i++) {
    if (i >= uLightCount) break;
    vec2 away = vSpot - uLights[i].xy;
    light += uLights[i].z / (1.0 + dot(away, away) * 0.035);
  }
  light = min(light, 1.25);

  float edge = smoothstep(${DISC.toFixed(1)}, ${(DISC - 14).toFixed(1)}, r + (stroke - 0.5) * 16.0);
  float cover = mix(0.66, 0.245, uNight) + light * 0.34 * uNight;
  float soft = clamp(fwidth(texture) * 0.9, 0.02, 0.22);
  float ink = 1.0 - smoothstep(cover - soft, cover + soft, texture);
  vec3 paper = mix(uCream, mix(uCream * 0.82, mix(uCream, uMarigold, 0.42), min(light, 1.0)), uNight);
  vec3 under = mix(uCobalt, uNightInk, uNight);
  vec3 color = mix(under, paper, ink);
  float keep = mix(smoothstep(0.35, 0.6, edge + (grain - 0.5) * 0.3), 1.0, 0.0);
  gl_FragColor = vec4(color, keep);
  #include <colorspace_fragment>
}
`

export class Ground {
  readonly mesh: Mesh
  private lights = Array.from({ length: MAX_LIGHTS }, () => new Vector3())
  private count = { value: 0 }

  constructor(clock: ClockUniforms) {
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      uniforms: {
        ...clock,
        uLights: { value: this.lights },
        uLightCount: this.count,
        uCream: { value: INK.cream },
        uCobalt: { value: INK.cobalt },
        uNightInk: { value: INK.night },
        uMarigold: { value: INK.marigold },
      },
    })
    this.mesh = new Mesh(new CircleGeometry(DISC + 6, 96), material)
    this.mesh.rotation.x = -Math.PI / 2
    this.mesh.renderOrder = 0
  }

  light(sources: { x: number; z: number; heat: number }[]) {
    const strongest = sources.length > MAX_LIGHTS ? [...sources].sort((a, b) => b.heat - a.heat).slice(0, MAX_LIGHTS) : sources
    strongest.forEach((s, i) => this.lights[i].set(s.x, s.z, s.heat))
    this.count.value = strongest.length
  }
}
