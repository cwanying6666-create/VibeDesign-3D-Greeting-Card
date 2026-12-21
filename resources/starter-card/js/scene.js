import * as THREE from 'three';
import { createCardstockMaterial, getPaperNormalTexture, getPaperRoughnessTexture } from './paper.js';

let contactShadowTex = null;
function getContactShadowTexture() {
  if (contactShadowTex) return contactShadowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 32, 4, 64, 32, 56);
  grad.addColorStop(0, 'rgba(72, 44, 24, 0.34)');
  grad.addColorStop(0.55, 'rgba(72, 44, 24, 0.14)');
  grad.addColorStop(1, 'rgba(72, 44, 24, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 64);
  const tex = new THREE.CanvasTexture(canvas);
  contactShadowTex = tex;
  return tex;
}

function loadLayerTexture(loader, url) {
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        resolve(tex);
      },
      undefined,
      reject
    );
  });
}

/**
 * Single merged BufferGeometry containing `sliceCount` tightly packed parallel quads
 * between z = -thickness/2 and z = +thickness/2 for a pixel-exact 300gsm cut-paper rim in 1 draw call.
 */
function createPaperCoreGeometry(w, h, thickness, sliceCount = 10) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < sliceCount; i++) {
    const t = (i + 1) / (sliceCount + 1);
    const z = -thickness / 2 + t * thickness;
    const base = i * 4;

    positions.push(
      -w / 2, 0, z,
       w / 2, 0, z,
       w / 2, h, z,
      -w / 2, h, z
    );
    normals.push(
      -0.35, 0.25, 0.9,
       0.35, 0.25, 0.9,
       0.35, 0.45, 0.82,
      -0.35, 0.45, 0.82
    );
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Handcrafted slim gouache cardstock standee with V-fold inward stage angle (`restRotY`).
 * As the card closes, `yawPivot` smoothly straightens to 0 while `foldPivot` folds parallel to the hinge!
 */
function createParallelStandee(tex, { height, width, pos, stackLayer = 0, thickness = 0.018, restRotY = 0 }) {
  const aspect = tex.image.width / tex.image.height;
  const w = width ?? height * aspect;
  const h = height ?? width / aspect;

  // Scale down standee thickness proportionally so the slim greeting card closes effortlessly
  const slimT = thickness * 0.56;
  const anchor = new THREE.Group();
  anchor.position.set(pos[0], pos[1] + stackLayer * 0.019 + slimT * 0.5, pos[2]);

  const foldPivot = new THREE.Group();
  const yawPivot = new THREE.Group();
  yawPivot.rotation.y = restRotY;
  foldPivot.add(yawPivot);
  anchor.add(foldPivot);

  const faceGeo = new THREE.PlaneGeometry(w, h);
  faceGeo.translate(0, h / 2, 0);

  const frontMat = createCardstockMaterial('#ffffff', {
    map: tex,
    transparent: false,
    alphaTest: 0.5,
    side: THREE.FrontSide,
    roughness: 0.94,
    normalScale: 0.28,
    grainStrength: 0.04,
    rimStrength: 0.03,
  });

  // High-tooth crisp off-white cotton paper core (matches natural 300gsm watercolor cardstock!)
  const coreMat = new THREE.MeshStandardMaterial({
    color: '#f6f2e8',
    map: tex,
    roughness: 0.96,
    metalness: 0.0,
    normalMap: getPaperNormalTexture(),
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughnessMap: getPaperRoughnessTexture(),
    envMapIntensity: 0.14,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
  });
  coreMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
         vec4 sampledDiffuseColor = texture2D( map, vMapUv );
         diffuseColor.a *= sampledDiffuseColor.a;
       #endif`
    );
  };
  coreMat.customProgramCacheKey = () => 'cotton-core-alpha-only';

  const backMat = createCardstockMaterial('#faf7f0', {
    map: tex,
    transparent: false,
    alphaTest: 0.5,
    side: THREE.BackSide,
    roughness: 0.96,
    normalScale: 0.35,
    grainStrength: 0.045,
    rimStrength: 0.03,
  });
  backMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
         vec4 sampledDiffuseColor = texture2D( map, vMapUv );
         diffuseColor.a *= sampledDiffuseColor.a;
       #endif`
    );
  };
  backMat.customProgramCacheKey = () => 'cotton-back-cream-alpha';

  const depthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: tex,
    alphaTest: 0.5,
  });

  const front = new THREE.Mesh(faceGeo, frontMat);
  front.position.z = slimT / 2;
  front.castShadow = true;
  front.receiveShadow = true;
  front.customDepthMaterial = depthMat;
  front.userData.isCard = true;

  const core = new THREE.Mesh(createPaperCoreGeometry(w, h, slimT, 8), coreMat);
  core.receiveShadow = true;
  core.userData.isCard = true;

  const back = new THREE.Mesh(faceGeo, backMat);
  back.position.z = -slimT / 2;
  back.castShadow = true;
  back.receiveShadow = true;
  back.customDepthMaterial = depthMat;
  back.userData.isCard = true;

  yawPivot.add(front, core, back);

  // Soft warm-brown contact AO strip grounding the paper standee onto the card floor
  const aoMat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const aoPlane = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.88, 0.34), aoMat);
  aoPlane.rotation.x = -Math.PI / 2;
  aoPlane.position.set(0, 0.002, 0.02);
  anchor.add(aoPlane);

  return { anchor, foldPivot, yawPivot, restRotY, aoMat };
}

