import { MutableRefObject, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useReducedMotion } from 'framer-motion';
import * as THREE from 'three';

export interface F1CarModelProps {
  compound?: string;
  speedMsRef?: MutableRefObject<number>;
  steerAngleRef?: MutableRefObject<number>;
  rollAngleRef?: MutableRefObject<number>;
  isPlaying?: boolean;
  hideHelmetForCockpit?: boolean;
}

const COMPOUND_STRIPE: Record<string, string> = {
  SOFT: '#e10600',
  MEDIUM: '#f59e0b',
  HARD: '#f1f5f9',
  INTERMEDIATE: '#22c55e',
  WET: '#38bdf8',
};

interface WheelAssemblyProps {
  width: number;
  radius: number;
  stripeColor: string;
}

function WheelAssembly({ width, radius, stripeColor }: WheelAssemblyProps) {
  return (
    <group>
      {/* Tyre carcass */}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[radius, radius, width, 24]} />
        <meshStandardMaterial color="#16181f" roughness={0.78} metalness={0.12} />
      </mesh>
      {/* Compound sidewall rings */}
      <mesh rotation={[0, 0, Math.PI / 2]} position={[width * 0.505, 0, 0]}>
        <ringGeometry args={[radius * 0.62, radius * 0.78, 24]} />
        <meshBasicMaterial color={stripeColor} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} position={[-width * 0.505, 0, 0]}>
        <ringGeometry args={[radius * 0.62, radius * 0.78, 24]} />
        <meshBasicMaterial color={stripeColor} side={THREE.DoubleSide} />
      </mesh>
      {/* Wheel hub rim */}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[radius * 0.56, radius * 0.56, width * 1.02, 14]} />
        <meshStandardMaterial color="#2a2f3d" roughness={0.35} metalness={0.78} />
      </mesh>
      {/* Cross spoke bar to make rotation unmistakable */}
      <mesh>
        <boxGeometry args={[width * 1.04, radius * 0.92, radius * 0.16]} />
        <meshStandardMaterial color="#64748b" roughness={0.4} metalness={0.8} />
      </mesh>
      <mesh>
        <boxGeometry args={[width * 1.04, radius * 0.16, radius * 0.92]} />
        <meshStandardMaterial color="#64748b" roughness={0.4} metalness={0.8} />
      </mesh>
    </group>
  );
}

/**
 * Original procedural open-wheel Formula race car (1 unit = 1m).
 * Car faces +Z forward so tangent alignment via lookAt(nextPoint) is exact.
 */
