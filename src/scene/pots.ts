import {
  DataTexture,
  FloatType,
  InstancedBufferAttribute,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  NearestFilter,
  RGBAFormat,
  ShaderMaterial,
  Vector2,
} from 'three'
import type { Summary } from '../lib/year'
import type { ClockUniforms } from './clock'
import { heightOf, type Spot } from './layout'
import { INK } from './palette'
import { NOISE, POT_LOOKUP } from './shaders'

const PROFILE = [
  [0, 0],
  [0.62, 0],
  [0.98, 0.3],
  [1.16, 0.74],
  [1.1, 1.18],
  [0.78, 1.55],
  [0.44, 1.72],
  [0.4, 1.86],
  [0.54, 1.98],
  [0.5, 2.05],
  [0.3, 1.98],
  [0.24, 1.7],
] as const

const vertexShader = /* glsl */ `
attribute float aPot;
attribute float aHeat;
attribute float aShown;
varying vec3 vNormalW;
varying vec2 vUv;
varying float vHeat;
varying float vY;
varying float vPicked;
uniform float uPicked;
${POT_LOOKUP}
void main() {
  vec4 spot = potAt(aPot);
  vHeat = aHeat;
  vUv = uv;
  vY = position.y;
  vNormalW = normal;
  vPicked = step(abs(aPot - uPicked), 0.5);
  vec3 p = position * aShown * (1.0 + vPicked * 0.16);
  gl_Position = projectionMatrix * viewMatrix * vec4(p + vec3(spot.x, 0.0, spot.y), 1.0);
}
`

const fragmentShader = /* glsl */ `
varying vec3 vNormalW;
varying vec2 vUv;
varying float vHeat;
varying float vY;
varying float vPicked;
uniform float uNight;
uniform vec3 uClay, uNightInk, uCream, uMarigold;
${NOISE}
void main() {
  float sun = dot(normalize(vNormalW), normalize(vec3(-0.5, 0.75, 0.45))) * 0.5 + 0.5;
  float hatch = layers(vec2(vUv.x * 46.0, vY * 7.0));
  float shade = smoothstep(0.0, 0.16, sun + (hatch - 0.5) * 0.55 - 0.42);
  vec3 color = mix(uNightInk, uClay, shade);
  float around = fract(vUv.x * 14.0) - 0.5;
  float dots = smoothstep(0.09, 0.07, length(vec2(around * 0.5, vY - 0.92)));
  float band = smoothstep(0.05, 0.035, abs(vY - 1.3)) + smoothstep(0.05, 0.035, abs(vY - 0.52));
  color = mix(color, uCream, min(1.0, dots + band) * 0.92);
  float throat = smoothstep(1.35, 2.0, vY);
  color = mix(color, uMarigold, throat * vHeat);
  color = mix(color, uCream, vPicked * 0.35);
  color *= mix(1.0, 0.62 + vHeat * 0.5, uNight * (1.0 - vPicked));
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`

export class Pots {
  readonly mesh: InstancedMesh
  readonly texture: DataTexture
  readonly slots: number
  readonly picked = { value: -1 }
  private heat: InstancedBufferAttribute
  private shown: InstancedBufferAttribute

  constructor(summary: Summary, clock: ClockUniforms) {
    const count = summary.all.length
    this.slots = count
    this.texture = new DataTexture(new Float32Array(count * 4), count, 1, RGBAFormat, FloatType)
    this.texture.minFilter = this.texture.magFilter = NearestFilter
    summary.all.forEach((s, i) => this.write(i, 2, heightOf(s.pot.sparks.length)))

    const geometry = new LatheGeometry(PROFILE.map(([x, y]) => new Vector2(x, y)), 28)
    this.heat = new InstancedBufferAttribute(new Float32Array(count), 1)
    this.shown = new InstancedBufferAttribute(new Float32Array(count).fill(1), 1)
    geometry.setAttribute('aPot', new InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => i), 1))
    geometry.setAttribute('aHeat', this.heat)
    geometry.setAttribute('aShown', this.shown)
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        ...clock,
        ...this.lookup,
        uPicked: this.picked,
        uClay: { value: INK.clay },
        uNightInk: { value: INK.night },
        uCream: { value: INK.cream },
        uMarigold: { value: INK.marigold },
      },
    })
    this.mesh = new InstancedMesh(geometry, material, count)
    const still = new Matrix4()
    for (let i = 0; i < count; i++) this.mesh.setMatrixAt(i, still)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 2
  }

  get lookup() {
    return { uPots: { value: this.texture }, uPotSlots: { value: this.slots } }
  }

  private write(index: number, channel: number, value: number) {
    ;(this.texture.image.data as Float32Array)[index * 4 + channel] = value
    this.texture.needsUpdate = true
  }

  place(index: number, spot: Spot) {
    this.write(index, 0, spot.x)
    this.write(index, 1, spot.z)
  }

  setHeat(index: number, value: number) {
    this.heat.setX(index, value)
    this.heat.needsUpdate = true
  }

  setShown(index: number, value: number) {
    this.shown.setX(index, value)
    this.write(index, 3, value)
    this.shown.needsUpdate = true
  }
}
