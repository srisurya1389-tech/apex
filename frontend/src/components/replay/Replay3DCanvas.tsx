import { MutableRefObject, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useReducedMotion } from 'framer-motion';
import * as THREE from 'three';
import { F1CarModel } from '../three/F1CarModel';
import type { ReplayCameraMode, ReplayFrame, ReplaySessionData } from '../../types';

interface Replay3DCanvasProps {
  sessionData: ReplaySessionData | null;
  cameraMode: ReplayCameraMode;
  compound?: string;
  isPlaying: boolean;
  playbackSpeed: number;
  timeRef: MutableRefObject<number>;
  onTimelineTick: (newTimeS: number, activeFrame: ReplayFrame | null) => void;
}

const TRACK_WORLD_SCALE = 54;

function buildFallbackPts(): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * 18, 0, Math.sin(a) * 12));
  }
  return pts;
}

function buildRibbon(curve: THREE.CatmullRomCurve3, segments = 220, halfWidth = 1.3): THREE.BufferGeometry {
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
      const b = i * 2;
      indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildSectorLine(curve: THREE.CatmullRomCurve3, start: number, end: number, steps = 64): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = (start + (end - start) * (i / steps)) % 1;
    const p = curve.getPointAt(u);
    pts.push(new THREE.Vector3(p.x, 0.04, p.z));
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

function ReplayScene({
  sessionData,
  cameraMode,
  compound,
  isPlaying,
  playbackSpeed,
  timeRef,
  onTimelineTick,
}: Replay3DCanvasProps) {
  const carRef = useRef<THREE.Group>(null);
  const steerRef = useRef(0);
  const rollRef = useRef(0);
  const pitchRef = useRef(0);
  const speedMsRef = useRef(60);
  const lastUiSyncRef = useRef(0);
  const { camera } = useThree();
  const reducedMotion = Boolean(useReducedMotion());

  const { curve, frames, durationS, s1End, s2End } = useMemo(() => {
    const frms = sessionData?.frames ?? [];
    const dur = sessionData?.duration_s && sessionData.duration_s > 0 ? sessionData.duration_s : 88;
    const s1 = sessionData?.sectors?.[0] ?? 0.33;
    const s2 = sessionData?.sectors?.[1] ?? 0.66;

    if (frms.length < 8) {
      return {
        curve: new THREE.CatmullRomCurve3(buildFallbackPts(), true, 'catmullrom', 0.5),
        frames: frms,
        durationS: dur,
        s1End: s1,
        s2End: s2,
      };
    }
    const step = Math.max(1, Math.floor(frms.length / 95));
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < frms.length; i += step) {
      pts.push(new THREE.Vector3((frms[i].x - 0.5) * TRACK_WORLD_SCALE, 0, (frms[i].y - 0.5) * TRACK_WORLD_SCALE));
    }
    return {
      curve: new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5),
      frames: frms,
      durationS: dur,
      s1End: s1,
      s2End: s2,
    };
  }, [sessionData]);

  const ribbonGeo = useMemo(() => buildRibbon(curve), [curve]);
  const s1Geo = useMemo(() => buildSectorLine(curve, 0, s1End), [curve, s1End]);
  const s2Geo = useMemo(() => buildSectorLine(curve, s1End, s2End), [curve, s1End, s2End]);
  const s3Geo = useMemo(() => buildSectorLine(curve, s2End, 1.0), [curve, s2End]);

  const s1Mat = useMemo(() => new THREE.LineBasicMaterial({ color: '#22c55e' }), []);
  const s2Mat = useMemo(() => new THREE.LineBasicMaterial({ color: '#3b82f6' }), []);
  const s3Mat = useMemo(() => new THREE.LineBasicMaterial({ color: '#e10600' }), []);

  const s1Line = useMemo(() => new THREE.Line(s1Geo, s1Mat), [s1Geo, s1Mat]);
  const s2Line = useMemo(() => new THREE.Line(s2Geo, s2Mat), [s2Geo, s2Mat]);
  const s3Line = useMemo(() => new THREE.Line(s3Geo, s3Mat), [s3Geo, s3Mat]);

  useEffect(() => {
    return () => {
      ribbonGeo.dispose();
      s1Geo.dispose();
      s2Geo.dispose();
      s3Geo.dispose();
      s1Mat.dispose();
      s2Mat.dispose();
      s3Mat.dispose();
    };
  }, [ribbonGeo, s1Geo, s2Geo, s3Geo, s1Mat, s2Mat, s3Mat]);

  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const desiredCamPos = useMemo(() => new THREE.Vector3(), []);
  const desiredLook = useMemo(() => new THREE.Vector3(), []);
  const sideVec = useMemo(() => new THREE.Vector3(), []);
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const startPos = useMemo(() => curve.getPointAt(0), [curve]);
  const startNext = useMemo(() => curve.getPointAt(0.01), [curve]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    if (isPlaying && !reducedMotion) {
      // Visual lap playback rate scaled so 1x walks smoothly through the historical lap timeline
      const nextTime = timeRef.current + dt * playbackSpeed * 2.5;
      timeRef.current = nextTime >= durationS ? nextTime % durationS : nextTime;
    }

    const u = Math.max(0, Math.min(0.9999, timeRef.current / Math.max(1, durationS)));
    const fIdx = frames.length ? Math.min(frames.length - 1, Math.floor(u * frames.length)) : -1;
    const prevIdx = Math.max(0, fIdx - 1);
    const frame = fIdx >= 0 ? frames[fIdx] : null;
    const prevFrame = fIdx >= 0 ? frames[prevIdx] : null;
    const spdKmh = frame?.speed_kmh ?? 215;
    const prevSpdKmh = prevFrame?.speed_kmh ?? spdKmh;
    speedMsRef.current = spdKmh / 3.6;

    const brakePct = frame?.brake_pct ?? (spdKmh < prevSpdKmh - 4 ? Math.min(100, (prevSpdKmh - spdKmh) * 6) : 0);
    const throttlePct = frame?.throttle_pct ?? (spdKmh > prevSpdKmh + 2 ? 90 : 50);
    // Longitudinal braking nose-dive (+pitch around X) vs acceleration squat (-pitch)
    pitchRef.current = THREE.MathUtils.clamp((brakePct / 100) * 0.028 - (throttlePct / 100) * 0.012, -0.02, 0.032);

    const pNow = curve.getPointAt(u);
    const tanNow = curve.getTangentAt(u).normalize();
    const tanAhead = curve.getTangentAt((u + 0.012) % 1).normalize();
    sideVec.crossVectors(tanNow, upVec).normalize();
    const crossY = tanNow.x * tanAhead.z - tanNow.z * tanAhead.x;
    steerRef.current = THREE.MathUtils.clamp(-crossY * 2.6, -0.42, 0.42);
    rollRef.current = THREE.MathUtils.clamp(crossY * 0.42, -0.055, 0.055);

    if (carRef.current) {
      carRef.current.position.set(pNow.x, 0.015, pNow.z);
      lookTarget.set(pNow.x + tanNow.x, 0.015, pNow.z + tanNow.z);
      carRef.current.lookAt(lookTarget);
    }

    // Three Distinct Engineered 3D Camera Views
    const cam = camera as THREE.PerspectiveCamera;
    if (cameraMode === 'driver') {
      // 1. DRIVER VIEW: Cockpit perspective showing Halo center pylon, nose, steering front tyres, and track ahead
      desiredCamPos.copy(pNow).addScaledVector(tanNow, 0.04).addScaledVector(upVec, 0.48);
      desiredLook.copy(pNow).addScaledVector(tanNow, 5.8).addScaledVector(upVec, 0.25);
      if (Math.abs(cam.fov - 66) > 0.5) {
        cam.fov = 66;
        cam.updateProjectionMatrix();
      }
      camera.position.lerp(desiredCamPos, 0.55);
      camera.lookAt(desiredLook);
    } else if (cameraMode === 'front') {
      // 2. FRONT VIEW: Front 3/4 view showcasing front wing, nose cone, front tyres, suspension, and cockpit/halo
      desiredCamPos
        .copy(pNow)
        .addScaledVector(tanNow, 3.85)
        .addScaledVector(sideVec, 0.48)
        .addScaledVector(upVec, 0.92);
      desiredLook.copy(pNow).addScaledVector(tanNow, 0.2).addScaledVector(upVec, 0.28);
      if (Math.abs(cam.fov - 42) > 0.5) {
        cam.fov = 42;
        cam.updateProjectionMatrix();
      }
      camera.position.lerp(desiredCamPos, 0.24);
      camera.lookAt(desiredLook);
    } else {
      // 3. CAR VIEW (DEFAULT): Balanced 3/4 chase perspective showing the complete open-wheel car and track corners
      desiredCamPos
        .copy(pNow)
        .addScaledVector(tanNow, -4.3)
        .addScaledVector(sideVec, 0.52)
        .addScaledVector(upVec, 1.62);
      desiredLook.copy(pNow).addScaledVector(tanNow, 0.75).addScaledVector(upVec, 0.30);
      if (Math.abs(cam.fov - 44) > 0.5) {
        cam.fov = 44;
        cam.updateProjectionMatrix();
      }
      camera.position.lerp(desiredCamPos, 0.18);
      camera.lookAt(desiredLook);
    }

    lastUiSyncRef.current += dt;
    if (lastUiSyncRef.current >= 0.1) {
      lastUiSyncRef.current = 0;
      onTimelineTick(timeRef.current, frame);
    }
  });

  const liveBrakePct =
    frames.length && timeRef.current >= 0
      ? frames[Math.min(frames.length - 1, Math.floor((timeRef.current / Math.max(1, durationS)) * frames.length))]?.brake_pct ?? 0
      : 0;

  return (
    <>
      <color attach="background" args={['#07090d']} />
      <fog attach="fog" args={['#07090d', 26, 72]} />

      <ambientLight intensity={0.75} />
      <directionalLight position={[18, 28, 16]} intensity={1.6} color="#f8fafc" />
      <directionalLight position={[-16, 12, -14]} intensity={0.85} color="#E10600" />
      <directionalLight position={[0, 10, -22]} intensity={0.7} color="#bae6fd" />
      <hemisphereLight args={['#38bdf8', '#090a0f', 0.45]} />

      <gridHelper args={[72, 36, '#23293a', '#131722']} position={[0, -0.01, 0]} />

      <mesh geometry={ribbonGeo}>
        <meshStandardMaterial color="#181b24" roughness={0.85} metalness={0.1} side={THREE.DoubleSide} />
      </mesh>

      <primitive object={s1Line} />
      <primitive object={s2Line} />
      <primitive object={s3Line} />

      <mesh
        position={[startPos.x, 0.04, startPos.z]}
        rotation={[0, Math.atan2(startNext.x - startPos.x, startNext.z - startPos.z), 0]}
      >
        <boxGeometry args={[2.7, 0.04, 0.25]} />
        <meshBasicMaterial color="#f8fafc" />
      </mesh>

      <group ref={carRef} scale={[0.56, 0.56, 0.56]}>
        <F1CarModel
          compound={compound}
          speedMsRef={speedMsRef}
          steerAngleRef={steerRef}
          rollAngleRef={rollRef}
          pitchAngleRef={pitchRef}
          brakePct={liveBrakePct}
          isPlaying={isPlaying}
          hideHelmetForCockpit={cameraMode === 'driver'}
        />
      </group>
    </>
  );
}

export default function Replay3DCanvas(props: Replay3DCanvasProps) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [-4, 1.8, -4.5], fov: 44, near: 0.04, far: 120 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      className="h-full w-full block"
    >
      <ReplayScene {...props} />
    </Canvas>
  );
}
