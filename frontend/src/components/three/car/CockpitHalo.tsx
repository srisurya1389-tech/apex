import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { CarPartId } from './types';
import { partHighlightProps } from './geometryHelpers';

export interface CockpitHaloProps {
  hideHelmetForCockpit?: boolean;
  selectedPart?: CarPartId | null;
  hoveredPart?: CarPartId | null;
  onSelectPart?: (part: CarPartId) => void;
  onHoverPart?: (part: CarPartId | null) => void;
}

export function CockpitHalo({
  hideHelmetForCockpit = false,
  selectedPart,
  hoveredPart,
  onSelectPart,
  onHoverPart,
}: CockpitHaloProps) {
  // Smooth 3-point curved Halo tube arches (left + right arms converging into center pylon)
  const { leftArmGeo, rightArmGeo, pylonGeo } = useMemo(() => {
    const leftCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.25, 0.48, 0.04),
      new THREE.Vector3(0.26, 0.59, 0.34),
      new THREE.Vector3(0.14, 0.61, 0.66),
      new THREE.Vector3(0.0, 0.58, 0.78),
    ]);
    const rightCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.25, 0.48, 0.04),
      new THREE.Vector3(-0.26, 0.59, 0.34),
      new THREE.Vector3(-0.14, 0.61, 0.66),
      new THREE.Vector3(0.0, 0.58, 0.78),
    ]);
    const pylonCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.58, 0.78),
      new THREE.Vector3(0, 0.52, 0.87),
      new THREE.Vector3(0, 0.45, 0.94),
    ]);
    return {
      leftArmGeo: new THREE.TubeGeometry(leftCurve, 22, 0.024, 10, false),
      rightArmGeo: new THREE.TubeGeometry(rightCurve, 22, 0.024, 10, false),
      pylonGeo: new THREE.TubeGeometry(pylonCurve, 10, 0.026, 10, false),
    };
  }, []);

  useEffect(() => {
    return () => {
      leftArmGeo.dispose();
      rightArmGeo.dispose();
      pylonGeo.dispose();
    };
  }, [leftArmGeo, rightArmGeo, pylonGeo]);

  const hl = partHighlightProps(selectedPart === 'cockpit', hoveredPart === 'cockpit');
  const handlers =
    onSelectPart || onHoverPart
      ? {
          onClick: (e: { stopPropagation: () => void }) => {
            e.stopPropagation();
            onSelectPart?.('cockpit');
          },
          onPointerOver: (e: { stopPropagation: () => void }) => {
            e.stopPropagation();
            onHoverPart?.('cockpit');
          },
          onPointerOut: (e: { stopPropagation: () => void }) => {
            e.stopPropagation();
            onHoverPart?.(null);
          },
        }
      : {};

  return (
    <group {...handlers}>
      {/* Recessed dark cockpit survival opening + carbon surround */}
      <mesh position={[0, 0.43, 0.34]}>
        <boxGeometry args={[0.38, 0.14, 0.66]} />
        <meshStandardMaterial color="#06080d" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.49, 0.06]}>
        <boxGeometry args={[0.34, 0.12, 0.16]} />
        <meshStandardMaterial color="#181d28" roughness={0.5} metalness={0.35} />
      </mesh>

      {/* Halo safety hoop */}
      <mesh geometry={leftArmGeo}>
        <meshStandardMaterial color="#1b212e" roughness={0.32} metalness={0.72} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
      </mesh>
      <mesh geometry={rightArmGeo}>
        <meshStandardMaterial color="#1b212e" roughness={0.32} metalness={0.72} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
      </mesh>
      <mesh geometry={pylonGeo}>
        <meshStandardMaterial color="#1b212e" roughness={0.32} metalness={0.72} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
      </mesh>

      {/* F1 Butterfly Steering Wheel + Telemetry LED Display */}
      <group position={[0, 0.41, 0.56]} rotation={[-0.25, 0, 0]}>
        <mesh>
          <boxGeometry args={[0.24, 0.12, 0.024]} />
          <meshStandardMaterial color="#1a1f29" roughness={0.4} metalness={0.6} />
        </mesh>
        <mesh position={[0, 0.015, -0.014]}>
          <planeGeometry args={[0.11, 0.055]} />
          <meshBasicMaterial color="#22d3ee" />
        </mesh>
        <mesh position={[0, 0.05, -0.014]}>
          <planeGeometry args={[0.1, 0.01]} />
          <meshBasicMaterial color="#E10600" />
        </mesh>
      </group>

      {/* Driver Helmet & Dark Visor (hidden cleanly in Driver View) */}
      {!hideHelmetForCockpit && (
        <group position={[0, 0.51, 0.2]}>
          <mesh castShadow>
            <sphereGeometry args={[0.135, 18, 16]} />
            <meshStandardMaterial color="#f2f4f7" roughness={0.18} metalness={0.35} />
          </mesh>
          {/* Red helmet crown accent */}
          <mesh position={[0, 0.03, -0.01]}>
            <sphereGeometry args={[0.137, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.42]} />
            <meshStandardMaterial color="#E10600" roughness={0.22} metalness={0.4} />
          </mesh>
          {/* Tinted wraparound visor */}
          <mesh position={[0, 0.01, 0.035]}>
            <cylinderGeometry args={[0.132, 0.132, 0.065, 16, 1, true, -Math.PI * 0.35, Math.PI * 0.7]} />
            <meshStandardMaterial color="#090d16" roughness={0.1} metalness={0.9} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}

      {/* Side wing mirrors on carbon aero stalks */}
      {[-0.44, 0.44].map((x, idx) => (
        <group key={idx} position={[x, 0.48, 0.54]}>
          <mesh>
            <boxGeometry args={[0.12, 0.05, 0.07]} />
            <meshStandardMaterial color="#181c26" roughness={0.35} metalness={0.55} />
          </mesh>
          <mesh position={[x > 0 ? -0.1 : 0.1, -0.03, 0]} rotation={[0, 0, x > 0 ? 0.45 : -0.45]}>
            <boxGeometry args={[0.14, 0.014, 0.028]} />
            <meshStandardMaterial color="#242936" roughness={0.45} metalness={0.65} />
          </mesh>
        </group>
      ))}

      {/* Overhead FIA Broadcast T-Cam */}
      <group position={[0, 0.90, -0.22]}>
        <mesh>
          <boxGeometry args={[0.04, 0.08, 0.06]} />
          <meshStandardMaterial color="#181c26" roughness={0.4} metalness={0.6} />
        </mesh>
        <mesh position={[0, 0.04, 0]}>
          <boxGeometry args={[0.26, 0.032, 0.075]} />
          <meshStandardMaterial color="#181c26" roughness={0.35} metalness={0.6} />
        </mesh>
      </group>
    </group>
  );
}
