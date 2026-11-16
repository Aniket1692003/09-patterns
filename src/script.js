import * as THREE from 'three/webgpu'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Inspector } from 'three/addons/inspector/Inspector.js'
import { atan, checker, color, mix, mx_noise_float, parallaxUV, PI, rand, time, uniform, uv, vec2, vec3 } from 'three/tsl'
import { mx_worley_noise_float } from 'three/tsl'
import { palette } from './pallete'
import { degToRad } from 'three/src/math/MathUtils.js'

/**
 * Base
 */
// Canvas
const canvas = document.querySelector('canvas.threejs')

// Scene
const scene = new THREE.Scene()

// Loaders
const textureLoader = new THREE.TextureLoader()

/**
 * Sizes
 */
const sizes = {
    width: window.innerWidth,
    height: window.innerHeight
}

window.addEventListener('resize', () =>
{
    // Update sizes
    sizes.width = window.innerWidth
    sizes.height = window.innerHeight

    // Update camera
    camera.aspect = sizes.width / sizes.height
    camera.updateProjectionMatrix()

    // Update renderer
    renderer.setSize(sizes.width, sizes.height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
})

/**
 * Camera
 */
// Base camera
const camera = new THREE.PerspectiveCamera(35, sizes.width / sizes.height, 0.1, 100)
camera.position.set(1.25, 2, 4)
scene.add(camera)

// Controls
const controls = new OrbitControls(camera, canvas)
controls.target.set(0, 1, 0)
controls.enableDamping = true

/**
 * Renderer
 */
const renderer = new THREE.WebGPURenderer({
    canvas: canvas,
    antialias: true
})
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
renderer.setSize(sizes.width, sizes.height)
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.setClearColor(0x111111)
renderer.inspector = new Inspector()

/**
 * Floor
 */
{

    const textureColor = textureLoader.load('./floor-color.jpg')
    textureColor.colorSpace = THREE.SRGBColorSpace

    const geometry = new THREE.PlaneGeometry(10, 10)

    const material = new THREE.MeshBasicNodeMaterial({ map: textureColor, transparent: true })
    material.opacityNode = uv().sub(0.5).length().smoothstep(0.5, 0.2)

    const mesh = new THREE.Mesh(geometry, material)
    mesh.rotation.x = - Math.PI * 0.5
    mesh.receiveShadow = true
    scene.add(mesh)
}

/**
 * Patterns
 */
// Geometry
const geometry = new THREE.CircleGeometry(1, 64)

// Material
const material = new THREE.MeshBasicNodeMaterial()

// Pattern 1
//material.colorNode = vec3(uv(), 1)

// Pattern 2
material.colorNode = vec3(uv().x)

// Pattern 3
material.colorNode = vec3(uv().x.mul(10).fract())

// Pattern 4
material.colorNode = vec3(checker(uv().mul(10).oneMinus() ))

// Pattern 5
material.colorNode = vec3(uv().distance(0.5))

// Pattern 6
const polarUv = vec2(uv().sub(0.5))
const angle = atan(polarUv.x, polarUv.y)
material.colorNode = vec3(angle.remap(PI.negate(), PI, 0, 1))

// Pattern 7
const subDiv = 10 
const gridUv = vec2(uv().mul(subDiv).floor())
material.colorNode = vec3(rand(gridUv))

// Pattern 8
const perlinNoiseUv = uv().mul(5)
const perlinNoise = mx_noise_float(perlinNoiseUv)
material.colorNode = vec3(
    perlinNoise
        .mul(5)
        .add(time)
        .fract()
        .step(0.8)
)

// Pattern 9 
const worleyUv = uv().mul(5)
const worleyNoise = mx_worley_noise_float(vec3(worleyUv, time)).pow(2)
material.colorNode = vec3(worleyNoise)
material.colorNode = palette(
    worleyNoise,
    vec3(0.5, 0.3, 0.4),
    vec3(0.9, 0.5, 0.4),
    vec3(1.0, 1.0, 1.0),
    vec3(0.0, 0.1, 0.2)
)

// Pattern 10

// Caustic with Parallax
const depthUV = parallaxUV(uv(), 0.5).xy
const causticUV = vec3(depthUV.mul(6), time.mul(0.3))
const causticPower = uniform(6.0)
const causticNoise = mx_worley_noise_float(causticUV).pow(causticPower)
const color_1 = uniform(color(0x1b3956))
const color_2 = uniform(color(0x11eeff))
const mixStrength = uniform(1.0)
const depthColor = mix(color_1, color_2, causticNoise.mul(mixStrength).clamp(0, 1))

// Foam
const foamInput = vec3(uv().mul(5), time.mul(0.1))
const foamNoise = mx_noise_float(foamInput)
const foamMask = foamNoise.abs().step(0.05).oneMinus()
const foamColor = uniform(color(0xe5f7ff))

// Lilypads
const lilypadInput = uv().mul(4).add(6)
const lilypadNoise = mx_worley_noise_float(lilypadInput)
const lilypadMask = lilypadNoise.step(0.4).oneMinus()
const lp_color_1 = uniform(color(0xd7e689))
const lp_color_2 = uniform(color(0x329a89))
const lilyPadColor = mix(lp_color_1, lp_color_2, lilypadNoise.div(0.4))

let final = mix(depthColor, foamColor, foamMask)
final = mix(final, lilyPadColor, lilypadMask)
material.colorNode = final

//Tweaks
const gui = renderer.inspector.createParameters('Foam Effect')
gui.addColor(color_1, 'value').name('color_1')
gui.addColor(color_2, 'value').name('color_2')
gui.add(mixStrength, 'value', 0, 2, 0.01).name('mixStrength')
gui.add(causticPower, 'value', 1, 15, 0.1).name('causticPower')
gui.addColor(lp_color_1, 'value').name('lp_color_1')
gui.addColor(lp_color_2, 'value').name('lp_color_2')
gui.addColor(foamColor, 'value').name('foamColor')

// Mesh
const mesh = new THREE.Mesh(geometry, material)
mesh.position.y = 0.001
mesh.rotation.x = degToRad(-90)
scene.add(mesh)


/**
 * Animate
 */
const timer = new THREE.Timer()

const tick = () =>
{
    timer.update()

    // Update controls
    controls.update()

    // Render
    renderer.render(scene, camera)
}

renderer.setAnimationLoop(tick)
