import { OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Suspense } from 'react'
import { TOP_Y } from '../circuit/geometry'
import { Breadboard } from './Breadboard'
import { Items } from './Items'
import { BACKGROUND } from './materials'

function Lights() {
  return (
    <>
      <hemisphereLight args={['#FFFFFF', '#94A3B8', 1.7]} />
      {/* soft key light from the upper left */}
      <directionalLight
        position={[-60, 110, 30]}
        intensity={1.5}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-90}
        shadow-camera-right={90}
        shadow-camera-top={90}
        shadow-camera-bottom={-90}
        shadow-camera-near={20}
        shadow-camera-far={260}
        shadow-bias={-0.0004}
        shadow-normalBias={0.4}
      />
    </>
  )
}

export function Viewport() {
  return (
    <Canvas dpr={[1, 2]} shadows="percentage" flat camera={{ fov: 35, near: 1, far: 1000, position: [-48, 108, 114] }}>
      <color attach="background" args={[BACKGROUND]} />
      <Lights />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]} receiveShadow>
        <planeGeometry args={[400, 400]} />
        <shadowMaterial opacity={0.16} />
      </mesh>
      <Suspense fallback={null}>
        <Breadboard />
        <Items />
      </Suspense>
      <OrbitControls
        makeDefault
        enableDamping
        minDistance={40}
        maxDistance={300}
        maxPolarAngle={(85 * Math.PI) / 180}
        target={[0, TOP_Y, 0]}
      />
    </Canvas>
  )
}
