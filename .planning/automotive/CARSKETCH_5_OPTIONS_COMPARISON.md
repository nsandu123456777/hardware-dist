# Car Sketch Inspection - 5 Design Options Comparison

**Reference Aesthetic:** Professional wireframe/blueprint 3D car models with:
- Clean quad-mesh topology following car contours
- Visible interior (steering wheel, seats, dashboard through transparent body)
- Proper realistic proportions (not blocky primitives)
- Technical drawing aesthetic ("Balsamiq meets Tesla")

---

## Quick Comparison Matrix

| Option | Approach | Cost | Dev Time | Quality | Recommendation |
|--------|----------|------|----------|---------|----------------|
| **A** | Free GLB + Custom Wireframe Shader | $0 | 2-3 weeks | High | Best Balance |
| **B** | Premium/Paid 3D Models | $100-500 | 1-2 weeks | Very High | Fastest to Production |
| **C** | SVG Multi-View Blueprint | $0 | 1 week | Medium | Fallback Option |
| **D** | Hybrid GLB + Procedural Panels | $0 | 2 weeks | High | Most Flexible |
| **E** | Canvas-Based Interactive Blueprint | $0 | 1 week | Medium | Lightweight Alternative |

---

## Option A: Free GLB Models + Custom Wireframe Shader

**Summary:** Use free CC0-licensed GLB car models from Sketchfab/Poly Pizza with custom barycentric wireframe shaders.

### Visual Result
- Clean CAD/blueprint wireframe aesthetic
- Semi-transparent body with visible interior
- Professional edge lines following mesh topology
- Panel highlighting on hover
- Animated damage markers

### Key Sources (Verified CC0)
1. **Free Low Poly Vehicles Pack by RgsDev** (Sketchfab) - Sedan, SUV, Pickup, Van, Hatchback
2. **Poly Pizza** - 2,294+ free low-poly models
3. **Sedan GLB with Interior by 3DHA** (Sketchfab)

### Technical Implementation
```typescript
// Barycentric Coordinate Wireframe Shader
const wireframeFragmentShader = `
  float edgeFactor() {
    vec3 d = fwidth(vBarycentric);
    vec3 a3 = smoothstep(vec3(0.0), d * wireframeWidth, vBarycentric);
    return min(min(a3.x, a3.y), a3.z);
  }
`;
```

### Pros
- Zero asset cost
- Full control over rendering
- Professional quality achievable
- Works with existing R3F/Three.js stack

### Cons
- Free models require naming/separation prep in Blender
- Variable quality between models
- Initial shader implementation complexity

### Files Created
- `.planning/automotive/phases/02-vehicle-inventory/OPTION-A-FREE-MODELS-WIREFRAME.md` (2400+ lines)

---

## Option B: Premium/Paid 3D Model Integration

**Summary:** Purchase professional 3D car models with proper panel separation, optimized topology, and realistic proportions.

### Visual Result
- Production-grade wireframe quality
- Pre-separated panels for damage marking
- Consistent quality across all vehicle types
- Engineering-accurate proportions

### Recommended Sources

| Source | Cost | Best For |
|--------|------|----------|
| **TurboSquid** | $99-299/model | Highest quality, CheckMate certified |
| **CGTrader** | $49-149/model | Best value, native GLB support |
| **Sketchfab Store** | $39-59/model | Preview before purchase |

### Budget Recommendation
- **MVP (5 vehicles):** $250-400 one-time
- **Full Fleet (10+ vehicles):** $500-800 one-time

### Pros
- Professional quality out-of-box
- Pre-separated panels save weeks of work
- Consistent naming conventions
- Support/updates from creators

### Cons
- Upfront cost
- Still requires some Blender prep
- License review per asset

### Files Created
- `.planning/automotive/OPTION_B_PREMIUM_3D_MODELS.md` (2500+ lines)

---

## Option C: SVG Multi-View 2D Blueprint

**Summary:** Use 2D SVG vector graphics showing car from multiple angles (front, side, rear, top) with interactive damage marking.

### Visual Result
- Clean technical drawing aesthetic
- Precise panel outlines
- Fast loading (no 3D engine)
- Identical on all devices

### Implementation
```tsx
// SVG paths for each vehicle view
const SedanSideView = () => (
  <svg viewBox="0 0 1000 400">
    <path id="hood" d="M200,200 L350,180 L350,220 Z" />
    <path id="door-front" d="M350,180 L500,180 L500,300 L350,300 Z" />
    {/* Interactive panels */}
  </svg>
);
```

### Pros
- Zero 3D complexity
- Perfect for mobile
- Fastest development time
- No WebGL requirements

### Cons
- Less immersive than 3D
- No rotation/zoom around vehicle
- Requires 4 separate views per vehicle
- Can't show interior details

### Best For
- Mobile-first applications
- Quick MVP
- Browsers without WebGL

---

## Option D: Hybrid GLB + Procedural Panels

**Summary:** Load basic GLB model for realistic shape, then overlay procedural panel zones for damage marking.

