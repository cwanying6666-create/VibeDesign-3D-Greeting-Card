import * as THREE from 'three';
import {
  createCardstockMaterial,
  createClothTexture,
  getPaperNormalTexture,
  paintCottonPaperBase,
  patchPaperGrain,
} from './paper.js';

// Locked 4:3 Classic Landscape Greeting Card & Horizontal Envelope Ratio
// Closed: 5.6 x 4.2 (4:3 horizontal envelope card) | Unfolded: 5.6 x 8.4 (2:3 balanced spread!)
// Exact canvas mapping: 1400 x 1050 px (1 world unit = 250 px)
export const CARD_W = 5.6;
export const CARD_D = 4.2;

// Locked Template Pixel Specs (1400 x 1050 px per face)
export const TEMPLATE_SPEC = {
  pagePx: { width: 1400, height: 1050 },
  marginPx: 45,
  textBandPx: 240, // Reserved bottom band for 2-line greeting (never covered by floor artwork)
  wallArtPx: { width: 1310, height: 1005 },
  floorArtPx: { width: 1310, height: 810 },
  coverArtPx: { width: 460, height: 460 },
};

/**
 * Draws an image with CSS `object-fit: cover` behavior into (dx, dy, dw, dh) so proportions never stretch.
 */
function drawImageCover(ctx, img, dx, dy, dw, dh, alignX = 0.5, alignY = 0.5) {
  const imgRatio = img.width / img.height;
  const boxRatio = dw / dh;
  let sx = 0, sy = 0, sw = img.width, sh = img.height;
  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) * alignX;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) * alignY;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

/**
 * Draws an 8-point vintage Christmas star matching the cover's signature gold-foil stars.
 */
function drawEightPointStar(ctx, cx, cy, rOuter, strokeStyle, lineWidth = 4) {
  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? rOuter : rOuter * 0.78;
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws a cute vintage corner heart matching the 4 red hearts on the cover.
 */
function drawCornerHeart(ctx, cx, cy, s, color = '#c43a2e') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, s * 0.65);
  ctx.bezierCurveTo(-s * 1.1, -s * 0.1, -s * 0.7, -s * 1.0, 0, -s * 0.35);
  ctx.bezierCurveTo(s * 0.7, -s * 1.0, s * 1.1, -s * 0.1, 0, s * 0.65);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws curved text along a gentle upward-smiling U-arc (for the cover medallion banner).
 */
function drawCurvedText(ctx, text, cx, cy, radius, font, fillStyle) {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = fillStyle;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const widths = [...text].map((ch) => ctx.measureText(ch).width);
  const totalW = widths.reduce((a, b) => a + b, 0);
  const totalAngle = totalW / radius;
  let curAngle = -totalAngle / 2;

  for (let i = 0; i < text.length; i++) {
    const chAngle = widths[i] / radius;
    const midAngle = curAngle + chAngle / 2;
    ctx.save();
    ctx.translate(cx + Math.sin(midAngle) * radius, cy + Math.cos(midAngle) * radius);
    ctx.rotate(-midAngle);
    ctx.fillText(text[i], 0, 0);
    ctx.restore();
    curAngle += chAngle;
  }
  ctx.restore();
}

export function hasCJK(str) {
  return /[\u3000-\u9fff\uff00-\uffef]/.test(str || '');
}

// All sizes are in the original paper texture's pixels, independent of the camera.
export function greetingLayout(ctx, { recipient, message }) {
  const name = (recipient || '').trim();
  const line1 = name ? 'Dear ' + name : 'Dear';
  const line2 = (message || '').trim() || 'Merry Christmas';
  function fit(text, preferred) {
    const weight = 400;
    const family = '"Mountains of Christmas", "ZCOOL XiaoWei", "Noto Serif SC", "Songti SC", serif';
    ctx.font = weight + ' ' + preferred + 'px ' + family;
    const sz = preferred * Math.min(1, 1080 / Math.max(1, ctx.measureText(text).width));
    ctx.font = weight + ' ' + sz + 'px ' + family;
    return { family, weight, sz, w: ctx.measureText(text).width };
  }
  ctx.save();
  const f1 = fit(line1, hasCJK(name) ? 34 : 48);
  const nameWidth = ctx.measureText(name).width;
  const f2 = fit(line2, hasCJK(line2) ? 34 : 66);
  ctx.restore();
  return { line1, line2, f1, f2, nameWidth };
}

