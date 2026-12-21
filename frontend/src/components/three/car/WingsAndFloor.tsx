import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useReducedMotion } from 'framer-motion';
import * as THREE from 'three';
import type { CarPartId } from './types';
import { createWingProfileGeometry, partHighlightProps } from './geometryHelpers';

interface PartInteractiveProps {
  selectedPart?: CarPartId | null;
  hoveredPart?: CarPartId | null;
  onSelectPart?: (part: CarPartId) => void;
  onHoverPart?: (part: CarPartId | null) => void;
}

function makeHandlers(
  part: CarPartId,
  onSelectPart?: (part: CarPartId) => void,
  onHoverPart?: (part: CarPartId | null) => void
) {
  if (!onSelectPart && !onHoverPart) return {};
  return {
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
  };
}

export function FrontWing({ selectedPart, hoveredPart, onSelectPart, onHoverPart }: PartInteractiveProps) {
  const mainGeo = useMemo(() => createWingProfileGeometry(0.24, 0.022, 0.02, 1.88), []);
  const flapGeo1 = useMemo(() => createWingProfileGeometry(0.14, 0.016, 0.018, 1.84), []);
  const flapGeo2 = useMemo(() => createWingProfileGeometry(0.12, 0.014, 0.018, 1.80), []);

  const endplateGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.28, 0);
    s.lineTo(0.24, 0);
    s.quadraticCurveTo(0.26, 0.12, 0.12, 0.24);
    s.lineTo(-0.26, 0.28);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.024, bevelEnabled: false });
    g.rotateY(Math.PI / 2);
    g.translate(-0.012, 0, 0);
    g.computeVertexNormals();
    return g;
  }, []);

  useEffect(() => {
    return () => {
      mainGeo.dispose();
      flapGeo1.dispose();
      flapGeo2.dispose();
      endplateGeo.dispose();
    };
  }, [mainGeo, flapGeo1, flapGeo2, endplateGeo]);

  const hl = partHighlightProps(selectedPart === 'front_wing', hoveredPart === 'front_wing');
  const handlers = makeHandlers('front_wing', onSelectPart, onHoverPart);

  return (
    <group {...handlers}>
      {/* Main carbon airfoil plane */}
      <mesh geometry={mainGeo} position={[0, 0.105, 2.52]}>
        <meshStandardMaterial color="#151923" roughness={0.42} metalness={0.45} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
      </mesh>
      {/* Cascade Flap 1 (Gloss black/carbon) */}
      <mesh geometry={flapGeo1} position={[0, 0.145, 2.38]} rotation={[0.24, 0, 0]}>
        <meshStandardMaterial color="#1e2432" roughness={0.38} metalness={0.48} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
      </mesh>
      {/* Cascade Flap 2 (Racing red upper flap) */}
      <mesh geometry={flapGeo2} position={[0, 0.195, 2.26]} rotation={[0.42, 0, 0]}>
        <meshStandardMaterial color="#d90700" roughness={0.25} metalness={0.4} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
      </mesh>

      {/* Wing Mounting Pylons under Nose */}
      {[-0.075, 0.075].map((x, idx) => (
        <mesh key={idx} position={[x, 0.155, 2.48]}>
          <boxGeometry args={[0.018, 0.09, 0.18]} />
          <meshStandardMaterial color="#1a1f2b" roughness={0.45} metalness={0.55} />
        </mesh>
      ))}

      {/* Contoured Left & Right Front Endplates + Diveplanes */}
      {[-0.95, 0.95].map((x, idx) => (
        <group key={idx} position={[x, 0.085, 2.4]}>
          <mesh geometry={endplateGeo}>
            <meshStandardMaterial color="#c80800" roughness={0.28} metalness={0.38} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
          </mesh>
          <mesh position={[x > 0 ? 0.025 : -0.025, 0.13, 0]} rotation={[0.18, 0, 0]}>
            <boxGeometry args={[0.035, 0.014, 0.24]} />
            <meshStandardMaterial color="#f2f4f7" roughness={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function RearWing({ selectedPart, hoveredPart, onSelectPart, onHoverPart }: PartInteractiveProps) {
  const rainLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const reducedMotion = Boolean(useReducedMotion());

  useFrame((state) => {
    if (rainLedRef.current && !reducedMotion) {
      rainLedRef.current.emissiveIntensity = 1.15 + Math.sin(state.clock.elapsedTime * 6.0) * 0.75;
    }
  });

  const mainGeo = useMemo(() => createWingProfileGeometry(0.28, 0.026, 0.03, 1.06), []);
  const drsFlapGeo = useMemo(() => createWingProfileGeometry(0.16, 0.018, 0.02, 1.04), []);
  const beamGeo = useMemo(() => createWingProfileGeometry(0.18, 0.018, 0.02, 0.92), []);
  const endplateGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.22, -0.34);
    s.lineTo(0.16, -0.22);
    s.quadraticCurveTo(0.22, 0.12, 0.18, 0.28);
    s.lineTo(-0.24, 0.26);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.024, bevelEnabled: false });
    g.rotateY(Math.PI / 2);
    g.translate(-0.012, 0, 0);
    g.computeVertexNormals();
    return g;
  }, []);

  useEffect(() => {
    return () => {
      mainGeo.dispose();
      drsFlapGeo.dispose();
      beamGeo.dispose();
      endplateGeo.dispose();
    };
  }, [mainGeo, drsFlapGeo, beamGeo, endplateGeo]);

  const hl = partHighlightProps(selectedPart === 'rear_wing', hoveredPart === 'rear_wing');
  const handlers = makeHandlers('rear_wing', onSelectPart, onHoverPart);

  return (
    <group {...handlers}>
      {/* Swan-neck rear wing pylons */}
      {[-0.11, 0.11].map((x, idx) => (
        <mesh key={idx} position={[x, 0.69, -1.84]} rotation={[0.14, 0, 0]}>
          <boxGeometry args={[0.022, 0.5, 0.14]} />
          <meshStandardMaterial color="#181d28" roughness={0.38} metalness={0.62} />
        </mesh>
      ))}

      {/* Lower Beam Wing */}
      <mesh geometry={beamGeo} position={[0, 0.44, -1.98]} rotation={[-0.28, 0, 0]}>
        <meshStandardMaterial color="#181d28" roughness={0.42} metalness={0.45} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
      </mesh>

      {/* Mainplane (Carbon Dark Grey) */}
      <mesh geometry={mainGeo} position={[0, 0.87, -1.96]} rotation={[-0.22, 0, 0]}>
        <meshStandardMaterial color="#161b24" roughness={0.38} metalness={0.45} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
      </mesh>

      {/* Slotted Upper DRS Flap (Racing Red) */}
      <mesh geometry={drsFlapGeo} position={[0, 0.96, -2.07]} rotation={[-0.58, 0, 0]}>
        <meshStandardMaterial color="#e10600" roughness={0.25} metalness={0.38} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
      </mesh>

      {/* Contoured Rear Wing Endplates + white edge accent */}
      {[-0.54, 0.54].map((x, idx) => (
        <group key={idx} position={[x, 0.74, -1.98]}>
          <mesh geometry={endplateGeo}>
            <meshStandardMaterial color="#131720" roughness={0.42} metalness={0.45} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
          </mesh>
          <mesh position={[x > 0 ? 0.016 : -0.016, 0.14, -0.04]}>
            <boxGeometry args={[0.008, 0.035, 0.34]} />
            <meshStandardMaterial color="#f2f4f7" roughness={0.35} />
          </mesh>
        </group>
      ))}

      {/* FIA Rear Crash Structure & Rain Light */}
      <mesh position={[0, 0.25, -2.14]}>
        <boxGeometry args={[0.14, 0.12, 0.22]} />
        <meshStandardMaterial color="#12161f" roughness={0.55} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.25, -2.26]}>
        <boxGeometry args={[0.075, 0.1, 0.025]} />
        <meshStandardMaterial ref={rainLedRef} color="#E10600" emissive="#E10600" emissiveIntensity={1.4} />
      </mesh>
    </group>
  );
}