### Visual Result
- Realistic car silhouette from GLB
- Wireframe overlay for technical aesthetic
- Programmatically defined panel zones
- Flexible damage marker placement

### Implementation
```tsx
const PanelZones = {
  hood: { vertices: [...], normal: [0, 1, 0] },
  doorFrontLeft: { vertices: [...], normal: [-1, 0, 0] },
  // Panel definitions independent of model
};

// Overlay zones on model surface
```

### Pros
- Decouples panel logic from model quality
- Same code works with any model
- Easy to add/modify panels
- Handles model inconsistencies

### Cons
- Requires accurate zone definition
- Zone alignment with model curves
- More complex hit detection

---

## Option E: Canvas-Based Interactive Blueprint

**Summary:** Pure 2D Canvas rendering with isometric car drawings, similar to classic vehicle inspection diagrams.

### Visual Result
- Isometric technical drawings
- Hand-drawn/blueprint aesthetic
- Crisp vector rendering
- Responsive canvas

### Implementation
```tsx
// Canvas-based car rendering
const drawCar = (ctx: CanvasRenderingContext2D, type: VehicleType) => {
  ctx.strokeStyle = '#1a3a52';
  ctx.lineWidth = 2;

  // Draw body outline
  ctx.beginPath();
  ctx.moveTo(100, 200);
  ctx.bezierCurveTo(150, 100, 300, 100, 400, 200);
  // ... panel paths
  ctx.stroke();
};
```

### Pros
- Fastest performance
- No dependencies
- Works everywhere
- Smallest bundle size

### Cons
- 2D only (no rotation)
- Manual drawing for each vehicle
- Less impressive visually

---

## Recommended Approach

### For Your Project: **Option A + B Hybrid**

**Phase 1 (Week 1-2):** Start with Option A
- Use RgsDev's Free Low Poly Vehicles Pack (CC0)
- Implement barycentric wireframe shader
- Get 5 vehicle types working

**Phase 2 (Week 3):** Upgrade if Needed
- If free model quality is insufficient, purchase 1-2 premium models from CGTrader ($100)
- Replace only the vehicle types that look poor
- Use same shader/component code

### Implementation Priority

1. **Core Components**
   - `WireframeMaterial.ts` - Custom shader
   - `InteractiveVehicle.tsx` - R3F component
   - `usePanelDetection.ts` - Raycasting hook
   - `DamageMarkerManager.tsx` - Marker system

2. **Model Pipeline**
   - Download RgsDev pack from Sketchfab
   - Rename panels in Blender using provided script
   - Export as GLB with Draco compression
   - Place in `/public/models/vehicles/`

3. **Integration**
   - Update TradeInDetail page
   - Connect damage markers to backend
   - Add vehicle type selector

---

## File Structure (Option A Implementation)

```
src/features/vehicles/
├── components/
│   ├── VehicleInspection.tsx       # Main container
│   ├── InteractiveVehicle.tsx      # 3D vehicle with interactions
│   ├── VehicleModelWithInterior.tsx # Interior visibility
│   ├── DamageMarkerSprite.tsx      # Single marker
│   └── DamageMarkerManager.tsx     # Marker collection
├── materials/
│   ├── WireframeMaterial.ts        # Barycentric shader
│   ├── HighlightMaterial.ts        # Panel hover
│   └── MarkerMaterial.ts           # Damage sprite
├── hooks/
│   ├── useVehicleModel.ts          # Model loading/caching
│   └── usePanelDetection.ts        # Raycast panel detection
├── utils/
│   ├── barycentricCoordinates.ts   # Geometry prep
│   └── interiorSetup.ts            # Mesh classification
└── types/
    ├── panels.ts                    # Panel enums
    └── damageMarkers.ts             # Marker types
```

---

## Dependencies Required

```bash
# Already installed in your project:
npm install three @react-three/fiber @react-three/drei

# Additional:
npm install nanoid  # For marker IDs
```

---

## Model Sources Summary

### Free (CC0/CC-BY)
- **Sketchfab - RgsDev Pack**: https://sketchfab.com/3d-models/free-low-poly-vehicles-pack-cb7640039e7a40679a53be705ebff50e
- **Poly Pizza**: https://poly.pizza/search/car
- **Sketchfab - Sedan with Interior**: https://sketchfab.com/3d-models/sedan-glb-format-with-interior-fe0d953112044d6893d04dbbec75ac82

### Premium ($50-150 each)
- **TurboSquid**: https://www.turbosquid.com/Search/3D-Models/low-poly/car
- **CGTrader**: https://www.cgtrader.com/3d-models/car
- **Sketchfab Store**: https://sketchfab.com/store/3d-models/cars-vehicles

---

## Next Steps

1. **Review this comparison** and confirm Option A (or A+B hybrid)
2. **Download the RgsDev vehicle pack** from Sketchfab
3. **I'll implement the complete wireframe shader system** with all components
4. **Prepare models in Blender** (or I can provide the script for you to run)
5. **Integrate into TradeInDetail page**

Ready to proceed when you give the green light!
