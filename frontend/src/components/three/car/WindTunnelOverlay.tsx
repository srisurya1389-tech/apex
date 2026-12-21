import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useReducedMotion } from 'framer-motion';
import * as THREE from 'three';

export interface WindTunnelOverlayProps {
  speedKmh: number;
  isPlaying: boolean;
}

const PARTICLE_COUNT = 160;

// Smooth streamline curves following the real car coordinates (+Z nose -> -Z rear diffuser)
const STREAMLINE_DEFS: Array<{ pts: [number, number, number][]; color: string }> = [
  // Centerline over nose -> Halo -> airbox -> rear wing
  {
    color: '#22d3ee',
    pts: [
      [0, 0.14, 3.2],
      [0, 0.25, 2.45],
      [0, 0.45, 1.3],
      [0, 0.72, 0.25],
      [0, 0.92, -0.4],
      [0, 0.98, -1.6],
      [0, 1.18, -2.85],
    ],
  },
  // Left & Right front wing -> undercut sidepod -> rear diffuser wake
  {
    color: '#38bdf8',
    pts: [
      [0.52, 0.18, 3.2],
      [0.52, 0.24, 2.35],
      [0.42, 0.36, 1.1],
      [0.64, 0.44, 0.15],
      [0.58, 0.38, -0.85],
      [0.36, 0.42, -1.85],
      [0.34, 0.62, -2.85],
    ],
  },
  {
    color: '#38bdf8',
    pts: [
      [-0.52, 0.18, 3.2],
      [-0.52, 0.24, 2.35],
      [-0.42, 0.36, 1.1],
      [-0.64, 0.44, 0.15],
      [-0.58, 0.38, -0.85],
      [-0.36, 0.42, -1.85],
      [-0.34, 0.62, -2.85],
    ],
  },
  // Outwash front wing tips around front wheels
  {
    color: '#9BA5B4',
    pts: [
      [0.92, 0.16, 3.2],
      [0.96, 0.24, 2.35],
      [1.12, 0.28, 1.45],
      [1.06, 0.24, 0.1],
      [0.92, 0.22, -1.3],
      [0.88, 0.32, -2.85],
    ],
  },
  {
    color: '#9BA5B4',
    pts: [
      [-0.92, 0.16, 3.2],
      [-0.96, 0.24, 2.35],
      [-1.12, 0.28, 1.45],
      [-1.06, 0.24, 0.1],
      [-0.92, 0.22, -1.3],
      [-0.88, 0.32, -2.85],
    ],
  },
  // Venturi underfloor suction -> rear diffuser upsweep
  {
    color: '#E10600',
    pts: [
      [0.24, 0.05, 3.1],
      [0.26, 0.05, 1.5],
      [0.28, 0.05, 0.0],
      [0.28, 0.06, -1.35],
      [0.26, 0.26, -2.15],
      [0.24, 0.45, -2.85],
    ],
  },
  {
    color: '#E10600',
    pts: [
      [-0.24, 0.05, 3.1],
      [-0.26, 0.05, 1.5],
      [-0.28, 0.05, 0.0],
      [-0.28, 0.06, -1.35],
      [-0.26, 0.26, -2.15],
      [-0.24, 0.45, -2.85],
    ],
  },
];

function VectorArrow({
  position,
  rotation,
  length,
  color,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  length: number;
  color: string;
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, length * 0.5, 0]}>
        <cylinderGeometry args={[0.022, 0.022, length, 8]} />
        <meshBasicMaterial color={color} transparent opacity={0.85} />
      </mesh>
      <mesh position={[0, length + 0.07, 0]}>
        <coneGeometry args={[0.065, 0.14, 12]} />
        <meshBasicMaterial color={color} transparent opacity={0.95} />
      </mesh>
    </group>
  );
}

/**
 * Interactive CFD Wind Tunnel streamlines, animated airflow particles, and Downforce / Drag force vectors
 * aligned directly around the actual procedural F1 car geometry.
 */
export function WindTunnelOverlay({ speedKmh, isPlaying }: WindTunnelOverlayProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const pointsRef = useRef<THREE.Points>(null);

  const streamlines = useMemo(
    () =>
      STREAMLINE_DEFS.map((def) => {
        const curve = new THREE.CatmullRomCurve3(def.pts.map((p) => new THREE.Vector3(...p)));
        const geo = new THREE.TubeGeometry(curve, 48, 0.008, 6, false);
        const mat = new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.45 });
        return { curve, geo, mat };
      }),
    []
  );

  const particleSeeds = useMemo(
    () =>
      Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
        curveIdx: i % streamlines.length,
        offset: (i / PARTICLE_COUNT) % 1,
        jitterX: ((i * 37) % 11 - 5) * 0.02,
        jitterY: ((i * 53) % 9 - 4) * 0.015,
      })),
    [streamlines.length]
  );

  const particlePositions = useMemo(() => new Float32Array(PARTICLE_COUNT * 3), []);

  useEffect(() => {
    return () => {
      streamlines.forEach((s) => {
        s.geo.dispose();
        s.mat.dispose();
      });
    };
  }, [streamlines]);

  const phaseRef = useRef(0);
  const tmpPt = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    const pts = pointsRef.current;
    if (!pts) return;
    const dt = Math.min(delta, 0.05);
    const flowRate = (isPlaying && !reducedMotion ? 0.45 : 0.12) * Math.max(0.4, speedKmh / 220);
    phaseRef.current = (phaseRef.current + dt * flowRate) % 1;

    const attr = pts.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const seed = particleSeeds[i];
      const u = (seed.offset + phaseRef.current) % 1;
      streamlines[seed.curveIdx].curve.getPointAt(u, tmpPt);
      attr.setXYZ(i, tmpPt.x + seed.jitterX, tmpPt.y + seed.jitterY, tmpPt.z);
    }
    attr.needsUpdate = true;
  });

  // Load vector scaling proportional to v^2 (aero force ~ speed^2)
  const loadFactor = Math.max(0.35, Math.min(1.25, Math.pow(Math.max(80, speedKmh) / 260, 1.3)));

  return (
    <group>
      {streamlines.map((s, idx) => (
        <mesh key={idx} geometry={s.geo} material={s.mat} />
      ))}

      <points ref={pointsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={PARTICLE_COUNT} array={particlePositions} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial color="#e0f2fe" size={0.042} transparent opacity={0.92} sizeAttenuation />
      </points>

      {/* Downforce Arrows (Front Wing + Rear Wing pushing down) */}
      <VectorArrow position={[0, 0.72, 2.38]} rotation={[Math.PI, 0, 0]} length={0.42 * loadFactor} color="#22d3ee" />
      <VectorArrow position={[0, 1.48, -1.96]} rotation={[Math.PI, 0, 0]} length={0.48 * loadFactor} color="#22d3ee" />

      {/* Drag Arrow (Opposing forward +Z motion, pointing -Z) */}
      <VectorArrow position={[0, 0.96, -2.3]} rotation={[-Math.PI / 2, 0, 0]} length={0.55 * loadFactor} color="#E10600" />
    </group>
  );
}
