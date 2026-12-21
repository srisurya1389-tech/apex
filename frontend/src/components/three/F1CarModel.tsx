import { MutableRefObject, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useReducedMotion } from 'framer-motion';
import * as THREE from 'three';
import { ChassisBody } from './car/ChassisBody';
import { CockpitHalo } from './car/CockpitHalo';
import { Suspension } from './car/Suspension';
import { WheelAssembly } from './car/Wheels';
import { WindTunnelOverlay } from './car/WindTunnelOverlay';
import { FloorDiffuser, FrontWing, RearWing } from './car/WingsAndFloor';
import type { CarPartId } from './car/types';

export type { CarPartId } from './car/types';
export { CAR_PART_ORDER, CAR_PART_SPECS } from './car/types';

export interface F1CarModelProps {
  compound?: string;
  speedMsRef?: MutableRefObject<number>;
  steerAngleRef?: MutableRefObject<number>;
  rollAngleRef?: MutableRefObject<number>;
  pitchAngleRef?: MutableRefObject<number>;
  brakePct?: number;
  isPlaying?: boolean;
  hideHelmetForCockpit?: boolean;
  selectedPart?: CarPartId | null;
  hoveredPart?: CarPartId | null;
  onSelectPart?: (part: CarPartId) => void;
  onHoverPart?: (part: CarPartId | null) => void;
  showWindTunnel?: boolean;
}

const COMPOUND_STRIPE: Record<string, string> = {
  SOFT: '#E10600',
  MEDIUM: '#f59e0b',
  HARD: '#F2F4F7',
  INTERMEDIATE: '#10b981',
  WET: '#38bdf8',
};

/**
 * Engineered procedural open-wheel Formula race car (1 unit = 1m).
 * Car faces +Z forward with tyres resting cleanly on y = 0.
 */