export function FloorDiffuser({ selectedPart, hoveredPart, onSelectPart, onHoverPart }: PartInteractiveProps) {
  const hl = partHighlightProps(selectedPart === 'floor', hoveredPart === 'floor');
  const handlers = makeHandlers('floor', onSelectPart, onHoverPart);

  return (
    <group {...handlers}>
      {/* Main carbon Venturi floor deck */}
      <mesh position={[0, 0.065, -0.22]} receiveShadow>
        <boxGeometry args={[1.56, 0.028, 3.15]} />
        <meshStandardMaterial color="#12161f" roughness={0.62} metalness={0.32} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
      </mesh>

      {/* Front T-tray bib splitter */}
      <mesh position={[0, 0.068, 1.48]}>
        <boxGeometry args={[0.48, 0.025, 0.45]} />
        <meshStandardMaterial color="#161b25" roughness={0.6} metalness={0.35} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
      </mesh>

      {/* Sculpted Venturi floor edge wing strakes & subtle red accent trim */}
      {[-0.78, 0.78].map((x, idx) => (
        <group key={idx}>
          <mesh position={[x, 0.088, -0.18]}>
            <boxGeometry args={[0.032, 0.038, 2.35]} />
            <meshStandardMaterial color="#191f2c" roughness={0.55} metalness={0.35} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
          </mesh>
          <mesh position={[x * 1.015, 0.088, -0.18]}>
            <boxGeometry args={[0.008, 0.014, 2.15]} />
            <meshStandardMaterial color="#E10600" roughness={0.35} />
          </mesh>
        </group>
      ))}

      {/* Front floor bargeboard / Venturi tunnel fences */}
      {[-0.58, -0.38, 0.38, 0.58].map((x, idx) => (
        <mesh key={idx} position={[x, 0.12, 0.92]}>
          <boxGeometry args={[0.016, 0.11, 0.36]} />
          <meshStandardMaterial color="#171c26" roughness={0.55} metalness={0.35} />
        </mesh>
      ))}

      {/* Upswept Rear Diffuser + 5 vertical expansion strakes */}
      <mesh position={[0, 0.135, -1.94]} rotation={[-0.24, 0, 0]}>
        <boxGeometry args={[1.08, 0.035, 0.56]} />
        <meshStandardMaterial color="#161b25" roughness={0.58} metalness={0.38} emissive={hl.emissive} emissiveIntensity={hl.emissiveIntensity} />
      </mesh>
      {[-0.42, -0.21, 0, 0.21, 0.42].map((x, idx) => (
        <mesh key={idx} position={[x, 0.13, -2.0]} rotation={[-0.14, 0, 0]}>
          <boxGeometry args={[0.015, 0.12, 0.42]} />
          <meshStandardMaterial color="#1f2633" roughness={0.55} metalness={0.4} />
        </mesh>
      ))}
    </group>
  );
}
