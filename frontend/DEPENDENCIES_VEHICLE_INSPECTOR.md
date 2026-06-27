# Vehicle Inspector 3D - Dependencies

## Required npm Packages

Install these dependencies for the VehicleInspector3D component:

```bash
npm install three@^0.160.0
npm install @types/three@^0.160.0 --save-dev
```

## Package Details

### three (v0.160.0+)

**Purpose**: Core 3D rendering library

**What we use**:
- Scene, Camera, Renderer setup
- GLTFLoader for loading vehicle models
- OrbitControls for camera interaction
- Raycaster for click detection
- Geometries (BoxGeometry, SphereGeometry, EdgesGeometry)
- Materials (MeshBasicMaterial, LineBasicMaterial, ShaderMaterial)
- Post-processing (EffectComposer, OutlinePass, RenderPass)

**Import paths**:
```typescript
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass';
import { OutlinePass } from 'three/examples/jsm/postprocessing/OutlinePass';
```

## Optional Dependencies

### gsap (for smoother animations)

```bash
npm install gsap@^3.12.0
```

**Usage**: Smooth camera transitions between exterior/interior views

```typescript
import gsap from 'gsap';

gsap.to(camera.position, {
  x: preset.position.x,
  y: preset.position.y,
  z: preset.position.z,
  duration: 1,
  ease: 'power2.inOut'
});
```

**Alternative**: Use manual lerping (already implemented in component)

## TypeScript Configuration

Ensure `tsconfig.json` includes:

```json
{
  "compilerOptions": {
    "types": ["three"],
    "moduleResolution": "node",
    "resolveJsonModule": true,
    "esModuleInterop": true
  }
}
```

The `resolveJsonModule: true` is required for importing vehicle config JSON files.

## Version Compatibility

| Package | Minimum | Tested | Notes |
|---------|---------|--------|-------|
| three | 0.150.0 | 0.160.0 | Requires WebGL 2.0 support |
| @types/three | 0.150.0 | 0.160.0 | Must match three version |
| react | 18.0.0 | 18.2.0 | Uses hooks (useState, useEffect, useRef, useCallback) |
| typescript | 4.9.0 | 5.3.0 | For type definitions |

## Browser Requirements

### WebGL Support

Requires **WebGL 2.0**:
- Chrome/Edge 56+
- Firefox 51+
- Safari 15+
- iOS Safari 15+

**Check support**:
```typescript
const canvas = document.createElement('canvas');
const gl = canvas.getContext('webgl2');
if (!gl) {
  console.error('WebGL 2.0 not supported');
}
```

### Performance Recommendations

**Minimum**:
- 4GB RAM
- Integrated GPU (Intel HD 4000+)
- 30 FPS with simple models

**Recommended**:
- 8GB RAM
- Dedicated GPU (NVIDIA GTX 1050+ or equivalent)
- 60 FPS with all features

## Build Configuration

### Vite

If using Vite, ensure static asset handling:

```typescript
// vite.config.ts
export default defineConfig({
  assetsInclude: ['**/*.glb', '**/*.gltf'],
  publicDir: 'public'
});
```

### Webpack

For webpack, add loaders for GLB files:

```javascript
// webpack.config.js
module.exports = {
  module: {
    rules: [
      {
        test: /\.(glb|gltf)$/,
        type: 'asset/resource',
        generator: {
          filename: 'models/[name][ext]'
        }
      }
    ]
  }
};
```

### Next.js

For Next.js, place models in `/public/` and reference as:

```typescript
modelPath: "/models/vehicles/sedan-wireframe.glb"
```

No additional configuration needed.

## Development Dependencies

### For Testing

```bash
npm install --save-dev @testing-library/react @testing-library/jest-dom
npm install --save-dev @vitest/ui vitest
```

### For Linting

```bash
npm install --save-dev eslint-plugin-react
npm install --save-dev @typescript-eslint/eslint-plugin
```

## Production Considerations

### Bundle Size

**three.js**: ~600KB minified + gzipped
**GLB models**: 50-500KB each depending on detail

**Optimization**:
- Use tree-shaking (import specific modules)
- Lazy load vehicle configs
- Preload only current vehicle model
- Use Draco compression for GLB models (optional)

### Code Splitting

Lazy load component:

```typescript
const VehicleInspector3D = lazy(() =>
  import('./components/vehicles/inspection/VehicleInspector3D')
);

// Usage
<Suspense fallback={<LoadingSpinner />}>
  <VehicleInspector3D vehicleType="sedan" />
</Suspense>
```

### CDN Alternative

For non-npm setups, use CDN:

```html
<script type="importmap">
{
  "imports": {
    "three": "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js",
    "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"
  }
}
</script>
```

Then import as:

```typescript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
```

## Troubleshooting

### Module Resolution Issues

**Error**: `Cannot find module 'three/examples/jsm/...'`

**Fix**: Ensure using exact import paths with `/examples/jsm/` (not `/addons/`)

### Type Errors

**Error**: `Property 'parameters' does not exist on type 'BufferGeometry'`

**Fix**: Install matching `@types/three` version:
```bash
npm install --save-dev @types/three@$(npm list three --depth=0 | grep three@ | cut -d@ -f2)
```

### Build Failures

**Error**: `Cannot import JSON modules`

**Fix**: Add to `tsconfig.json`:
```json
{
  "compilerOptions": {
    "resolveJsonModule": true
  }
}
```

## Installation Quick Reference

### Complete Setup

```bash
# Core dependencies
npm install three@^0.160.0

# TypeScript types
npm install --save-dev @types/three@^0.160.0

# Optional: GSAP for animations
npm install gsap@^3.12.0

# Verify installation
npm list three @types/three
```

### Verify Setup

Create test file `test-three.ts`:

```typescript
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';

console.log('THREE version:', THREE.REVISION);
console.log('OrbitControls loaded:', !!OrbitControls);
```

Run:
```bash
npx ts-node test-three.ts
```

Expected output:
```
THREE version: 160
OrbitControls loaded: true
```

## Support Matrix

| Framework | Status | Notes |
|-----------|--------|-------|
| React 18 | ✅ Full support | Recommended |
| React 17 | ✅ Compatible | Hooks supported |
| Next.js | ✅ Full support | Use /public for models |
| Vite | ✅ Full support | Fast dev server |
| CRA | ✅ Compatible | May need eject for advanced config |
| Remix | ✅ Compatible | Client-side only |

## License Notes

**three.js**: MIT License
**@types/three**: MIT License
**Component code**: Check your project license

Ensure GLB models used have appropriate licensing for commercial use.
