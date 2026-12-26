import * as THREE from "three";
import { CAN_SCENE_CONFIG } from "@/config/canSceneConfig";

export interface CanGeometryBundle {
  labelBody: THREE.BufferGeometry;
  aluShell: THREE.BufferGeometry;
  lidDeck: THREE.BufferGeometry;
  lidRimBead: THREE.BufferGeometry;
  rivet: THREE.BufferGeometry;
  scoredPanel: THREE.BufferGeometry;
  pullTab: THREE.BufferGeometry;
  canInterior: THREE.BufferGeometry;
  dropletUnit: THREE.BufferGeometry;
  /** Local hinge anchor for scoredPanel inside can group */
  panelHingePos: THREE.Vector3;
  /** Local hinge fulcrum for pullTab inside can group */
  tabHingePos: THREE.Vector3;
  dispose: () => void;
}

export interface DropletInstanceData {
  position: THREE.Vector3;
  normal: THREE.Vector3;
  scale: THREE.Vector3;
  rotationY: number;
}

/**
 * Returns the exact exterior radius of the 250ml slim can at height y in [-1.35, +1.35],
 * allowing condensation droplets to hug both the straight body and curved shoulder seamlessly.
 */
export function getCanRadiusAtY(y: number): number {
  const R = CAN_SCENE_CONFIG.can.bodyRadius; // 0.525
  const Rtop = CAN_SCENE_CONFIG.can.neckTopRadius; // 0.455
  if (y < -1.16) {
    const t = Math.max(0, Math.min(1, (-1.16 - y) / 0.19));
    return R - t * t * 0.085;
  }
  if (y <= 1.0) {
    return R;
  }
  // Smooth beverage-can ogive neck taper from y=1.00 to y=1.255
  const t = Math.max(0, Math.min(1, (y - 1.0) / 0.255));
  const ease = 0.5 - 0.5 * Math.cos(t * Math.PI);
  return R + (Rtop - R) * ease;
}

/**
 * Creates the rounded-teardrop / oval beverage can opening aperture path
 * in 2D lid plane coordinates (x = right, y = -worldZ so negative Y is front +Z).
 */
function createAperturePath(inset = 0): THREE.Path {
  const path = new THREE.Path();
  // Front-facing rounded pear/oval opening from y = -0.055 (near rivet) to y = -0.345 (near front rim)
  const yBack = -0.058 - inset;
  const yFront = -0.342 + inset;
  const wBack = 0.082 - inset;
  const wFront = 0.132 - inset;

  path.moveTo(0, yBack);
  path.bezierCurveTo(wBack * 1.15, yBack, wFront * 1.12, yBack - 0.08, wFront, (yBack + yFront) * 0.52);
  path.bezierCurveTo(wFront * 0.96, yFront + 0.02, wFront * 0.52, yFront, 0, yFront);
  path.bezierCurveTo(-wFront * 0.52, yFront, -wFront * 0.96, yFront + 0.02, -wFront, (yBack + yFront) * 0.52);
  path.bezierCurveTo(-wFront * 1.12, yBack - 0.08, -wBack * 1.15, yBack, 0, yBack);
  return path;
}

/**
 * Builds all precision multi-part 3D geometries for the 250ml Red Bull slim aluminium can.
 */
