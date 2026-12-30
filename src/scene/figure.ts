import { CircleGeometry, Group, Mesh, MeshBasicMaterial, Shape, ShapeGeometry, type Camera } from 'three'
import { INK } from './palette'

const outline = () => {
  const s = new Shape()
  s.moveTo(-0.34, 0)
  s.lineTo(-0.38, 1.7)
  s.lineTo(-0.62, 1.72)
  s.quadraticCurveTo(-0.7, 2.7, -0.5, 3.0)
  s.quadraticCurveTo(-0.3, 3.18, -0.13, 3.2)
  s.lineTo(-0.13, 3.34)
  s.absarc(0, 3.6, 0.29, Math.PI * 1.35, -Math.PI * 0.35, true)
  s.lineTo(0.13, 3.2)
  s.quadraticCurveTo(0.3, 3.18, 0.5, 3.0)
  s.quadraticCurveTo(0.7, 2.7, 0.62, 1.72)
  s.lineTo(0.38, 1.7)
  s.lineTo(0.34, 0)
  s.lineTo(0.05, 0)
  s.lineTo(0, 1.45)
  s.lineTo(-0.05, 0)
  return s
}

export class Figure {
  readonly group = new Group()
  private body: Mesh

  constructor() {
    const ink = new MeshBasicMaterial({ color: INK.night.clone().multiplyScalar(0.35) })
    this.body = new Mesh(new ShapeGeometry(outline(), 20), ink)
    this.body.renderOrder = 2
    const shadow = new Mesh(new CircleGeometry(1, 28), new MeshBasicMaterial({ color: INK.night, transparent: true, opacity: 0.55, depthWrite: false }))
    shadow.rotation.x = -Math.PI / 2
    shadow.position.set(0.9, 0.03, 0.1)
    shadow.scale.set(1.5, 0.34, 1)
    shadow.renderOrder = 1
    this.group.add(shadow, this.body)
  }

  face(camera: Camera) {
    this.body.rotation.y = Math.atan2(camera.position.x, camera.position.z)
  }
}
