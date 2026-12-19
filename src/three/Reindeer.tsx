import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';

interface ReindeerProps {
  position: [number, number, number];
  isLead?: boolean;
  galloping?: boolean;
  phaseOffset?: number;
}

export function Reindeer({
  position,
  isLead = false,
  galloping = false,
  phaseOffset = 0,
}: ReindeerProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const frontLeftLegRef = useRef<THREE.Mesh>(null);
  const frontRightLegRef = useRef<THREE.Mesh>(null);
  const backLeftLegRef = useRef<THREE.Mesh>(null);
  const backRightLegRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() + phaseOffset;

    if (galloping) {
      const stride = Math.sin(t * 11) * 0.65;
      const counterStride = Math.sin(t * 11 + Math.PI) * 0.65;
      if (frontLeftLegRef.current) frontLeftLegRef.current.rotation.x = stride;
      if (frontRightLegRef.current) frontRightLegRef.current.rotation.x = stride * 0.85;
      if (backLeftLegRef.current) backLeftLegRef.current.rotation.x = counterStride;
      if (backRightLegRef.current) backRightLegRef.current.rotation.x = counterStride * 0.85;
      if (rootRef.current) {
        rootRef.current.position.y = position[1] + Math.abs(Math.sin(t * 11)) * 0.14;
      }
      if (bodyRef.current) {
        bodyRef.current.scale.set(1, 1, 1);
      }
    } else {
      // Idle settled pose with gentle breathing
      if (frontLeftLegRef.current) {
        frontLeftLegRef.current.rotation.x = THREE.MathUtils.lerp(
          frontLeftLegRef.current.rotation.x,
          0,
          0.15,
        );
      }
      if (frontRightLegRef.current) {
        frontRightLegRef.current.rotation.x = THREE.MathUtils.lerp(
          frontRightLegRef.current.rotation.x,
          0,
          0.15,
        );
      }
      if (backLeftLegRef.current) {
        backLeftLegRef.current.rotation.x = THREE.MathUtils.lerp(
          backLeftLegRef.current.rotation.x,
          0,
          0.15,
        );
      }
      if (backRightLegRef.current) {
        backRightLegRef.current.rotation.x = THREE.MathUtils.lerp(
          backRightLegRef.current.rotation.x,
          0,
          0.15,
        );
      }
      if (rootRef.current) {
        rootRef.current.position.y = THREE.MathUtils.lerp(
          rootRef.current.position.y,
          position[1],
          0.15,
        );
      }
      if (bodyRef.current) {
        const breath = 1 + Math.sin(t * 2.2) * 0.025;
        bodyRef.current.scale.set(breath, 1, breath);
      }
    }
  });

  return (
    <group ref={rootRef} position={position}>
      {/* Torso (capsule rotated along Z) */}
      <group ref={bodyRef} position={[0, 0.52, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.17, 0.48, 6, 10]} />
          <meshStandardMaterial color="#7c4a2d" roughness={0.75} />
        </mesh>

        {/* Gold Harness Collar */}
        <mesh position={[0, 0.06, 0.22]} rotation={[0.35, 0, 0]}>
          <torusGeometry args={[0.18, 0.028, 6, 14]} />
          <meshStandardMaterial color="#F5C542" emissive="#F5C542" emissiveIntensity={0.4} />
        </mesh>
      </group>

      {/* Neck (capsule angled forward/up) */}
      <mesh position={[0, 0.78, 0.28]} rotation={[0.35, 0, 0]}>
        <capsuleGeometry args={[0.095, 0.28, 5, 8]} />
        <meshStandardMaterial color="#7c4a2d" roughness={0.75} />
      </mesh>

      {/* Head (capsule + snout cone) */}
      <group position={[0, 0.98, 0.42]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.1, 0.16, 6, 8]} />
          <meshStandardMaterial color="#8b5a3c" roughness={0.72} />
        </mesh>

        {/* Antlers (cones) */}
        <group position={[-0.08, 0.16, -0.02]} rotation={[0.1, 0, 0.35]}>
          <mesh>
            <coneGeometry args={[0.025, 0.28, 6]} />
            <meshStandardMaterial color="#d6b88c" roughness={0.65} />
          </mesh>
          <mesh position={[-0.04, 0.05, 0.03]} rotation={[0.4, 0, 0.5]}>
            <coneGeometry args={[0.018, 0.14, 5]} />
            <meshStandardMaterial color="#d6b88c" roughness={0.65} />
          </mesh>
        </group>

        <group position={[0.08, 0.16, -0.02]} rotation={[0.1, 0, -0.35]}>
          <mesh>
            <coneGeometry args={[0.025, 0.28, 6]} />
            <meshStandardMaterial color="#d6b88c" roughness={0.65} />
          </mesh>
          <mesh position={[0.04, 0.05, 0.03]} rotation={[0.4, 0, -0.5]}>
            <coneGeometry args={[0.018, 0.14, 5]} />
            <meshStandardMaterial color="#d6b88c" roughness={0.65} />
          </mesh>
        </group>

        {/* Nose (glowing red for lead reindeer) */}
        <mesh position={[0, -0.01, 0.18]}>
          <sphereGeometry args={[isLead ? 0.055 : 0.035, 8, 8]} />
          <meshStandardMaterial
            color={isLead ? '#ef4444' : '#1f2937'}
            emissive={isLead ? '#ff2d2d' : '#000000'}
            emissiveIntensity={isLead ? 3.2 : 0}
            toneMapped={!isLead}
          />
        </mesh>
      </group>

      {/* Four Capsule Legs */}
      <mesh ref={frontLeftLegRef} position={[-0.1, 0.24, 0.2]}>
        <capsuleGeometry args={[0.042, 0.34, 4, 6]} />
        <meshStandardMaterial color="#5c351e" roughness={0.8} />
      </mesh>
      <mesh ref={frontRightLegRef} position={[0.1, 0.24, 0.2]}>
        <capsuleGeometry args={[0.042, 0.34, 4, 6]} />
        <meshStandardMaterial color="#5c351e" roughness={0.8} />
      </mesh>
      <mesh ref={backLeftLegRef} position={[-0.1, 0.24, -0.22]}>
        <capsuleGeometry args={[0.042, 0.34, 4, 6]} />
        <meshStandardMaterial color="#5c351e" roughness={0.8} />
      </mesh>
      <mesh ref={backRightLegRef} position={[0.1, 0.24, -0.22]}>
        <capsuleGeometry args={[0.042, 0.34, 4, 6]} />
        <meshStandardMaterial color="#5c351e" roughness={0.8} />
      </mesh>
    </group>
  );
}
