import * as THREE from 'three';

export interface LoftSection {
  z: number;
  cx?: number;
  cy: number;
  rx: number;
  ryTop: number;
  ryBot: number;
  /** Superellipse exponent: 2 = ellipse, >2 = flatter boxier floor/shoulders, <2 = sharper ridge */
  power?: number;
}

/**
 * Generates a closed smooth doubly-curved lofted BufferGeometry along Z from cross-sections.
 * Ideal for Formula 1 noses, monocoques, sculpted sidepods, and tapering engine covers.
 */
export function createLoftedGeometry(sections: LoftSection[], radialSegments = 24): THREE.BufferGeometry {
  const nSec = sections.length;
  const ringPts = radialSegments;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < nSec; s++) {
    const sec = sections[s];
    const p = sec.power ?? 2.2;
    const cx = sec.cx ?? 0;
    const vCoord = s / Math.max(1, nSec - 1);

    for (let i = 0; i < ringPts; i++) {
      const theta = (i / ringPts) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const sx = Math.sign(cosT) * Math.pow(Math.abs(cosT), 2 / p);
      const sy = Math.sign(sinT) * Math.pow(Math.abs(sinT), 2 / p);

      const x = cx + sec.rx * sx;
      const ry = sinT >= 0 ? sec.ryTop : sec.ryBot;
      const y = sec.cy + ry * sy;

      positions.push(x, y, sec.z);
      uvs.push(i / ringPts, vCoord);
    }
  }

  for (let s = 0; s < nSec - 1; s++) {
    const rowA = s * ringPts;
    const rowB = (s + 1) * ringPts;
    for (let i = 0; i < ringPts; i++) {
      const next = (i + 1) % ringPts;
      const a = rowA + i;
      const b = rowA + next;
      const c = rowB + i;
      const d = rowB + next;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Front & rear caps
  const firstCenterIdx = positions.length / 3;
  positions.push(sections[0].cx ?? 0, sections[0].cy, sections[0].z);
  uvs.push(0.5, 0);
  for (let i = 0; i < ringPts; i++) {
    const next = (i + 1) % ringPts;
    indices.push(firstCenterIdx, i, next);
  }

  const last = sections[nSec - 1];
  const lastCenterIdx = positions.length / 3;
  positions.push(last.cx ?? 0, last.cy, last.z);
  uvs.push(0.5, 1);
  const lastRow = (nSec - 1) * ringPts;
  for (let i = 0; i < ringPts; i++) {
    const next = (i + 1) % ringPts;
    indices.push(lastCenterIdx, lastRow + next, lastRow + i);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Generates an extruded cambered wing airfoil spanwise along X.
 */
export function createWingProfileGeometry(
  chord: number,
  thickness: number,
  camber: number,
  span: number
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const halfC = chord * 0.5;
  shape.moveTo(-halfC, 0);
  shape.quadraticCurveTo(-halfC * 0.2, thickness + camber, halfC, 0.004);
  shape.quadraticCurveTo(-halfC * 0.1, camber - thickness * 0.45, -halfC, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: span,
    bevelEnabled: false,
    steps: 1,
    curveSegments: 14,
  });
  // Orient extrusion span along X, chord along Z
  geo.rotateY(Math.PI / 2);
  geo.translate(-span * 0.5, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a subtle matte carbon-weave normal/roughness canvas texture + clean APEX badge texture.
 */
export function createApexDecalTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#0e131d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Thin red racing bar + subtle white typography
  ctx.fillStyle = '#E10600';
  ctx.fillRect(28, 30, 8, 68);

  ctx.fillStyle = '#F2F4F7';
  ctx.font = '700 40px "Space Grotesk", "Inter", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('APEX', 52, 56);

  ctx.fillStyle = '#FF3030';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText('TYRE LAB', 176, 58);

  ctx.fillStyle = '#9BA5B4';
  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.fillText('AERO // DATA', 52, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Shared highlight emissive helper for Garage interactive part selection */
export function partHighlightProps(selected: boolean, hovered: boolean) {
  if (selected) {
    return { emissive: new THREE.Color('#E10600'), emissiveIntensity: 0.42 };
  }
  if (hovered) {
    return { emissive: new THREE.Color('#22d3ee'), emissiveIntensity: 0.24 };
  }
  return { emissive: new THREE.Color('#000000'), emissiveIntensity: 0 };
}
