---
name: threejs-scene-setup
description: Sets up and debugs plain three.js scenes: module loading, Scene, PerspectiveCamera, WebGLRenderer, animation loop with Timer, resize and OrbitControls. Not for GLB loading, materials or React Three Fiber.
---
# threejs-scene-setup
---
# threejs-scene-setup
Patterns target three.js r187. Read installed version first and preserve it unless asked to upgrade. Resolve three and three/addons with the bundler. Create scene, camera and renderer; move camera back and cap pixel ratio around 1.25–1.5. Prove with MeshNormalMaterial before lighting. Use renderer.setAnimationLoop and THREE.Timer; clamp delta. THREE.Clock is deprecated since r183. On resize update camera aspect, projection matrix and renderer size. With OrbitControls damping call controls.update() each frame. Stay with WebGLRenderer by default; WebGPURenderer requires await renderer.init(). Verify draw calls, nonzero canvas and no runtime errors. HiDPI cost grows with pixel ratio squared.



