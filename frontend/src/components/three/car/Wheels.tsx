import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { CarPartId } from './types';
import { partHighlightProps } from './geometryHelpers';

export interface WheelAssemblyProps {
  width: number;
  radius: number;
  stripeColor: string;
  isLeft: boolean;
  isFront: boolean;
  brakeGlow?: number;
  selectedPart?: CarPartId | null;
  hoveredPart?: CarPartId | null;
  onSelectPart?: (part: CarPartId) => void;
  onHoverPart?: (part: CarPartId | null) => void;
}

const SPOKE_COUNT = 10;

export function WheelAssembly({
  width,
  radius,
  stripeColor,
  isLeft,
  isFront,
  brakeGlow = 0,
  selectedPart,
  hoveredPart,
  onSelectPart,
  onHoverPart,
}: WheelAssemblyProps) {
  const halfW = width * 0.5;
  const rimR = radius * 0.61;
  const discR = radius * 0.45;
  const sideSign = isLeft ? -1 : 1; // left wheel outer face points -X (car faces +Z, +X is right? Let's keep outer face symmetric relative to car center)
  // Note: When car faces +Z and +Y is up, right-handed world: -X is car RIGHT, +X is car LEFT.
  // Outer face of +X (left) wheel points +X; outer face of -X (right) wheel points -X.
  const outerSign = isLeft ? 1 : -1;
  const innerSign = -outerSign;

  // Lathe profile revolved around Y, then rotated to align wheel axis with X
  const tireGeo = useMemo(() => {
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(rimR * 0.96, -halfW * 0.86),
      new THREE.Vector2(rimR * 1.06, -halfW * 0.96),
      new THREE.Vector2(radius * 0.88, -halfW),
      new THREE.Vector2(radius * 0.975, -halfW * 0.92),
      new THREE.Vector2(radius, -halfW * 0.72),
      new THREE.Vector2(radius * 1.003, 0),
      new THREE.Vector2(radius, halfW * 0.72),
      new THREE.Vector2(radius * 0.975, halfW * 0.92),
      new THREE.Vector2(radius * 0.88, halfW),
      new THREE.Vector2(rimR * 1.06, halfW * 0.96),
      new THREE.Vector2(rimR * 0.96, halfW * 0.86),
    ];
    const geo = new THREE.LatheGeometry(pts, 32);
    geo.rotateZ(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }, [radius, rimR, halfW]);

  useEffect(() => () => tireGeo.dispose(), [tireGeo]);

  const spokeAngles = useMemo(
    () => Array.from({ length: SPOKE_COUNT }, (_, i) => (i / SPOKE_COUNT) * Math.PI * 2),
    []
  );

  const tireSelected = selectedPart === 'tires';
  const tireHovered = hoveredPart === 'tires';
  const brakeSelected = selectedPart === 'brakes';
  const brakeHovered = hoveredPart === 'brakes';

  const tireHl = partHighlightProps(tireSelected, tireHovered);
  const brakeHl = partHighlightProps(brakeSelected, brakeHovered);

  const selectHandlers = (part: CarPartId) =>
    onSelectPart || onHoverPart
      ? {
          onClick: (e: { stopPropagation: () => void }) => {
            e.stopPropagation();
            onSelectPart?.(part);
          },
          onPointerOver: (e: { stopPropagation: () => void }) => {
            e.stopPropagation();
            onHoverPart?.(part);
          },
          onPointerOut: (e: { stopPropagation: () => void }) => {
            e.stopPropagation();
            onHoverPart?.(null);
          },
        }
      : {};

  return (
    <group>
      {/* Sculpted rubber racing slick tire */}
      <mesh geometry={tireGeo} castShadow receiveShadow {...selectHandlers('tires')}>
        <meshStandardMaterial
          color="#13161c"
          roughness={0.82}
          metalness={0.08}
          emissive={tireHl.emissive}
          emissiveIntensity={tireHl.emissiveIntensity}
        />
      </mesh>

      {/* Thin authentic compound sidewall ring on outer shoulder */}
      <mesh
        position={[outerSign * (halfW * 0.992), 0, 0]}
        rotation={[0, outerSign > 0 ? Math.PI / 2 : -Math.PI / 2, 0]}
        {...selectHandlers('tires')}
      >
        <ringGeometry args={[rimR * 1.07, rimR * 1.15, 32]} />
        <meshStandardMaterial color={stripeColor} roughness={0.45} metalness={0.15} side={THREE.DoubleSide} />
      </mesh>

      {/* Thin broken inner compound accent dashes so wheel spin is unmistakably visible */}
      {[0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].map((ang, idx) => (
        <mesh
          key={idx}
          position={[outerSign * (halfW * 0.995), Math.sin(ang) * rimR * 1.24, Math.cos(ang) * rimR * 1.24]}
          rotation={[0, outerSign > 0 ? Math.PI / 2 : -Math.PI / 2, -ang]}
        >
          <planeGeometry args={[0.045, 0.014]} />
          <meshBasicMaterial color={stripeColor} side={THREE.DoubleSide} />
        </mesh>
      ))}

      {/* Dark metallic recessed aero wheel rim barrel */}
      <mesh rotation={[0, 0, Math.PI / 2]} {...selectHandlers('tires')}>
        <cylinderGeometry args={[rimR, rimR, width * 0.88, 24, 1, true]} />
        <meshStandardMaterial color="#1f2532" roughness={0.32} metalness={0.84} side={THREE.DoubleSide} />
      </mesh>

      {/* Outer aero wheel dish lip */}
      <mesh
        position={[outerSign * (halfW * 0.65), 0, 0]}
        rotation={[0, outerSign > 0 ? Math.PI / 2 : -Math.PI / 2, 0]}
      >
        <ringGeometry args={[rimR * 0.32, rimR * 0.98, 24]} />
        <meshStandardMaterial color="#171c26" roughness={0.38} metalness={0.78} side={THREE.DoubleSide} />
      </mesh>

      {/* 10 angled turbine spokes */}
      {spokeAngles.map((ang, idx) => (
        <group key={idx} rotation={[ang, 0, 0]}>
          <mesh position={[outerSign * (halfW * 0.67), rimR * 0.58, 0]}>
            <boxGeometry args={[0.018, rimR * 0.72, 0.022]} />
            <meshStandardMaterial color="#3c4557" roughness={0.28} metalness={0.86} />
          </mesh>
        </group>
      ))}

      {/* Central wheel hub + anodized pit-stop wheel nut */}
      <mesh rotation={[0, 0, Math.PI / 2]} position={[outerSign * (halfW * 0.58), 0, 0]}>
        <cylinderGeometry args={[rimR * 0.34, rimR * 0.38, 0.12, 16]} />
        <meshStandardMaterial color="#2b3242" roughness={0.3} metalness={0.88} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} position={[outerSign * (halfW * 0.78), 0, 0]}>
        <cylinderGeometry args={[0.042, 0.048, 0.055, 6]} />
        <meshStandardMaterial color={sideSign < 0 ? '#E10600' : '#22d3ee'} roughness={0.25} metalness={0.82} />
      </mesh>

      {/* Ventilated carbon-carbon brake disc + caliper + aero cooling duct (clickable as 'brakes') */}
      <group {...selectHandlers('brakes')}>
        <mesh rotation={[0, 0, Math.PI / 2]} position={[innerSign * (halfW * 0.25), 0, 0]}>
          <cylinderGeometry args={[discR, discR, 0.036, 22]} />
          <meshStandardMaterial
            color="#353b48"
            roughness={0.42}
            metalness={0.78}
            emissive={brakeSelected || brakeHovered ? brakeHl.emissive : new THREE.Color('#ff4500')}
            emissiveIntensity={brakeSelected || brakeHovered ? brakeHl.emissiveIntensity : brakeGlow * 0.95}
          />
        </mesh>

        {/* Brake caliper mounted forward/rear of axle */}
        <mesh position={[innerSign * (halfW * 0.28), isFront ? -0.04 : 0.04, isFront ? -discR * 0.78 : discR * 0.78]}>
          <boxGeometry args={[0.075, 0.12, 0.11]} />
          <meshStandardMaterial
            color="#b91c1c"
            roughness={0.32}
            metalness={0.65}
            emissive={brakeHl.emissive}
            emissiveIntensity={brakeHl.emissiveIntensity}
          />
        </mesh>

        {/* Inner carbon brake duct shroud */}
        <mesh position={[innerSign * (halfW * 0.56), 0.01, -0.03]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[discR * 0.84, discR * 0.96, 0.05, 16]} />
          <meshStandardMaterial
            color="#151922"
            roughness={0.6}
            metalness={0.35}
            emissive={brakeHl.emissive}
            emissiveIntensity={brakeHl.emissiveIntensity}
          />
        </mesh>
      </group>
    </group>
  );
}