export function F1CarModel({
  compound = 'MEDIUM',
  speedMsRef,
  steerAngleRef,
  rollAngleRef,
  pitchAngleRef,
  brakePct = 0,
  isPlaying = true,
  hideHelmetForCockpit = false,
  selectedPart = null,
  hoveredPart = null,
  onSelectPart,
  onHoverPart,
  showWindTunnel = false,
}: F1CarModelProps) {
  const chassisRef = useRef<THREE.Group>(null);
  const flSteerRef = useRef<THREE.Group>(null);
  const frSteerRef = useRef<THREE.Group>(null);
  const flSpinRef = useRef<THREE.Group>(null);
  const frSpinRef = useRef<THREE.Group>(null);
  const rlSpinRef = useRef<THREE.Group>(null);
  const rrSpinRef = useRef<THREE.Group>(null);

  const reducedMotion = Boolean(useReducedMotion());
  const stripeColor = useMemo(() => COMPOUND_STRIPE[compound.toUpperCase()] ?? '#f59e0b', [compound]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const liveSpeed = speedMsRef?.current ?? 60;
    const liveSteer = steerAngleRef?.current ?? 0;
    const liveRoll = rollAngleRef?.current ?? 0;
    const livePitch = pitchAngleRef?.current ?? 0;

    // Front wheel steering smoothly clamped
    const targetSteer = THREE.MathUtils.clamp(liveSteer, -0.44, 0.44);
    if (flSteerRef.current) {
      flSteerRef.current.rotation.y = THREE.MathUtils.lerp(flSteerRef.current.rotation.y, targetSteer, 0.22);
    }
    if (frSteerRef.current) {
      frSteerRef.current.rotation.y = THREE.MathUtils.lerp(frSteerRef.current.rotation.y, targetSteer, 0.22);
    }

    // Wheel rotation proportional to v / r
    if (!reducedMotion && isPlaying && liveSpeed > 0.2) {
      const spinFront = (liveSpeed * dt) / 0.36;
      const spinRear = (liveSpeed * dt) / 0.365;
      if (flSpinRef.current) flSpinRef.current.rotation.x += spinFront;
      if (frSpinRef.current) frSpinRef.current.rotation.x += spinFront;
      if (rlSpinRef.current) rlSpinRef.current.rotation.x += spinRear;
      if (rrSpinRef.current) rrSpinRef.current.rotation.x += spinRear;
    }

    // Suspension heave + cornering roll + braking/acceleration pitch + idle pit-box micro-vibration
    if (chassisRef.current && !reducedMotion) {
      const heave = isPlaying ? Math.sin(t * 15) * 0.005 : Math.sin(t * 5.2) * 0.0025;
      const idlePitch = isPlaying ? 0 : Math.sin(t * 3.1) * 0.0025;
      chassisRef.current.position.y = heave;
      chassisRef.current.rotation.z = THREE.MathUtils.lerp(chassisRef.current.rotation.z, liveRoll, 0.14);
      chassisRef.current.rotation.x = THREE.MathUtils.lerp(chassisRef.current.rotation.x, livePitch + idlePitch, 0.14);
    }
  });

  const brakeGlow = Math.max(0, Math.min(1, (brakePct - 25) / 75));
  const liveSpeedKmh = (speedMsRef?.current ?? 60) * 3.6;

  return (
    <group>
      {/* Sprung aerodynamic monocoque + wings + floor + suspension + cockpit */}
      <group ref={chassisRef}>
        <FloorDiffuser
          selectedPart={selectedPart}
          hoveredPart={hoveredPart}
          onSelectPart={onSelectPart}
          onHoverPart={onHoverPart}
        />
        <ChassisBody
          selectedPart={selectedPart}
          hoveredPart={hoveredPart}
          onSelectPart={onSelectPart}
          onHoverPart={onHoverPart}
        />
        <FrontWing
          selectedPart={selectedPart}
          hoveredPart={hoveredPart}
          onSelectPart={onSelectPart}
          onHoverPart={onHoverPart}
        />
        <RearWing
          selectedPart={selectedPart}
          hoveredPart={hoveredPart}
          onSelectPart={onSelectPart}
          onHoverPart={onHoverPart}
        />
        <CockpitHalo
          hideHelmetForCockpit={hideHelmetForCockpit}
          selectedPart={selectedPart}
          hoveredPart={hoveredPart}
          onSelectPart={onSelectPart}
          onHoverPart={onHoverPart}
        />
        <Suspension
          selectedPart={selectedPart}
          hoveredPart={hoveredPart}
          onSelectPart={onSelectPart}
          onHoverPart={onHoverPart}
        />
      </group>

      {/* Four Articulated Racing Wheels (Front narrower, Rear wider, tyres resting on y = 0) */}
      <group position={[0.83, 0.36, 1.68]} ref={flSteerRef}>
        <group ref={flSpinRef}>
          <WheelAssembly
            width={0.305}
            radius={0.36}
            stripeColor={stripeColor}
            isLeft
            isFront
            brakeGlow={brakeGlow}
            selectedPart={selectedPart}
            hoveredPart={hoveredPart}
            onSelectPart={onSelectPart}
            onHoverPart={onHoverPart}
          />
        </group>
      </group>
      <group position={[-0.83, 0.36, 1.68]} ref={frSteerRef}>
        <group ref={frSpinRef}>
          <WheelAssembly
            width={0.305}
            radius={0.36}
            stripeColor={stripeColor}
            isLeft={false}
            isFront
            brakeGlow={brakeGlow}
            selectedPart={selectedPart}
            hoveredPart={hoveredPart}
            onSelectPart={onSelectPart}
            onHoverPart={onHoverPart}
          />
        </group>
      </group>
      <group position={[0.83, 0.365, -1.62]}>
        <group ref={rlSpinRef}>
          <WheelAssembly
            width={0.405}
            radius={0.365}
            stripeColor={stripeColor}
            isLeft
            isFront={false}
            brakeGlow={brakeGlow}
            selectedPart={selectedPart}
            hoveredPart={hoveredPart}
            onSelectPart={onSelectPart}
            onHoverPart={onHoverPart}
          />
        </group>
      </group>
      <group position={[-0.83, 0.365, -1.62]}>
        <group ref={rrSpinRef}>
          <WheelAssembly
            width={0.405}
            radius={0.365}
            stripeColor={stripeColor}
            isLeft={false}
            isFront={false}
            brakeGlow={brakeGlow}
            selectedPart={selectedPart}
            hoveredPart={hoveredPart}
            onSelectPart={onSelectPart}
            onHoverPart={onHoverPart}
          />
        </group>
      </group>

      {showWindTunnel && <WindTunnelOverlay speedKmh={liveSpeedKmh} isPlaying={isPlaying} />}
    </group>
  );
}
