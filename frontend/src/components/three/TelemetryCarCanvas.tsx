import { useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { F1CarModel } from './F1CarModel';

export interface TelemetryCarCanvasProps {
  compound: string;
  speedKmh: number;
  brakePct: number;
  isPlaying: boolean;
}

function CarRig({ compound, speedKmh, isPlaying }: { compound: string; speedKmh: number; isPlaying: boolean }) {
  const speedMsRef = useRef<number>(speedKmh / 3.6);
  const steerRef = useRef<number>(0);
  const rollRef = useRef<number>(0);
  speedMsRef.current = Math.max(0, speedKmh / 3.6);

  return (
    <>
      <ambientLight intensity={0.65} />
      <directionalLight position={[6, 8, 5]} intensity={1.8} color="#f2f4f7" />
      <directionalLight position={[-5, 3, -4]} intensity={1.1} color="#E10600" />
      <pointLight position={[0, 1.5, -4]} intensity={1.2} color="#22d3ee" distance={10} />

      <group position={[0, 0.36, 0]}>
        <F1CarModel
          compound={compound}
          speedMsRef={speedMsRef}
          steerAngleRef={steerRef}
          rollAngleRef={rollRef}
          isPlaying={isPlaying}
        />
      </group>

      {/* Carbon pit-bay floor grid */}
      <gridHelper args={[16, 24, '#E10600', '#1c2638']} position={[0, 0.01, 0]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[18, 18]} />
        <meshStandardMaterial color="#080B10" roughness={0.85} metalness={0.2} />
      </mesh>

      <OrbitControls
        enablePan={false}
        enableZoom
        minDistance={3.2}
        maxDistance={9}
        minPolarAngle={0.25}
        maxPolarAngle={Math.PI / 2 - 0.08}
        autoRotate={false}
      />
    </>
  );
}

export default function TelemetryCarCanvas({ compound, speedKmh, brakePct, isPlaying }: TelemetryCarCanvasProps) {
  return (
    <div className="relative h-full w-full">
      <Canvas camera={{ position: [3.8, 1.8, 4.2], fov: 38 }} dpr={[1, 1.75]}>
        <color attach="background" args={['#080B10']} />
        <CarRig compound={compound} speedKmh={speedKmh} isPlaying={isPlaying} />
      </Canvas>
      {brakePct > 40 && (
        <div className="pointer-events-none absolute top-2.5 right-2.5 rounded border border-[#E10600]/60 bg-[#E10600]/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#FF3030]">
          BRAKING {Math.round(brakePct)}%
        </div>
      )}
    </div>
  );
}
