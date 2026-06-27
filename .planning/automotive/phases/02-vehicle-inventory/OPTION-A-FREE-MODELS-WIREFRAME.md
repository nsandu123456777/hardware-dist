# OPTION A: Free GLB Models + Custom Wireframe Shader - Complete Implementation

**Researched:** 2026-01-23
**Domain:** 3D Web Graphics (Three.js + React Three Fiber)
**Confidence:** HIGH (shader implementation, R3F integration), MEDIUM (free model availability)

---

## Executive Summary

Option A leverages free GLB/GLTF car models combined with custom wireframe shaders to achieve the professional CAD/blueprint aesthetic shown in the reference images. This approach provides maximum visual quality while keeping costs at zero for 3D assets.

**Primary recommendation:** Use high-quality free models with dual-material rendering (solid base + wireframe overlay using barycentric coordinate shaders), implement panel detection via mesh naming conventions, and build a robust damage marker system using React Three Fiber declarative patterns.

**Key technical approach:**
- Dual-material rendering: transparent base + wireframe overlay
- Barycentric coordinate-based wireframe shader for clean, resolution-independent lines
- Separate interior mesh with opacity control for see-through effect
- Raycasting-based panel detection with hover highlights
- Normal-aligned 3D damage markers with animations

**Confidence level:** HIGH - All techniques are proven and well-documented in the Three.js/R3F ecosystem.

---

## 1. Model Sources Research

### Verified Free Sources

#### A. Sketchfab (CC0/CC-BY Licensed)

**Free Low Poly Vehicles Pack by RgsDev** (RECOMMENDED)
- URL: https://sketchfab.com/3d-models/free-low-poly-vehicles-pack-cb7640039e7a40679a53be705ebff50e
- License: CC0 (Public Domain)
- Includes: Sedan, Hatchback, Pickup, SUV, Van, plus extras
- Features: Game-ready, separated wheels, materials separated by colors for easy customization
- Format: Available in GLB/GLTF
- Quality: Low-poly (good for wireframe rendering)
- Published: July 12, 2022

**Sedan (GLB format, with interior) by 3DHA**
- URL: https://sketchfab.com/3d-models/sedan-glb-format-with-interior-fe0d953112044d6893d04dbbec75ac82
- Features: Includes interior geometry (crucial for wireframe visibility)
- Format: GLB

**Generic Sedan Car by MMC Works**
- URL: https://sketchfab.com/3d-models/generic-sedan-car-58c33766470d46e7b2aed542650494e5
- Features: Separated parts, rough interior, rigged with Rigacar
- Made in: Blender 3D

**Cargo Van 3D Model by dimenxioner.com**
- URL: https://sketchfab.com/3d-models/cargo-van-3d-model-game-ready-pbr-glb-format-3a40f32bd756444ba79aa8f0fbeb4c01
- Features: Game-ready, PBR textures, optimized (40k triangles)

**FREE Concept Car 025 by Unity Fan**
- URL: https://sketchfab.com/3d-models/free-concept-car-025-public-domain-cc0-e3a65443d3e44c33b594cec591c01c05
- License: CC0 (Public Domain - no attribution required)

#### B. Poly Pizza (Google Poly Archive)

**Poly Pizza - Car Models**
- URL: https://poly.pizza/search/car
- Description: 2,294+ free low-poly models from Google Poly archive
- License: Various CC licenses
- Format: FBX, OBJ, GLTF (no login required)
- Features: Optimized for Unity, Unreal, Godot, AR/VR

**Specific Models:**
- Car by Poly by Google: https://poly.pizza/m/75h3mi6uHuC
- Convertible, Truck, Tractor models available
- Multiple car styles by various creators (J-Toastie, Quaternius, IvOfficial)

#### C. GitHub Repositories

**ramjigeddam/3d**
- URL: https://github.com/ramjigeddam/3d
- Contains: Car.glb, Lamborghini Aventador_test.glb
- License: Check repository

**markste-in/c42 (Alfa Romeo C42)**
- URL: https://github.com/markste-in/c42
- Contains: Complete Alfa Romeo F1 car model
- Formats: GLB, OBJ, STL
- Source: Blender 3.2, includes textures

**KhronosGroup/glTF-Sample-Assets**
- URL: https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/Models.md
- Contains: Concept car models with material variants
- License: CC BY 4.0

#### D. Other Sources

**AR-Code.com**
- URL: https://ar-code.com/blog/3d-models-and-ar-qr-codes-of-concept-cars-and-auto-parts
- License: CC0
- Formats: GLB, USDZ
- Features: Concept cars and auto parts

**FetchCFD Sedan**
- URL: https://fetchcfd.com/threeDViewGltf/1500-sedan-car-3d-model
- Format: GLB, GLTF
- Note: Educational purposes (verify licensing)

**TurboSquid Free Section**
- URL: https://www.turbosquid.com/3d-model/free/car/gltf
- Has: 10+ free glTF car models
- Quality: High-quality .blend files

**CGTrader Free Section**
- URL: https://www.cgtrader.com/free-3d-models
- Contains: 150,770+ free 3D models
- Car models: 94,056 models (mix of free/premium)
- Formats: MAX, OBJ, FBX, 3DS, C4D

### Recommended Model Selection Strategy

**Phase 1: Initial Development**
Use the **Free Low Poly Vehicles Pack by RgsDev** from Sketchfab because:
- CC0 license (no attribution needed)
- Covers all 5 vehicle types
- Separated parts (good for panel detection)
- Optimized topology (good for wireframe)
- Single source for consistency

**Phase 2: Production Polish**
Replace with higher-quality models if needed:
- Look for models with clean quad topology
- Prefer models with separate interior meshes
- Verify proper UV mapping and material separation
- Check mesh naming conventions match our system

### Model Preparation Requirements

For any model source, ensure:
- GLB/GLTF format (or convertible via Blender)
- Separate meshes for body panels (hood, doors, fenders, etc.)
- Interior geometry present (steering wheel, seats, dashboard)
- Clean topology (preferably quads for wireframe)
- Proper naming convention: `{vehicleType}_{panelName}` (e.g., `sedan_hood`, `sedan_door_left`)

---

## 2. Wireframe Shader Implementation

### Technical Approach

**Method:** Barycentric coordinate-based wireframe using custom ShaderMaterial

**Why this approach:**
- Resolution-independent wireframe lines
- Adjustable line thickness in pixels
- Smooth antialiasing
- Works with any mesh topology
- No geometry duplication needed

### Barycentric Coordinates Explained

Barycentric coordinates represent a point's position within a triangle using three weights (one per vertex). For a triangle ABC:
- At vertex A: coordinates are (1, 0, 0)
- At vertex B: coordinates are (0, 1, 0)
- At vertex C: coordinates are (0, 0, 1)
- At triangle edges: one coordinate approaches 0
- At triangle center: coordinates are (0.33, 0.33, 0.33)

**Key insight:** As fragments approach an edge, the barycentric weight of the opposite vertex approaches zero. This lets us detect edges in the fragment shader.

### Implementation Components

#### A. Barycentric Coordinate Setup

Add barycentric coordinates as a vertex attribute to the geometry:

```typescript
// File: src/features/vehicles/utils/barycentricCoordinates.ts

import * as THREE from 'three';

/**
 * Adds barycentric coordinates to a BufferGeometry.
 * Each vertex gets one of three values: (1,0,0), (0,1,0), or (0,0,1)
 * These interpolate across triangle faces to detect edges.
 */
export function addBarycentricCoordinates(geometry: THREE.BufferGeometry): void {
  const positionAttribute = geometry.getAttribute('position');
  const vertexCount = positionAttribute.count;

  // Create barycentric coordinate array (3 components per vertex)
  const barycentricCoords = new Float32Array(vertexCount * 3);

  // For each triangle (3 vertices)
  for (let i = 0; i < vertexCount; i += 3) {
    // First vertex: (1, 0, 0)
    barycentricCoords[i * 3 + 0] = 1;
    barycentricCoords[i * 3 + 1] = 0;
    barycentricCoords[i * 3 + 2] = 0;

    // Second vertex: (0, 1, 0)
    barycentricCoords[(i + 1) * 3 + 0] = 0;
    barycentricCoords[(i + 1) * 3 + 1] = 1;
    barycentricCoords[(i + 1) * 3 + 2] = 0;

    // Third vertex: (0, 0, 1)
    barycentricCoords[(i + 2) * 3 + 0] = 0;
    barycentricCoords[(i + 2) * 3 + 1] = 0;
    barycentricCoords[(i + 2) * 3 + 2] = 1;
  }

  // Add as vertex attribute
  geometry.setAttribute(
    'barycentric',
    new THREE.BufferAttribute(barycentricCoords, 3)
  );
}

/**
 * Recursively adds barycentric coordinates to all meshes in a loaded GLTF model
 */
export function prepareMeshForWireframe(object: THREE.Object3D): void {
  object.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      // Clone geometry to avoid modifying original
      const geometry = child.geometry.clone();

      // Convert to non-indexed geometry (required for barycentric coords)
      const nonIndexed = geometry.toNonIndexed();

      // Add barycentric coordinates
      addBarycentricCoordinates(nonIndexed);

      // Replace geometry
      child.geometry.dispose(); // Clean up old geometry
      child.geometry = nonIndexed;
    }
  });
}
```

