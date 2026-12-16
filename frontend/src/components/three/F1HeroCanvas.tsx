import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useReducedMotion } from 'framer-motion';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { F1CarModel } from './F1CarModel';
import type { CircuitTrackData } from '../../types';

export interface TelemetryHudSample {
  progressPct: number;
  speedKmh: number;
  sector: 1 | 2 | 3;
}

interface F1HeroCanvasProps {
  track: CircuitTrackData | null;
  compound?: string;
  isPlaying: boolean;
  speedMultiplier: number;
  cameraMode: 'chase' | 'orbit';
  resetNonce: number;
  onHudUpdate?: (sample: TelemetryHudSample) => void;
}

const TRACK_WORLD_SCALE = 48;

function buildFallbackCircle(): { pts: THREE.Vector3[]; speeds: number[]; s1End: number; s2End: number } {
  const pts: THREE.Vector3[] = [];
  const speeds: number[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * 18, 0, Math.sin(a) * 12));
    speeds.push(210 + Math.cos(a * 2) * 55);
  }
  return { pts, speeds, s1End: 0.33, s2End: 0.66 };
}

function buildTrackRibbonGeometry(curve: THREE.CatmullRomCurve3, segments = 240, halfWidth = 1.35): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPointAt(t % 1);
    const tan = curve.getTangentAt(t % 1).normalize();
    side.crossVectors(tan, up).normalize();

    const left = pt.clone().addScaledVector(side, -halfWidth);
    const right = pt.clone().addScaledVector(side, halfWidth);
    positions.push(left.x, 0.015, left.z, right.x, 0.015, right.z);

    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

function buildSectorCenterLine(curve: THREE.CatmullRomCurve3, tStart: number, tEnd: number, steps = 64): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = (tStart + (tEnd - tStart) * (i / steps)) % 1;
    const p = curve.getPointAt(t);
    pts.push(new THREE.Vector3(p.x, 0.04, p.z));
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

interface SceneContentProps {
  track: CircuitTrackData | null;
  compound?: string;
  isPlaying: boolean;
  speedMultiplier: number;
  cameraMode: 'chase' | 'orbit';
  resetNonce: number;
  onHudUpdate?: (sample: TelemetryHudSample) => void;
}

