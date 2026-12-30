import type { IUniform } from 'three'

export const FLIGHT_DAYS = 2.1
export const LOOP_SECONDS = 9
export const LOOP_FLIGHT = 2.6

export interface ClockUniforms {
  [name: string]: IUniform
  uDay: IUniform<number>
  uClock: IUniform<number>
  uAll: IUniform<number>
  uFocus: IUniform<number>
  uNight: IUniform<number>
  uPour: IUniform<number>
}

export const makeClock = (): ClockUniforms => ({
  uDay: { value: -10 },
  uClock: { value: 0 },
  uAll: { value: 0 },
  uFocus: { value: -1 },
  uNight: { value: 0 },
  uPour: { value: 1 },
  uFlight: { value: FLIGHT_DAYS },
  uLoop: { value: LOOP_SECONDS },
  uLoopFlight: { value: LOOP_FLIGHT },
})
