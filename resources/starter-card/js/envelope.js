import * as THREE from 'three';
import { createCardstockMaterial, getPaperNormalTexture, paintCottonPaperBase } from './paper.js';

export const ENV_W = 5.96;
export const ENV_D = 4.48;

/**
 * Fine crosshatch woven burgundy linen texture matching Reference Image 2!
 */
function createBurgundyLinenTexture(baseHex = '#8d191a', darkHex = '#6c1012', lightHex = '#a82928') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Fine woven linen crosshatch warp & weft
  ctx.strokeStyle = darkHex;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1;
  for (let i = 0; i < 256; i += 3) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
  }
  ctx.strokeStyle = lightHex;
  ctx.globalAlpha = 0.16;
  for (let j = 0; j < 256; j += 3) {
    ctx.beginPath();
    ctx.moveTo(0, j);
    ctx.lineTo(256, j);
    ctx.stroke();
  }

  // Subtle fabric slub variation
  ctx.globalAlpha = 0.10;
  for (let k = 0; k < 180; k++) {
    const x = (k * 67) % 256;
    const y = (k * 131) % 256;
    ctx.fillStyle = k % 2 === 0 ? '#50090b' : '#c0443e';
    ctx.fillRect(x, y, 10, 1.5);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.68, 0.68);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Clean off-white textured cold-press cotton inner liner matching Reference Image 2!
 */
function createWhiteCottonLinerTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  paintCottonPaperBase(ctx, 512, 512, '#fdfbf5');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Trace the outer edge of the supplied wax photograph along radial spokes.
// The inner disk stays circular while only the rolled lip follows the uneven pour.
function createRoseWax() {
  const wax = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    color: '#671611', roughness: .39, metalness: .04,
  });
  const blank = new THREE.Mesh(new THREE.SphereGeometry(.6, 64, 24), material);
  blank.scale.y = .2;
  blank.position.y = .035;
  blank.castShadow = true;
  wax.add(blank);

  const sealEmblem = new THREE.Group();
  wax.add(sealEmblem);
  const texture = new THREE.TextureLoader().load('./assets/rose-wax.jpg', image => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image.image, 0, 0);
    const pixels = ctx.getImageData(0, 0, 1024, 1024).data;
    const vertices = [], uv = [], indices = [];
    const count = 160;
    const radii = Array.from({length: count}, (_, i) => {
      const a = i * 2 * Math.PI / count;
      for (let r = 450; r > 335; r--) {
        const x = Math.round(512 + r * Math.cos(a));
        const y = Math.round(490 - r * Math.sin(a));
        if (pixels[4 * (y * 1024 + x) + 1] < 70) return r - 5;
      }
      return 390;
    });
    for (let i = 0; i < count; i++) {
      const a = i * 2 * Math.PI / count;
      const c = Math.cos(a), s = Math.sin(a);
      const edge = (radii[(i+count-1)%count] + 2*radii[i] + radii[(i+1)%count]) / 4;
      const profile = [[0,.071],[275,.071],[287,.078],[303,.068],[313,.072],
        [325,.103],[(edge+325)/2,.127],[edge-12,.101],[edge,.056],[edge-4,0]];
      profile.forEach(([r,h], j) => {
        vertices.push(c*r*.00152, h, -s*r*.00152);
        uv.push((512+c*r)/1024, 1-(490-s*r)/1024);
        if (!j) return;
        const k = i*profile.length+j, n = ((i+1)%count)*profile.length+j;
        indices.push(k-1,k,n, k-1,n,n-1);
      });
    }
    // Close the underside with matte wax, using the same irregular outline.
    const underside = [];
    for (let i = 0; i < count; i++) {
      const stride = vertices.length / count;
      const base = (i + 1) * stride - 3;
      const next = ((i + 1) % count + 1) * stride - 3;
      underside.push(0,0,0, ...vertices.slice(next,next+3), ...vertices.slice(base,base+3));
    }
    const baseGeo = new THREE.BufferGeometry();
    baseGeo.setAttribute('position', new THREE.Float32BufferAttribute(underside, 3));
    baseGeo.computeVertexNormals();
    sealEmblem.add(new THREE.Mesh(baseGeo, material));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const face = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      map: texture, bumpMap: texture, bumpScale: .018, roughness: .48,
      emissiveMap: texture, emissive: 0xffffff, emissiveIntensity: .35,
    }));
    face.castShadow = true;
    face.userData.isWaxSeal = true;
    sealEmblem.add(face);
    blank.visible = !sealEmblem.visible;
  });
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { wax, blank, sealEmblem };
}