function CircuitScene({
  track,
  compound,
  isPlaying,
  speedMultiplier,
  cameraMode,
  resetNonce,
  onHudUpdate,
}: SceneContentProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const carGroupRef = useRef<THREE.Group>(null);
  const progressRef = useRef(0);
  const hudTimerRef = useRef(0);
  const steerRef = useRef(0);
  const rollRef = useRef(0);
  const speedMsRef = useRef(60);
  const { camera } = useThree();
  const reducedMotion = Boolean(useReducedMotion());

  const { curve, speeds, s1End, s2End } = useMemo(() => {
    if (!track || track.x.length < 8 || track.y.length < 8) {
      const fb = buildFallbackCircle();
      return {
        curve: new THREE.CatmullRomCurve3(fb.pts, true, 'catmullrom', 0.5),
        speeds: fb.speeds,
        s1End: fb.s1End,
        s2End: fb.s2End,
      };
    }
    const pts: THREE.Vector3[] = [];
    // Sample up to ~90 evenly spaced vertices for clean spline smoothing
    const step = Math.max(1, Math.floor(track.x.length / 90));
    for (let i = 0; i < track.x.length; i += step) {
      const wx = (track.x[i] - 0.5) * TRACK_WORLD_SCALE;
      const wz = (track.y[i] - 0.5) * TRACK_WORLD_SCALE;
      pts.push(new THREE.Vector3(wx, 0, wz));
    }
    return {
      curve: new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5),
      speeds: track.speed_kmh,
      s1End: track.sectors?.[0] ?? 0.33,
      s2End: track.sectors?.[1] ?? 0.66,
    };
  }, [track]);

  const ribbonGeo = useMemo(() => buildTrackRibbonGeometry(curve, 240, 1.35), [curve]);
  const s1Geo = useMemo(() => buildSectorCenterLine(curve, 0, s1End, 70), [curve, s1End]);
  const s2Geo = useMemo(() => buildSectorCenterLine(curve, s1End, s2End, 70), [curve, s1End, s2End]);
  const s3Geo = useMemo(() => buildSectorCenterLine(curve, s2End, 1.0, 70), [curve, s2End]);

  // Explicit Three.js geometry disposal on circuit change or unmount
  useEffect(() => {
    return () => {
      ribbonGeo.dispose();
      s1Geo.dispose();
      s2Geo.dispose();
      s3Geo.dispose();
    };
  }, [ribbonGeo, s1Geo, s2Geo, s3Geo]);

  const startPose = useMemo(() => {
    const p0 = curve.getPointAt(0);
    const p1 = curve.getPointAt(0.01);
    return { p0, p1 };
  }, [curve]);

  // Reset camera cleanly when user hits Reset or switches GP
  useEffect(() => {
    const t = progressRef.current;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    if (cameraMode === 'chase') {
      camera.position.copy(pt).addScaledVector(tan, -6.4).add(new THREE.Vector3(0, 2.7, 0));
      controlsRef.current?.target.copy(pt).add(new THREE.Vector3(0, 0.5, 0));
    } else {
      camera.position.set(0, 26, 28);
      controlsRef.current?.target.set(0, 0, 0);
    }
    controlsRef.current?.update();
  }, [resetNonce, cameraMode, curve, camera]);

  const lookTargetVec = useMemo(() => new THREE.Vector3(), []);
  const desiredCamPos = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = progressRef.current;
    const speedIdx = Math.min(speeds.length - 1, Math.floor(t * speeds.length));
    const currSpeedKmh = speeds[speedIdx] ?? 220;
    const currSpeedMs = currSpeedKmh / 3.6;
    speedMsRef.current = currSpeedMs;

    // Advance car smoothly along actual circuit spline proportional to instantaneous speed
    if (isPlaying && !reducedMotion) {
      const baseRate = 0.028 * (currSpeedKmh / 220) * speedMultiplier;
      progressRef.current = (t + baseRate * dt) % 1;
    }

    const pNow = curve.getPointAt(progressRef.current);
    const tanNow = curve.getTangentAt(progressRef.current).normalize();
    const tanAhead = curve.getTangentAt((progressRef.current + 0.012) % 1).normalize();

    // Compute signed bend angle for front wheel steer & lateral chassis roll
    const crossY = tanNow.x * tanAhead.z - tanNow.z * tanAhead.x;
    steerRef.current = THREE.MathUtils.clamp(-crossY * 2.4, -0.4, 0.4);
    rollRef.current = THREE.MathUtils.clamp(crossY * 0.35, -0.05, 0.05);

    if (carGroupRef.current) {
      carGroupRef.current.position.copy(pNow);
      lookTargetVec.copy(pNow).add(tanNow);
      carGroupRef.current.lookAt(lookTargetVec);
    }

    if (cameraMode === 'chase' && controlsRef.current) {
      desiredCamPos.copy(pNow).addScaledVector(tanNow, -6.2).add(new THREE.Vector3(0, 2.55, 0));
      camera.position.lerp(desiredCamPos, 0.06);
      controlsRef.current.target.lerp(pNow.clone().add(new THREE.Vector3(0, 0.55, 0)), 0.12);
      controlsRef.current.update();
    }

    hudTimerRef.current += dt;
    if (onHudUpdate && hudTimerRef.current >= 0.12) {
      hudTimerRef.current = 0;
      const pct = Math.round(progressRef.current * 100);
      const sector: 1 | 2 | 3 = progressRef.current <= s1End ? 1 : progressRef.current <= s2End ? 2 : 3;
      onHudUpdate({
        progressPct: pct,
        speedKmh: Math.round(currSpeedKmh),
        sector,
      });
    }
  });

  const s1Mat = useMemo(() => new THREE.LineBasicMaterial({ color: '#22c55e' }), []);
  const s2Mat = useMemo(() => new THREE.LineBasicMaterial({ color: '#3b82f6' }), []);
  const s3Mat = useMemo(() => new THREE.LineBasicMaterial({ color: '#e10600' }), []);
  const s1Line = useMemo(() => new THREE.Line(s1Geo, s1Mat), [s1Geo, s1Mat]);
  const s2Line = useMemo(() => new THREE.Line(s2Geo, s2Mat), [s2Geo, s2Mat]);
  const s3Line = useMemo(() => new THREE.Line(s3Geo, s3Mat), [s3Geo, s3Mat]);

  useEffect(() => {
    return () => {
      s1Mat.dispose();
      s2Mat.dispose();
      s3Mat.dispose();
    };
  }, [s1Mat, s2Mat, s3Mat]);

  return (
    <>
      <color attach="background" args={['#080a0f']} />
      <fog attach="fog" args={['#080a0f', 28, 72]} />

      <ambientLight intensity={0.65} />
      <directionalLight position={[18, 28, 16]} intensity={1.35} color="#ffffff" />
      <directionalLight position={[-16, 10, -14]} intensity={0.6} color="#e10600" />
      <hemisphereLight args={['#38bdf8', '#090a0f', 0.35]} />

      {/* Ground telemetry grid */}
      <gridHelper args={[72, 36, '#23293a', '#141824']} position={[0, -0.01, 0]} />

      {/* Circuit ribbon */}
      <mesh geometry={ribbonGeo}>
        <meshStandardMaterial color="#181b24" roughness={0.85} metalness={0.1} side={THREE.DoubleSide} />
      </mesh>

      {/* Sector 1, 2, 3 glowing track lines */}
      <primitive object={s1Line} />
      <primitive object={s2Line} />
      <primitive object={s3Line} />

      {/* Start/Finish line marker */}
      <mesh
        position={[startPose.p0.x, 0.04, startPose.p0.z]}
        rotation={[0, Math.atan2(startPose.p1.x - startPose.p0.x, startPose.p1.z - startPose.p0.z), 0]}
      >
        <boxGeometry args={[2.8, 0.04, 0.25]} />
        <meshBasicMaterial color="#f8fafc" />
      </mesh>

      {/* Procedural open-wheel F1 car scaled 0.56x cleanly relative to ribbon width */}
      <group ref={carGroupRef} scale={[0.56, 0.56, 0.56]}>
        <F1CarModel
          compound={compound}
          speedMsRef={speedMsRef}
          steerAngleRef={steerRef}
          rollAngleRef={rollRef}
          isPlaying={isPlaying}
        />
      </group>

      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.08}
        minDistance={2.4}
        maxDistance={46}
        maxPolarAngle={Math.PI * 0.47}
      />
    </>
  );
}

export default function F1HeroCanvas(props: F1HeroCanvasProps) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [-4, 2.7, -5], fov: 44, near: 0.1, far: 120 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      className="h-full w-full block"
    >
      <CircuitScene {...props} />
    </Canvas>
  );
}
