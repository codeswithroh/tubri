export const NOISE = /* glsl */ `
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float layers(vec2 p) {
  return noise(p) * 0.55 + noise(p * 2.3 + 7.1) * 0.28 + noise(p * 5.1 + 3.7) * 0.17;
}
`

export const POT_LOOKUP = /* glsl */ `
uniform sampler2D uPots;
uniform float uPotSlots;
vec4 potAt(float index) {
  return texture2D(uPots, vec2((index + 0.5) / uPotSlots, 0.5));
}
`

export const FLIGHT = /* glsl */ `
float ageOf(float day, float rank, float pot) {
  float calendar = (uDay - day) / uFlight;
  float looping = mod(uClock - rank * uLoop, uLoop) / uLoopFlight;
  float focused = step(abs(pot - uFocus), 0.5);
  return mix(calendar, looping, max(uAll, focused));
}
vec3 flightPath(vec3 base, float height, vec4 seed, float age) {
  float rise = 4.0 * age * (1.0 - age);
  float reach = mix(0.55, 1.0, seed.x) * height;
  float turn = seed.y * 6.28318;
  float spread = (0.1 + 0.9 * seed.z) * height * 0.24 * (age * 0.75 + age * age * 0.6);
  return base + vec3(cos(turn) * spread, 1.9 + rise * reach - age * age * 1.7, sin(turn) * spread);
}
`