function createBrassStampTool() {
  const stamp = new THREE.Group();
  function turn(points, material) {
    const profile = new THREE.SplineCurve(points.map(([r,y]) => new THREE.Vector2(r,y)));
    const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile.getPoints(112), 72), material);
    mesh.castShadow = true;
    stamp.add(mesh);
  }
  turn([[.155,.50],[.176,.56],[.20,.66],[.255,.77],[.26,.82],
    [.211,.92],[.174,1.07],[.193,1.35],[.248,1.64],[.344,1.97],
    [.378,2.17],[.35,2.32],[.263,2.44],[.14,2.51],[0,2.535]],
    new THREE.MeshPhysicalMaterial({color:'#640d20', roughness:.36, clearcoat:.32, clearcoatRoughness:.3}));
  turn([[0,0],[.34,0],[.422,.002],[.44,.016],[.44,.15],[.432,.171],
    [.402,.178],[.218,.184],[.167,.214],[.146,.28],[.148,.37],
    [.175,.416],[.201,.442],[.204,.481],[.179,.51],[.149,.529],[0,.529]],
    new THREE.MeshStandardMaterial({color:'#e6a643', roughness:.25, metalness:.78, envMapIntensity:1.35}));
  return stamp;
}

export function createEnvelopeSystem() {
  const root = new THREE.Group();
  root.visible = false;

  const linenTex = createBurgundyLinenTexture('#8e1a1b', '#681011', '#aa2c2b');
  const linenLightTex = createBurgundyLinenTexture('#9a1e1f', '#721213', '#b83230');

  const envOuterMat = new THREE.MeshStandardMaterial({
    map: linenTex, emissiveMap: linenTex, emissive: 0xffffff, emissiveIntensity: .26,
    roughness: 0.90,
    metalness: 0.0,
    normalMap: getPaperNormalTexture(),
    normalScale: new THREE.Vector2(0.38, 0.38),
    envMapIntensity: 0.22,
  });

  const envPocketMat = new THREE.MeshStandardMaterial({
    map: linenLightTex, emissiveMap: linenLightTex, emissive: 0xffffff, emissiveIntensity: .30,
    roughness: 0.88,
    metalness: 0.0,
    normalMap: getPaperNormalTexture(),
    normalScale: new THREE.Vector2(0.38, 0.38),
    envMapIntensity: 0.24,
  });

  const envLinerMat = createCardstockMaterial('#ffffff', {
    map: createWhiteCottonLinerTexture(),
    roughness: 0.94,
    normalScale: 0.26,
    grainStrength: 0.035,
  });

  // Keep the cotton white in the shadow of the lid, with a little diffuse
  // response left for folds and contact shadows.
  envLinerMat.emissiveMap = envLinerMat.map;
  envLinerMat.emissive.setHex(0xffffff);
  envLinerMat.emissiveIntensity = .9;
  envLinerMat.color.setScalar(.19);

  const envGroup = new THREE.Group();
  root.add(envGroup);

  const hw = ENV_W / 2;
  const hd = ENV_D / 2;

  // 1. Envelope Back Sheet (top face sits cleanly at y = 0.0)
  const backSheet = new THREE.Mesh(new THREE.BoxGeometry(ENV_W, 0.024, ENV_D), envOuterMat);
  backSheet.position.y = -0.012;
  backSheet.receiveShadow = true;
  backSheet.castShadow = true;
  envGroup.add(backSheet);

  // Clean white cotton inner liner inside the envelope cavity (y = +0.002)
  const innerLiner = new THREE.Mesh(new THREE.PlaneGeometry(ENV_W - 0.48, ENV_D - 0.16), envLinerMat);
  innerLiner.rotation.x = -Math.PI / 2;
  innerLiner.position.y = 0.002;
  innerLiner.receiveShadow = true;
  envGroup.add(innerLiner);

  // 2. Classic Western V-Pocket Front Flaps
  //    Generous cavity height pocketY = 0.165 leaves clean clearance above closed card (top at y = 0.124)!
  const pocketY = 0.165;

  // Left & Right side triangle flaps meeting at the center seal
  const sideShape = new THREE.Shape();
  sideShape.moveTo(0, -hd);
  sideShape.lineTo(hw * 1.015, 0);
  sideShape.lineTo(0, hd);
  sideShape.closePath();

  const leftFoldGeo = new THREE.ExtrudeGeometry(sideShape, { depth: 0.012, bevelEnabled: false });
  leftFoldGeo.rotateX(Math.PI / 2);
  const leftFold = new THREE.Mesh(leftFoldGeo, envOuterMat);
  leftFold.position.set(-hw, pocketY, 0);
  leftFold.castShadow = true;
  leftFold.receiveShadow = true;
  envGroup.add(leftFold);

  const rightFold = leftFold.clone();
  rightFold.scale.x = -1;
  rightFold.position.set(hw, pocketY, 0);
  envGroup.add(rightFold);

  // Rounded-apex bottom triangular pocket flap (sits cleanly above side flaps)
  const botShape = new THREE.Shape();
  botShape.moveTo(-hw, hd);
  botShape.lineTo(hw, hd);
  botShape.lineTo(0.28, -0.06);
  botShape.quadraticCurveTo(0, -0.22, -0.28, -0.06);
  botShape.closePath();

  const botGeo = new THREE.ExtrudeGeometry(botShape, { depth: 0.016, bevelEnabled: false });
  botGeo.rotateX(Math.PI / 2);
  const botFlap = new THREE.Mesh(botGeo, envPocketMat);
  botFlap.position.set(0, pocketY + 0.015, 0);
  botFlap.castShadow = true;
  botFlap.receiveShadow = true;
  envGroup.add(botFlap);

  // Slim vertical side walls closing left/right/bottom seams cleanly from backSheet to pocketY
  const wallH = pocketY + 0.028;
  const sideWallGeo = new THREE.BoxGeometry(0.02, wallH, ENV_D);
  const leftWall = new THREE.Mesh(sideWallGeo, envOuterMat);
  leftWall.position.set(-hw + 0.01, wallH / 2 - 0.024, 0);
  const rightWall = leftWall.clone();
  rightWall.position.x = hw - 0.01;
  const bottomWall = new THREE.Mesh(new THREE.BoxGeometry(ENV_W, wallH, 0.02), envOuterMat);
  bottomWall.position.set(0, wallH / 2 - 0.024, hd - 0.01);
  envGroup.add(leftWall, rightWall, bottomWall);

  // The fold at the mouth spans the thickness of the filled envelope.
  // Collapse it flat when open so the card can pass over the hinge.
  const hinge = new THREE.Mesh(new THREE.BoxGeometry(ENV_W, 1, .018), envOuterMat);
  hinge.position.z = -hd + .009;
  envGroup.add(hinge);

  const flapPivot = new THREE.Group();
  flapPivot.position.set(0, 0.002, -hd);
  envGroup.add(flapPivot);

  const flapLen = ENV_D * 0.56;
  const flapShape = new THREE.Shape();
  flapShape.moveTo(-hw, 0);
  flapShape.lineTo(hw, 0);
  flapShape.lineTo(0.32, flapLen - 0.14);
  flapShape.quadraticCurveTo(0, flapLen + 0.06, -0.32, flapLen - 0.14);
  flapShape.closePath();

  const flapGeo = new THREE.ExtrudeGeometry(flapShape, { depth: 0.014, bevelEnabled: false });
  flapGeo.rotateX(Math.PI / 2);
  const topFlap = new THREE.Mesh(flapGeo, envPocketMat);
  topFlap.castShadow = true;
  topFlap.receiveShadow = true;
  flapPivot.add(topFlap);

  // Crisp white cotton liner inset on the underside of the top flap (reveals the burgundy border rim!)
  const flapLinerGeo = new THREE.ShapeGeometry(flapShape);
  // ShapeGeometry supplies world coordinates, but the cotton texture expects [0,1].
  const uv = flapLinerGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, .5 + uv.getX(i) / ENV_W, uv.getY(i) / flapLen);
  }
  flapLinerGeo.rotateX(Math.PI / 2);
  const flapLiner = new THREE.Mesh(flapLinerGeo, envLinerMat);
  flapLiner.scale.set(0.92, 1, 0.88);
  flapLiner.position.set(0, -0.016, 0.04);
  flapPivot.add(flapLiner);

  // 4. Rose wax seal sitting cleanly ON TOP of the closed top flap
  const sealPosZ = -hd + flapLen - 0.14;
  const closedFlapY = pocketY + 0.034;
  const hingeY = pocketY + .014;
  const slope = Math.atan((closedFlapY - hingeY) / (hd + sealPosZ));
  function setFlap(progress) {
    const height = THREE.MathUtils.lerp(.002, hingeY, progress);
    flapPivot.position.y = height;
    flapPivot.rotation.x = THREE.MathUtils.lerp(-Math.PI, -slope, progress);
    hinge.scale.y = height;
    hinge.position.y = height / 2;
  }
  setFlap(0);
  const sealGroup = new THREE.Group();
  // The wax stays bonded to the flap. Rotate about the glued upper edge
  // while the exposed lower edge peels off the pocket.
  const waxPivot = new THREE.Group();
  const bondOffset = .44;
  waxPivot.position.set(0, .002, hd + sealPosZ - bondOffset);
  flapPivot.add(waxPivot);
  sealGroup.position.z = bondOffset;
  sealGroup.visible = false;
  waxPivot.add(sealGroup);

  const { wax, blank, sealEmblem } = createRoseWax();
  sealGroup.add(wax);
  const stampTool = createBrassStampTool();
  stampTool.position.set(0, 4.5, sealPosZ);
  stampTool.visible = false;
  envGroup.add(stampTool);

  return {
    root,
    envGroup,
    setFlap, waxPivot,
    sealGroup,
    sealEmblem, blank,
    stampTool,
    sealPosZ,
    pocketY,
    closedFlapY,
  };
}