export function F1CarModel({
  compound = 'MEDIUM',
  speedMsRef,
  steerAngleRef,
  rollAngleRef,
  isPlaying = true,
  hideHelmetForCockpit = false,
}: F1CarModelProps) {
  const chassisRef = useRef<THREE.Group>(null);
  const flSteerRef = useRef<THREE.Group>(null);
  const frSteerRef = useRef<THREE.Group>(null);
  const flSpinRef = useRef<THREE.Group>(null);
  const frSpinRef = useRef<THREE.Group>(null);
  const rlSpinRef = useRef<THREE.Group>(null);
  const rrSpinRef = useRef<THREE.Group>(null);
  const rainLedRef = useRef<THREE.MeshStandardMaterial>(null);

  const reducedMotion = Boolean(useReducedMotion());
  const stripeColor = useMemo(() => COMPOUND_STRIPE[compound.toUpperCase()] ?? '#f59e0b', [compound]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const liveSpeed = speedMsRef?.current ?? 60;
    const liveSteer = steerAngleRef?.current ?? 0;
    const liveRoll = rollAngleRef?.current ?? 0;

    // Front wheel steering smoothly clamped
    const targetSteer = THREE.MathUtils.clamp(liveSteer, -0.42, 0.42);
    if (flSteerRef.current) {
      flSteerRef.current.rotation.y = THREE.MathUtils.lerp(flSteerRef.current.rotation.y, targetSteer, 0.18);
    }
    if (frSteerRef.current) {
      frSteerRef.current.rotation.y = THREE.MathUtils.lerp(frSteerRef.current.rotation.y, targetSteer, 0.18);
    }

    // Wheel spin proportional to linear speed / radius (visual scale 0.36m)
    if (!reducedMotion && isPlaying) {
      const spinDelta = ((liveSpeed * dt) / 0.36) * 0.25;
      if (flSpinRef.current) flSpinRef.current.rotation.x += spinDelta;
      if (frSpinRef.current) frSpinRef.current.rotation.x += spinDelta;
      if (rlSpinRef.current) rlSpinRef.current.rotation.x += spinDelta;
      if (rrSpinRef.current) rrSpinRef.current.rotation.x += spinDelta;
    }

    // Subtle suspension heave + idle pit-box micro-vibration + corner roll
    if (chassisRef.current && !reducedMotion) {
      const heave = isPlaying ? Math.sin(t * 14) * 0.006 : Math.sin(t * 6) * 0.003;
      const idlePitch = isPlaying ? 0 : Math.sin(t * 3.2) * 0.003;
      chassisRef.current.position.y = heave;
      chassisRef.current.rotation.z = THREE.MathUtils.lerp(chassisRef.current.rotation.z, liveRoll, 0.12);
      chassisRef.current.rotation.x = idlePitch;
    }

    // Rear FIA rain light gentle pulse
    if (rainLedRef.current && !reducedMotion) {
      rainLedRef.current.emissiveIntensity = 1.2 + Math.sin(t * 6.0) * 0.7;
    }
  });

  return (
    <group>
      {/* Sprung chassis body */}
      <group ref={chassisRef}>
        {/* Carbon stepped underfloor + splitter */}
        <mesh position={[0, 0.09, -0.05]}>
          <boxGeometry args={[1.48, 0.04, 3.85]} />
          <meshStandardMaterial color="#10131a" roughness={0.65} metalness={0.35} />
        </mesh>
        {/* Rear diffuser strakes */}
        <mesh position={[0, 0.14, -2.02]} rotation={[-0.22, 0, 0]}>
          <boxGeometry args={[1.05, 0.11, 0.45]} />
          <meshStandardMaterial color="#151822" roughness={0.6} metalness={0.4} />
        </mesh>

        {/* Main monocoque survival cell + tapered nose cone */}
        <mesh position={[0, 0.28, 0.15]}>
          <boxGeometry args={[0.56, 0.34, 2.55]} />
          <meshStandardMaterial color="#d90700" roughness={0.28} metalness={0.55} />
        </mesh>
        <mesh position={[0, 0.22, 1.85]} rotation={[0.1, 0, 0]}>
          <boxGeometry args={[0.32, 0.18, 1.25]} />
          <meshStandardMaterial color="#d90700" roughness={0.28} metalness={0.55} />
        </mesh>
        {/* Nose tip accent */}
        <mesh position={[0, 0.16, 2.48]}>
          <boxGeometry args={[0.24, 0.1, 0.25]} />
          <meshStandardMaterial color="#141720" roughness={0.45} metalness={0.4} />
        </mesh>

        {/* Engine cover & airbox roll hoop */}
        <mesh position={[0, 0.56, -0.65]}>
          <boxGeometry args={[0.42, 0.34, 1.55]} />
          <meshStandardMaterial color="#131620" roughness={0.38} metalness={0.45} />
        </mesh>
        {/* Shark fin */}
        <mesh position={[0, 0.72, -1.25]}>
          <boxGeometry args={[0.03, 0.28, 0.95]} />
          <meshStandardMaterial color="#d90700" roughness={0.32} metalness={0.5} />
        </mesh>

        {/* Sculpted left & right sidepods */}
        <mesh position={[-0.5, 0.27, -0.35]}>
          <boxGeometry args={[0.46, 0.28, 1.85]} />
          <meshStandardMaterial color="#d90700" roughness={0.3} metalness={0.52} />
        </mesh>
        <mesh position={[0.5, 0.27, -0.35]}>
          <boxGeometry args={[0.46, 0.28, 1.85]} />
          <meshStandardMaterial color="#d90700" roughness={0.3} metalness={0.52} />
        </mesh>
        {/* White sidepod racing pinstripe */}
        <mesh position={[-0.735, 0.3, -0.35]}>
          <boxGeometry args={[0.015, 0.05, 1.7]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.4} />
        </mesh>
        <mesh position={[0.735, 0.3, -0.35]}>
          <boxGeometry args={[0.015, 0.05, 1.7]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.4} />
        </mesh>

        {/* Cockpit Halo safety hoop & driver helmet */}
        <mesh position={[0, 0.49, 0.34]} rotation={[Math.PI * 0.44, 0, 0]}>
          <torusGeometry args={[0.27, 0.032, 10, 22, Math.PI]} />
          <meshStandardMaterial color="#1f2430" roughness={0.35} metalness={0.75} />
        </mesh>
        <mesh position={[0, 0.44, 0.56]} rotation={[0.45, 0, 0]}>
          <cylinderGeometry args={[0.024, 0.028, 0.28, 8]} />
          <meshStandardMaterial color="#1f2430" roughness={0.35} metalness={0.75} />
        </mesh>
        {/* Driver helmet (hidden in cockpit camera to prevent interior clipping) */}
        {!hideHelmetForCockpit && (
          <mesh position={[0, 0.48, 0.16]}>
            <sphereGeometry args={[0.145, 16, 16]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.2} metalness={0.35} />
          </mesh>
        )}

        {/* Front Wing assembly */}
        <mesh position={[0, 0.12, 2.38]}>
          <boxGeometry args={[1.92, 0.04, 0.46]} />
          <meshStandardMaterial color="#141720" roughness={0.45} metalness={0.45} />
        </mesh>
        <mesh position={[0, 0.18, 2.26]} rotation={[0.25, 0, 0]}>
          <boxGeometry args={[1.84, 0.03, 0.22]} />
          <meshStandardMaterial color="#e10600" roughness={0.32} metalness={0.45} />
        </mesh>
        {/* Front wing endplates */}
        <mesh position={[-0.96, 0.2, 2.34]}>
          <boxGeometry args={[0.03, 0.22, 0.54]} />
          <meshStandardMaterial color="#d90700" roughness={0.35} />
        </mesh>
        <mesh position={[0.96, 0.2, 2.34]}>
          <boxGeometry args={[0.03, 0.22, 0.54]} />
          <meshStandardMaterial color="#d90700" roughness={0.35} />
        </mesh>

        {/* Rear Wing + DRS flap + Swan-neck pylons */}
        <mesh position={[-0.14, 0.68, -1.78]}>
          <boxGeometry args={[0.03, 0.44, 0.22]} />
          <meshStandardMaterial color="#181c26" roughness={0.4} metalness={0.6} />
        </mesh>
        <mesh position={[0.14, 0.68, -1.78]}>
          <boxGeometry args={[0.03, 0.44, 0.22]} />
          <meshStandardMaterial color="#181c26" roughness={0.4} metalness={0.6} />
        </mesh>
        <mesh position={[0, 0.88, -1.86]} rotation={[-0.18, 0, 0]}>
          <boxGeometry args={[1.18, 0.04, 0.34]} />
          <meshStandardMaterial color="#141720" roughness={0.4} metalness={0.4} />
        </mesh>
        <mesh position={[0, 0.96, -1.96]} rotation={[-0.45, 0, 0]}>
          <boxGeometry args={[1.16, 0.03, 0.18]} />
          <meshStandardMaterial color="#e10600" roughness={0.3} metalness={0.5} />
        </mesh>
        {/* Rear wing endplates */}
        <mesh position={[-0.6, 0.78, -1.86]}>
          <boxGeometry args={[0.03, 0.5, 0.48]} />
          <meshStandardMaterial color="#141720" roughness={0.45} />
        </mesh>
        <mesh position={[0.6, 0.78, -1.86]}>
          <boxGeometry args={[0.03, 0.5, 0.48]} />
          <meshStandardMaterial color="#141720" roughness={0.45} />
        </mesh>

        {/* Rear FIA LED Light */}
        <mesh position={[0, 0.28, -2.14]}>
          <boxGeometry args={[0.08, 0.12, 0.04]} />
          <meshStandardMaterial ref={rainLedRef} color="#e10600" emissive="#e10600" emissiveIntensity={1.4} />
        </mesh>

        {/* Suspension wishbones (front & rear) */}
        {[1.45, -1.48].map((zPos, i) => (
          <mesh key={i} position={[0, 0.29, zPos]}>
            <boxGeometry args={[1.55, 0.03, 0.07]} />
            <meshStandardMaterial color="#242936" roughness={0.4} metalness={0.75} />
          </mesh>
        ))}
      </group>

      {/* Four Articulated Wheels (Front narrower, Rear wider) */}
      <group position={[-0.86, 0.34, 1.45]} ref={flSteerRef}>
        <group ref={flSpinRef}>
          <WheelAssembly width={0.31} radius={0.34} stripeColor={stripeColor} />
        </group>
      </group>
      <group position={[0.86, 0.34, 1.45]} ref={frSteerRef}>
        <group ref={frSpinRef}>
          <WheelAssembly width={0.31} radius={0.34} stripeColor={stripeColor} />
        </group>
      </group>
      <group position={[-0.89, 0.36, -1.48]}>
        <group ref={rlSpinRef}>
          <WheelAssembly width={0.4} radius={0.36} stripeColor={stripeColor} />
        </group>
      </group>
      <group position={[0.89, 0.36, -1.48]}>
        <group ref={rrSpinRef}>
          <WheelAssembly width={0.4} radius={0.36} stripeColor={stripeColor} />
        </group>
      </group>
    </group>
  );
}