export function buildRedBullCanGeometries(): CanGeometryBundle {
  const R = CAN_SCENE_CONFIG.can.bodyRadius; // 0.525
  const lidY = CAN_SCENE_CONFIG.can.lidY; // 1.268

  // 1. Printed Cylindrical Label Body (y = -1.16 .. +1.00, height = 2.16)
  // Rotated by PI around Y so texture center u=0.50 faces directly toward +Z (front camera) with zero front seam.
  const labelBody = new THREE.CylinderGeometry(R, R, 2.16, 96, 1, true);
  labelBody.rotateY(Math.PI);
  labelBody.translate(0, -0.08, 0);

  // 2. Bare Brushed Aluminium Lower Chime + Tapered Neck + Rolled Double-Seam Rim (LatheGeometry)
  // Build two seamless shells merged cleanly or one continuous exterior lathe with bare top & bottom:
  // Wait: to keep the printed label cleanly separate from bare brushed aluminium, we build:
  // - Bottom base & chime (y = -1.35 .. -1.155)
  // - Upper tapered shoulder, rolled double-seam lip & countersink inner wall (y = +0.995 .. +1.35 .. +1.262)
  const topProfile: THREE.Vector2[] = [
    new THREE.Vector2(R - 0.001, 0.995),
    new THREE.Vector2(R, 1.005),
    new THREE.Vector2(0.522, 1.045),
    new THREE.Vector2(0.511, 1.095),
    new THREE.Vector2(0.493, 1.148),
    new THREE.Vector2(0.474, 1.198),
    new THREE.Vector2(0.459, 1.242),
    // Slight inward collar below double-seam curl
    new THREE.Vector2(0.456, 1.262),
    // Rolled double-seam lip flaring slightly outward and rounding over crest
    new THREE.Vector2(0.474, 1.292),
    new THREE.Vector2(0.476, 1.326),
    new THREE.Vector2(0.468, 1.346),
    new THREE.Vector2(0.453, 1.352),
    new THREE.Vector2(0.439, 1.344),
    // Countersink inner wall descending smoothly to lid deck
    new THREE.Vector2(0.433, 1.312),
    new THREE.Vector2(0.431, lidY - 0.006),
  ];

  const bottomProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -1.275), // Domed concave push-up center
    new THREE.Vector2(0.18, -1.285),
    new THREE.Vector2(0.32, -1.318),
    new THREE.Vector2(0.388, -1.348), // Standing chime ring
    new THREE.Vector2(0.415, -1.350),
    new THREE.Vector2(0.448, -1.334),
    new THREE.Vector2(0.486, -1.292),
    new THREE.Vector2(0.512, -1.235),
    new THREE.Vector2(R, -1.162),
    new THREE.Vector2(R - 0.001, -1.155),
  ];

  const topLathe = new THREE.LatheGeometry(topProfile, 96);
  const botLathe = new THREE.LatheGeometry(bottomProfile, 72);
  // Compute smooth radial normals BEFORE merging so the tapered neck & rolled double-seam lip are liquid-smooth!
  topLathe.computeVertexNormals();
  botLathe.computeVertexNormals();
  const aluShell = mergeSimpleBufferGeometries([topLathe, botLathe]);
  topLathe.dispose();
  botLathe.dispose();

  // 3. Separately Modelled Aluminium Lid Deck with TRUE physical teardrop aperture cutout
  const lidShape = new THREE.Shape();
  lidShape.absarc(0, 0, CAN_SCENE_CONFIG.can.lidRadius, 0, Math.PI * 2, false);
  const apertureHole = createAperturePath(0);
  lidShape.holes.push(apertureHole);

  const lidDeck = new THREE.ExtrudeGeometry(lidShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.0035,
    bevelSize: 0.0035,
    bevelSegments: 3,
    curveSegments: 48,
  });
  // Rotate shape XY plane into horizontal XZ lid plane (+X -> +X, -Y -> +Z front, +Z -> +Y up)
  lidDeck.rotateX(-Math.PI / 2);
  lidDeck.translate(0, lidY, 0);
  // Remap planar concentric UVs centered on (0,0) so spun-aluminium rings radiate cleanly from the center rivet!
  const lidPos = lidDeck.attributes.position as THREE.BufferAttribute;
  const lidUv = lidDeck.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < lidPos.count; i++) {
    const x = lidPos.getX(i);
    const z = lidPos.getZ(i);
    lidUv.setXY(i, x / 0.88 + 0.5, z / 0.88 + 0.5);
  }
  lidUv.needsUpdate = true;
  lidDeck.computeVertexNormals();

  // Embossed countersink bead ring around the lid deck for crisp industrial realism
  const lidRimBead = new THREE.TorusGeometry(0.398, 0.007, 12, 72);
  lidRimBead.rotateX(Math.PI / 2);
  lidRimBead.translate(0, lidY + 0.015, 0);

  // Central stamped aluminium rivet anchoring the pull-tab
  const rivetProfile = [
    new THREE.Vector2(0.048, 0),
    new THREE.Vector2(0.045, 0.018),
    new THREE.Vector2(0.036, 0.028),
    new THREE.Vector2(0.018, 0.031),
    new THREE.Vector2(0.001, 0.031),
  ];
  const rivet = new THREE.LatheGeometry(rivetProfile, 32);
  rivet.translate(0, lidY + 0.015, -0.004);

  // 4. Separately Modelled Scored Opening Panel (exact matching teardrop shape, pivoted at back hinge edge!)
  const panelHingeZ = 0.058;
  const panelHingePos = new THREE.Vector3(0, lidY + 0.008, panelHingeZ);
  const panelPath = createAperturePath(0.0028);
  const panelPts = panelPath.getPoints(40);
  const panelShape = new THREE.Shape(
    panelPts.map((pt) => new THREE.Vector2(pt.x, pt.y + panelHingeZ))
  );
  const scoredPanel = new THREE.ExtrudeGeometry(panelShape, {
    depth: 0.011,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.0025,
    bevelSegments: 2,
    curveSegments: 32,
  });
  scoredPanel.rotateX(-Math.PI / 2);
  // Shift down slightly so top sits flush with lid deck at rest
  scoredPanel.translate(0, -0.005, 0);
  scoredPanel.computeVertexNormals();

  // 5. Separately Modelled Stay-On Pull-Tab (authentic ergonomic lift ring + arched lever nose + finger hole)
  // Pivoted at its mechanical fulcrum right near the rivet so lifting the rear finger ring presses the front nose down!
  const tabHingeZ = 0.022;
  const tabHingePos = new THREE.Vector3(0, lidY + 0.026, tabHingeZ);

  // Outer silhouette of the pull-tab in shape XY coordinates (remember: after rotateX(-PI/2), shape +Y -> world -Z rear, shape -Y -> world +Z front)
  const tabShape = new THREE.Shape();
  // Front lever nose tip at y = -0.145 (world z = +0.167, pressing right onto the scored panel!)
  // Rear finger ring extending to y = +0.345 (world z = -0.323, toward back rim!)
  tabShape.moveTo(0, -0.142);
  tabShape.bezierCurveTo(0.064, -0.142, 0.095, -0.095, 0.102, -0.025);
  tabShape.bezierCurveTo(0.112, 0.055, 0.132, 0.135, 0.134, 0.215);
  tabShape.bezierCurveTo(0.136, 0.305, 0.088, 0.352, 0, 0.352);
  tabShape.bezierCurveTo(-0.088, 0.352, -0.136, 0.305, -0.134, 0.215);
  tabShape.bezierCurveTo(-0.132, 0.135, -0.112, 0.055, -0.102, -0.025);
  tabShape.bezierCurveTo(-0.095, -0.095, -0.064, -0.142, 0, -0.142);

  // Rear finger-lift cutout hole
  const fingerHole = new THREE.Path();
  fingerHole.moveTo(0, 0.095);
  fingerHole.bezierCurveTo(0.062, 0.095, 0.088, 0.145, 0.088, 0.215);
  fingerHole.bezierCurveTo(0.088, 0.278, 0.054, 0.306, 0, 0.306);
  fingerHole.bezierCurveTo(-0.054, 0.306, -0.088, 0.278, -0.088, 0.215);
  fingerHole.bezierCurveTo(-0.088, 0.145, -0.062, 0.095, 0, 0.095);
  tabShape.holes.push(fingerHole);

  // Small front relief cutout near nose (classic beverage pull-tab stamping detail!)
  const frontHole = new THREE.Path();
  frontHole.moveTo(0, -0.095);
  frontHole.bezierCurveTo(0.036, -0.095, 0.052, -0.065, 0.048, -0.032);
  frontHole.bezierCurveTo(0.044, -0.008, 0.024, 0.002, 0, 0.002);
  frontHole.bezierCurveTo(-0.024, 0.002, -0.044, -0.008, -0.048, -0.032);
  frontHole.bezierCurveTo(-0.052, -0.065, -0.036, -0.095, 0, -0.095);
  tabShape.holes.push(frontHole);

  const pullTab = new THREE.ExtrudeGeometry(tabShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.0045,
    bevelSize: 0.0045,
    bevelSegments: 3,
    curveSegments: 36,
  });
  pullTab.rotateX(-Math.PI / 2);
  // Subtle ergonomic upward arch at the back finger tip so real fingers can slide underneath
  const tabPos = pullTab.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tabPos.count; i++) {
    const z = tabPos.getZ(i);
    if (z < -0.18) {
      const lift = Math.pow((-0.18 - z) / 0.18, 1.8) * 0.018;
      tabPos.setY(i, tabPos.getY(i) + lift);
    }
  }
  pullTab.computeVertexNormals();

  // 6. Shadowed Interior Can Cavity (prevents light/background leak through the dark aperture!)
  const interiorCyl = new THREE.CylinderGeometry(0.425, 0.425, 0.72, 48, 1, false);
  interiorCyl.translate(0, lidY - 0.362, 0);
  // Flip winding inward so interior walls & dark bottom render from inside the aperture
  flipGeometryWinding(interiorCyl);
  const canInterior = interiorCyl;

  // 7. Chilled Condensation Droplet Base Unit (flattened hemisphere with gentle gravity sag)
  const dropletUnit = new THREE.SphereGeometry(1, 12, 10);
  const dPos = dropletUnit.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < dPos.count; i++) {
    const x = dPos.getX(i);
    const y = dPos.getY(i);
    const z = dPos.getZ(i);
    // Flatten along +Z (surface normal) so droplet hugs metal; slightly fuller at bottom (-Y) due to gravity
    const zFlat = z < 0 ? z * 0.22 : z * 0.62;
    const gravitySag = y < 0 ? 1.12 : 0.92;
    dPos.setXYZ(i, x * (1 + Math.max(0, -y) * 0.08), y * gravitySag, zFlat);
  }
  dropletUnit.computeVertexNormals();

  return {
    labelBody,
    aluShell,
    lidDeck,
    lidRimBead,
    rivet,
    scoredPanel,
    pullTab,
    canInterior,
    dropletUnit,
    panelHingePos,
    tabHingePos,
    dispose: () => {
      labelBody.dispose();
      aluShell.dispose();
      lidDeck.dispose();
      lidRimBead.dispose();
      rivet.dispose();
      scoredPanel.dispose();
      pullTab.dispose();
      canInterior.dispose();
      dropletUnit.dispose();
    },
  };
}

