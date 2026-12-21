import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { CarPartId } from './types';
import { createApexDecalTexture, createLoftedGeometry, partHighlightProps } from './geometryHelpers';

export interface ChassisBodyProps {
  selectedPart?: CarPartId | null;
  hoveredPart?: CarPartId | null;
  onSelectPart?: (part: CarPartId) => void;
  onHoverPart?: (part: CarPartId | null) => void;
}

export function ChassisBody({ selectedPart, hoveredPart, onSelectPart, onHoverPart }: ChassisBodyProps) {
  // Smooth lofted nose cone + monocoque survival cell + engine cover
  const noseGeo = useMemo(
    () =>
      createLoftedGeometry(
        [
          { z: 2.66, cy: 0.16, rx: 0.085, ryTop: 0.036, ryBot: 0.026, power: 2.0 },
          { z: 2.25, cy: 0.21, rx: 0.14, ryTop: 0.068, ryBot: 0.048, power: 2.3 },
          { z: 1.72, cy: 0.30, rx: 0.19, ryTop: 0.115, ryBot: 0.085, power: 2.5 },
          { z: 1.15, cy: 0.36, rx: 0.25, ryTop: 0.155, ryBot: 0.125, power: 2.6 },
          { z: 0.65, cy: 0.37, rx: 0.275, ryTop: 0.165, ryBot: 0.145, power: 2.7 },
        ],
        24
      ),
    []
  );

  // Rear monocoque + roll hoop + tightly waisted Coca-Cola engine cover
  const engineCoverGeo = useMemo(
    () =>
      createLoftedGeometry(
        [
          { z: 0.05, cy: 0.38, rx: 0.26, ryTop: 0.26, ryBot: 0.18, power: 2.4 },
          { z: -0.22, cy: 0.48, rx: 0.21, ryTop: 0.35, ryBot: 0.24, power: 2.1 },
          { z: -0.75, cy: 0.45, rx: 0.19, ryTop: 0.29, ryBot: 0.21, power: 2.0 },
          { z: -1.35, cy: 0.37, rx: 0.14, ryTop: 0.21, ryBot: 0.16, power: 2.0 },
          { z: -1.86, cy: 0.33, rx: 0.09, ryTop: 0.14, ryBot: 0.11, power: 2.0 },
        ],
        24
      ),
    []
  );

  // Sculpted undercut sidepods (reusable mirrored geometry)
  const sidepodGeo = useMemo(
    () =>
      createLoftedGeometry(
        [
          { z: 0.56, cx: 0.47, cy: 0.34, rx: 0.21, ryTop: 0.135, ryBot: 0.06, power: 2.8 },
          { z: 0.22, cx: 0.52, cy: 0.33, rx: 0.25, ryTop: 0.145, ryBot: 0.095, power: 2.6 },
          { z: -0.35, cx: 0.49, cy: 0.30, rx: 0.23, ryTop: 0.13, ryBot: 0.11, power: 2.4 },
          { z: -0.98, cx: 0.39, cy: 0.26, rx: 0.16, ryTop: 0.11, ryBot: 0.095, power: 2.2 },
          { z: -1.52, cx: 0.24, cy: 0.23, rx: 0.085, ryTop: 0.08, ryBot: 0.075, power: 2.0 },
        ],
        22
      ),
    []
  );

  // Dorsal aerodynamic shark fin profile
  const sharkFinGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.32, 0.78);
    s.lineTo(-1.42, 0.67);
    s.lineTo(-1.58, 0.44);
    s.lineTo(-0.4, 0.54);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: false });
    g.rotateY(Math.PI / 2);
    g.translate(-0.011, 0, 0);
    g.computeVertexNormals();
    return g;
  }, []);

  const apexDecal = useMemo(() => createApexDecalTexture(), []);

  useEffect(() => {
    return () => {
      noseGeo.dispose();
      engineCoverGeo.dispose();
      sidepodGeo.dispose();
      sharkFinGeo.dispose();
      apexDecal?.dispose();
    };
  }, [noseGeo, engineCoverGeo, sidepodGeo, sharkFinGeo, apexDecal]);

  const noseHl = partHighlightProps(selectedPart === 'nose', hoveredPart === 'nose');
  const podHl = partHighlightProps(selectedPart === 'sidepods', hoveredPart === 'sidepods');

  const handlers = (part: CarPartId) =>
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
      {/* Nose cone & survival cell */}
      <group {...handlers('nose')}>
        <mesh geometry={noseGeo} castShadow receiveShadow>
          <meshStandardMaterial
            color="#c80800"
            roughness={0.22}
            metalness={0.38}
            emissive={noseHl.emissive}
            emissiveIntensity={noseHl.emissiveIntensity}
          />
        </mesh>

        {/* Carbon nose tip */}
        <mesh position={[0, 0.165, 2.66]}>
          <sphereGeometry args={[0.072, 16, 12]} />
          <meshStandardMaterial color="#141821" roughness={0.55} metalness={0.35} />
        </mesh>

        {/* Crisp white nose centerline stripe */}
        <mesh position={[0, 0.385, 1.55]} rotation={[-0.14, 0, 0]}>
          <boxGeometry args={[0.045, 0.012, 1.25]} />
          <meshStandardMaterial color="#f2f4f7" roughness={0.32} metalness={0.15} />
        </mesh>

        {/* Engine cover + roll-hoop fairing (dark glossy black / carbon rear livery) */}
        <mesh geometry={engineCoverGeo} castShadow receiveShadow>
          <meshStandardMaterial
            color="#0d1118"
            roughness={0.28}
            metalness={0.44}
            emissive={noseHl.emissive}
            emissiveIntensity={noseHl.emissiveIntensity}
          />
        </mesh>

        {/* Overhead roll-hoop airbox intake */}
        <mesh position={[0, 0.75, -0.14]}>
          <boxGeometry args={[0.17, 0.14, 0.12]} />
          <meshStandardMaterial color="#05070a" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.75, -0.09]}>
          <boxGeometry args={[0.21, 0.17, 0.03]} />
          <meshStandardMaterial color="#E10600" roughness={0.28} metalness={0.4} />
        </mesh>

        {/* Dorsal shark fin */}
        <mesh geometry={sharkFinGeo}>
          <meshStandardMaterial
            color="#c80800"
            roughness={0.26}
            metalness={0.35}
            emissive={noseHl.emissive}
            emissiveIntensity={noseHl.emissiveIntensity}
          />
        </mesh>

        {/* Rear exhaust tailpipe */}
        <mesh position={[0, 0.29, -1.94]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.052, 0.06, 0.18, 16]} />
          <meshStandardMaterial color="#475569" roughness={0.28} metalness={0.88} />
        </mesh>

        {/* Subtle APEX TYRE LAB branding badge on engine cover flanks */}
        {apexDecal && (
          <>
            <mesh position={[0.19, 0.48, -0.78]} rotation={[0, Math.PI / 2 + 0.08, 0]}>
              <planeGeometry args={[0.64, 0.16]} />
              <meshBasicMaterial map={apexDecal} />
            </mesh>
            <mesh position={[-0.19, 0.48, -0.78]} rotation={[0, -Math.PI / 2 - 0.08, 0]}>
              <planeGeometry args={[0.64, 0.16]} />
              <meshBasicMaterial map={apexDecal} />
            </mesh>
          </>
        )}
      </group>

      {/* Left & Right Sculpted Sidepods + Cooling Intakes */}
      <group {...handlers('sidepods')}>
        {/* Left sidepod (+X) */}
        <mesh geometry={sidepodGeo} castShadow receiveShadow>
          <meshStandardMaterial
            color="#c80800"
            roughness={0.24}
            metalness={0.38}
            emissive={podHl.emissive}
            emissiveIntensity={podHl.emissiveIntensity}
          />
        </mesh>
        {/* Right sidepod (mirrored across X) */}
        <mesh geometry={sidepodGeo} scale={[-1, 1, 1]} castShadow receiveShadow>
          <meshStandardMaterial
            color="#c80800"
            roughness={0.24}
            metalness={0.38}
            emissive={podHl.emissive}
            emissiveIntensity={podHl.emissiveIntensity}
          />
        </mesh>

        {/* Radiator cooling intake cores + carbon outer lips */}
        {[1, -1].map((s) => (
          <group key={s}>
            <mesh position={[s * 0.47, 0.34, 0.56]}>
              <boxGeometry args={[0.34, 0.12, 0.04]} />
              <meshStandardMaterial color="#05070a" roughness={0.9} metalness={0.1} />
            </mesh>
            {/* Upper forward-swept inlet lip */}
            <mesh position={[s * 0.47, 0.43, 0.58]}>
              <boxGeometry args={[0.38, 0.025, 0.12]} />
              <meshStandardMaterial color="#131720" roughness={0.48} metalness={0.45} />
            </mesh>
            {/* Thin white aerodynamic undercut trim */}
            <mesh position={[s * 0.72, 0.33, -0.08]} rotation={[0, s * -0.14, 0]}>
              <boxGeometry args={[0.014, 0.024, 1.18]} />
              <meshStandardMaterial color="#f2f4f7" roughness={0.35} />
            </mesh>
            {/* Cooling louvers on upper sidepod deck */}
            <mesh position={[s * 0.45, 0.445, -0.32]}>
              <boxGeometry args={[0.16, 0.012, 0.55]} />
              <meshStandardMaterial color="#141822" roughness={0.62} metalness={0.35} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