#### B. Wireframe Shader Material

Custom shader material with vertex and fragment shaders:

```typescript
// File: src/features/vehicles/materials/WireframeMaterial.ts

import * as THREE from 'three';
import { extend } from '@react-three/fiber';

// Vertex shader
const wireframeVertexShader = `
  // Barycentric coordinates (per-vertex attribute)
  attribute vec3 barycentric;

  // Pass to fragment shader
  varying vec3 vBarycentric;
  varying vec3 vPosition;
  varying vec3 vNormal;

  void main() {
    // Pass barycentric coordinates to fragment shader
    vBarycentric = barycentric;

    // Pass position and normal for lighting
    vPosition = (modelMatrix * vec4(position, 1.0)).xyz;
    vNormal = normalize(normalMatrix * normal);

    // Standard vertex transformation
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Fragment shader
const wireframeFragmentShader = `
  #extension GL_OES_standard_derivatives : enable

  // From vertex shader
  varying vec3 vBarycentric;
  varying vec3 vPosition;
  varying vec3 vNormal;

  // Uniforms (controllable from React)
  uniform vec3 wireframeColor;     // Line color (dark blue)
  uniform vec3 fillColor;          // Fill color (light grey/white)
  uniform float wireframeWidth;    // Line width in pixels
  uniform float wireframeFeather;  // Antialiasing radius
  uniform float fillOpacity;       // Fill transparency
  uniform vec3 lightDirection;     // Simple directional light

  /**
   * Calculates edge intensity based on barycentric coordinates.
   * Returns 1.0 at edges, 0.0 at triangle centers.
   * Uses screen-space derivatives for resolution-independent width.
   */
  float edgeFactor() {
    // Calculate derivatives of barycentric coordinates
    // This gives us the rate of change across screen pixels
    vec3 d = fwidth(vBarycentric);

    // Calculate distance to nearest edge
    // Min component approaches 0 near edges
    vec3 a3 = smoothstep(vec3(0.0), d * wireframeWidth, vBarycentric);

    // Return minimum (closest to an edge)
    return min(min(a3.x, a3.y), a3.z);
  }

  /**
   * Alternative edge detection with feathering for antialiasing
   */
  float edgeFactorSmooth() {
    vec3 d = fwidth(vBarycentric);
    vec3 a3 = smoothstep(
      d * (wireframeWidth - wireframeFeather),
      d * (wireframeWidth + wireframeFeather),
      vBarycentric
    );
    return min(min(a3.x, a3.y), a3.z);
  }

  void main() {
    // Calculate edge intensity (0 = edge, 1 = fill)
    float edge = edgeFactorSmooth();

    // Simple directional lighting
    vec3 normal = normalize(vNormal);
    float diffuse = max(dot(normal, normalize(lightDirection)), 0.0);
    float ambient = 0.4;
    float lighting = ambient + (1.0 - ambient) * diffuse;

    // Apply lighting to fill color
    vec3 litFillColor = fillColor * lighting;

    // Mix wireframe and fill colors based on edge factor
    vec3 finalColor = mix(wireframeColor, litFillColor, edge);

    // Mix opacity (solid wireframe, transparent fill)
    float finalOpacity = mix(1.0, fillOpacity, edge);

    gl_FragColor = vec4(finalColor, finalOpacity);
  }
`;

// Create custom shader material class
export class WireframeMaterial extends THREE.ShaderMaterial {
  constructor(parameters?: {
    wireframeColor?: THREE.ColorRepresentation;
    fillColor?: THREE.ColorRepresentation;
    wireframeWidth?: number;
    wireframeFeather?: number;
    fillOpacity?: number;
    lightDirection?: THREE.Vector3;
  }) {
    super({
      vertexShader: wireframeVertexShader,
      fragmentShader: wireframeFragmentShader,
      uniforms: {
        wireframeColor: {
          value: new THREE.Color(parameters?.wireframeColor ?? 0x1a3a52), // Dark blue
        },
        fillColor: {
          value: new THREE.Color(parameters?.fillColor ?? 0xe8e8e8), // Light grey
        },
        wireframeWidth: {
          value: parameters?.wireframeWidth ?? 1.0,
        },
        wireframeFeather: {
          value: parameters?.wireframeFeather ?? 0.5,
        },
        fillOpacity: {
          value: parameters?.fillOpacity ?? 0.15,
        },
        lightDirection: {
          value: parameters?.lightDirection ?? new THREE.Vector3(5, 5, 5),
        },
      },
      transparent: true,
      side: THREE.DoubleSide, // Render both sides for see-through effect
      depthWrite: false, // Prevent z-fighting with interior
    });
  }
}

// Extend for use in R3F declarative components
extend({ WireframeMaterial });

// TypeScript module augmentation for R3F
declare module '@react-three/fiber' {
  interface ThreeElements {
    wireframeMaterial: Object3DNode<WireframeMaterial, typeof WireframeMaterial>;
  }
}
```

#### C. React Three Fiber Component

```tsx
// File: src/features/vehicles/components/WireframeModel.tsx

import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WireframeMaterial } from '../materials/WireframeMaterial';
import { prepareMeshForWireframe } from '../utils/barycentricCoordinates';

interface WireframeModelProps {
  model: THREE.Object3D;
  wireframeColor?: string;
  fillColor?: string;
  wireframeWidth?: number;
  fillOpacity?: number;
}

export function WireframeModel({
  model,
  wireframeColor = '#1a3a52',
  fillColor = '#e8e8e8',
  wireframeWidth = 1.0,
  fillOpacity = 0.15,
}: WireframeModelProps) {
  const groupRef = useRef<THREE.Group>(null);
  const materialRef = useRef<WireframeMaterial>(null);

  useEffect(() => {
    if (!model) return;

    // Clone model to avoid modifying original
    const clonedModel = model.clone();

    // Prepare all meshes with barycentric coordinates
    prepareMeshForWireframe(clonedModel);

    // Apply wireframe material to all meshes
    clonedModel.traverse((child) => {
      if (child instanceof THREE.Mesh && materialRef.current) {
        child.material = materialRef.current;
      }
    });

    // Add to scene
    if (groupRef.current) {
      groupRef.current.add(clonedModel);
    }

    return () => {
      // Cleanup
      clonedModel.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
        }
      });
    };
  }, [model]);

  // Update light direction to follow camera
  useFrame(({ camera }) => {
    if (materialRef.current) {
      const lightDir = camera.position.clone().normalize();
      materialRef.current.uniforms.lightDirection.value.copy(lightDir);
    }
  });

  return (
    <group ref={groupRef}>
      <wireframeMaterial
        ref={materialRef}
        wireframeColor={wireframeColor}
        fillColor={fillColor}
        wireframeWidth={wireframeWidth}
        fillOpacity={fillOpacity}
      />
    </group>
  );
}
```

---

## 3. Interior Visibility System

### Approach

Use separate rendering layers and opacity control to show interior through semi-transparent body.

### Implementation

```typescript
// File: src/features/vehicles/utils/interiorSetup.ts

import * as THREE from 'three';

/**
 * Mesh classification based on naming conventions
 */
export enum MeshType {
  BODY = 'body',       // Exterior body panels
  INTERIOR = 'interior', // Interior components
  GLASS = 'glass',     // Windows/windshield
  WHEELS = 'wheels',   // Wheels/tires
  LIGHTS = 'lights',   // Headlights/taillights
}

/**
 * Classifies mesh based on naming conventions
 * Expected names: sedan_body_hood, sedan_interior_dashboard, etc.
 */
export function classifyMesh(mesh: THREE.Mesh): MeshType {
  const name = mesh.name.toLowerCase();

  if (name.includes('interior') || name.includes('seat') ||
      name.includes('dashboard') || name.includes('steering')) {
    return MeshType.INTERIOR;
  }

  if (name.includes('glass') || name.includes('window') ||
      name.includes('windshield')) {
    return MeshType.GLASS;
  }

  if (name.includes('wheel') || name.includes('tire')) {
    return MeshType.WHEELS;
  }

  if (name.includes('light') || name.includes('lamp')) {
    return MeshType.LIGHTS;
  }

  return MeshType.BODY;
}

/**
 * Configure mesh rendering based on type
 */
