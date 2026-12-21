import * as THREE from 'three';

let paperNormalTex = null;
let paperRoughTex = null;
let paperGrainTex = null;

/**
 * Generates a crisp 256x256 tangent-space Normal Map for 300gsm cold-press watercolor cotton paper
 * using a Sobel filter over a multi-scale cold-press tooth + cellulose fiber heightfield.
 */
export function getPaperNormalTexture() {
  if (paperNormalTex) return paperNormalTex;
  const size = 256;
  const hMap = new Float32Array(size * size);

  let seed = 42071;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // 1. Fine high-frequency cotton tooth base
  for (let i = 0; i < size * size; i++) {
    hMap[i] = (rand() - 0.5) * 0.45;
  }

  // 2. Cold-press dimples & organic hills (characteristic Arches 300gsm relief)
  const addBump = (cx, cy, radius, amp) => {
    const rInt = Math.ceil(radius);
    const r2 = radius * radius;
    for (let dy = -rInt; dy <= rInt; dy++) {
      const y = (cy + dy + size) % size;
      for (let dx = -rInt; dx <= rInt; dx++) {
        const d2 = dx * dx + dy * dy;
        if (d2 < r2) {
          const x = (cx + dx + size) % size;
          const falloff = 1 - d2 / r2;
          hMap[y * size + x] += falloff * falloff * amp;
        }
      }
    }
  };

  for (let i = 0; i < 1600; i++) {
    const cx = Math.floor(rand() * size);
    const cy = Math.floor(rand() * size);
    const r = 2.0 + rand() * 4.5;
    const amp = (rand() > 0.5 ? 1 : -1) * (0.28 + rand() * 0.35);
    addBump(cx, cy, r, amp);
  }

  // 3. Woven cotton fibers (short crisp ridges)
  for (let i = 0; i < 380; i++) {
    let x = rand() * size;
    let y = rand() * size;
    const ang = rand() * Math.PI * 2;
    const len = 6 + Math.floor(rand() * 14);
    const amp = (rand() > 0.45 ? 1 : -1) * 0.32;
    for (let s = 0; s < len; s++) {
      const ix = ((Math.round(x) % size) + size) % size;
      const iy = ((Math.round(y) % size) + size) % size;
      hMap[iy * size + ix] += amp;
      x += Math.cos(ang);
      y += Math.sin(ang);
    }
  }

  // 4. Convert heightfield to tangent-space RGB Normal Map via Sobel operator (fine, subtle cold-press tooth)
  const data = new Uint8Array(size * size * 4);
  const strength = 0.72;
  const sample = (x, y) => hMap[(((y % size) + size) % size) * size + (((x % size) + size) % size)];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1), t = sample(x, y - 1), tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y),                            r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1), b = sample(x, y + 1), br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * size + x) * 4;
      data[idx] = Math.floor((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.floor((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.floor((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7.5, 7.5);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  paperNormalTex = tex;
  return tex;
}

/**
 * Generates a subtle matte paper roughness variation map (0.86..0.99).
 */
export function getPaperRoughnessTexture() {
  if (paperRoughTex) return paperRoughTex;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  let seed = 91823;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    const v = 220 + Math.floor(rand() * 34);
    data[idx] = v;
    data[idx + 1] = v;
    data[idx + 2] = v;
    data[idx + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  paperRoughTex = tex;
  return tex;
}

/**
 * 96x96 procedural paper fiber tooth texture sampled in 3D object space.
 */
export function getPaperGrainTexture() {
  if (paperGrainTex) return paperGrainTex;
  const size = 96;
  const data = new Uint8Array(size * size * 4);
  let seed = 13379;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const fine = rand();
      const fiber = Math.sin(x * 0.45 + y * 0.12) * 0.5 + 0.5;
      const tooth = Math.cos(y * 0.38 - x * 0.08) * 0.5 + 0.5;
      const v = Math.floor((fine * 0.58 + fiber * 0.24 + tooth * 0.18) * 255);
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  paperGrainTex = tex;
  return tex;
}

/**
 * Creates a lightweight procedural warm-studio environment map via PMREMGenerator
 * so metallic hot-stamped gold foil shimmers realistically as the user orbits the card!
 */
export function createStudioEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#3a3228');

  const panelGeo = new THREE.PlaneGeometry(10, 10);

  // Overhead warm softbox
  const topPanel = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: '#fff3d6', side: THREE.DoubleSide }));
  topPanel.position.set(0, 7, 1);
  topPanel.rotation.x = Math.PI / 2;
  envScene.add(topPanel);

  // Right-front warm key highlight strip (creates bright golden foil glints!)
  const rightPanel = new THREE.Mesh(new THREE.PlaneGeometry(6, 12), new THREE.MeshBasicMaterial({ color: '#ffe4a3', side: THREE.DoubleSide }));
  rightPanel.position.set(8, 3, 5);
  rightPanel.lookAt(0, 0, 0);
  envScene.add(rightPanel);

  // Left-front crisp cool-white reflection strip
  const leftPanel = new THREE.Mesh(new THREE.PlaneGeometry(5, 10), new THREE.MeshBasicMaterial({ color: '#eef4ff', side: THREE.DoubleSide }));
  leftPanel.position.set(-8, 4, 4);
  leftPanel.lookAt(0, 0, 0);
  envScene.add(leftPanel);

  // Warm tabletop bounce below
  const floorPanel = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: '#9c7d5c', side: THREE.DoubleSide }));
  floorPanel.position.set(0, -6, 0);
  floorPanel.rotation.x = -Math.PI / 2;
  envScene.add(floorPanel);

  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return envRT.texture;
}

