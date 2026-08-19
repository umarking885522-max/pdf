import { Point } from '../types';

/**
 * Calculates squared distance between two points
 */
export function distanceSq(p1: Point, p2: Point): number {
  const dx = p1.x - p2.x;
  const dy = p1.y - p2.y;
  return dx * dx + dy * dy;
}

/**
 * Calculates shortest distance from point p to line segment v-w
 */
export function distToSegment(p: Point, v: Point, w: Point): number {
  const l2 = distanceSq(v, w);
  if (l2 === 0) return Math.sqrt(distanceSq(p, v));
  // Consider the line extending the segment, parameterized as v + t (w - v).
  // We find projection of point p onto the line.
  // It falls where t = [(p-v) . (w-v)] / |w-v|^2
  // We clamp t from [0,1] to handle points outside the segment v-w.
  let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  const projection = {
    x: v.x + t * (w.x - v.x),
    y: v.y + t * (w.y - v.y),
  };
  return Math.sqrt(distanceSq(p, projection));
}

/**
 * Checks if a point is near any line segment of a freehand stroke within a threshold
 */
export function isPointNearStroke(point: Point, strokePoints: Point[], threshold: number = 10): boolean {
  if (!strokePoints || strokePoints.length === 0) return false;
  if (strokePoints.length === 1) {
    return Math.sqrt(distanceSq(point, strokePoints[0])) <= threshold;
  }

  for (let i = 0; i < strokePoints.length - 1; i++) {
    const dist = distToSegment(point, strokePoints[i], strokePoints[i + 1]);
    if (dist <= threshold) {
      return true;
    }
  }
  return false;
}