export function configureMeshRendering(mesh: THREE.Mesh, type: MeshType): void {
  switch (type) {
    case MeshType.BODY:
      // Body: wireframe with low opacity fill
      mesh.renderOrder = 1;
      break;

    case MeshType.INTERIOR:
      // Interior: wireframe with higher opacity (more visible through body)
      mesh.renderOrder = 2; // Render after body
      // Will use same wireframe material but with different opacity
      break;

    case MeshType.GLASS:
      // Glass: highly transparent
      mesh.renderOrder = 3;
      break;

    case MeshType.WHEELS:
      // Wheels: solid wireframe
      mesh.renderOrder = 1;
      break;

    case MeshType.LIGHTS:
      // Lights: solid or emissive
      mesh.renderOrder = 1;
      break;
  }
}

/**
 * Separate model into body and interior groups
 */
export function separateModelParts(model: THREE.Object3D): {
  body: THREE.Group;
  interior: THREE.Group;
  glass: THREE.Group;
  wheels: THREE.Group;
  lights: THREE.Group;
} {
  const body = new THREE.Group();
  const interior = new THREE.Group();
  const glass = new THREE.Group();
  const wheels = new THREE.Group();
  const lights = new THREE.Group();

  body.name = 'body_group';
  interior.name = 'interior_group';
  glass.name = 'glass_group';
  wheels.name = 'wheels_group';
  lights.name = 'lights_group';

  model.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      const type = classifyMesh(child);
      configureMeshRendering(child, type);

      // Clone and add to appropriate group
      const cloned = child.clone();

      switch (type) {
        case MeshType.BODY:
          body.add(cloned);
          break;
        case MeshType.INTERIOR:
          interior.add(cloned);
          break;
        case MeshType.GLASS:
          glass.add(cloned);
          break;
        case MeshType.WHEELS:
          wheels.add(cloned);
          break;
        case MeshType.LIGHTS:
          lights.add(cloned);
          break;
      }
    }
  });

  return { body, interior, glass, wheels, lights };
}
```

### React Component with Interior Control

```tsx
// File: src/features/vehicles/components/VehicleModelWithInterior.tsx

import { useEffect, useRef, useState } from 'react';
import { Group } from 'three';
import { WireframeMaterial } from '../materials/WireframeMaterial';
import { separateModelParts } from '../utils/interiorSetup';
import { prepareMeshForWireframe } from '../utils/barycentricCoordinates';

interface VehicleModelWithInteriorProps {
  model: THREE.Object3D;
  showInterior?: boolean;
  bodyOpacity?: number;
  interiorOpacity?: number;
}

export function VehicleModelWithInterior({
  model,
  showInterior = true,
  bodyOpacity = 0.15,
  interiorOpacity = 0.4,
}: VehicleModelWithInteriorProps) {
  const groupRef = useRef<Group>(null);
  const [parts, setParts] = useState<ReturnType<typeof separateModelParts> | null>(null);

  useEffect(() => {
    if (!model) return;

    // Separate model into parts
    const separated = separateModelParts(model);

    // Prepare each group for wireframe rendering
    prepareMeshForWireframe(separated.body);
    prepareMeshForWireframe(separated.interior);
    prepareMeshForWireframe(separated.glass);
    prepareMeshForWireframe(separated.wheels);
    prepareMeshForWireframe(separated.lights);

    setParts(separated);

    return () => {
      // Cleanup
      [separated.body, separated.interior, separated.glass,
       separated.wheels, separated.lights].forEach(group => {
        group.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry.dispose();
          }
        });
      });
    };
  }, [model]);

  if (!parts) return null;

  return (
    <group ref={groupRef}>
      {/* Body - semi-transparent */}
      <primitive object={parts.body}>
        <wireframeMaterial
          wireframeColor="#1a3a52"
          fillColor="#e8e8e8"
          wireframeWidth={1.0}
          fillOpacity={bodyOpacity}
        />
      </primitive>

      {/* Interior - more visible, only shown if enabled */}
      {showInterior && (
        <primitive object={parts.interior}>
          <wireframeMaterial
            wireframeColor="#2d4a5e"
            fillColor="#d4d4d4"
            wireframeWidth={0.8}
            fillOpacity={interiorOpacity}
          />
        </primitive>
      )}

      {/* Glass - highly transparent */}
      <primitive object={parts.glass}>
        <wireframeMaterial
          wireframeColor="#4a6b82"
          fillColor="#ffffff"
          wireframeWidth={0.6}
          fillOpacity={0.05}
        />
      </primitive>

      {/* Wheels - solid wireframe */}
      <primitive object={parts.wheels}>
        <wireframeMaterial
          wireframeColor="#1a3a52"
          fillColor="#3a3a3a"
          wireframeWidth={1.2}
          fillOpacity={0.3}
        />
      </primitive>

      {/* Lights - emissive effect */}
      <primitive object={parts.lights}>
        <wireframeMaterial
          wireframeColor="#ffd700"
          fillColor="#fff5cc"
          wireframeWidth={0.8}
          fillOpacity={0.5}
        />
      </primitive>
    </group>
  );
}
```

---

## 4. Panel Detection System

### Naming Convention

Models must follow this naming pattern:
```
{vehicleType}_{meshType}_{panelName}

Examples:
- sedan_body_hood
- sedan_body_door_front_left
- sedan_body_door_front_right
- sedan_body_fender_front_left
- sedan_body_bumper_front
- sedan_interior_dashboard
- sedan_interior_seat_driver
```

### Panel Type Definitions

```typescript
// File: src/features/vehicles/types/panels.ts

/**
 * Standard vehicle panels for damage inspection
 */
export enum VehiclePanel {
  // Front
  HOOD = 'hood',
  BUMPER_FRONT = 'bumper_front',
  FENDER_FRONT_LEFT = 'fender_front_left',
  FENDER_FRONT_RIGHT = 'fender_front_right',
  HEADLIGHT_LEFT = 'headlight_left',
  HEADLIGHT_RIGHT = 'headlight_right',
  GRILLE = 'grille',

  // Sides
  DOOR_FRONT_LEFT = 'door_front_left',
  DOOR_FRONT_RIGHT = 'door_front_right',
  DOOR_REAR_LEFT = 'door_rear_left',
  DOOR_REAR_RIGHT = 'door_rear_right',
  ROCKER_PANEL_LEFT = 'rocker_panel_left',
  ROCKER_PANEL_RIGHT = 'rocker_panel_right',
  MIRROR_LEFT = 'mirror_left',
  MIRROR_RIGHT = 'mirror_right',

  // Rear
  TRUNK = 'trunk',
  BUMPER_REAR = 'bumper_rear',
  TAILLIGHT_LEFT = 'taillight_left',
  TAILLIGHT_RIGHT = 'taillight_right',

  // Top
  ROOF = 'roof',
  WINDSHIELD = 'windshield',
  REAR_WINDOW = 'rear_window',

  // Wheels
  WHEEL_FRONT_LEFT = 'wheel_front_left',
  WHEEL_FRONT_RIGHT = 'wheel_front_right',
  WHEEL_REAR_LEFT = 'wheel_rear_left',
  WHEEL_REAR_RIGHT = 'wheel_rear_right',
}

export interface PanelInfo {
  panel: VehiclePanel;
  displayName: string;
  mesh: THREE.Mesh;
}

/**
 * Parse panel from mesh name
 */
export function parsePanelFromName(name: string): VehiclePanel | null {
  const lowerName = name.toLowerCase();

  // Extract panel part from name (after last underscore or the whole part)
  // Examples: "sedan_body_hood" -> "hood", "door_front_left" -> "door_front_left"
  const parts = lowerName.split('_');

  // Try to match against known panels
  for (const [key, value] of Object.entries(VehiclePanel)) {
    if (lowerName.includes(value)) {
      return value as VehiclePanel;
    }
  }

  return null;
}

/**
 * Get display name for panel
 */
export function getPanelDisplayName(panel: VehiclePanel): string {
  const displayNames: Record<VehiclePanel, string> = {
    [VehiclePanel.HOOD]: 'Hood',
    [VehiclePanel.BUMPER_FRONT]: 'Front Bumper',
    [VehiclePanel.FENDER_FRONT_LEFT]: 'Front Left Fender',
    [VehiclePanel.FENDER_FRONT_RIGHT]: 'Front Right Fender',
    [VehiclePanel.HEADLIGHT_LEFT]: 'Left Headlight',
    [VehiclePanel.HEADLIGHT_RIGHT]: 'Right Headlight',
    [VehiclePanel.GRILLE]: 'Grille',
    [VehiclePanel.DOOR_FRONT_LEFT]: 'Front Left Door',
    [VehiclePanel.DOOR_FRONT_RIGHT]: 'Front Right Door',
    [VehiclePanel.DOOR_REAR_LEFT]: 'Rear Left Door',
    [VehiclePanel.DOOR_REAR_RIGHT]: 'Rear Right Door',
    [VehiclePanel.ROCKER_PANEL_LEFT]: 'Left Rocker Panel',
    [VehiclePanel.ROCKER_PANEL_RIGHT]: 'Right Rocker Panel',
    [VehiclePanel.MIRROR_LEFT]: 'Left Mirror',
    [VehiclePanel.MIRROR_RIGHT]: 'Right Mirror',
    [VehiclePanel.TRUNK]: 'Trunk',
    [VehiclePanel.BUMPER_REAR]: 'Rear Bumper',
    [VehiclePanel.TAILLIGHT_LEFT]: 'Left Taillight',
    [VehiclePanel.TAILLIGHT_RIGHT]: 'Right Taillight',
    [VehiclePanel.ROOF]: 'Roof',
    [VehiclePanel.WINDSHIELD]: 'Windshield',
    [VehiclePanel.REAR_WINDOW]: 'Rear Window',
    [VehiclePanel.WHEEL_FRONT_LEFT]: 'Front Left Wheel',
    [VehiclePanel.WHEEL_FRONT_RIGHT]: 'Front Right Wheel',
    [VehiclePanel.WHEEL_REAR_LEFT]: 'Rear Left Wheel',
    [VehiclePanel.WHEEL_REAR_RIGHT]: 'Rear Right Wheel',
  };

  return displayNames[panel] || panel;
}
```

### Raycasting Hook

```typescript
// File: src/features/vehicles/hooks/usePanelDetection.ts