/**
 * Injects 3D cardstock grain + velvety matte cellulose grazing rim scatter into a material.
 */
export function patchPaperGrain(material, strength = 0.085, scale = 1.65, rimStrength = 0.05) {
  const grain = getPaperGrainTexture();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPaperGrain = { value: grain };
    shader.uniforms.uGrainStrength = { value: strength };
    shader.uniforms.uGrainScale = { value: scale };
    shader.uniforms.uPaperRim = { value: rimStrength };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vPaperPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vPaperPos = position;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform sampler2D uPaperGrain;
         uniform float uGrainStrength;
         uniform float uGrainScale;
         uniform float uPaperRim;
         varying vec3 vPaperPos;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         vec2 pUv1 = vPaperPos.xy * uGrainScale + vPaperPos.z * 0.37;
         vec2 pUv2 = vPaperPos.xz * (uGrainScale * 1.45) + vPaperPos.y * 0.29;
         float g1 = texture2D(uPaperGrain, pUv1).r;
         float g2 = texture2D(uPaperGrain, pUv2).r;
         float grainVal = (g1 * 0.6 + g2 * 0.4) - 0.5;
         diffuseColor.rgb *= (1.0 + grainVal * uGrainStrength);`
      )
      .replace(
        '#include <dithering_fragment>',
        `float ndotv = clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0);
         float velvet = pow(1.0 - ndotv, 2.2) * uPaperRim;
         gl_FragColor.rgb += vec3(1.0, 0.96, 0.88) * velvet;
         #include <dithering_fragment>`
      );
  };
  material.customProgramCacheKey = () => `cotton-paper-${strength}-${scale}-${rimStrength}`;
  return material;
}

/**
 * Physically-based 300gsm cold-press cotton-rag cardstock material with true Sobel Normal Map.
 */
export function createCardstockMaterial(color, opts = {}) {
  const nScale = opts.normalScale ?? 0.30;
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.94,
    metalness: opts.metalness ?? 0.0,
    normalMap: opts.noNormal ? null : getPaperNormalTexture(),
    normalScale: new THREE.Vector2(nScale, nScale),
    roughnessMap: opts.roughnessMap || getPaperRoughnessTexture(),
    metalnessMap: opts.metalnessMap || null,
    envMapIntensity: opts.envMapIntensity ?? 0.16,
    flatShading: opts.flatShading !== undefined ? opts.flatShading : false,
    side: opts.side !== undefined ? opts.side : THREE.DoubleSide,
    map: opts.map || null,
    transparent: Boolean(opts.transparent),
    alphaTest: opts.alphaTest || 0,
  });
  patchPaperGrain(
    mat,
    opts.grainStrength ?? 0.045,
    opts.grainScale ?? 1.9,
    opts.rimStrength ?? 0.03
  );
  return mat;
}

/**
 * Paints organic 300gsm cold-press cotton paper base with soft radial clouding & oatmeal fiber flecks.
 */
export function paintCottonPaperBase(ctx, w, h, baseHex = '#f4ead3') {
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  let s = 55109;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < 65; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 60 + rnd() * 140;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const col = rnd() > 0.5 ? '255, 250, 238' : '196, 173, 136';
    g.addColorStop(0, `rgba(${col}, 0.11)`);
    g.addColorStop(1, `rgba(${col}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 240; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const len = 2 + rnd() * 6;
    const ang = rnd() * Math.PI * 2;
    ctx.strokeStyle = rnd() > 0.35 ? 'rgba(155, 126, 86, 0.09)' : 'rgba(116, 86, 56, 0.08)';
    ctx.lineWidth = 0.7 + rnd() * 0.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
}

/**
 * Woven bookcloth / linen cover texture.
 */
export function createClothTexture(baseHex = '#a86545', darkHex = '#8d4f34') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = darkHex;
  ctx.globalAlpha = 0.28;
  for (let i = 0; i < 256; i += 3) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
  }
  ctx.strokeStyle = '#f8e6c8';
  ctx.globalAlpha = 0.13;
  for (let j = 0; j < 256; j += 3) {
    ctx.beginPath();
    ctx.moveTo(0, j);
    ctx.lineTo(256, j);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
