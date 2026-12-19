import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

interface VillageProps {
  timeOfDay: 'dusk' | 'day';
}

const TREE_COUNT = 32;

export function Village({ timeOfDay }: VillageProps) {
  const trunksRef = useRef<THREE.InstancedMesh>(null);
  const lowerConesRef = useRef<THREE.InstancedMesh>(null);
  const upperConesRef = useRef<THREE.InstancedMesh>(null);
  const lightsRef = useRef<THREE.InstancedMesh>(null);

  const treeTransforms = useMemo(() => {
    const items: { x: number; z: number; scale: number; rot: number }[] = [];
    for (let i = 0; i < TREE_COUNT; i++) {
      const angle = (i / TREE_COUNT) * Math.PI * 2 + (i % 3) * 0.08;
      const radius = 10.5 + (i % 4) * 2.1;
      items.push({
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        scale: 0.8 + (i % 5) * 0.18,
        rot: (i * 0.7) % Math.PI,
      });
    }
    return items;
  }, []);

  const lightBulbs = useMemo(() => {
    const bulbs: { pos: [number, number, number]; color: string }[] = [];
    const palette = ['#F5C542', '#B3202A', '#34D399', '#60A5FA'];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = 8.4;
      bulbs.push({
        pos: [Math.cos(a) * r, 2.2 + Math.sin(i * 2) * 0.2, Math.sin(a) * r],
        color: palette[i % palette.length]!,
      });
    }
    return bulbs;
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    treeTransforms.forEach((t, i) => {
      dummy.position.set(t.x, 0.35 * t.scale, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      trunksRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 1.1 * t.scale, t.z);
      dummy.updateMatrix();
      lowerConesRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 1.9 * t.scale, t.z);
      dummy.updateMatrix();
      upperConesRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (trunksRef.current) trunksRef.current.instanceMatrix.needsUpdate = true;
    if (lowerConesRef.current) lowerConesRef.current.instanceMatrix.needsUpdate = true;
    if (upperConesRef.current) upperConesRef.current.instanceMatrix.needsUpdate = true;

    const bulbColor = new THREE.Color();
    lightBulbs.forEach((b, i) => {
      dummy.position.set(...b.pos);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      lightsRef.current?.setMatrixAt(i, dummy.matrix);
      bulbColor.set(b.color);
      lightsRef.current?.setColorAt(i, bulbColor);
    });
    if (lightsRef.current) {
      lightsRef.current.instanceMatrix.needsUpdate = true;
      if (lightsRef.current.instanceColor) lightsRef.current.instanceColor.needsUpdate = true;
    }
  }, [treeTransforms, lightBulbs]);

  useFrame(({ clock }) => {
    if (!lightsRef.current) return;
    const pulse = 0.88 + Math.sin(clock.getElapsedTime() * 2.5) * 0.12;
    lightsRef.current.scale.setScalar(pulse);
  });

  const cottages = useMemo(
    () => [
      { pos: [-7.2, 0, -5.5] as [number, number, number], rot: 0.6, color: '#991b1b' },
      { pos: [7.4, 0, -4.8] as [number, number, number], rot: -0.7, color: '#14532d' },
      { pos: [0.5, 0, -8.8] as [number, number, number], rot: 0.05, color: '#1e3a8a' },
    ],
    [],
  );

  const groundColor = timeOfDay === 'day' ? '#e2e8f0' : '#cbd5e1';

  return (
    <group>
      {/* Snowy Village Ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <circleGeometry args={[28, 64]} />
        <meshStandardMaterial color={groundColor} roughness={0.95} metalness={0.05} />
      </mesh>

      {/* Glowing central gift ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[4.4, 4.7, 64]} />
        <meshStandardMaterial color="#F5C542" emissive="#F5C542" emissiveIntensity={0.65} />
      </mesh>

      {/* Cozy Cottages */}
      {cottages.map((c, idx) => (
        <group key={idx} position={c.pos} rotation={[0, c.rot, 0]}>
          <mesh position={[0, 0.75, 0]}>
            <boxGeometry args={[1.8, 1.5, 1.6]} />
            <meshStandardMaterial color={c.color} roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.9, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[1.55, 1.1, 4]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.8} />
          </mesh>
          {/* Glowing cottage window */}
          <mesh position={[0, 0.85, 0.82]}>
            <planeGeometry args={[0.55, 0.55]} />
            <meshStandardMaterial color="#F5C542" emissive="#F5C542" emissiveIntensity={2.2} />
          </mesh>
        </group>
      ))}

      {/* Instanced Pine Forest */}
      <instancedMesh ref={trunksRef} args={[undefined, undefined, TREE_COUNT]}>
        <cylinderGeometry args={[0.14, 0.2, 0.8, 6]} />
        <meshStandardMaterial color="#5c3a21" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={lowerConesRef} args={[undefined, undefined, TREE_COUNT]}>
        <coneGeometry args={[0.95, 1.6, 7]} />
        <meshStandardMaterial color="#0F5132" roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={upperConesRef} args={[undefined, undefined, TREE_COUNT]}>
        <coneGeometry args={[0.7, 1.35, 7]} />
        <meshStandardMaterial color="#146c43" roughness={0.82} />
      </instancedMesh>

      {/* Instanced Glowing String Lights */}
      <instancedMesh ref={lightsRef} args={[undefined, undefined, lightBulbs.length]}>
        <sphereGeometry args={[0.12, 8, 8]} />
        <meshStandardMaterial emissive="#F5C542" emissiveIntensity={1.9} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