function flipGeometryWinding(geom: THREE.BufferGeometry): void {
  const index = geom.getIndex();
  if (index) {
    const arr = index.array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      (arr as Uint16Array | Uint32Array)[i + 1] = arr[i + 2];
      (arr as Uint16Array | Uint32Array)[i + 2] = tmp;
    }
    index.needsUpdate = true;
  }
  geom.computeVertexNormals();
}

function mergeSimpleBufferGeometries(geoms: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geoms.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (const g of nonIndexed) {
    totalVerts += g.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let offset = 0;
  for (const g of nonIndexed) {
    // Preserve smooth pre-computed normals (NEVER recompute flat normals on non-indexed geometry!)
    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    const pos = g.attributes.position as THREE.BufferAttribute;
    const norm = g.attributes.normal as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute | undefined;

    positions.set(pos.array as Float32Array, offset * 3);
    normals.set(norm.array as Float32Array, offset * 3);
    if (uv) {
      uvs.set(uv.array as Float32Array, offset * 2);
    }
    offset += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  merged.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  return merged;
}

/**
 * Generates deterministic, naturalistic chilled condensation droplet transforms
 * hugging the exterior surface of the Red Bull can.
 */
export function generateCondensationDroplets(count: number): DropletInstanceData[] {
  let seed = 7331;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const out: DropletInstanceData[] = [];
  for (let i = 0; i < count; i++) {
    // Concentrate chilled condensation nicely across the body, thinning gently near the top shoulder
    const u = rng();
    const y = -1.1 + Math.pow(u, 0.92) * 2.26;
    const angle = rng() * Math.PI * 2;
    const r = getCanRadiusAtY(y) + 0.0008;

    const nx = Math.sin(angle);
    const nz = Math.cos(angle);

    // Mix of fine chilled mist micro-beads (72%) and slightly larger beading droplets (28%)
    const isLarger = rng() > 0.72;
    const baseSize = isLarger ? 0.0085 + rng() * 0.0095 : 0.0032 + rng() * 0.0046;
    const stretchY = isLarger ? 1.12 + rng() * 0.35 : 1.0 + rng() * 0.14;

    out.push({
      position: new THREE.Vector3(nx * r, y, nz * r),
      normal: new THREE.Vector3(nx, 0, nz),
      scale: new THREE.Vector3(baseSize, baseSize * stretchY, baseSize),
      rotationY: angle,
    });
  }
  return out;
}
