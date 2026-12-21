import { useEffect, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { F1CarModel, type CarPartId } from './F1CarModel';

export type GarageAnglePreset = 'hero' | 'top' | 'front' | 'rear' | 'side';

export interface TelemetryCarCanvasProps {
  compound: string;
  speedKmh: number;
  brakePct: number;
  isPlaying: boolean;
  selectedPart?: CarPartId | null;
  onSelectPart?: (part: CarPartId) => void;
  showWindTunnel?: boolean;
  anglePreset?: GarageAnglePreset;
}

const ANGLE_PRESETS: Record<GarageAnglePreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  hero: { pos: [3.9, 1.55, 4.15], target: [0, 0.35, 0.1] },
  top: { pos: [0.05, 5.8, 0.2], target: [0, 0.25, 0.1] },
  front: { pos: [0.75, 0.92, 4.65], target: [0, 0.32, 1.2] },
  rear: { pos: [-1.4, 1.25, -4.45], target: [0, 0.42, -0.5] },
  side: { pos: [5.4, 0.85, 0.1], target: [0, 0.35, 0.1] },
};

function CameraAngleController({ anglePreset }: { anglePreset: GarageAnglePreset }) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);

  useEffect(() => {
    const cfg = ANGLE_PRESETS[anglePreset] || ANGLE_PRESETS.hero;
    camera.position.set(...cfg.pos);
    if (controlsRef.current) {
      controlsRef.current.target.set(...cfg.target);
      controlsRef.current.update();
    }
  }, [anglePreset, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      enableZoom
      minDistance={2.8}
      maxDistance={9.5}
      minPolarAngle={0.12}
      maxPolarAngle={Math.PI / 2 - 0.05}
      autoRotate={false}
    />
  );
}

function CarRig({
  compound,
  speedKmh,
  brakePct,
  isPlaying,
  selectedPart,
  onSelectPart,
  showWindTunnel,
  anglePreset,
}: TelemetryCarCanvasProps) {
  const [hoveredPart, setHoveredPart] = useState<CarPartId | null>(null);
  const speedMsRef = useRef<number>(speedKmh / 3.6);
  const steerRef = useRef<number>(0);
  const rollRef = useRef<number>(0);
  const pitchRef = useRef<number>(0);

  speedMsRef.current = Math.max(0, speedKmh / 3.6);
  pitchRef.current = brakePct > 25 ? Math.min(0.028, (brakePct / 100) * 0.025) : 0;

  return (
    <>
      <ambientLight intensity={0.78} />
      <directionalLight position={[6, 9, 6]} intensity={2.0} color="#f8fafc" />
      <directionalLight position={[-6, 4, -5]} intensity={1.15} color="#E10600" />
      <directionalLight position={[0, 3, -7]} intensity={0.9} color="#bae6fd" />
      <hemisphereLight args={['#38bdf8', '#080B10', 0.35]} />

      <group position={[0, 0.02, 0]}>
        <F1CarModel
          compound={compound}
          speedMsRef={speedMsRef}
          steerAngleRef={steerRef}
          rollAngleRef={rollRef}
          pitchAngleRef={pitchRef}
          brakePct={brakePct}
          isPlaying={isPlaying}
          selectedPart={selectedPart}
          hoveredPart={hoveredPart}
          onSelectPart={onSelectPart}
          onHoverPart={setHoveredPart}
          showWindTunnel={showWindTunnel}
        />
      </group>

      {/* Carbon pit-bay floor grid */}
      <gridHelper args={[16, 24, '#E10600', '#1c2638']} position={[0, 0.01, 0]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[18, 18]} />
        <meshStandardMaterial color="#080B10" roughness={0.85} metalness={0.2} />
      </mesh>

      <CameraAngleController anglePreset={anglePreset ?? 'hero'} />
    </>
  );
}

export default function TelemetryCarCanvas({
  compound,
  speedKmh,
  brakePct,
  isPlaying,
  selectedPart = null,
  onSelectPart,
  showWindTunnel = false,
  anglePreset = 'hero',
}: TelemetryCarCanvasProps) {
  return (
    <div className="relative h-full w-full">
      <Canvas camera={{ position: [3.9, 1.55, 4.15], fov: 38 }} dpr={[1, 1.75]}>
        <color attach="background" args={['#080B10']} />
        <CarRig
          compound={compound}
          speedKmh={speedKmh}
          brakePct={brakePct}
          isPlaying={isPlaying}
          selectedPart={selectedPart}
          onSelectPart={onSelectPart}
          showWindTunnel={showWindTunnel}
          anglePreset={anglePreset}
        />
      </Canvas>
      {brakePct > 40 && (
        <div className="pointer-events-none absolute top-2.5 right-2.5 rounded border border-[#E10600]/60 bg-[#E10600]/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#FF3030]">
          BRAKING {Math.round(brakePct)}%
        </div>
      )}
    </div>
  );
}