/**
 * Procedural gouache-styled CanvasTextures for the true 3D foldable gifts (matching original.jpg!).
 */
function makePatternTexture(type) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  if (type === 'checker') {
    // Burgundy & slate-blue diamond checkered gift
    ctx.fillStyle = '#732433';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#89a5c2';
    for (let y = -64; y < 320; y += 44) {
      for (let x = -64; x < 320; x += 44) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-13, -13, 26, 26);
        ctx.restore();
      }
    }
  } else if (type === 'blueStripe') {
    ctx.fillStyle = '#4c7db5';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#99bce0';
    for (let y = 18; y < 256; y += 38) ctx.fillRect(0, y, 256, 12);
  } else {
    // Green & warm gold botanical gift
    ctx.fillStyle = '#ebd075';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#44723b';
    for (let y = 16; y < 256; y += 48) {
      for (let x = 16; x < 256; x += 48) {
        ctx.beginPath();
        ctx.arc(x, y, 16, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds true 3D foldable gouache-styled props for Template 1 (Feast):
 * - 3 angled wrapped presents under the tree
 * - 3 staggered stacked Christmas books
 * - 2-layer chocolate-glazed cake on green scalloped plate (mounted on tableTopItems)
 * - Tall white table candle & chunky foreground red candle
 * Every 3D prop shears smoothly flat with `popTilt` for 100% zero-clipping folding!
 */
function build3DFeastProps(stage, tableTopItems, shearTargets, aoMats) {
  const addShearProp = (parent, group, pos, rotY = 0, aoRadius = 0.45) => {
    const holder = new THREE.Group();
    holder.position.set(pos[0], pos[1], pos[2]);
    parent.add(holder);

    const shearGroup = new THREE.Group();
    shearGroup.matrixAutoUpdate = false;
    holder.add(shearGroup);

    group.rotation.y = rotY;
    shearGroup.add(group);
    shearTargets.push(shearGroup);

    const aoMat = new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const ao = new THREE.Mesh(new THREE.PlaneGeometry(aoRadius * 2, aoRadius * 1.4), aoMat);
    ao.rotation.x = -Math.PI / 2;
    ao.position.y = 0.002;
    holder.add(ao);
    aoMats.push(aoMat);
  };

  // 1. THREE 3D WRAPPED PRESENTS (under the Christmas tree, staggered angles!)
  const makeGift = (w, h, d, patternType, ribColor) => {
    const g = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      createCardstockMaterial('#ffffff', { map: makePatternTexture(patternType), normalScale: 0.3 })
    );
    box.position.y = h / 2;
    box.castShadow = true;
    box.receiveShadow = true;
    const ribMat = createCardstockMaterial(ribColor, { normalScale: 0.25 });
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.015, h + 0.015, 0.065), ribMat);
    r1.position.y = h / 2;
    const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.065, h + 0.015, d + 0.015), ribMat);
    r2.position.y = h / 2;
    const bowL = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.018, 6, 12), ribMat);
    bowL.position.set(-0.045, h + 0.04, 0);
    bowL.rotation.z = 0.35;
    const bowR = bowL.clone();
    bowR.position.x = 0.045;
    bowR.rotation.z = -0.35;
    g.add(box, r1, r2, bowL, bowR);
    return g;
  };

  addShearProp(stage, makeGift(0.42, 0.44, 0.34, 'checker', '#d6dde8'), [-1.96, 0.004, -0.14], 0.30, 0.32);
  addShearProp(stage, makeGift(0.28, 0.30, 0.26, 'blueStripe', '#a7c8eb'), [-1.56, 0.004, -0.18], -0.22, 0.22);
  addShearProp(stage, makeGift(0.38, 0.20, 0.28, 'greenGold', '#c85035'), [-1.66, 0.004, 0.16], 0.44, 0.26);

  // 2. THREE 3D STAGGERED CHRISTMAS BOOKS (bottom-left)
  const bookStack = new THREE.Group();
  const pageMat = createCardstockMaterial('#f4ebd3', { normalScale: 0.28 });
  const makeBook = (coverHex, y, rotY) => {
    const bg = new THREE.Group();
    const coverMat = createCardstockMaterial(coverHex, { normalScale: 0.32 });
    const bk = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.085, 0.32),
      [pageMat, coverMat, coverMat, coverMat, pageMat, coverMat]
    );
    bk.castShadow = true;
    bk.receiveShadow = true;
    bg.add(bk);
    bg.position.y = y;
    bg.rotation.y = rotY;
    return bg;
  };
  bookStack.add(
    makeBook('#2d6435', 0.043, 0.22),
    makeBook('#8f2e2b', 0.128, -0.14),
    makeBook('#d63d2d', 0.213, 0.36)
  );
  addShearProp(stage, bookStack, [-1.88, 0.004, 0.62], 0.0, 0.32);

  // 3. 3D TWO-LAYER CHOCOLATE-GLAZED CAKE ON GREEN PLATE (center of round table!)
  if (tableTopItems) {
    const cake = new THREE.Group();
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.44, 0.38, 0.036, 20),
      createCardstockMaterial('#25682d', { normalScale: 0.25 })
    );
    plate.position.y = 0.018;
    plate.castShadow = true;

    const spongeMat = createCardstockMaterial('#d49e58', { normalScale: 0.32 });
    const creamMat = createCardstockMaterial('#f7eed6', { normalScale: 0.25 });
    const glazeMat = createCardstockMaterial('#763813', { normalScale: 0.24, roughness: 0.72 });

    const layer1 = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.36, 0.13, 18), spongeMat);
    layer1.position.y = 0.10;
    layer1.castShadow = true;

    const filling = new THREE.Mesh(new THREE.CylinderGeometry(0.355, 0.355, 0.045, 18), creamMat);
    filling.position.y = 0.185;

    const layer2 = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.35, 0.12, 18), spongeMat);
    layer2.position.y = 0.265;
    layer2.castShadow = true;

    const glaze = new THREE.Mesh(new THREE.CylinderGeometry(0.352, 0.355, 0.085, 18), glazeMat);
    glaze.position.y = 0.345;
    glaze.castShadow = true;

    cake.add(plate, layer1, filling, layer2, glaze);

    // 8 hand-piped cream frosting peaks around the top
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const dollop = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.085, 8), creamMat);
      dollop.position.set(Math.cos(a) * 0.23, 0.425, Math.sin(a) * 0.23);
      cake.add(dollop);
    }
    addShearProp(tableTopItems, cake, [0, 0.002, 0.0], 0.0, 0.42);

    // 4a. 3D Tall White Table Candle behind the cake
    const makeCandle = (h, r, waxHex, holderHex) => {
      const cg = new THREE.Group();
      const holder = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 1.5, r * 1.8, 0.042, 12),
        createCardstockMaterial(holderHex, { normalScale: 0.25 })
      );
      holder.position.y = 0.021;
      const wax = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r * 1.06, h, 12),
        createCardstockMaterial(waxHex, { normalScale: 0.22 })
      );
      wax.position.y = 0.04 + h / 2;
      wax.castShadow = true;
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(r * 0.85, 0.11, 8),
        new THREE.MeshBasicMaterial({ color: '#f7db6e' })
      );
      flame.position.y = 0.04 + h + 0.065;
      cg.add(holder, wax, flame);
      return cg;
    };

    addShearProp(tableTopItems, makeCandle(0.36, 0.032, '#faf2df', '#cc4132'), [0.18, 0.002, -0.46], 0, 0.12);

    // 4b. 3D Chunky Red Foreground Candle (bottom-right)
    addShearProp(stage, makeCandle(0.46, 0.048, '#d43d2d', '#8c281e'), [2.06, 0.004, 1.12], 0, 0.16);
  }
}