/**
 * Inside bottom floor texture (1400 x 1050 px):
 * - Floor visual artwork: 1310 x 810 px (flush to top fold crease!)
 * - Dedicated 2-line greeting area: bottom 240 px (strictly uncovered by floor art!)
 * Returns { material, redraw(floorImg, theme, greeting) } for live DIY editing.
 */
function buildFloorMaterial(floorImg, theme, initialGreeting = null) {
  const { width: W, height: H } = TEMPLATE_SPEC.pagePx;
  const m = TEMPLATE_SPEC.marginPx;
  const mBottom = TEMPLATE_SPEC.textBandPx;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const foilCanvas = document.createElement('canvas');
  foilCanvas.width = W;
  foilCanvas.height = H;
  const fctx = foilCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = W;
  roughCanvas.height = H;
  const rctx = roughCanvas.getContext('2d');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const metalTex = new THREE.CanvasTexture(foilCanvas);
  metalTex.anisotropy = 8;
  const roughTex = new THREE.CanvasTexture(roughCanvas);
  roughTex.anisotropy = 8;

  let curFloorImg = floorImg;
  let curTheme = theme;
  let curGreeting = initialGreeting || { recipient: 'Cindy', message: 'Merry Christmas' };

  function redraw(nextFloorImg = curFloorImg, nextTheme = curTheme, nextGreeting = curGreeting) {
    curFloorImg = nextFloorImg;
    curTheme = nextTheme || {};
    curGreeting = nextGreeting || curGreeting;

    paintCottonPaperBase(ctx, W, H, '#fbf8f1');

    const artW = W - m * 2;        // 1310
    const artH = H - mBottom;      // 810: flush to top fold crease (y = 0), zero white gap at hinge!
    if (curFloorImg) {
      drawImageCover(ctx, curFloorImg, m, 0, artW, artH);
    }

    // Subtle horizontal fold shadow along back hinge edge
    const grad = ctx.createLinearGradient(0, 0, 0, 90);
    grad.addColorStop(0, 'rgba(72, 42, 24, 0.24)');
    grad.addColorStop(1, 'rgba(72, 42, 24, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(m, 0, artW, 90);

    const areaTop = H - mBottom;
    const areaMidY = areaTop + mBottom / 2;

    fctx.fillStyle = '#000000';
    fctx.fillRect(0, 0, W, H);

    rctx.fillStyle = '#f2f2f2';
    rctx.fillRect(0, 0, W, H);

    // Built-in fixed double pinstripe inner border template (olive-green + gold-foil)
    if (curTheme.feastCoverMotifs !== false) {
      ctx.strokeStyle = '#536f3b';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(20, H - 20);
      ctx.lineTo(W - 20, H - 20);
      ctx.lineTo(W - 20, 0);
      ctx.stroke();

      const drawGoldRule = (tCtx, col) => {
        tCtx.strokeStyle = col;
        tCtx.lineWidth = 2.0;
        tCtx.beginPath();
        tCtx.moveTo(29, 0);
        tCtx.lineTo(29, H - 29);
        tCtx.lineTo(W - 29, H - 29);
        tCtx.lineTo(W - 29, 0);
        tCtx.stroke();
      };
      drawGoldRule(ctx, '#b88c42');
      drawGoldRule(fctx, '#ffffff');
      drawGoldRule(rctx, '#4a4a4a');
    }

    const { line1, line2, f1, f2 } = greetingLayout(ctx, curGreeting);
    const starSpread = Math.min(590, Math.max(220, f2.w / 2 + 54));

    const drawFoilGreeting = (targetCtx, fillStyle) => {
      targetCtx.save();
      targetCtx.fillStyle = fillStyle;
      targetCtx.textAlign = 'center';
      targetCtx.textBaseline = 'middle';

      targetCtx.font = `${f1.weight} ${f1.sz}px ${f1.family}`;
      targetCtx.fillText(line1, W / 2, areaMidY - 42);

      targetCtx.font = `${f2.weight} ${f2.sz}px ${f2.family}`;
      targetCtx.fillText(line2, W / 2, areaMidY + 28);
      targetCtx.restore();

      if (curTheme.feastCoverMotifs !== false) {
        drawEightPointStar(targetCtx, W / 2 - starSpread, areaMidY + 26, 13, fillStyle, 3.2);
        drawEightPointStar(targetCtx, W / 2 + starSpread, areaMidY + 26, 13, fillStyle, 3.2);
      } else {
        targetCtx.save();
        targetCtx.fillStyle = fillStyle;
        targetCtx.beginPath();
        targetCtx.arc(W / 2 - starSpread, areaMidY + 28, 6, 0, Math.PI * 2);
        targetCtx.arc(W / 2 + starSpread, areaMidY + 28, 6, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.restore();
      }
    };

    if (!curGreeting.editing) {
      drawFoilGreeting(ctx, '#a67b39');
      drawFoilGreeting(fctx, '#ffffff');
      drawFoilGreeting(rctx, '#4f4f4f');
    }

    tex.needsUpdate = true;
    metalTex.needsUpdate = true;
    roughTex.needsUpdate = true;
  }

  redraw(floorImg, theme, curGreeting);

  const material = createCardstockMaterial('#ffffff', {
    map: tex,
    metalness: 0.65,
    metalnessMap: metalTex,
    roughness: 1.0,
    roughnessMap: roughTex,
    normalScale: 0.34,
    envMapIntensity: 0.78,
    grainStrength: 0.04,
  });

  return { material, redraw };
}

/**
 * Inside upper wall texture (1400 x 1050 px):
 * - Wall visual artwork: 1310 x 960 px (shows full window, garland, sconce & complete cupboard with teapot!)
 */
function buildWallMaterial(wallImg, theme = {}) {
  const { width: W, height: H } = TEMPLATE_SPEC.pagePx;
  const m = TEMPLATE_SPEC.marginPx;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  paintCottonPaperBase(ctx, W, H, '#fbf8f1');

  if (wallImg) {
    // Flush to bottom fold crease (y = H) so wall & floor connect seamlessly with zero cream gap!
    drawImageCover(ctx, wallImg, m, m, W - m * 2, H - m, 0.5, 0.5);
  }

  // Clean olive-green & gold pinstripe along outer wall margins only (no dots)
  if (theme.feastCoverMotifs !== false) {
    ctx.strokeStyle = '#536f3b';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(20, H);
    ctx.lineTo(20, 20);
    ctx.lineTo(W - 20, 20);
    ctx.lineTo(W - 20, H);
    ctx.stroke();

    ctx.strokeStyle = '#b88c42';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(29, H);
    ctx.lineTo(29, 29);
    ctx.lineTo(W - 29, 29);
    ctx.lineTo(W - 29, H);
    ctx.stroke();
  }

  const grad = ctx.createLinearGradient(0, H - 85, 0, H);
  grad.addColorStop(0, 'rgba(72, 42, 24, 0)');
  grad.addColorStop(1, 'rgba(72, 42, 24, 0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(m, H - 85, W - m * 2, 85);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  return createCardstockMaterial('#ffffff', {
    map: tex,
    flatShading: false,
    grainStrength: 0.035,
  });
}

/**
 * Outside front cover of the folded 4:3 horizontal envelope greeting card (1400 x 1050 px).
 */
// Keep the printed artwork in its original sRGB colors throughout the fold.
// Only the foil mask gets a small, bounded reflection from the studio lights.
function createPrintedCover(options) {
  const material = createCardstockMaterial('#ffffff', { ...options, rimStrength: 0 });
  const applyGrain = material.onBeforeCompile;
  const grainKey = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${grainKey}-printed-cover`;
  material.onBeforeCompile = (shader) => {
    applyGrain(shader);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `vec3 foilLight = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
       outgoingLight = diffuseColor.rgb + metalnessFactor * min(foilLight * 0.18, vec3(0.09));
       #include <opaque_fragment>`
    );
  };
  return material;
}

