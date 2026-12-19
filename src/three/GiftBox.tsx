import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';

interface GiftBoxProps {
  position: [number, number, number];
  ribbonColor: string;
  displayName: string;
  city: string;
  hovered: boolean;
  swirlActive: boolean;
  index: number;
  onHoverChange: (hovered: boolean) => void;
}

export function GiftBox({
  position,
  ribbonColor,
  displayName,
  city,
  hovered,
  swirlActive,
  index,
  onHoverChange,
}: GiftBoxProps) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const g = groupRef.current;
    if (!g) return;
    const t = clock.getElapsedTime();

    if (swirlActive) {
      // Purely cosmetic vortex during organizer draw animation (never displays pairings)
      const angle = t * 3.8 + index * 1.1;
      const radius = 3.2 + Math.sin(t * 2 + index) * 0.8;
      g.position.set(
        Math.cos(angle) * radius,
        1.1 + Math.sin(t * 4 + index) * 0.6,
        Math.sin(angle) * radius,
      );
      g.rotation.y += 0.08;
      g.rotation.z = Math.sin(t * 5 + index) * 0.25;
      return;
    }

    const baseFloat = 0.55 + Math.sin(t * 2 + index * 0.9) * 0.14;
    g.position.set(position[0], baseFloat + (hovered ? 0.25 : 0), position[2]);
    if (hovered) {
      g.rotation.z = Math.sin(t * 14) * 0.15;
      g.rotation.y = t * 1.5;
    } else {
      g.rotation.z = THREE.MathUtils.lerp(g.rotation.z, 0, 0.1);
      g.rotation.y = Math.sin(t * 0.6 + index) * 0.25;
    }
  });

  return (
    <group
      ref={groupRef}
      position={position}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHoverChange(true);
      }}
      onPointerOut={() => onHoverChange(false)}
    >
      {/* Gift Box Body */}
      <mesh scale={hovered ? 1.14 : 1}>
        <boxGeometry args={[0.72, 0.66, 0.72]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.35} />
      </mesh>
      {/* Ribbon Bands */}
      <mesh scale={hovered ? 1.14 : 1}>
        <boxGeometry args={[0.75, 0.68, 0.16]} />
        <meshStandardMaterial
          color={ribbonColor}
          emissive={ribbonColor}
          emissiveIntensity={hovered ? 0.45 : 0.15}
        />
      </mesh>
      <mesh scale={hovered ? 1.14 : 1}>
        <boxGeometry args={[0.16, 0.68, 0.75]} />
        <meshStandardMaterial
          color={ribbonColor}
          emissive={ribbonColor}
          emissiveIntensity={hovered ? 0.45 : 0.15}
        />
      </mesh>
      {/* Bow on top */}
      <mesh position={[0, 0.4, 0]} scale={hovered ? 1.14 : 1}>
        <torusKnotGeometry args={[0.12, 0.04, 24, 6]} />
        <meshStandardMaterial color="#F5C542" emissive="#F5C542" emissiveIntensity={0.4} />
      </mesh>

      {hovered && (
        <Html distanceFactor={10} position={[0, 0.95, 0]} center>
          <div className="pointer-events-none whitespace-nowrap rounded-lg border border-amber-300/40 bg-[#0B132B]/90 px-3 py-1.5 text-center text-xs text-slate-100 shadow-lg backdrop-blur">
            <div className="font-semibold text-amber-300">{displayName}</div>
            <div className="text-[11px] text-slate-300">{city}</div>
          </div>
        </Html>
      )}
    </group>
  );
}
