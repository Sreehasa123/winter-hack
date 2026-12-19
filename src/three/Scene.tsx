import { Stars } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import type { ParticipantRecord } from '../../amplify/functions/shared/types';
import { useAppStore } from '../store/useAppStore';
import { GiftBox } from './GiftBox';
import { Santa } from './Santa';
import { Sleigh } from './Sleigh';
import { Snow } from './Snow';
import { Village } from './Village';

interface SceneProps {
  participants: Omit<ParticipantRecord, 'email'>[];
}

export default function Scene({ participants }: SceneProps) {
  const snowIntensity = useAppStore((s) => s.snowIntensity);
  const timeOfDay = useAppStore((s) => s.timeOfDay);
  const hoveredParticipantId = useAppStore((s) => s.hoveredParticipantId);
  const setHoveredParticipantId = useAppStore((s) => s.setHoveredParticipantId);
  const drawAnimationActive = useAppStore((s) => s.drawAnimationActive);

  const skyColor = timeOfDay === 'day' ? '#3b6ea5' : '#0B132B';
  const fogColor = timeOfDay === 'day' ? '#6b9ac4' : '#131d3d';

  const activeList = participants.filter((p) => p.status === 'ACTIVE');

  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 4.4, 11.5], fov: 46 }}
      aria-label="Interactive snowy Secret Santa village 3D scene"
    >
      <color attach="background" args={[skyColor]} />
      <fog attach="fog" args={[fogColor, 12, 30]} />

      <ambientLight intensity={timeOfDay === 'day' ? 1.1 : 0.45} />
      <directionalLight
        position={[7, 11, 6]}
        intensity={timeOfDay === 'day' ? 1.4 : 0.75}
        color={timeOfDay === 'day' ? '#fffbeb' : '#fde68a'}
      />
      <pointLight position={[0, 3.5, 0]} intensity={1.2} color="#F5C542" />

      {timeOfDay === 'dusk' && (
        <Stars radius={45} depth={25} count={1400} factor={3.2} saturation={0.2} fade />
      )}

      <Village timeOfDay={timeOfDay} />
      <Snow intensity={snowIntensity} />
      <Santa pausedAndWaving={hoveredParticipantId !== null} />
      <Sleigh active={drawAnimationActive} />

      {activeList.map((participant, idx) => {
        const angle = (idx / Math.max(activeList.length, 1)) * Math.PI * 2;
        const radius = 4.55;
        return (
          <GiftBox
            key={participant.userId}
            index={idx}
            position={[Math.cos(angle) * radius, 0.55, Math.sin(angle) * radius]}
            ribbonColor={participant.ribbonColor}
            displayName={participant.displayName}
            city={participant.city}
            hovered={hoveredParticipantId === participant.userId}
            swirlActive={drawAnimationActive}
            onHoverChange={(isHovered) =>
              setHoveredParticipantId(isHovered ? participant.userId : null)
            }
          />
        );
      })}

      <EffectComposer>
        <Bloom intensity={0.55} luminanceThreshold={0.85} mipmapBlur />
      </EffectComposer>
    </Canvas>
  );
}