function buildFrontCoverMaterial(coverWindowImg, theme) {
  const { width: W, height: H } = TEMPLATE_SPEC.pagePx;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Full-bleed custom cover artwork with automatic metallic gold-foil shimmer on stars, stripes,
  // border flourishes & curved "Merry Christmas" lettering!
  if (theme.fullBleedCover && coverWindowImg) {
    // Draw upright first onto a temp canvas so we can paint "Merry Christmas" & extract gold foil mask cleanly
    const tmp = document.createElement('canvas');
    tmp.width = W;
    tmp.height = H;
    const tctx = tmp.getContext('2d');
    drawImageCover(tctx, coverWindowImg, 0, 0, W, H, 0.5, 0.5);

    // Build pixel-exact metallic gold-foil mask for stars, gold stripes & border flourishes
    const foilTmp = document.createElement('canvas');
    foilTmp.width = W;
    foilTmp.height = H;
    const fctx = foilTmp.getContext('2d');
    const imgData = tctx.getImageData(0, 0, W, H);
    const fData = fctx.createImageData(W, H);
    const srcD = imgData.data;
    const dstD = fData.data;

    for (let y = 0; y < H; y++) {
      const ny = (y - H * 0.50) / (H * 0.34);
      for (let x = 0; x < W; x++) {
        const nx = (x - W * 0.50) / (W * 0.33);
        const insideCenterArt = nx * nx + ny * ny < 0.92;
        const idx = (y * W + x) * 4;
        const r = srcD[idx], g = srcD[idx + 1], b = srcD[idx + 2];
        // Detect warm golden-ochre foil pixels (stars, gold stripes, gold trim) outside center painting
        const isGold =
          !insideCenterArt &&
          r > 135 &&
          g > 90 &&
          b < 105 &&
          (r - b) > 55 &&
          (r - g) < 88;
        const v = isGold ? 255 : 0;
        dstD[idx] = v;
        dstD[idx + 1] = v;
        dstD[idx + 2] = v;
        dstD[idx + 3] = 255;
      }
    }
    fctx.putImageData(fData, 0, 0);

    // Paint curved "Merry Christmas" inside the lower medallion ribbon in hot-stamped gold foil!
    if (theme.coverFoilGreeting) {
      const font = '700 46px "Mountains of Christmas", "Georgia", cursive';
      drawCurvedText(tctx, theme.coverFoilGreeting, W * 0.5, H * 0.145, H * 0.722, font, 'rgba(90, 56, 20, 0.25)');
      drawCurvedText(tctx, theme.coverFoilGreeting, W * 0.5, H * 0.142, H * 0.722, font, '#a87c35');
      drawCurvedText(fctx, theme.coverFoilGreeting, W * 0.5, H * 0.142, H * 0.722, font, '#ffffff');
    }

    // Rotate 180deg so both color & foil maps read right-side up when folded closed!
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(Math.PI);
    ctx.drawImage(tmp, -W / 2, -H / 2);
    ctx.restore();

    const metalCanvas = document.createElement('canvas');
    metalCanvas.width = W;
    metalCanvas.height = H;
    const mctx = metalCanvas.getContext('2d');
    mctx.translate(W / 2, H / 2);
    mctx.rotate(Math.PI);
    mctx.drawImage(foilTmp, -W / 2, -H / 2);

    // Invert metal mask into roughness map (0.24 glossy gold foil vs 0.95 matte cotton paper)
    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = W;
    roughCanvas.height = H;
    const rctx = roughCanvas.getContext('2d');
    const mImg = mctx.getImageData(0, 0, W, H);
    const rImg = rctx.createImageData(W, H);
    for (let i = 0; i < mImg.data.length; i += 4) {
      const v = mImg.data[i] > 128 ? 64 : 242;
      rImg.data[i] = v;
      rImg.data[i + 1] = v;
      rImg.data[i + 2] = v;
      rImg.data[i + 3] = 255;
    }
    rctx.putImageData(rImg, 0, 0);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const metalTex = new THREE.CanvasTexture(metalCanvas);
    metalTex.anisotropy = 8;
    const roughTex = new THREE.CanvasTexture(roughCanvas);
    roughTex.anisotropy = 8;

    return createPrintedCover({
      map: tex,
      metalness: 0.78,
      metalnessMap: metalTex,
      roughness: 1.0,
      roughnessMap: roughTex,
      normalScale: 0.30,
      envMapIntensity: 1.1,
      grainStrength: 0.04,
    });
  }

  ctx.fillStyle = theme.coverBg || '#c46347';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#fbf8f1';
  ctx.fillRect(62, 56, W - 124, H - 112);

  // Double hot-stamped gold-foil border frame on the closed cover
  const foilCanvas = document.createElement('canvas');
  foilCanvas.width = W;
  foilCanvas.height = H;
  const fctx = foilCanvas.getContext('2d');
  fctx.fillStyle = '#000000';
  fctx.fillRect(0, 0, W, H);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = W;
  roughCanvas.height = H;
  const rctx = roughCanvas.getContext('2d');
  rctx.fillStyle = '#f2f2f2';
  rctx.fillRect(0, 0, W, H);

  const strokeCoverFoil = (tCtx, style) => {
    tCtx.strokeStyle = style;
    tCtx.lineWidth = 5;
    tCtx.strokeRect(86, 80, W - 172, H - 160);
    tCtx.lineWidth = 2.4;
    tCtx.strokeRect(98, 92, W - 196, H - 184);
  };
  strokeCoverFoil(ctx, '#b08642');
  strokeCoverFoil(fctx, '#ffffff');
  strokeCoverFoil(rctx, '#5c5c5c');

  // Rotate 180deg so the snowy wreath window reads right-side up when folded closed!
  if (coverWindowImg) {
    const ew = 460;
    const eh = Math.round(ew * (coverWindowImg.height / coverWindowImg.width));
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(Math.PI);
    const padX = Math.round(coverWindowImg.width * 0.045);
    const padY = Math.round(coverWindowImg.height * 0.045);
    ctx.drawImage(
      coverWindowImg,
      padX,
      padY,
      coverWindowImg.width - padX * 2,
      coverWindowImg.height - padY * 2,
      -ew / 2,
      -eh / 2,
      ew,
      eh
    );
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const metalTex = new THREE.CanvasTexture(foilCanvas);
  const roughTex = new THREE.CanvasTexture(roughCanvas);

  return createPrintedCover({
    map: tex,
    metalness: 0.55,
    metalnessMap: metalTex,
    roughness: 1.0,
    roughnessMap: roughTex,
    normalScale: 0.34,
    envMapIntensity: 0.65,
    grainStrength: 0.04,
  });
}

/**
 * Locked 4:3 Classic Landscape Greeting Card & Envelope Pop-Up.
 */
export function createVerticalPopUpCard({ floorImg, wallImg, coverWindowImg, theme = {} }) {
  const root = new THREE.Group();

  const clothTex = createClothTexture(theme.clothLight || '#be6248', theme.clothDark || '#98442e');
  const outerMat = new THREE.MeshStandardMaterial({
    map: clothTex,
    roughness: 0.96,
    metalness: 0.0,
    normalMap: getPaperNormalTexture(),
    normalScale: new THREE.Vector2(0.38, 0.38),
    envMapIntensity: 0.14,
  });
  patchPaperGrain(outerMat, 0.05, 2.2, 0.03);
  const edgeMat = createCardstockMaterial('#f7f3ea', { normalScale: 0.35, grainStrength: 0.04 });

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 18),
    new THREE.ShadowMaterial({ color: 0x5c3924, opacity: 0.22 })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -0.028;
  shadowPlane.receiveShadow = true;
  root.add(shadowPlane);

  const leafThickness = 0.024;
  const floorCtrl = buildFloorMaterial(floorImg, theme, theme.initialGreeting);
  const floorMat = floorCtrl.material;
  const wallMat = buildWallMaterial(wallImg, theme);
  const frontCoverMat = buildFrontCoverMaterial(coverWindowImg, theme);

  // 1. BOTTOM LEAF (Floor) lying flat at y = 0
  const bottomLeaf = new THREE.Mesh(
    new THREE.BoxGeometry(CARD_W, leafThickness, CARD_D),
    [edgeMat, edgeMat, floorMat, outerMat, edgeMat, edgeMat]
  );
  bottomLeaf.position.set(0, -leafThickness / 2, 0);
  bottomLeaf.castShadow = true;
  bottomLeaf.receiveShadow = true;
  bottomLeaf.userData.isCard = true;
  root.add(bottomLeaf);

  // 2. SEAMLESS FLAT FOLD SPINE BRIDGE (connects top & bottom leaves cleanly with zero air gap and no round rod!)
  const spineBridge = new THREE.Mesh(
    new THREE.BoxGeometry(CARD_W, 1, leafThickness),
    [edgeMat, edgeMat, edgeMat, outerMat, edgeMat, outerMat]
  );
  spineBridge.castShadow = true;
  spineBridge.receiveShadow = true;
  root.add(spineBridge);

  // 3. TOP LEAF (Wall + Front Cover) hinged cleanly along the back crease edge (z = -CARD_D / 2)
  const topPivot = new THREE.Group();
  topPivot.position.set(0, 0.068, -CARD_D / 2);
  root.add(topPivot);

  const topLeaf = new THREE.Mesh(
    new THREE.BoxGeometry(CARD_W, CARD_D, leafThickness),
    [edgeMat, edgeMat, edgeMat, edgeMat, wallMat, frontCoverMat]
  );
  topLeaf.position.set(0, CARD_D / 2, -leafThickness / 2);
  topLeaf.castShadow = true;
  topLeaf.receiveShadow = true;
  topLeaf.userData.isCard = true;
  topPivot.add(topLeaf);

  // 3. POP-UP STAGE centered inside the 1310x765 floor visual area (strictly behind the 240px 2-line text band!)
  const stage = new THREE.Group();
  stage.position.set(0, 0.004, -0.30);
  root.add(stage);

  let opening = 0;
  let onFoldCallback = null;

  function setOpening(t) {
    opening = THREE.MathUtils.clamp(t, 0, 1);

    const maxOpenRad = Math.PI * 0.5 + 0.04;
    const alpha = opening * maxOpenRad;
    const coverTilt = Math.PI * 0.5 - alpha;
    topPivot.rotation.x = coverTilt;

    const pivotY = THREE.MathUtils.lerp(0.068, 0.0, Math.min(1, opening * 2.2));
    topPivot.position.y = pivotY;

    // Keep the flat back spine bridge seamlessly connecting bottomLeaf (-leafThickness) to topPivot (+leafThickness)
    const bridgeBottom = -leafThickness;
    const bridgeTop = pivotY + leafThickness * (1 - Math.min(1, opening * 1.4));
    const bridgeH = Math.max(leafThickness, bridgeTop - bridgeBottom);
    spineBridge.scale.y = bridgeH;
    spineBridge.position.set(0, bridgeBottom + bridgeH / 2, -CARD_D / 2 - leafThickness / 2);

    const popTilt = Math.max(0, coverTilt);
    stage.visible = opening > 0.018;
    if (onFoldCallback) onFoldCallback(popTilt, opening);
  }

  setOpening(0);

  function updateGreeting(recipient, message, editing = false) {
    floorCtrl.redraw(undefined, undefined, { recipient, message, editing });
  }

  function updateCover({
    coverFrameImg = null,
    coverArtImg = null,
    coverWindowImg: nextCoverImg = null,
    nextTheme = theme,
    windowBox = null,
    alignX = 0.5,
    alignY = 0.48,
  }) {
    let sourceImg = nextCoverImg;
    if (coverFrameImg && coverArtImg) {
      const { width: W, height: H } = TEMPLATE_SPEC.pagePx;
      const comp = document.createElement('canvas');
      comp.width = W;
      comp.height = H;
      const cctx = comp.getContext('2d');
      cctx.fillStyle = '#fbf8f1';
      cctx.fillRect(0, 0, W, H);
      // Use ONE fixed stationary art box covering the union of all 3 die-cut cover windows
      // so switching cover frames never zooms or shifts the underlying painting!
      const dx = W * 0.21;
      const dy = H * 0.11;
      const dw = W * 0.58;
      const dh = H * 0.79;
      drawImageCover(cctx, coverArtImg, dx, dy, dw, dh, alignX, alignY);
      // Overlay the transparent-window cover frame on top
      drawImageCover(cctx, coverFrameImg, 0, 0, W, H, 0.5, 0.5);
      sourceImg = comp;
    }
    const nextMat = buildFrontCoverMaterial(sourceImg, { ...nextTheme, fullBleedCover: true });
    if (Array.isArray(topLeaf.material)) {
      const old = topLeaf.material[5];
      topLeaf.material[5] = nextMat;
      topLeaf.material.needsUpdate = true;
      if (old && old.dispose) old.dispose();
    }
  }

  function updateInnerPages({ floorImg: nextFloorImg, wallImg: nextWallImg, theme: nextTheme, greeting }) {
    floorCtrl.redraw(nextFloorImg, nextTheme, greeting);
    const nextWallMat = buildWallMaterial(nextWallImg, nextTheme);
    if (Array.isArray(topLeaf.material)) {
      const oldW = topLeaf.material[4];
      topLeaf.material[4] = nextWallMat;
      topLeaf.material.needsUpdate = true;
      if (oldW && oldW.dispose) oldW.dispose();
    }
  }

  return {
    root,
    stage,
    setOnFold(fn) {
      onFoldCallback = fn;
      const alpha = opening * (Math.PI * 0.5 + 0.04);
      fn(Math.max(0, Math.PI * 0.5 - alpha), opening);
    },
    setOpening,
    getOpening: () => opening,
    updateGreeting,
    updateCover,
    updateInnerPages,
  };
}
