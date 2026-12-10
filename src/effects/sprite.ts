import * as THREE from 'three'

const quad = new THREE.PlaneGeometry(1, 1)
const loader = new THREE.TextureLoader()
const cache = new Map<string, THREE.Texture>()

/** Textures are shared by every pooled sprite, so each file loads once. */
function texture(name: string): THREE.Texture {
  let t = cache.get(name)
  if (!t) {
    t = loader.load(`${import.meta.env.BASE_URL}art/${name}`)
    t.colorSpace = THREE.SRGBColorSpace
    cache.set(name, t)
  }
  return t
}

export interface Sprite {
  mesh: THREE.Mesh
  /** size = on-screen height in world units (stage height = 1); flash > 0 brightens the sprite. */
  set(x: number, y: number, size: number, rotation: number, flash: number): void
  setImage(name: string): void
  dispose(): void
}

/** Flat textured quad on the AR layer, used for enemy art. */
export function createSprite(name: string): Sprite {
  const mat = new THREE.MeshBasicMaterial({
    map: texture(name),
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  })
  const mesh = new THREE.Mesh(quad, mat)
  mesh.frustumCulled = false
  mesh.visible = false // pooled: hidden until first set()
  mesh.renderOrder = 4
  return {
    mesh,
    set(x, y, size, rotation, flash) {
      mesh.visible = true
      mesh.position.set(x, y, 0)
      mesh.scale.setScalar(size)
      mesh.rotation.z = rotation
      mat.color.setScalar(1 + flash * 2.5)
    },
    setImage(n) {
      mat.map = texture(n)
    },
    dispose() {
      mat.dispose()
    },
  }
}
