import { BufferAttribute, BufferGeometry, Points, ShaderMaterial } from 'three'
import { MINUTES_PER_DAY } from '../lib/calendar'
import type { Summary } from '../lib/year'
import type { ClockUniforms } from './clock'
import { INK } from './palette'
import type { Pots } from './pots'
import { FLIGHT, POT_LOOKUP } from './shaders'

const TRAIL = 16

const vertexShader = /* glsl */ `
attribute float aPot, aDay, aRank, aHand, aLag, aGrain;
attribute vec4 aSeed;
uniform float uDay, uClock, uAll, uFocus, uFlight, uLoop, uLoopFlight, uPixels, uByHand, uPour;
uniform vec3 uCream, uMarigold, uEmber, uMint;
varying vec3 vColor;
varying float vFade;
${POT_LOOKUP}
${FLIGHT}
void main() {
  vec4 spot = potAt(aPot);
  float age = ageOf(aDay, aRank, aPot) - aLag - aGrain * aSeed.w * 0.32;
  float alive = step(0.0, age) * step(age, 1.0) * step(0.5, spot.w);
  float chosen = step(abs(aPot - uFocus), 0.5);
  alive *= max(chosen, step(aSeed.w, mix(1.0, uPour, uAll)));
  vec3 p = flightPath(vec3(spot.x, 0.0, spot.y), spot.z, aSeed, clamp(age, 0.0, 1.0));
  float drift = aLag * 2.4 + aGrain * 0.7;
  p += (fract(aSeed.yzw * 71.7) - 0.5) * drift * (0.3 + age * 2.0);
  p.y = max(p.y, 0.06);
  vec4 view = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;

  float cool = clamp(age * 0.95 + aLag * 1.6, 0.0, 1.0);
  vec3 heat = mix(mix(uCream, uMarigold, smoothstep(0.0, 0.35, cool)), uEmber, smoothstep(0.4, 1.0, cool));
  vec3 owner = aHand < 0.5 ? uCream : (aHand < 1.5 ? uEmber : uMint);
  vColor = mix(heat, owner, max(uByHand, step(1.5, aHand)));
  float twinkle = 0.78 + 0.22 * sin(uClock * (5.0 + aSeed.x * 9.0) + aSeed.y * 40.0);
  vFade = alive * twinkle * (1.0 - smoothstep(0.72, 1.0, age));
  float core = aGrain < 0.5 && aLag == 0.0 ? 1.0 : 0.0;
  float size = mix(aGrain > 0.5 ? 0.17 : 0.27 * (1.0 - aLag * 3.2), 0.5, core);
  gl_PointSize = alive * clamp(size * uPixels / -view.z, 1.0, 26.0);
}
`

const fragmentShader = /* glsl */ `
varying vec3 vColor;
varying float vFade;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float disc = 1.0 - smoothstep(0.36, 0.5, d);
  float alpha = disc * vFade;
  if (alpha < 0.03) discard;
  gl_FragColor = vec4(vColor, alpha);
  #include <colorspace_fragment>
}
`

const random = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

export const seedOf = (spark: number) => [0, 1, 2, 3].map((k) => random(spark * 4 + k)) as [number, number, number, number]

export class Sparks {
  readonly points: Points
  readonly byHand = { value: 0 }
  private pixels = { value: 900 }

  constructor(summary: Summary, pots: Pots, clock: ClockUniforms, grains: number) {
    const each = TRAIL + grains
    const total = summary.sparks * each
    const columns = {
      aPot: new Float32Array(total),
      aDay: new Float32Array(total),
      aRank: new Float32Array(total),
      aHand: new Float32Array(total),
      aLag: new Float32Array(total),
      aGrain: new Float32Array(total),
    }
    const seeds = new Float32Array(total * 4)
    let at = 0
    let spark = 0
    for (const { pot, index } of summary.all) {
      pot.sparks.forEach(({ minute, hand }, order) => {
        const core = seedOf(spark++)
        for (let k = 0; k < each; k++, at++) {
          const grain = k >= TRAIL
          columns.aPot[at] = index
          columns.aDay[at] = minute / MINUTES_PER_DAY
          columns.aRank[at] = order / pot.sparks.length
          columns.aHand[at] = hand
          columns.aLag[at] = grain ? 0 : (k / TRAIL) * 0.22
          columns.aGrain[at] = grain ? 1 : 0
          seeds.set(grain ? [0, 1, 2, 3].map((c) => random(at * 5 + c)) : core, at * 4)
        }
      })
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(total * 3), 3))
    for (const [name, data] of Object.entries(columns)) geometry.setAttribute(name, new BufferAttribute(data, 1))
    geometry.setAttribute('aSeed', new BufferAttribute(seeds, 4))
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      uniforms: {
        ...clock,
        ...pots.lookup,
        uPixels: this.pixels,
        uByHand: this.byHand,
        uCream: { value: INK.cream },
        uMarigold: { value: INK.marigold },
        uEmber: { value: INK.ember },
        uMint: { value: INK.mint },
      },
    })
    this.points = new Points(geometry, material)
    this.points.frustumCulled = false
    this.points.renderOrder = 3
  }

  resize(viewHeight: number, fov: number) {
    this.pixels.value = viewHeight / (2 * Math.tan((fov * Math.PI) / 360))
  }
}
