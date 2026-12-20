import { Sparkles as DreiSparkles, Stars } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import confetti from 'canvas-confetti';
import { Component, type ReactNode, useRef, useState } from 'react';
import * as THREE from 'three';
import { Sparkles as SparkleIcon } from 'lucide-react';
import { playUnwrap } from '../lib/sound';
import { useAppStore } from '../store/useAppStore';
import { Button } from '../components/ui/button';
import { Snow } from './Snow';

interface ArrivalGiftMeshProps {
  opened: boolean;
}

function ArrivalGiftMesh({ opened }: ArrivalGiftMeshProps) {
  const groupRef = useRef<THREE.Group>(null);
  const lidRef = useRef<THREE.Group>(null);
  const glowRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.65) * 0.35 + (opened ? t * 0.45 : 0);
      groupRef.current.position.y = Math.sin(t * 2) * 0.14 + (opened ? 0.25 : 0);
    }
    if (lidRef.current) {
      const targetY = opened ? 1.55 : 0.72;
      const targetRot = opened ? -0.58 : 0;
      lidRef.current.position.y = THREE.MathUtils.lerp(lidRef.current.position.y, targetY, 0.08);
      lidRef.current.rotation.x = THREE.MathUtils.lerp(lidRef.current.rotation.x, targetRot, 0.08);
    }
    if (glowRef.current) {
      const targetScale = opened ? 1.35 + Math.sin(t * 5) * 0.12 : 0.1;
      glowRef.current.scale.setScalar(
        THREE.MathUtils.lerp(glowRef.current.scale.x, targetScale, 0.1),
      );
      glowRef.current.position.y = opened ? 0.95 + Math.sin(t * 3) * 0.1 : 0.1;
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.2, 0]}>
      {/* Gift Box Base */}
      <mesh position={[0, 0, 0]} castShadow>
        <boxGeometry args={[1.6, 1.3, 1.6]} />
        <meshStandardMaterial color="#b91c1c" roughness={0.3} metalness={0.18} />
      </mesh>
      {/* Vertical Gold Ribbons */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[1.64, 1.32, 0.24]} />
        <meshStandardMaterial color="#f5c451" roughness={0.22} metalness={0.65} />
      </mesh>
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[0.24, 1.32, 1.64]} />
        <meshStandardMaterial color="#f5c451" roughness={0.22} metalness={0.65} />
      </mesh>

      {/* Rising Magical Core on Unwrap */}
      <mesh ref={glowRef} position={[0, 0.1, 0]}>
        <octahedronGeometry args={[0.45, 0]} />
        <meshStandardMaterial
          color="#fde047"
          emissive="#f59e0b"
          emissiveIntensity={opened ? 2.4 : 0.2}
          toneMapped={false}
        />
      </mesh>

      {/* Animated Lid */}
      <group ref={lidRef} position={[0, 0.72, 0]}>
        <mesh>
          <boxGeometry args={[1.76, 0.3, 1.76]} />
          <meshStandardMaterial color="#dc2626" roughness={0.28} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0.02, 0]}>
          <boxGeometry args={[1.8, 0.32, 0.26]} />
          <meshStandardMaterial color="#f5c451" roughness={0.2} metalness={0.65} />
        </mesh>
        <mesh position={[0, 0.02, 0]}>
          <boxGeometry args={[0.26, 0.32, 1.8]} />
          <meshStandardMaterial color="#f5c451" roughness={0.2} metalness={0.65} />
        </mesh>
      </group>
    </group>
  );
}

class ThreeArrivalBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

interface DeliveryArrivalSceneProps {
  trackingId: string;
  destinationCity: string;
  courierName: string;
  onCelebrate?: () => void;
}

export function DeliveryArrivalScene({
  trackingId,
  destinationCity,
  courierName,
  onCelebrate,
}: DeliveryArrivalSceneProps) {
  const [opened, setOpened] = useState(false);
  const liteMode = useAppStore((s) => s.liteMode);
  const muted = useAppStore((s) => s.muted);
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const triggerCelebration = () => {
    setOpened(true);
    playUnwrap(muted);
    try {
      const probe = document.createElement('canvas');
      if (probe.getContext?.('2d')) {
        void confetti({
          particleCount: 85,
          spread: 75,
          origin: { y: 0.65 },
          colors: ['#d93b47', '#f5c451', '#22c55e', '#ffffff'],
        });
      }
    } catch {
      // Ignore canvas confetti in jsdom/headless tests
    }
    onCelebrate?.();
  };

  const liteFallback = (
    <div className="flex h-72 flex-col items-center justify-center rounded-2xl border border-amber-300/35 bg-gradient-to-br from-rose-950/80 via-slate-950 to-emerald-950/75 p-6 text-center">
      <div className={`text-6xl transition-transform duration-500 ${opened ? 'scale-125' : ''}`}>
        {opened ? '🎊🎁✨' : '🎁'}
      </div>
      <p className="mt-3 text-lg font-bold text-amber-200">
        {opened ? 'Your Secret Santa Gift Has Arrived!' : 'Special Delivery Ready to Celebrate'}
      </p>
      <p className="mt-1 text-xs text-slate-300">
        Arrived safely in {destinationCity} via {courierName} ({trackingId})
      </p>
    </div>
  );

  return (
    <div className="space-y-4 rounded-2xl border border-amber-300/35 bg-slate-950/85 p-4 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-bold text-amber-200">
            🎄 3D Gift Arrival Celebration
          </h3>
          <p className="text-xs text-slate-300">
            Package {trackingId} has arrived in {destinationCity}! Secret Santa identity stays
            protected until Mystery Detective reveal.
          </p>
        </div>
        <Button onClick={triggerCelebration} variant="gold" size="sm">
          <SparkleIcon className="mr-1.5 h-4 w-4" />
          {opened ? 'Replay Celebration ✨' : 'Unwrap Arrival Celebration ✨'}
        </Button>
      </div>

      {liteMode || reducedMotion ? (
        liteFallback
      ) : (
        <ThreeArrivalBoundary fallback={liteFallback}>
          <div className="relative h-72 w-full overflow-hidden rounded-xl border border-white/10 bg-[#070b1a]">
            <Canvas camera={{ position: [0, 1.4, 4.6], fov: 42 }}>
              <color attach="background" args={['#070b1a']} />
              <ambientLight intensity={0.65} />
              <pointLight position={[3, 4, 3]} intensity={1.8} color="#fde68a" />
              <pointLight position={[-3, 2, -2]} intensity={1.1} color="#f43f5e" />
              <Stars radius={45} depth={25} count={900} factor={2.5} fade />
              <Snow intensity={0.75} />
              <DreiSparkles
                count={opened ? 70 : 28}
                scale={opened ? 5 : 3.2}
                size={opened ? 3.5 : 2}
                speed={0.45}
                color="#f5c451"
              />
              <ArrivalGiftMesh opened={opened} />
              <EffectComposer>
                <Bloom intensity={opened ? 0.9 : 0.45} luminanceThreshold={0.4} mipmapBlur />
              </EffectComposer>
            </Canvas>

            {opened && (
              <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3">
                <div className="rounded-full border border-amber-300/50 bg-slate-950/85 px-4 py-1.5 text-center text-xs font-semibold text-amber-200 shadow-lg backdrop-blur-md">
                  ✨ Secret Santa Delivery Arrived Safely in {destinationCity}! ✨
                </div>
              </div>
            )}
          </div>
        </ThreeArrivalBoundary>
      )}
    </div>
  );
}