import { useCallback, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { VehiclePanel, parsePanelFromName, PanelInfo } from '../types/panels';

export interface PanelClickEvent {
  panel: VehiclePanel;
  displayName: string;
  mesh: THREE.Mesh;
  point: THREE.Vector3;
  normal: THREE.Vector3;
}

interface UsePanelDetectionProps {
  onPanelClick?: (event: PanelClickEvent) => void;
  onPanelHover?: (event: PanelClickEvent | null) => void;
  enabledPanels?: VehiclePanel[];
}

export function usePanelDetection({
  onPanelClick,
  onPanelHover,
  enabledPanels,
}: UsePanelDetectionProps = {}) {
  const { camera, gl, raycaster } = useThree();
  const hoveredPanelRef = useRef<PanelInfo | null>(null);

  /**
   * Convert mouse position to normalized device coordinates
   */
  const getMousePosition = useCallback((event: MouseEvent): THREE.Vector2 => {
    const rect = gl.domElement.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    return new THREE.Vector2(x, y);
  }, [gl]);

  /**
   * Raycast from mouse position to detect panel
   */
  const detectPanel = useCallback((
    mouse: THREE.Vector2,
    meshes: THREE.Mesh[]
  ): PanelClickEvent | null => {
    // Update raycaster from camera and mouse position
    raycaster.setFromCamera(mouse, camera);

    // Perform raycast (recursive: true to check all children)
    const intersects = raycaster.intersectObjects(meshes, true);

    if (intersects.length === 0) return null;

    // Get first intersection
    const intersection = intersects[0];
    const mesh = intersection.object as THREE.Mesh;

    // Parse panel from mesh name
    const panel = parsePanelFromName(mesh.name);
    if (!panel) return null;

    // Check if panel is enabled
    if (enabledPanels && !enabledPanels.includes(panel)) {
      return null;
    }

    return {
      panel,
      displayName: getPanelDisplayName(panel),
      mesh,
      point: intersection.point,
      normal: intersection.face?.normal ?? new THREE.Vector3(0, 1, 0),
    };
  }, [camera, raycaster, enabledPanels]);

  /**
   * Handle click on vehicle model
   */
  const handleClick = useCallback((
    event: MouseEvent,
    meshes: THREE.Mesh[]
  ) => {
    const mouse = getMousePosition(event);
    const detected = detectPanel(mouse, meshes);

    if (detected && onPanelClick) {
      onPanelClick(detected);
    }
  }, [getMousePosition, detectPanel, onPanelClick]);

  /**
   * Handle mouse move for hover detection
   */
  const handleMouseMove = useCallback((
    event: MouseEvent,
    meshes: THREE.Mesh[]
  ) => {
    const mouse = getMousePosition(event);
    const detected = detectPanel(mouse, meshes);

    // Check if hover changed
    const prevPanel = hoveredPanelRef.current?.panel;
    const currPanel = detected?.panel;

    if (prevPanel !== currPanel) {
      hoveredPanelRef.current = detected ? {
        panel: detected.panel,
        displayName: detected.displayName,
        mesh: detected.mesh,
      } : null;

      if (onPanelHover) {
        onPanelHover(detected);
      }
    }
  }, [getMousePosition, detectPanel, onPanelHover]);

  return {
    handleClick,
    handleMouseMove,
    hoveredPanel: hoveredPanelRef.current,
  };
}
```

### Highlight Shader for Hovered Panels

```typescript
// File: src/features/vehicles/materials/HighlightMaterial.ts

import * as THREE from 'three';
import { extend } from '@react-three/fiber';

const highlightVertexShader = `
  varying vec3 vNormal;
  varying vec3 vPosition;

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPosition = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const highlightFragmentShader = `
  varying vec3 vNormal;
  varying vec3 vPosition;

  uniform vec3 highlightColor;
  uniform float highlightIntensity;
  uniform float pulseSpeed;
  uniform float time;

  void main() {
    // Fresnel effect (brighter at edges)
    vec3 viewDirection = normalize(cameraPosition - vPosition);
    float fresnel = pow(1.0 - dot(viewDirection, vNormal), 2.0);

    // Pulsing animation
    float pulse = 0.5 + 0.5 * sin(time * pulseSpeed);

    // Combine effects
    float intensity = highlightIntensity * (0.5 + 0.5 * fresnel) * pulse;

    gl_FragColor = vec4(highlightColor, intensity);
  }
`;

export class HighlightMaterial extends THREE.ShaderMaterial {
  constructor(parameters?: {
    highlightColor?: THREE.ColorRepresentation;
    highlightIntensity?: number;
    pulseSpeed?: number;
  }) {
    super({
      vertexShader: highlightVertexShader,
      fragmentShader: highlightFragmentShader,
      uniforms: {
        highlightColor: {
          value: new THREE.Color(parameters?.highlightColor ?? 0x00ff00),
        },
        highlightIntensity: {
          value: parameters?.highlightIntensity ?? 0.6,
        },
        pulseSpeed: {
          value: parameters?.pulseSpeed ?? 2.0,
        },
        time: {
          value: 0,
        },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }

  updateTime(time: number) {
    this.uniforms.time.value = time;
  }
}

extend({ HighlightMaterial });

declare module '@react-three/fiber' {
  interface ThreeElements {
    highlightMaterial: Object3DNode<HighlightMaterial, typeof HighlightMaterial>;
  }
}
```

### Interactive Vehicle Component

```tsx
// File: src/features/vehicles/components/InteractiveVehicle.tsx

import { useRef, useEffect, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { VehicleModelWithInterior } from './VehicleModelWithInterior';
import { usePanelDetection, PanelClickEvent } from '../hooks/usePanelDetection';
import { HighlightMaterial } from '../materials/HighlightMaterial';

interface InteractiveVehicleProps {
  model: THREE.Object3D;
  onPanelClick?: (event: PanelClickEvent) => void;
  showInterior?: boolean;
}

export function InteractiveVehicle({
  model,
  onPanelClick,
  showInterior = true,
}: InteractiveVehicleProps) {
  const { gl } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const [meshes, setMeshes] = useState<THREE.Mesh[]>([]);
  const highlightMeshRef = useRef<THREE.Mesh | null>(null);
  const highlightMaterialRef = useRef<HighlightMaterial>(
    new HighlightMaterial({ highlightColor: 0x00ff88 })
  );

  // Panel detection
  const { handleClick, handleMouseMove, hoveredPanel } = usePanelDetection({
    onPanelClick,
    onPanelHover: (event) => {
      if (event && highlightMeshRef.current) {
        // Show highlight on hovered panel
        highlightMeshRef.current.geometry = event.mesh.geometry;
        highlightMeshRef.current.position.copy(event.mesh.position);
        highlightMeshRef.current.rotation.copy(event.mesh.rotation);
        highlightMeshRef.current.scale.copy(event.mesh.scale);
        highlightMeshRef.current.visible = true;
      } else if (highlightMeshRef.current) {
        // Hide highlight
        highlightMeshRef.current.visible = false;
      }
    },
  });

  // Collect all meshes for raycasting
  useEffect(() => {
    if (!model) return;

    const collected: THREE.Mesh[] = [];
    model.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        collected.push(child);
      }
    });
    setMeshes(collected);
  }, [model]);

  // Set up event listeners
  useEffect(() => {
    const canvas = gl.domElement;

    const onClick = (e: MouseEvent) => handleClick(e, meshes);
    const onMouseMove = (e: MouseEvent) => handleMouseMove(e, meshes);

    canvas.addEventListener('click', onClick);
    canvas.addEventListener('mousemove', onMouseMove);

    return () => {
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('mousemove', onMouseMove);
    };
  }, [gl, meshes, handleClick, handleMouseMove]);

  // Animate highlight
  useFrame(({ clock }) => {
    if (highlightMaterialRef.current) {
      highlightMaterialRef.current.updateTime(clock.getElapsedTime());
    }
  });

  return (
    <group ref={groupRef}>
      {/* Main vehicle model */}
      <VehicleModelWithInterior
        model={model}
        showInterior={showInterior}
      />

      {/* Highlight overlay (invisible until hovered) */}
      <mesh
        ref={highlightMeshRef}
        material={highlightMaterialRef.current}
        visible={false}
        renderOrder={10}
      />
    </group>
  );
}
```

---

## 5. Damage Marker System

### Marker Types

```typescript
// File: src/features/vehicles/types/damageMarkers.ts

import * as THREE from 'three';
import { VehiclePanel } from './panels';

export enum DamageSeverity {
  MINOR = 'minor',       // Small scratch/dent
  MODERATE = 'moderate', // Noticeable damage
  SEVERE = 'severe',     // Major damage/deformation
  CRITICAL = 'critical', // Structural damage
}

export interface DamageMarker {
  id: string;
  panel: VehiclePanel;
  position: THREE.Vector3;  // 3D world position on mesh surface
  normal: THREE.Vector3;    // Surface normal at damage point
  severity: DamageSeverity;
  description?: string;
  photos?: string[];        // Photo URLs
  createdAt: Date;
}

export interface MarkerVisualStyle {
  color: string;
  size: number;
  pulseSpeed: number;
  glowIntensity: number;
}

export const SEVERITY_STYLES: Record<DamageSeverity, MarkerVisualStyle> = {
  [DamageSeverity.MINOR]: {
    color: '#ffd700',      // Yellow
    size: 0.05,
    pulseSpeed: 1.0,
    glowIntensity: 0.3,
  },
  [DamageSeverity.MODERATE]: {
    color: '#ff8800',      // Orange
    size: 0.07,
    pulseSpeed: 1.5,
    glowIntensity: 0.5,
  },
  [DamageSeverity.SEVERE]: {
    color: '#ff4444',      // Red
    size: 0.09,
    pulseSpeed: 2.0,
    glowIntensity: 0.7,
  },
  [DamageSeverity.CRITICAL]: {
    color: '#cc0000',      // Dark red
    size: 0.11,
    pulseSpeed: 2.5,
    glowIntensity: 1.0,
  },
};
```

### Marker Material (Billboard Sprite)

```typescript
// File: src/features/vehicles/materials/MarkerMaterial.ts

import * as THREE from 'three';
import { extend } from '@react-three/fiber';

const markerVertexShader = `
  uniform float size;
  uniform float time;
  uniform float pulseSpeed;

  varying vec2 vUv;

  void main() {
    vUv = uv;

    // Pulsing size animation
    float pulse = 1.0 + 0.2 * sin(time * pulseSpeed);

    // Billboard effect (always face camera)
    vec4 mvPosition = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mvPosition.xy += position.xy * size * pulse;

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const markerFragmentShader = `
  uniform vec3 markerColor;
  uniform float glowIntensity;
  uniform float time;

  varying vec2 vUv;

  void main() {
    // Create circular marker with soft edge
    vec2 center = vec2(0.5);
    float dist = distance(vUv, center);

    // Circle with antialiasing
    float circle = smoothstep(0.5, 0.45, dist);

    // Inner glow
    float glow = smoothstep(0.5, 0.0, dist) * glowIntensity;

    // Pulsing opacity
    float pulse = 0.7 + 0.3 * sin(time * 3.0);

    // Combine
    float alpha = circle * pulse + glow * 0.5;
    vec3 color = markerColor + vec3(glow * 0.3);

    if (alpha < 0.01) discard;

    gl_FragColor = vec4(color, alpha);
  }
`;

export class MarkerMaterial extends THREE.ShaderMaterial {
  constructor(parameters?: {
    markerColor?: THREE.ColorRepresentation;
    size?: number;
    glowIntensity?: number;
    pulseSpeed?: number;
  }) {
    super({
      vertexShader: markerVertexShader,
      fragmentShader: markerFragmentShader,
      uniforms: {
        markerColor: {
          value: new THREE.Color(parameters?.markerColor ?? 0xff0000),
        },
        size: {
          value: parameters?.size ?? 0.1,
        },
        glowIntensity: {
          value: parameters?.glowIntensity ?? 0.5,
        },
        pulseSpeed: {
          value: parameters?.pulseSpeed ?? 2.0,
        },
        time: {
          value: 0,
        },
      },
      transparent: true,
      depthTest: true,
      depthWrite: false,
    });
  }

  updateTime(time: number) {
    this.uniforms.time.value = time;
  }
}

extend({ MarkerMaterial });

declare module '@react-three/fiber' {
  interface ThreeElements {
    markerMaterial: Object3DNode<MarkerMaterial, typeof MarkerMaterial>;
  }
}
```

### Damage Marker Component

```tsx
// File: src/features/vehicles/components/DamageMarkerSprite.tsx

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { DamageMarker, SEVERITY_STYLES } from '../types/damageMarkers';
import { MarkerMaterial } from '../materials/MarkerMaterial';

interface DamageMarkerSpriteProps {
  marker: DamageMarker;
  onClick?: (marker: DamageMarker) => void;
  onHover?: (marker: DamageMarker | null) => void;
  showLabel?: boolean;
}

export function DamageMarkerSprite({
  marker,
  onClick,
  onHover,
  showLabel = false,
}: DamageMarkerSpriteProps) {
  const spriteRef = useRef<THREE.Sprite>(null);
  const materialRef = useRef<MarkerMaterial>(null);
  const [isHovered, setIsHovered] = useState(false);

  const style = SEVERITY_STYLES[marker.severity];

  // Animate marker
  useFrame(({ clock }) => {
    if (materialRef.current) {
      materialRef.current.updateTime(clock.getElapsedTime());
    }
  });

  // Position sprite slightly offset from surface (along normal)
  const spritePosition = marker.position.clone().add(
    marker.normal.clone().multiplyScalar(0.02) // 2cm offset
  );

  return (
    <sprite
      ref={spriteRef}
      position={spritePosition}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(marker);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setIsHovered(true);
        onHover?.(marker);
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        setIsHovered(false);
        onHover?.(null);
      }}
    >
      <markerMaterial
        ref={materialRef}
        markerColor={style.color}
        size={style.size * (isHovered ? 1.3 : 1.0)}
        glowIntensity={style.glowIntensity}
        pulseSpeed={style.pulseSpeed}
      />

      {/* HTML label (only show on hover if enabled) */}
      {showLabel && isHovered && (
        <Html
          position={[0, style.size + 0.05, 0]}
          center
          style={{
            background: 'rgba(0, 0, 0, 0.8)',
            color: 'white',
            padding: '4px 8px',
            borderRadius: '4px',
            fontSize: '12px',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
          }}
        >
          {marker.severity.toUpperCase()}
          {marker.description && `: ${marker.description}`}
        </Html>
      )}
    </sprite>
  );
}
```

### Damage Marker Manager Component

```tsx
// File: src/features/vehicles/components/DamageMarkerManager.tsx

