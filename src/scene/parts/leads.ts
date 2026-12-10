import {
  BufferGeometry,
  CurvePath,
  LineCurve3,
  QuadraticBezierCurve3,
  TubeGeometry,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** A round lead following straight segments, with slightly rounded bends. */
function lead(points: Vector3[], radius: number, bend = 0.5): TubeGeometry {
  const path = new CurvePath<Vector3>()
  let cursor = points[0]!
  for (let i = 1; i < points.length - 1; i++) {
    const corner = points[i]!
    const next = points[i + 1]!
    const inLength = Math.min(bend, cursor.distanceTo(corner) / 2)
    const outLength = Math.min(bend, corner.distanceTo(next) / 2)
    const before = corner.clone().add(cursor.clone().sub(corner).setLength(inLength))
    const after = corner.clone().add(next.clone().sub(corner).setLength(outLength))
    path.add(new LineCurve3(cursor, before))
    path.add(new QuadraticBezierCurve3(before, corner, after))
    cursor = after
  }
  path.add(new LineCurve3(cursor, points[points.length - 1]!))
  return new TubeGeometry(path, 48, radius, 8)
}

/** Several leads merged into one geometry (one draw call). */
export function leadsGeometry(paths: Vector3[][], radius: number): BufferGeometry {
  return mergeGeometries(paths.map((p) => lead(p, radius)))
}