/**
 * Mounts any template from `js/templates.js` onto the locked 4:3 pop-up card stage
 * with identical slim cardstock thickness and zero-clipping parallelogram + V-fold kinematics.
 */
export async function mountTemplatePopUp(stage, template) {
  const loader = new THREE.TextureLoader();
  const foldItems = [];
  const shearTargets = [];
  const aoMats = [];

  const addStandee = (parent, tex, spec) => {
    const s = createParallelStandee(tex, spec);
    parent.add(s.anchor);
    foldItems.push({ foldPivot: s.foldPivot, yawPivot: s.yawPivot, restRotY: s.restRotY });
    if (s.aoMat) aoMats.push(s.aoMat);
    return s;
  };

  // Load all standee textures in parallel
  const standeeTextures = await Promise.all(
    template.standees.map((s) => loadLayerTexture(loader, s.src))
  );
  template.standees.forEach((spec, i) => {
    addStandee(stage, standeeTextures[i], spec);
  });

  // Optional 3D parallelogram-sheared round feast table (used by Template 1: Feast)
  let tableUpdater = null;
  if (template.hasRoundTable && template.table) {
    const { baseZ, height: TABLE_H, radius: TABLE_R, clothTex: clothUrl, items } = template.table;
    const [tableclothTex, ...itemTextures] = await Promise.all([
      loadLayerTexture(loader, clothUrl),
      ...items.map((it) => loadLayerTexture(loader, it.src)),
    ]);

    tableclothTex.wrapS = THREE.RepeatWrapping;
    tableclothTex.wrapT = THREE.RepeatWrapping;
    tableclothTex.repeat.set(3, 1);

    const tableTopTex = tableclothTex.clone();
    tableTopTex.needsUpdate = true;
    tableTopTex.repeat.set(1.6, 1.6);

    const tableRoot = new THREE.Group();
    tableRoot.position.set(0, 0.008, baseZ);
    stage.add(tableRoot);

    const skirtGeo = new THREE.CylinderGeometry(TABLE_R, TABLE_R * 1.04, TABLE_H, 28, 1, true);
    skirtGeo.translate(0, TABLE_H / 2, 0);
    const tableSkirt = new THREE.Mesh(
      skirtGeo,
      createCardstockMaterial('#ffffff', {
        map: tableclothTex,
        flatShading: false,
        grainStrength: 0.04,
      })
    );
    tableSkirt.matrixAutoUpdate = false;
    tableSkirt.castShadow = true;
    tableSkirt.receiveShadow = true;
    tableSkirt.userData.isCard = true;
    tableRoot.add(tableSkirt);

    const topMat = createCardstockMaterial('#ffffff', {
      map: tableTopTex,
      flatShading: false,
      grainStrength: 0.04,
    });
    const topRimMat = createCardstockMaterial('#efe1c4', { flatShading: false });
    const tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(TABLE_R + 0.014, TABLE_R + 0.014, 0.022, 28),
      [topRimMat, topMat, topRimMat]
    );
    tableTop.receiveShadow = true;
    tableTop.castShadow = true;
    tableTop.userData.isCard = true;
    tableRoot.add(tableTop);

    const tableTopItems = new THREE.Group();
    tableRoot.add(tableTopItems);

    items.forEach((it, idx) => {
      addStandee(tableTopItems, itemTextures[idx], it);
    });

    const tableShearMatrix = new THREE.Matrix4();
    tableUpdater = (cosT, sinT) => {
      tableShearMatrix.identity();
      tableShearMatrix.elements[5] = Math.max(0.004, cosT);
      tableShearMatrix.elements[6] = sinT;
      tableSkirt.matrix.copy(tableShearMatrix);
      tableSkirt.matrixWorldNeedsUpdate = true;

      const topY = TABLE_H * Math.max(0.004, cosT) + 0.011;
      const topZ = TABLE_H * sinT;
      tableTop.position.set(0, topY, topZ);
      tableTopItems.position.set(0, topY + 0.011, topZ);
    };
  }

  // Optional 3D parallelogram-sheared Box-Fold Building (supports painted roofTex + multi-layer rooftop items!)
  let buildingUpdater = null;
  if (template.building) {
    const { pos, width: BW, height: BH, depth: BD, frontTex, sideTex, roofTex, roofColor, rooftop, rooftopItems } = template.building;
    const roofList = rooftopItems || (rooftop ? [rooftop] : []);
    const [bFrontTex, bSideTex, bRoofTex, ...roofItemTextures] = await Promise.all([
      loadLayerTexture(loader, frontTex),
      loadLayerTexture(loader, sideTex),
      roofTex ? loadLayerTexture(loader, roofTex) : Promise.resolve(null),
      ...roofList.map((r) => loadLayerTexture(loader, r.src)),
    ]);

    const buildingRoot = new THREE.Group();
    buildingRoot.position.set(pos[0], pos[1] + 0.006, pos[2]);
    stage.add(buildingRoot);

    const frontMat = createCardstockMaterial('#ffffff', { map: bFrontTex, normalScale: 0.28, grainStrength: 0.04 });
    const sideMat = createCardstockMaterial('#ffffff', { map: bSideTex, normalScale: 0.28, grainStrength: 0.04 });
    const roofMat = bRoofTex
      ? createCardstockMaterial('#ffffff', { map: bRoofTex, normalScale: 0.30, grainStrength: 0.04 })
      : createCardstockMaterial(roofColor || '#eef3f8', { normalScale: 0.30, grainStrength: 0.04 });
    const backMat = createCardstockMaterial('#faf7f0', { normalScale: 0.28 });

    // Box built with bottom at y = 0 and top at y = BH so the parallelogram shear pivots cleanly at y = 0!
    const boxGeo = new THREE.BoxGeometry(BW, BH, BD);
    boxGeo.translate(0, BH / 2, 0);
    const boxMesh = new THREE.Mesh(boxGeo, [sideMat, sideMat, roofMat, backMat, frontMat, backMat]);
    boxMesh.matrixAutoUpdate = false;
    boxMesh.castShadow = true;
    boxMesh.receiveShadow = true;
    boxMesh.userData.isCard = true;
    buildingRoot.add(boxMesh);

    // Multi-layered rooftop cutouts riding cleanly on the horizontal moving roof!
    const roofTopGroup = new THREE.Group();
    buildingRoot.add(roofTopGroup);
    roofList.forEach((item, idx) => {
      if (roofItemTextures[idx]) addStandee(roofTopGroup, roofItemTextures[idx], item);
    });

    const bldgShear = new THREE.Matrix4();
    buildingUpdater = (cosT, sinT) => {
      bldgShear.identity();
      bldgShear.elements[5] = Math.max(0.004, cosT);
      bldgShear.elements[6] = sinT;
      boxMesh.matrix.copy(bldgShear);
      boxMesh.matrixWorldNeedsUpdate = true;

      roofTopGroup.position.set(0, BH * Math.max(0.004, cosT) + 0.002, BH * sinT);
    };
  }

  // Optional 3D parallelogram-sheared Sculpted Green Velvet Sofa (Template 2: Christmas Movie Night!)
  // True sculpted 3D velvet sofa (walnut legs, plush double cushions, rolled armrests, rounded backrest)
  // paired with crisp 2D hand-painted paper cutout cards for the pillows, pink throw blanket & sleeping orange cat!
  let sofaUpdater = null;
  if (template.sofa3D) {
    const {
      pos,
      width: SW,
      height: SH,
      depth: SD,
      color = '#2d5524',
      hiColor = '#477838',
      loColor = '#1d3917',
      deepColor = '#23441b',
      deepHiColor = '#365e2a',
      deepLoColor = '#162d11',
      sofaItems = [],
    } = template.sofa3D;

    const sofaRoot = new THREE.Group();
    sofaRoot.position.set(pos[0], pos[1] + 0.006, pos[2]);
    stage.add(sofaRoot);

    const sofaShear = new THREE.Group();
    sofaShear.matrixAutoUpdate = false;
    sofaRoot.add(sofaShear);

    // Hand-painted forest-green gouache velvet canvas texture so the 3D sofa harmonizes with the storybook art!
    const makeVelvetTex = (baseHex, hiHex, loHex) => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 420; i++) {
        const x = (i * 73) % 256;
        const y = (i * 41) % 256;
        const w = 14 + (i % 24);
        const h = 4 + (i % 7);
        ctx.fillStyle = i % 3 === 0 ? hiHex : loHex;
        ctx.globalAlpha = 0.16;
        ctx.beginPath();
        ctx.ellipse(x, y, w, h, ((i % 7) - 3) * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(2, 2);
      return t;
    };

    const velvetMainMat = createCardstockMaterial('#ffffff', {
      map: makeVelvetTex(color, hiColor, loColor),
      normalScale: 0.36,
      grainStrength: 0.05,
      roughness: 0.94,
    });
    const velvetDeepMat = createCardstockMaterial('#ffffff', {
      map: makeVelvetTex(deepColor, deepHiColor, deepLoColor),
      normalScale: 0.36,
      grainStrength: 0.05,
      roughness: 0.96,
    });
    const woodLegMat = createCardstockMaterial('#4b2915', {
      normalScale: 0.28,
      grainStrength: 0.04,
      roughness: 0.85,
    });

    const legH = 0.11;
    const baseH = SH * 0.18;
    const cushH = SH * 0.19;
    const seatTopY = legH + baseH + cushH;
    const innerW = SW * 0.78;
    const armW = SW * 0.135;

    // 1. Four warm dark-walnut wooden legs
    const legGeo = new THREE.CylinderGeometry(0.036, 0.024, legH, 10);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(legGeo, woodLegMat);
        leg.position.set(sx * (SW * 0.42), legH / 2, sz * (SD * 0.38));
        leg.castShadow = true;
        sofaShear.add(leg);
      }
    }

    // 2. Lower upholstered sofa apron / frame
    const apron = new THREE.Mesh(new THREE.BoxGeometry(SW * 0.88, baseH, SD * 0.86), velvetDeepMat);
    apron.position.set(0, legH + baseH / 2, 0);
    apron.castShadow = true;
    apron.receiveShadow = true;
    sofaShear.add(apron);

    // 3. Two plump rounded 3D seat cushions (left & right with soft center seam)
    const cW = innerW * 0.485;
    const cD = SD * 0.74;
    for (const sx of [-1, 1]) {
      const cGroup = new THREE.Group();
      const cBox = new THREE.Mesh(new THREE.BoxGeometry(cW, cushH, cD), velvetMainMat);
      cBox.castShadow = true;
      cBox.receiveShadow = true;
      cGroup.add(cBox);

      const frontRoll = new THREE.Mesh(new THREE.CylinderGeometry(cushH * 0.49, cushH * 0.49, cW, 14), velvetMainMat);
      frontRoll.rotation.z = Math.PI / 2;
      frontRoll.position.set(0, 0, cD / 2);
      frontRoll.castShadow = true;
      cGroup.add(frontRoll);

      cGroup.position.set(sx * (cW * 0.515), legH + baseH + cushH / 2, SD * 0.05);
      sofaShear.add(cGroup);
    }

    // 4. Sculpted two-cushion rounded backrest
    const backTotalH = SH * 0.56;
    const backD = SD * 0.28;
    for (const sx of [-1, 1]) {
      const bW = innerW * 0.495;
      const bBox = new THREE.Mesh(new THREE.BoxGeometry(bW, backTotalH, backD), velvetDeepMat);
      bBox.position.set(sx * (bW * 0.508), legH + baseH + backTotalH / 2, -SD * 0.31);
      bBox.castShadow = true;
      bBox.receiveShadow = true;
      sofaShear.add(bBox);

      const bTop = new THREE.Mesh(new THREE.CylinderGeometry(backD * 0.52, backD * 0.52, bW * 0.96, 14), velvetMainMat);
      bTop.rotation.z = Math.PI / 2;
      bTop.position.set(sx * (bW * 0.508), legH + baseH + backTotalH, -SD * 0.31);
      bTop.castShadow = true;
      sofaShear.add(bTop);
    }

    // 5. Plump rolled left & right armrests (lower side wall + rounded cylindrical roll on top)
    const armSideH = SH * 0.36;
    const armRollR = armW * 0.64;
    for (const sx of [-1, 1]) {
      const ax = sx * (innerW * 0.5 + armW * 0.42);
      const armBase = new THREE.Mesh(new THREE.BoxGeometry(armW, armSideH, SD * 0.90), velvetDeepMat);
      armBase.position.set(ax, legH + armSideH / 2, 0);
      armBase.castShadow = true;
      armBase.receiveShadow = true;
      sofaShear.add(armBase);

      const armRoll = new THREE.Mesh(new THREE.CylinderGeometry(armRollR, armRollR, SD * 0.92, 16), velvetMainMat);
      armRoll.rotation.x = Math.PI / 2;
      armRoll.position.set(ax, legH + armSideH + armRollR * 0.45, 0);
      armRoll.castShadow = true;
      sofaShear.add(armRoll);
    }

    // 6. Crisp 2D hand-painted paper cutout cards mounted ON TOP of the 3D sofa (pillows, pink throw & sleeping cat!)
    const mountedSofaCards = [];
    for (const item of sofaItems) {
      const tex = await loadLayerTexture(loader, item.src);
      const baseSeatY = item.yOffset !== undefined ? item.yOffset : seatTopY;
      const baseZ = item.pos ? item.pos[2] : 0;
      const baseX = item.pos ? item.pos[0] : 0;
      const cardStandee = createParallelStandee(tex, {
        height: item.height,
        pos: [baseX, baseSeatY, baseZ],
        stackLayer: item.stackLayer ?? 0,
        thickness: item.thickness || 0.022,
        restRotY: item.restRotY || 0,
      });
      sofaRoot.add(cardStandee.anchor);
      foldItems.push({
        foldPivot: cardStandee.foldPivot,
        yawPivot: cardStandee.yawPivot,
        restRotY: item.restRotY || 0,
      });
      if (cardStandee.aoMat) aoMats.push(cardStandee.aoMat);
      mountedSofaCards.push({ anchor: cardStandee.anchor, baseX, baseSeatY, baseZ });
    }

    const sMat = new THREE.Matrix4();
    sofaUpdater = (cosT, sinT) => {
      sMat.identity();
      sMat.elements[5] = Math.max(0.004, cosT);
      sMat.elements[6] = sinT;
      sofaShear.matrix.copy(sMat);
      sofaShear.matrixWorldNeedsUpdate = true;
      for (const mc of mountedSofaCards) {
        mc.anchor.position.set(
          mc.baseX,
          mc.baseSeatY * Math.max(0.004, cosT),
          mc.baseZ + mc.baseSeatY * sinT
        );
      }
    };
  }

  const propShearMatrix = new THREE.Matrix4();

  return function setFold(popTilt, opening = 1) {
    const cosT = Math.cos(popTilt);
    const sinT = Math.sin(popTilt);
    // V-fold auto-straightening: inward stage angles smoothly straighten to 0 as the card folds shut!
    const yawFactor = THREE.MathUtils.smoothstep(opening, 0.15, 0.85);

    for (const item of foldItems) {
      item.foldPivot.rotation.x = popTilt;
      item.yawPivot.rotation.y = item.restRotY * yawFactor;
    }

    if (shearTargets.length > 0) {
      propShearMatrix.identity();
      propShearMatrix.elements[5] = Math.max(0.004, cosT);
      propShearMatrix.elements[6] = sinT;
      for (const sg of shearTargets) {
        sg.matrix.copy(propShearMatrix);
        sg.matrixWorldNeedsUpdate = true;
      }
    }

    const aoOpacity = Math.max(0, cosT) * 0.68;
    for (const m of aoMats) {
      m.opacity = aoOpacity;
    }
    if (tableUpdater) tableUpdater(cosT, sinT);
    if (buildingUpdater) buildingUpdater(cosT, sinT);
    if (sofaUpdater) sofaUpdater(cosT, sinT);
  };
}
