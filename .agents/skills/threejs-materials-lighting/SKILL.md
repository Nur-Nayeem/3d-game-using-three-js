---
name: threejs-materials-lighting
description: Sets up three.js materials, lights, shadows, HDR environment lighting and tone mapping. Use for black or washed-out meshes, missing shadows, PBR or environment setup. Not for renderer setup, model loading or custom shaders.
---
# threejs-materials-lighting
---
# threejs-materials-lighting
Patterns target r187. Lighting is physically based since r155. Rule out geometry with MeshNormalMaterial. Default to MeshStandardMaterial; use MeshPhysicalMaterial for clearcoat, transmission or sheen and MeshBasicMaterial for unlit surfaces. Use an environment or hemisphere fill plus one directional key light (start intensity around 2–3). Enable shadows on renderer, light and meshes; fit the shadow camera. Mark color textures sRGB; keep normal, roughness and metalness maps linear. Choose tone mapping once and end post-processing with OutputPass. Verify runtime lights, environment, shadows and color-space settings.



