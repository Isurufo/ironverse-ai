import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { useEffect, useMemo, type ReactNode } from 'react'
import { QUALITY } from '@/config/quality'
import { audio } from '@/core/audio/audio'
import { fx } from '@/effects/fx'
import { ParticleSystem } from '@/effects/particles/ParticleSystem'
import { Projectiles } from '@/effects/Projectiles'
import { EnergyBall } from '@/powers/energy-ball/EnergyBall'
import { Repulsor } from '@/powers/repulsor/Repulsor'
import { Shield } from '@/powers/shield/Shield'
import { Shockwave } from '@/powers/shockwave/Shockwave'
import { useSettings } from '@/stores/settings'

/** Owns the particle pool, applies screen shake, and keeps audio volume in sync. */
function Frame() {
  const quality = useSettings((s) => s.quality)
  const shakeOn = useSettings((s) => s.screenShake)
  const volume = useSettings((s) => s.volume)
  const preset = QUALITY[quality]
  const { scene, camera, size, gl } = useThree()
  const particles = useMemo(
    () => new ParticleSystem(preset.particleCapacity),
    [preset.particleCapacity],
  )

  useEffect(() => {
    particles.emission = preset.emission
    scene.add(particles.points)
    fx.particles = particles
    return () => {
      scene.remove(particles.points)
      fx.particles = null
      particles.dispose()
    }
  }, [particles, preset.emission, scene])

  useEffect(() => audio.setVolume(volume), [volume])

  useFrame((_, dt) => {
    particles.update(size.height * gl.getPixelRatio())
    // Shake: random offset scaled by a decaying amplitude. Disabled entirely by the operator toggle.
    if (shakeOn && fx.shake > 0.0005) {
      camera.position.x = (Math.random() - 0.5) * fx.shake * 2
      camera.position.y = (Math.random() - 0.5) * fx.shake * 2
    } else {
      camera.position.x = camera.position.y = 0
    }
    fx.shake = Math.max(0, fx.shake - dt * 0.06)
  })
  return null
}

/**
 * Transparent WebGL layer over the video. Orthographic camera with zoom = stage pixel height,
 * so 1 world unit = stage height and `displayToWorld` lines graphics up with the hands.
 */
export function ArLayer({ children, paused }: { children?: ReactNode; paused?: boolean }) {
  const quality = useSettings((s) => s.quality)
  const preset = QUALITY[quality]
  return (
    <Canvas
      className="!absolute inset-0"
      orthographic
      // Paused while a full-screen page (Products) covers it: no point rendering, and it halves GPU work.
      frameloop={paused ? 'never' : 'always'}
      dpr={preset.dpr}
      gl={{ alpha: true, antialias: false, powerPreference: 'high-performance' }}
      camera={{ position: [0, 0, 5], near: 0.1, far: 20 }}
      onCreated={({ gl, camera, size }) => {
        gl.setClearColor(0x000000, 0)
        // R3F defaults ortho zoom to 1 (pixels); make world height == stage height.
        camera.zoom = size.height
        camera.updateProjectionMatrix()
      }}
    >
      <Zoom />
      <Frame />
      <Repulsor side="Left" />
      <Repulsor side="Right" />
      <EnergyBall />
      <Shield />
      <Shockwave />
      <Projectiles />
      {children}
      {preset.bloom && (
        <EffectComposer multisampling={0}>
          <Bloom intensity={1.1} luminanceThreshold={0.15} luminanceSmoothing={0.4} mipmapBlur />
        </EffectComposer>
      )}
    </Canvas>
  )
}

/** Keeps zoom in sync when the stage resizes. */
function Zoom() {
  const { camera, size } = useThree()
  useEffect(() => {
    camera.zoom = size.height
    camera.updateProjectionMatrix()
  }, [camera, size.height])
  return null
}