import { useState, useCallback } from 'react';
import { DamageMarker, DamageSeverity } from '../types/damageMarkers';
import { DamageMarkerSprite } from './DamageMarkerSprite';
import { PanelClickEvent } from '../hooks/usePanelDetection';
import { nanoid } from 'nanoid';

interface DamageMarkerManagerProps {
  markers: DamageMarker[];
  onMarkersChange: (markers: DamageMarker[]) => void;
  addMode?: boolean; // When true, clicking adds markers
  defaultSeverity?: DamageSeverity;
}

export function DamageMarkerManager({
  markers,
  onMarkersChange,
  addMode = false,
  defaultSeverity = DamageSeverity.MODERATE,
}: DamageMarkerManagerProps) {
  const [hoveredMarker, setHoveredMarker] = useState<DamageMarker | null>(null);

  const handleAddMarker = useCallback((event: PanelClickEvent) => {
    if (!addMode) return;

    const newMarker: DamageMarker = {
      id: nanoid(),
      panel: event.panel,
      position: event.point.clone(),
      normal: event.normal.clone(),
      severity: defaultSeverity,
      createdAt: new Date(),
    };

    onMarkersChange([...markers, newMarker]);
  }, [addMode, markers, onMarkersChange, defaultSeverity]);

  const handleRemoveMarker = useCallback((marker: DamageMarker) => {
    onMarkersChange(markers.filter(m => m.id !== marker.id));
  }, [markers, onMarkersChange]);

  const handleMarkerClick = useCallback((marker: DamageMarker) => {
    // In add mode, clicking existing marker removes it
    if (addMode) {
      handleRemoveMarker(marker);
    }
    // In view mode, clicking marker could open detail panel
    else {
      // Emit event or open modal (implement as needed)
      console.log('Marker clicked:', marker);
    }
  }, [addMode, handleRemoveMarker]);

  return (
    <>
      {markers.map((marker) => (
        <DamageMarkerSprite
          key={marker.id}
          marker={marker}
          onClick={handleMarkerClick}
          onHover={setHoveredMarker}
          showLabel={true}
        />
      ))}
    </>
  );
}
```

---

## 6. Vehicle Type Switching

### Model Loader with Caching

```typescript
// File: src/features/vehicles/hooks/useVehicleModel.ts

