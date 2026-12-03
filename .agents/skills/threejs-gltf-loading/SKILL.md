---
name: threejs-gltf-loading
description: Loads glTF/GLB models into three.js and plays animations using GLTFLoader, compression decoders, AnimationMixer and SkeletonUtils. Use for model imports, clips, compressed files, or invisible and tiny models. Not for scene setup or lighting.
---
# threejs-gltf-loading
---
# threejs-gltf-loading
Patterns target r187; preserve the project pinned release. Prefer glTF/GLB for runtime models. Inspect extensions and clips with gltf-transform inspect when available. Load with GLTFLoader.loadAsync; result includes gltf.scene and gltf.animations. Add and frame the root; units are metres. Use one AnimationMixer per animated root and update in seconds each frame. Attach only needed DRACO, Meshopt, or KTX2 decoders and share instances. Validate changed files and check runtime scale, orientation, clips and decoder requests. Avoid flattening named or animated hierarchy needed by code.



