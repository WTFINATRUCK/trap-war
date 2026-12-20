# Browser art build

The six checked in GLB files run directly in the browser. Regenerate them only when editing the art. The Blender source is procedural and builds in metres. Run it in a fresh background Blender process because it resets the scene for each asset.

## Regeneration

Use Blender 4.3.2 and Node 24 from the project root. The packing tools can be installed separately from the app.

```sh
blender -b --factory-startup --python-exit-code 1 -P scripts/art/block.py
npm install --prefix build/pack --no-save @gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1 @gltf-transform/functions@4.5.1 meshoptimizer@1.3.0
cp scripts/art/pack.mjs build/pack/
node build/pack/pack.mjs courier contact local resident room fastback
node scripts/art/check.mjs
```

Intermediate GLBs go into `build/block/`. The packer writes the compressed assets to `public/demo/assets/models/`. The loader in `src/demo/characters.ts` uses Three's Meshopt decoder. Preserve color attributes because they carry the baked contact shading. Character animation clips are Idle, Walk and Run. Foot placement uses the sole mesh and assumes a level surface. The game adjusts playback speed to the motion controller.

## Scene checks

1. Open `/demo/?quality=high` and check the safehouse. Check for intersections around the quilt, lamp and messenger bag. Verify the desk phone and exit prompt.
2. Read Word, step outside and check camera clearance near the door. Walk and sprint along the pavement. Verify the turn, vehicle yield, wheel rotation, distant silhouettes and wet road reflections.
3. Inspect all three clues, meet Ray and enter The Hub. Complete one trade and end the day.
4. Repeat the controls in portrait and landscape. Switch graphics tiers and check shadow and reflection changes. Test on a physical phone before release.

The room origin is the center of the rear wall at floor level. Collision boxes and interaction anchors remain in `src/demo/world.ts`. The fastback faces positive X. The wheels rotate around local Z. This build is independent of the Unity project's FBX imports and the legacy browser character converter.