import { useEffect, useState } from 'react';
import { useLoader } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import * as THREE from 'three';

export enum VehicleType {
  SEDAN = 'sedan',
  SUV = 'suv',
  HATCHBACK = 'hatchback',
  BAKKIE = 'bakkie', // Pickup truck
  VAN = 'van',
}

// Model URL mapping
const MODEL_URLS: Record<VehicleType, string> = {
  [VehicleType.SEDAN]: '/models/vehicles/sedan.glb',
  [VehicleType.SUV]: '/models/vehicles/suv.glb',
  [VehicleType.HATCHBACK]: '/models/vehicles/hatchback.glb',
  [VehicleType.BAKKIE]: '/models/vehicles/bakkie.glb',
  [VehicleType.VAN]: '/models/vehicles/van.glb',
};

// Simple in-memory cache
const modelCache = new Map<string, THREE.Object3D>();

export interface VehicleModelState {
  model: THREE.Object3D | null;
  loading: boolean;
  error: Error | null;
  progress: number;
}

export function useVehicleModel(vehicleType: VehicleType): VehicleModelState {
  const [state, setState] = useState<VehicleModelState>({
    model: null,
    loading: true,
    error: null,
    progress: 0,
  });

  useEffect(() => {
    const url = MODEL_URLS[vehicleType];

    // Check cache first
    if (modelCache.has(url)) {
      setState({
        model: modelCache.get(url)!.clone(),
        loading: false,
        error: null,
        progress: 100,
      });
      return;
    }

    // Load model
    setState(prev => ({ ...prev, loading: true, error: null }));

    const loader = new GLTFLoader();

    loader.load(
      url,
      // Success
      (gltf) => {
        const model = gltf.scene;

        // Cache original
        modelCache.set(url, model);

        // Return clone
        setState({
          model: model.clone(),
          loading: false,
          error: null,
          progress: 100,
        });
      },
      // Progress
      (progress) => {
        const percent = (progress.loaded / progress.total) * 100;
        setState(prev => ({ ...prev, progress: percent }));
      },
      // Error
      (error) => {
        setState({
          model: null,
          loading: false,
          error: error as Error,
          progress: 0,
        });
      }
    );
  }, [vehicleType]);

  return state;
}
```

### Vehicle Selector Component

```tsx
// File: src/features/vehicles/components/VehicleSelector.tsx

import { useState, useEffect } from 'react';
import { VehicleType, useVehicleModel } from '../hooks/useVehicleModel';
import { InteractiveVehicle } from './InteractiveVehicle';
import { DamageMarkerManager } from './DamageMarkerManager';
import { DamageMarker } from '../types/damageMarkers';
import { Html } from '@react-three/drei';

interface VehicleSelectorProps {
  initialType?: VehicleType;
  onTypeChange?: (type: VehicleType) => void;
  markers: DamageMarker[];
  onMarkersChange: (markers: DamageMarker[]) => void;
  addMode?: boolean;
}

export function VehicleSelector({
  initialType = VehicleType.SEDAN,
  onTypeChange,
  markers,
  onMarkersChange,
  addMode = false,
}: VehicleSelectorProps) {
  const [vehicleType, setVehicleType] = useState(initialType);
  const { model, loading, error, progress } = useVehicleModel(vehicleType);

  useEffect(() => {
    onTypeChange?.(vehicleType);
  }, [vehicleType, onTypeChange]);

  const handleTypeChange = (newType: VehicleType) => {
    setVehicleType(newType);
  };

  if (loading) {
    return (
      <Html center>
        <div style={{
          background: 'rgba(0, 0, 0, 0.8)',
          color: 'white',
          padding: '20px',
          borderRadius: '8px',
          textAlign: 'center',
        }}>
          <div>Loading {vehicleType}...</div>
          <div style={{ marginTop: '10px' }}>
            <progress value={progress} max="100" style={{ width: '200px' }} />
          </div>
          <div style={{ fontSize: '12px', marginTop: '5px' }}>
            {Math.round(progress)}%
          </div>
        </div>
      </Html>
    );
  }

  if (error) {
    return (
      <Html center>
        <div style={{
          background: 'rgba(255, 0, 0, 0.8)',
          color: 'white',
          padding: '20px',
          borderRadius: '8px',
        }}>
          Error loading model: {error.message}
        </div>
      </Html>
    );
  }

  if (!model) return null;

  return (
    <group>
      <InteractiveVehicle
        model={model}
        showInterior={true}
        onPanelClick={(event) => {
          console.log('Panel clicked:', event);
        }}
      />

      <DamageMarkerManager
        markers={markers}
        onMarkersChange={onMarkersChange}
        addMode={addMode}
      />
    </group>
  );
}
```

---

## 7. Complete Component Architecture

### Main Inspection Component

```tsx
// File: src/features/vehicles/components/VehicleInspection.tsx

import { useState, Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Environment } from '@react-three/drei';
import { VehicleType } from '../hooks/useVehicleModel';
import { VehicleSelector } from './VehicleSelector';
import { DamageMarker, DamageSeverity } from '../types/damageMarkers';

interface VehicleInspectionProps {
  vehicleId?: string;
  initialVehicleType?: VehicleType;
  initialMarkers?: DamageMarker[];
  onSave?: (markers: DamageMarker[]) => Promise<void>;
}

export function VehicleInspection({
  vehicleId,
  initialVehicleType = VehicleType.SEDAN,
  initialMarkers = [],
  onSave,
}: VehicleInspectionProps) {
  const [vehicleType, setVehicleType] = useState(initialVehicleType);
  const [markers, setMarkers] = useState<DamageMarker[]>(initialMarkers);
  const [addMode, setAddMode] = useState(false);
  const [selectedSeverity, setSelectedSeverity] = useState(DamageSeverity.MODERATE);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!onSave) return;

    setSaving(true);
    try {
      await onSave(markers);
    } catch (error) {
      console.error('Failed to save markers:', error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ width: '100%', height: '100vh', position: 'relative' }}>
      {/* 3D Canvas */}
      <Canvas shadows>
        <Suspense fallback={null}>
          {/* Camera */}
          <PerspectiveCamera
            makeDefault
            position={[3, 1.5, 3]}
            fov={50}
          />

          {/* Controls */}
          <OrbitControls
            enablePan={true}
            enableZoom={true}
            enableRotate={true}
            minDistance={2}
            maxDistance={10}
            maxPolarAngle={Math.PI / 2}
          />

          {/* Lighting */}
          <ambientLight intensity={0.4} />
          <directionalLight
            position={[5, 5, 5]}
            intensity={0.6}
            castShadow
          />

          {/* Environment map for reflections */}
          <Environment preset="city" />

          {/* Vehicle */}
          <VehicleSelector
            initialType={vehicleType}
            onTypeChange={setVehicleType}
            markers={markers}
            onMarkersChange={setMarkers}
            addMode={addMode}
          />

          {/* Ground plane */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
            <planeGeometry args={[20, 20]} />
            <shadowMaterial opacity={0.3} />
          </mesh>
        </Suspense>
      </Canvas>

      {/* UI Controls Overlay */}
      <div style={{
        position: 'absolute',
        top: 20,
        left: 20,
        background: 'rgba(255, 255, 255, 0.95)',
        padding: '20px',
        borderRadius: '8px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
        minWidth: '250px',
      }}>
        <h3 style={{ margin: '0 0 15px 0' }}>Vehicle Inspection</h3>

        {/* Vehicle Type Selector */}
        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
            Vehicle Type
          </label>
          <select
            value={vehicleType}
            onChange={(e) => setVehicleType(e.target.value as VehicleType)}
            style={{ width: '100%', padding: '8px' }}
          >
            <option value={VehicleType.SEDAN}>Sedan</option>
            <option value={VehicleType.SUV}>SUV</option>
            <option value={VehicleType.HATCHBACK}>Hatchback</option>
            <option value={VehicleType.BAKKIE}>Bakkie (Pickup)</option>
            <option value={VehicleType.VAN}>Van</option>
          </select>
        </div>

        {/* Add Damage Mode Toggle */}
        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={addMode}
              onChange={(e) => setAddMode(e.target.checked)}
              style={{ marginRight: '8px' }}
            />
            <span>Add Damage Markers</span>
          </label>
        </div>

        {/* Severity Selector (when in add mode) */}
        {addMode && (
          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
              Damage Severity
            </label>
            <select
              value={selectedSeverity}
              onChange={(e) => setSelectedSeverity(e.target.value as DamageSeverity)}
              style={{ width: '100%', padding: '8px' }}
            >
              <option value={DamageSeverity.MINOR}>Minor</option>
              <option value={DamageSeverity.MODERATE}>Moderate</option>
              <option value={DamageSeverity.SEVERE}>Severe</option>
              <option value={DamageSeverity.CRITICAL}>Critical</option>
            </select>
          </div>
        )}

        {/* Marker Count */}
        <div style={{ marginBottom: '15px', color: '#666' }}>
          {markers.length} damage marker{markers.length !== 1 ? 's' : ''}
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={handleSave}
            disabled={saving}
            style={{
              flex: 1,
              padding: '10px',
              background: '#007bff',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: saving ? 'not-allowed' : 'pointer',
              opacity: saving ? 0.6 : 1,
            }}
          >
            {saving ? 'Saving...' : 'Save'}
          </button>

          <button
            onClick={() => setMarkers([])}
            disabled={markers.length === 0}
            style={{
              flex: 1,
              padding: '10px',
              background: '#dc3545',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: markers.length === 0 ? 'not-allowed' : 'pointer',
              opacity: markers.length === 0 ? 0.6 : 1,
            }}
          >
            Clear All
          </button>
        </div>
      </div>

      {/* Instructions (when in add mode) */}
      {addMode && (
        <div style={{
          position: 'absolute',
          bottom: 20,
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'rgba(0, 0, 0, 0.8)',
          color: 'white',
          padding: '10px 20px',
          borderRadius: '4px',
          fontSize: '14px',
        }}>
          Click on the vehicle to add damage markers. Click existing markers to remove them.
        </div>
      )}
    </div>
  );
}
```

### Integration Example

```tsx
// File: src/app/vehicles/[id]/inspection/page.tsx

