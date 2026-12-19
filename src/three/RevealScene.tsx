import { Html, Stars } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface RevealSceneProps {
  recipientName: string;
  recipientCity: string;
  ribbonColor: string;
  reducedMotion: boolean;
  onRevealComplete: () => void;
}

function RevealStage({
  recipientName,
  recipientCity,
  ribbonColor,
  onOpened,
}: {
  recipientName: string;
  recipientCity: string;
  ribbonColor: string;
  onOpened: () => void;
}) {
  const santaWalkRef = useRef<THREE.Group>(null);
  const lidRef = useRef<THREE.Group>(null);
  const rayRef = useRef<THREE.Mesh>(null);
  const [opened, setOpened] = useState(false);
  const elapsedRef = useRef(0);

  useFrame(({ camera }, delta) => {
    elapsedRef.current += delta;
    const t = elapsedRef.current;

    // 1. Santa walks toward center (0 -> 1.3s)
    if (santaWalkRef.current) {
      const walkProgress = Math.min(1, t / 1.3);
      santaWalkRef.current.position.set(
        THREE.MathUtils.lerp(-4.5, -1.6, walkProgress),
        Math.abs(Math.sin(t * 9)) * (walkProgress < 1 ? 0.1 : 0.02),
        THREE.MathUtils.lerp(-2.5, 0.2, walkProgress),
      );
      santaWalkRef.current.rotation.y = THREE.MathUtils.lerp(0.8, 0.35, walkProgress);
    }

    // 2. Camera dollies in smoothly (1.0 -> 2.3s)
    const dolly = THREE.MathUtils.clamp((t - 0.8) / 1.4, 0, 1);
    camera.position.lerp(new THREE.Vector3(0, 1.8 - dolly * 0.35, 5.8 - dolly * 2.2), 0.08);
    camera.lookAt(0, 0.75, 0);

    // 3. Lid pops open at 2.1s
    if (t >= 2.1 && !opened) {
      setOpened(true);
      onOpened();
    }

    if (lidRef.current && opened) {
      lidRef.current.position.y = THREE.MathUtils.lerp(lidRef.current.position.y, 1.55, 0.1);
      lidRef.current.position.z = THREE.MathUtils.lerp(lidRef.current.position.z, -0.8, 0.08);
      lidRef.current.rotation.x = THREE.MathUtils.lerp(lidRef.current.rotation.x, -0.9, 0.1);
    }

    if (rayRef.current) {
      rayRef.current.visible = opened;
      if (opened) {
        rayRef.current.rotation.y += delta * 1.1;
      }
    }
  });

  return (
    <>
      <ambientLight intensity={0.65} />
      <directionalLight position={[4, 7, 5]} intensity={1.2} color="#fde68a" />
      <pointLight position={[0, 1.5, 0.5]} intensity={opened ? 4 : 1} color="#F5C542" />
      <Stars radius={40} depth={30} count={900} factor={3} fade />

      {/* Snowy ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <circleGeometry args={[12, 48]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.95} />
      </mesh>

      {/* Stylized Mini Santa presenting the gift */}
      <group ref={santaWalkRef} position={[-4.5, 0, -2.5]}>
        <mesh position={[0, 0.65, 0]}>
          <cylinderGeometry args={[0.28, 0.36, 0.75, 10]} />
          <meshStandardMaterial color="#B3202A" />
        </mesh>
        <mesh position={[0, 1.2, 0]}>
          <sphereGeometry args={[0.22, 10, 10]} />
          <meshStandardMaterial color="#fbd3b6" />
        </mesh>
        <mesh position={[0, 1.5, 0]}>
          <coneGeometry args={[0.2, 0.42, 8]} />
          <meshStandardMaterial color="#B3202A" />
        </mesh>
      </group>

      {/* Big Hero Gift Box */}
      <group position={[0, 0.55, 0]}>
        <mesh>
          <boxGeometry args={[1.35, 1.1, 1.35]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.3} />
        </mesh>
        <mesh>
          <boxGeometry args={[1.38, 1.12, 0.25]} />
          <meshStandardMaterial color={ribbonColor} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.25, 1.12, 1.38]} />
          <meshStandardMaterial color={ribbonColor} />
        </mesh>

        {/* Popping Lid */}
        <group ref={lidRef} position={[0, 0.62, 0]}>
          <mesh>
            <boxGeometry args={[1.48, 0.22, 1.48]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <torusKnotGeometry args={[0.18, 0.06, 24, 6]} />
            <meshStandardMaterial color="#F5C542" emissive="#F5C542" emissiveIntensity={0.6} />
          </mesh>
        </group>

        {/* Golden Light Rays */}
        <mesh ref={rayRef} position={[0, 1.25, 0]} visible={false}>
          <coneGeometry args={[1.15, 2.5, 16, 1, true]} />
          <meshBasicMaterial color="#F5C542" transparent opacity={0.28} side={THREE.DoubleSide} />
        </mesh>

        {opened && (
          <Html position={[0, 1.55, 0]} center>
            <div className="animate-bounce rounded-2xl border border-amber-300/60 bg-[#0B132B]/90 px-5 py-3 text-center shadow-2xl backdrop-blur">
              <div className="text-[11px] uppercase tracking-widest text-amber-300">Your Match</div>
              <div className="font-display text-2xl font-bold text-white">{recipientName}</div>
              <div className="text-xs text-slate-300">{recipientCity}</div>
            </div>
          </Html>
        )}
      </group>

      <EffectComposer>
        <Bloom intensity={0.65} luminanceThreshold={0.8} mipmapBlur />
      </EffectComposer>
    </>
  );
}

export function RevealScene({
  recipientName,
  recipientCity,
  ribbonColor,
  reducedMotion,
  onRevealComplete,
}: RevealSceneProps) {
  const firedRef = useRef(false);

  useEffect(() => {
    if (reducedMotion && !firedRef.current) {
      firedRef.current = true;
      onRevealComplete();
    }
  }, [reducedMotion, onRevealComplete]);

  if (reducedMotion) {
    return null;
  }

  return (
    <div className="relative h-80 w-full overflow-hidden rounded-2xl border border-amber-300/30 bg-[#0B132B] sm:h-96">
      <Canvas dpr={[1, 2]} camera={{ position: [0, 1.8, 5.8], fov: 45 }}>
        <color attach="background" args={['#0B132B']} />
        <RevealStage
          recipientName={recipientName}
          recipientCity={recipientCity}
          ribbonColor={ribbonColor}
          onOpened={() => {
            if (!firedRef.current) {
              firedRef.current = true;
              onRevealComplete();
            }
          }}
        />
      </Canvas>
    </div>
  );
}
