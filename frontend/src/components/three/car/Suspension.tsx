import { useMemo } from 'react';
import * as THREE from 'three';
import type { CarPartId } from './types';
import { partHighlightProps } from './geometryHelpers';

interface StrutProps {
  start: [number, number, number];
  end: [number, number, number];
  radius?: number;
  color?: string;
  emissive: THREE.Color;
  emissiveIntensity: number;
}

function Strut({ start, end, radius = 0.014, color = '#242a38', emissive, emissiveIntensity }: StrutProps) {
  const { mid, length, quaternion } = useMemo(() => {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const center = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return { mid: [center.x, center.y, center.z] as [number, number, number], length: len, quaternion: quat };
  }, [start, end]);

  return (
    <mesh position={mid} quaternion={quaternion}>
      <cylinderGeometry args={[radius, radius, length, 8]} />
      <meshStandardMaterial
        color={color}
        roughness={0.36}
        metalness={0.78}
        emissive={emissive}
        emissiveIntensity={emissiveIntensity}
      />
    </mesh>
  );
}

export interface SuspensionProps {
  selectedPart?: CarPartId | null;
  hoveredPart?: CarPartId | null;
  onSelectPart?: (part: CarPartId) => void;
  onHoverPart?: (part: CarPartId | null) => void;
}

/**
 * Triangulated double-wishbone A-arms, diagonal pull/pushrods, and steering trackrods.
 * Coordinates connect monocoque/gearbox pick-up points cleanly to wheel hub uprights.
 */
export function Suspension({ selectedPart, hoveredPart, onSelectPart, onHoverPart }: SuspensionProps) {
  const hl = partHighlightProps(selectedPart === 'suspension', hoveredPart === 'suspension');
  const handlers =
    onSelectPart || onHoverPart
      ? {
          onClick: (e: { stopPropagation: () => void }) => {
            e.stopPropagation();
            onSelectPart?.('suspension');
          },
          onPointerOver: (e: { stopPropagation: () => void }) => {
            e.stopPropagation();
            onHoverPart?.('suspension');
          },
          onPointerOut: (e: { stopPropagation: () => void }) => {
            e.stopPropagation();
            onHoverPart?.(null);
          },
        }
      : {};

  const sides: Array<1 | -1> = [1, -1];

  return (
    <group {...handlers}>
      {sides.map((s) => (
        <group key={s}>
          {/* FRONT SUSPENSION (Axle z = +1.68, x = ±0.83, y = 0.36) */}
          {/* Upper wishbone A-arm */}
          <Strut start={[s * 0.19, 0.41, 1.88]} end={[s * 0.72, 0.43, 1.68]} radius={0.014} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
          <Strut start={[s * 0.22, 0.39, 1.38]} end={[s * 0.72, 0.43, 1.68]} radius={0.014} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
          {/* Lower wishbone A-arm */}
          <Strut start={[s * 0.17, 0.24, 1.86]} end={[s * 0.73, 0.26, 1.68]} radius={0.016} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
          <Strut start={[s * 0.21, 0.24, 1.36]} end={[s * 0.73, 0.26, 1.68]} radius={0.016} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
          {/* Front diagonal pullrod */}
          <Strut start={[s * 0.22, 0.24, 1.56]} end={[s * 0.71, 0.42, 1.66]} radius={0.011} color="#364154" emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
          {/* Steering trackrod */}
          <Strut start={[s * 0.19, 0.32, 1.76]} end={[s * 0.71, 0.34, 1.74]} radius={0.01} color="#475569" emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
          {/* Front upright */}
          <Strut start={[s * 0.72, 0.25, 1.68]} end={[s * 0.72, 0.44, 1.68]} radius={0.024} color="#1a1f29" emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />

          {/* REAR SUSPENSION (Axle z = -1.62, x = ±0.83, y = 0.365) */}
          {/* Upper wishbone */}
          <Strut start={[s * 0.15, 0.42, -1.32]} end={[s * 0.72, 0.44, -1.62]} radius={0.015} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
          <Strut start={[s * 0.12, 0.39, -1.86]} end={[s * 0.72, 0.44, -1.62]} radius={0.015} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
          {/* Lower wishbone */}
          <Strut start={[s * 0.16, 0.22, -1.3]} end={[s * 0.73, 0.25, -1.62]} radius={0.017} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
          <Strut start={[s * 0.12, 0.22, -1.88]} end={[s * 0.73, 0.25, -1.62]} radius={0.017} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
          {/* Rear pushrod */}
          <Strut start={[s * 0.15, 0.46, -1.52]} end={[s * 0.71, 0.27, -1.62]} radius={0.012} color="#364154" emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
          {/* Rear driveshaft */}
          <Strut start={[s * 0.12, 0.36, -1.62]} end={[s * 0.74, 0.365, -1.62]} radius={0.018} color="#475569" emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
          {/* Rear upright */}
          <Strut start={[s * 0.72, 0.24, -1.62]} end={[s * 0.72, 0.45, -1.62]} radius={0.025} color="#1a1f29" emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
        </group>
      ))}
    </group>
  );
}