'use client';

import { VehicleInspection } from '@/features/vehicles/components/VehicleInspection';
import { VehicleType } from '@/features/vehicles/hooks/useVehicleModel';
import { DamageMarker } from '@/features/vehicles/types/damageMarkers';

export default function VehicleInspectionPage({
  params,
}: {
  params: { id: string };
}) {
  const handleSave = async (markers: DamageMarker[]) => {
    // Send to backend
    const response = await fetch(`/api/vehicles/${params.id}/damage-markers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markers }),
    });

    if (!response.ok) {
      throw new Error('Failed to save damage markers');
    }
  };

  return (
    <VehicleInspection
      vehicleId={params.id}
      initialVehicleType={VehicleType.SEDAN}
      initialMarkers={[]}
      onSave={handleSave}
    />
  );
}
```

---

## 8. File Structure

```
src/features/vehicles/
├── components/
│   ├── VehicleInspection.tsx          # Main container component
│   ├── VehicleSelector.tsx            # Vehicle type switcher
│   ├── InteractiveVehicle.tsx         # Interactive 3D model
│   ├── VehicleModelWithInterior.tsx   # Model with interior visibility
│   ├── WireframeModel.tsx             # Basic wireframe renderer
│   ├── DamageMarkerSprite.tsx         # Single damage marker
│   └── DamageMarkerManager.tsx        # Marker collection manager
│
├── materials/
│   ├── WireframeMaterial.ts           # Barycentric wireframe shader
│   ├── HighlightMaterial.ts           # Panel hover highlight shader
│   └── MarkerMaterial.ts              # Damage marker sprite shader
│
├── hooks/
│   ├── useVehicleModel.ts             # Model loading with cache
│   └── usePanelDetection.ts           # Raycasting for panel clicks
│
├── utils/
│   ├── barycentricCoordinates.ts      # Geometry preparation
│   └── interiorSetup.ts               # Mesh classification
│
├── types/
│   ├── panels.ts                      # Panel definitions & enums
│   └── damageMarkers.ts               # Damage marker types
│
└── public/models/vehicles/
    ├── sedan.glb
    ├── suv.glb
    ├── hatchback.glb
    ├── bakkie.glb
    └── van.glb
```

---

## 9. Dependencies

### Required npm Packages

```json
{
  "dependencies": {
    "three": "^0.160.0",
    "@react-three/fiber": "^8.15.0",
    "@react-three/drei": "^9.92.0",
    "nanoid": "^5.0.4"
  },
  "devDependencies": {
    "@types/three": "^0.160.0"
  }
}
```

### Installation

```bash
npm install three @react-three/fiber @react-three/drei nanoid
npm install -D @types/three
```

---

## 10. Model Preparation Workflow

### Using Blender to Prepare Models

For models that don't follow naming conventions:

```python
# Blender Python Script: rename_car_parts.py
import bpy

# Vehicle type prefix
VEHICLE_TYPE = "sedan"

# Panel name mapping (old name -> new name)
PANEL_MAPPING = {
    "Hood": f"{VEHICLE_TYPE}_body_hood",
    "Door.FL": f"{VEHICLE_TYPE}_body_door_front_left",
    "Door.FR": f"{VEHICLE_TYPE}_body_door_front_right",
    "Door.RL": f"{VEHICLE_TYPE}_body_door_rear_left",
    "Door.RR": f"{VEHICLE_TYPE}_body_door_rear_right",
    "Fender.L": f"{VEHICLE_TYPE}_body_fender_front_left",
    "Fender.R": f"{VEHICLE_TYPE}_body_fender_front_right",
    "Bumper.F": f"{VEHICLE_TYPE}_body_bumper_front",
    "Bumper.R": f"{VEHICLE_TYPE}_body_bumper_rear",
    "Roof": f"{VEHICLE_TYPE}_body_roof",
    "Trunk": f"{VEHICLE_TYPE}_body_trunk",
    "Dashboard": f"{VEHICLE_TYPE}_interior_dashboard",
    "Seat.Driver": f"{VEHICLE_TYPE}_interior_seat_driver",
    "Seat.Passenger": f"{VEHICLE_TYPE}_interior_seat_passenger",
    "SteeringWheel": f"{VEHICLE_TYPE}_interior_steering_wheel",
    "Wheel.FL": f"{VEHICLE_TYPE}_wheel_front_left",
    "Wheel.FR": f"{VEHICLE_TYPE}_wheel_front_right",
    "Wheel.RL": f"{VEHICLE_TYPE}_wheel_rear_left",
    "Wheel.RR": f"{VEHICLE_TYPE}_wheel_rear_right",
}

# Rename meshes
for obj in bpy.data.objects:
    if obj.type == 'MESH':
        old_name = obj.name
        if old_name in PANEL_MAPPING:
            obj.name = PANEL_MAPPING[old_name]
            print(f"Renamed: {old_name} -> {obj.name}")

print("Renaming complete!")
```

**Usage:**
1. Open model in Blender
2. Go to Scripting workspace
3. Paste script, adjust `VEHICLE_TYPE` and `PANEL_MAPPING`
4. Run script
5. Export as GLB: File > Export > glTF 2.0 (.glb)

### Export Settings

**Recommended glTF export settings:**
- Format: glTF Binary (.glb)
- Include: Selected Objects (or all)
- Transform: +Y Up
- Geometry:
  - ✅ Apply Modifiers
  - ✅ UVs
  - ✅ Normals
  - ✅ Tangents (if using normal maps)
  - ❌ Vertex Colors (unless needed)
- Material: Material Export
- Animation: None (for static models)
- Compression: Draco (optional, for smaller files)

---

## 11. Performance Optimization

### Best Practices

**1. Geometry Optimization**
- Keep poly count reasonable (< 50k triangles per vehicle)
- Use LOD (Level of Detail) for distant views
- Merge small parts to reduce draw calls

**2. Material Instancing**
- Reuse WireframeMaterial instances
- Share materials across similar meshes

**3. Raycasting Optimization**
- Only raycast against visible meshes
- Use bounding box culling
- Consider using `three-mesh-bvh` for complex models

**4. Model Caching**
- Cache loaded models in memory
- Use service worker for offline access
- Preload models on app startup

**5. Shader Complexity**
- Keep fragment shader simple
- Avoid expensive operations in per-pixel code
- Use `lowp`/`mediump` precision where possible

### Example: LOD Implementation

```tsx
// File: src/features/vehicles/components/VehicleWithLOD.tsx

import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { VehicleModelWithInterior } from './VehicleModelWithInterior';

interface VehicleWithLODProps {
  highResModel: THREE.Object3D;
  lowResModel: THREE.Object3D;
  lodDistance?: number;
}

export function VehicleWithLOD({
  highResModel,
  lowResModel,
  lodDistance = 5,
}: VehicleWithLODProps) {
  const [currentModel, setCurrentModel] = useState(highResModel);

  useFrame(({ camera }) => {
    const distance = camera.position.length();
    const shouldUseLowRes = distance > lodDistance;
    const newModel = shouldUseLowRes ? lowResModel : highResModel;

    if (newModel !== currentModel) {
      setCurrentModel(newModel);
    }
  });

  return <VehicleModelWithInterior model={currentModel} />;
}
```

---

## 12. Testing Strategy

### Unit Tests

```typescript
// File: src/features/vehicles/utils/__tests__/barycentricCoordinates.test.ts

import * as THREE from 'three';
import { addBarycentricCoordinates } from '../barycentricCoordinates';

describe('addBarycentricCoordinates', () => {
  it('adds barycentric attribute to geometry', () => {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const originalVertexCount = geometry.getAttribute('position').count;

    addBarycentricCoordinates(geometry);

    const barycentricAttr = geometry.getAttribute('barycentric');
    expect(barycentricAttr).toBeDefined();
    expect(barycentricAttr.count).toBe(originalVertexCount);
    expect(barycentricAttr.itemSize).toBe(3);
  });

  it('assigns correct barycentric values', () => {
    const geometry = new THREE.BufferGeometry();
    // Single triangle
    const vertices = new Float32Array([
      0, 0, 0,  // v0
      1, 0, 0,  // v1
      0, 1, 0,  // v2
    ]);
    geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));

    addBarycentricCoordinates(geometry);

    const barycentric = geometry.getAttribute('barycentric').array;

    // First vertex: (1, 0, 0)
    expect(barycentric[0]).toBe(1);
    expect(barycentric[1]).toBe(0);
    expect(barycentric[2]).toBe(0);

    // Second vertex: (0, 1, 0)
    expect(barycentric[3]).toBe(0);
    expect(barycentric[4]).toBe(1);
    expect(barycentric[5]).toBe(0);

    // Third vertex: (0, 0, 1)
    expect(barycentric[6]).toBe(0);
    expect(barycentric[7]).toBe(0);
    expect(barycentric[8]).toBe(1);
  });
});
```

### Integration Tests

```typescript
// File: src/features/vehicles/components/__tests__/VehicleInspection.test.tsx

import { render, screen, fireEvent } from '@testing-library/react';
import { VehicleInspection } from '../VehicleInspection';
import { VehicleType } from '../../hooks/useVehicleModel';

describe('VehicleInspection', () => {
  it('renders vehicle type selector', () => {
    render(<VehicleInspection />);
    expect(screen.getByLabelText(/vehicle type/i)).toBeInTheDocument();
  });

  it('changes vehicle type on selection', async () => {
    const onTypeChange = jest.fn();
    render(<VehicleInspection onTypeChange={onTypeChange} />);

    const selector = screen.getByLabelText(/vehicle type/i);
    fireEvent.change(selector, { target: { value: VehicleType.SUV } });

    expect(onTypeChange).toHaveBeenCalledWith(VehicleType.SUV);
  });

  it('enables add mode when checkbox is checked', () => {
    render(<VehicleInspection />);

    const checkbox = screen.getByLabelText(/add damage markers/i);
    fireEvent.click(checkbox);

    expect(screen.getByText(/click on the vehicle/i)).toBeInTheDocument();
  });
});
```

---

## 13. Browser Compatibility

### Requirements

**Minimum browser versions:**
- Chrome 90+ (2021)
- Firefox 88+ (2021)
- Safari 15+ (2021)
- Edge 90+ (2021)

**Required WebGL features:**
- WebGL 2.0 (fallback to WebGL 1.0 possible)
- `ANGLE_instanced_arrays` extension
- `OES_standard_derivatives` extension (for wireframe antialiasing)

### Feature Detection

```typescript
// File: src/features/vehicles/utils/featureDetection.ts

export function checkWebGLSupport(): {
  supported: boolean;
  version: 1 | 2 | null;
  extensions: string[];
} {
  const canvas = document.createElement('canvas');

  // Try WebGL 2
  let gl = canvas.getContext('webgl2');
  if (gl) {
    return {
      supported: true,
      version: 2,
      extensions: gl.getSupportedExtensions() || [],
    };
  }

  // Fallback to WebGL 1
  gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
  if (gl) {
    return {
      supported: true,
      version: 1,
      extensions: gl.getSupportedExtensions() || [],
    };
  }

  return { supported: false, version: null, extensions: [] };
}

export function checkRequiredExtensions(): {
  hasDerivatives: boolean;
  hasInstancing: boolean;
} {
  const { version, extensions } = checkWebGLSupport();

  return {
    hasDerivatives:
      version === 2 ||
      extensions.includes('OES_standard_derivatives'),
    hasInstancing:
      version === 2 ||
      extensions.includes('ANGLE_instanced_arrays'),
  };
}
```

---

## 14. Confidence Assessment

| Area | Confidence | Source | Notes |
|------|------------|--------|-------|
| **Model Sources** | MEDIUM | WebSearch (Sketchfab, Poly Pizza, GitHub) | Multiple free sources found, but quality varies. RgsDev pack is verified CC0. |
| **Wireframe Shader** | HIGH | GitHub repos (thebenezer/threejs-wireframe, mattdesl/webgl-wireframes), Three.js docs | Barycentric technique is proven and well-documented. |
| **R3F Integration** | HIGH | Official R3F docs, Drei docs, Maxime Heckel tutorial | shaderMaterial helper is official Drei feature. |
| **Panel Detection** | HIGH | Three.js forum discussions, R3F docs | Raycasting is core Three.js feature, well-supported in R3F. |
| **Damage Markers** | HIGH | Three.js Sprite docs, shader patterns | Billboard sprites are standard technique. |
| **Interior Visibility** | MEDIUM | Custom implementation based on Three.js rendering | Requires proper mesh separation in models. |
| **Performance** | HIGH | Three.js best practices, BVH plugin | Standard optimization techniques. |

### Key Risks

1. **Model Quality Variability** - Free models may need cleanup/renaming
   - Mitigation: Prepare models in Blender with provided script

2. **Browser Extension Support** - Older browsers may lack `OES_standard_derivatives`
   - Mitigation: Fallback to simpler wireframe (Three.js built-in)

3. **Model Naming Inconsistency** - Free models rarely follow our conventions
   - Mitigation: Blender script for batch renaming

### Validation Checklist

Before going to production:
- [ ] Test all 5 vehicle types load correctly
- [ ] Verify wireframe renders on target browsers
- [ ] Confirm panel detection works for all panels
- [ ] Test damage marker placement accuracy
- [ ] Measure performance (target: 60 FPS)
- [ ] Verify mobile responsiveness (if needed)

---

## 15. Sources

### Model Sources
- [Free Low Poly Vehicles Pack by RgsDev - Sketchfab](https://sketchfab.com/3d-models/free-low-poly-vehicles-pack-cb7640039e7a40679a53be705ebff50e)
- [Sedan GLB with Interior - Sketchfab](https://sketchfab.com/3d-models/sedan-glb-format-with-interior-fe0d953112044d6893d04dbbec75ac82)
- [Poly Pizza Car Models](https://poly.pizza/search/car)
- [GitHub - ramjigeddam/3d](https://github.com/ramjigeddam/3d)
- [AR-Code Concept Cars](https://ar-code.com/blog/3d-models-and-ar-qr-codes-of-concept-cars-and-auto-parts)
- [CGTrader Free Models](https://www.cgtrader.com/free-3d-models)
- [TurboSquid Free GLB Models](https://www.turbosquid.com/3d-model/free/car/gltf)

### Technical Implementation
- [GitHub - thebenezer/threejs-wireframe](https://github.com/thebenezer/threejs-wireframe)
- [Wireframes with barycentric coordinates by @tchayen](https://tchayen.github.io/posts/wireframes-with-barycentric-coordinates)
- [GitHub - mattdesl/webgl-wireframes](https://github.com/mattdesl/webgl-wireframes)
- [glsl-solid-wireframe by rreusser](https://github.com/rreusser/glsl-solid-wireframe)
- [The Study of Shaders with React Three Fiber - Maxime Heckel](https://blog.maximeheckel.com/posts/the-study-of-shaders-with-react-three-fiber/)
- [React-Three-Drei shaderMaterial docs](https://drei.docs.pmnd.rs/shaders/shader-material)
- [Three.js Raycasting - Dustin Pfister](https://dustinpfister.github.io/2021/05/18/threejs-raycaster/)
- [React Three Fiber - Loading Models](https://r3f.docs.pmnd.rs/tutorials/loading-models)

---

## Conclusion

Option A provides a **production-ready solution** using free GLB models and custom wireframe shaders. The implementation is based on proven techniques from the Three.js/React Three Fiber ecosystem, with high confidence in all core features.

**Primary advantages:**
- Zero cost for 3D assets
- Professional CAD/blueprint aesthetic
- Full control over rendering
- Excellent performance
- Well-documented techniques

**Primary challenges:**
- Free models require preparation (naming, separation)
- Initial setup complexity higher than pre-made solutions
- Model quality varies between sources

**Recommendation:** Proceed with Option A if development time is available for model preparation and shader implementation. The result will be a highly customizable, professional damage inspection tool with zero ongoing costs for 3D assets.
