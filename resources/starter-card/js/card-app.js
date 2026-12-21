import * as THREE from 'three';
import gsap from 'gsap';
import { CARD_W, CARD_D, createVerticalPopUpCard } from './book.js';
import { createStudioEnvMap } from './paper.js';
import { mountTemplatePopUp } from './scene.js';
import { createEnvelopeSystem } from './envelope.js';
import { mailMotion, showSealed } from './mail-motion.js';
import { CARD_CONFIG } from './card-config.js';

const params = new URLSearchParams(window.location.search);
const startOpen = params.get('open') === '1';

// -----------------------------------------------------------------------------
// PURE NATIVE AUDIO (Silent unlock on envelope tap; plays ONLY on cover lift)
// -----------------------------------------------------------------------------
const isTouchOrMobile = /iPhone|iPad|iPod|Android|MicroMessenger/i.test(navigator.userAgent);
const bgAudio = new Audio();
bgAudio.loop = true;
bgAudio.preload = 'auto';
bgAudio.playsInline = true;
bgAudio.setAttribute('playsinline', '');
bgAudio.setAttribute('webkit-playsinline', '');
bgAudio.volume = 0.28;
if (CARD_CONFIG.music?.src) bgAudio.src = CARD_CONFIG.music.src;

let isPlayingMusic = false;
let audioFadeTween = null;

const audioBtn = document.getElementById('audioFloatBtn');
const audioIcon = document.getElementById('audioFloatIcon');
const audioLabel = document.getElementById('audioFloatLabel');

function updateAudioUI() {
  if (!CARD_CONFIG.music?.src) {
    audioBtn.classList.add('hidden');
    return;
  }
  audioIcon.textContent = isPlayingMusic ? '♫' : '♪';
  audioLabel.textContent = isPlayingMusic
    ? `${CARD_CONFIG.music.name || '配乐'} · 暂停`
    : '播放配乐';
}

function unlockAudioSilently() {
  if (!CARD_CONFIG.music?.src || isPlayingMusic) return;
  bgAudio.muted = true;
  const p = bgAudio.play();
  if (p && p.then) {
    p.then(() => {
      if (!isPlayingMusic) {
        bgAudio.pause();
        bgAudio.currentTime = 0;
      }
      bgAudio.muted = false;
    }).catch(() => { bgAudio.muted = false; });
  } else {
    bgAudio.muted = false;
  }
}

function startMusic(fromStart = true) {
  if (!CARD_CONFIG.music?.src) return;
  audioFadeTween?.kill();
  bgAudio.muted = false;
  if (fromStart) bgAudio.currentTime = 0;
  bgAudio.volume = isTouchOrMobile ? 0.28 : 0.02;
  isPlayingMusic = true;
  const p = bgAudio.play();
  if (p && p.then) {
    p.then(() => {
      isPlayingMusic = true;
      if (isTouchOrMobile) bgAudio.volume = 0.28;
      else audioFadeTween = gsap.to(bgAudio, { volume: 0.28, duration: 2.4, ease: 'sine.inOut' });
      updateAudioUI();
    }).catch(() => {
      isPlayingMusic = false;
      updateAudioUI();
    });
  } else {
    updateAudioUI();
  }
}

function pauseMusic() {
  audioFadeTween?.kill();
  isPlayingMusic = false;
  updateAudioUI();
  if (!bgAudio.paused) bgAudio.pause();
}

audioBtn.addEventListener('click', () => {
  if (isPlayingMusic) pauseMusic();
  else startMusic(false);
});

// -----------------------------------------------------------------------------
// THREE.JS STAGE & LIGHTING
// -----------------------------------------------------------------------------
const canvas = document.getElementById('world');
const isMobileViewport = window.innerWidth <= 860;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobileViewport ? 1.75 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
scene.environment = createStudioEnvMap(renderer);

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 100);
const hemiLight = new THREE.HemisphereLight(0xfffcf5, 0xe8d9c4, 0.72);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfffbf0, 1.38);
sunLight.position.set(5.2, 10.5, 7.6);
sunLight.castShadow = true;
const shadowRes = isMobileViewport ? 1024 : 2048;
sunLight.shadow.mapSize.set(shadowRes, shadowRes);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 26;
sunLight.shadow.camera.left = -7.5;
sunLight.shadow.camera.right = 7.5;
sunLight.shadow.camera.top = 7.5;
sunLight.shadow.camera.bottom = -7.5;
sunLight.shadow.bias = -0.0006;
sunLight.shadow.normalBias = 0.025;
scene.add(sunLight);

const fillLight = new THREE.DirectionalLight(0xfef9f0, 0.32);
fillLight.position.set(-6.0, 5.2, 4.0);
scene.add(fillLight);

const roomLampLight = new THREE.PointLight(0xffefd0, 0.0, 20.0, 1.15);
roomLampLight.position.set(0.0, 2.85, 3.2);
scene.add(roomLampLight);

// -----------------------------------------------------------------------------
// CAMERA FRAMING & ORBIT STATE
// -----------------------------------------------------------------------------
const orbit = {
  theta: 0, phi: 0.9, radius: 10.2, lookY: 1.05,
  targetTheta: 0, targetPhi: 0.9, targetRadius: 10.2, targetLookY: 1.05,
};

function computeCameraTarget(open) {
  const w = window.innerWidth, h = window.innerHeight;
  const mobile = w <= 860;
  const theta = open ? -0.22 : 0;
  const phi = open ? 1.04 : 0.35;
  const lookY = open ? 1.75 : 0.05;
  const hw = CARD_W / 2, hd = CARD_D / 2;
  const corners = [];
  const rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(phi - Math.PI / 2, theta, 0, 'YXZ')).invert();
  for (const x of [-hw, hw]) {
    corners.push(new THREE.Vector3(x, -0.024, hd), new THREE.Vector3(x, -0.024, -hd));
    if (open) corners.push(new THREE.Vector3(x, CARD_D, -hd - 0.04 * CARD_D));
  }
  for (const pt of corners) { pt.y -= lookY; pt.applyQuaternion(rot); }
  const focal = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  const padX = mobile ? 20 : 48;
  const padY = mobile ? 40 : 48;
  const maxW = Math.max(1, w - 2 * padX);
  const maxH = Math.max(1, h - 2 * padY);
  const fits = (d) => {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const pt of corners) {
      const z = d - pt.z;
      if (z <= 0.1) return false;
      const sx = (pt.x / z) * focal, sy = (pt.y / z) * focal;
      minX = Math.min(minX, sx); maxX = Math.max(maxX, sx);
      minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
    }
    return (maxX - minX) <= maxW && (maxY - minY) <= maxH;
  };
  let lo = 4, hi = 28;
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) hi = mid; else lo = mid;
  }
  return { theta, phi, radius: hi * (open ? 1.06 : 1.12), lookY };
}

function focusCamera(open, instant = false) {
  const f = computeCameraTarget(open);
  orbit.targetTheta = f.theta;
  orbit.targetPhi = f.phi;
  orbit.targetRadius = f.radius;
  orbit.targetLookY = f.lookY;
  if (instant) {
    orbit.theta = f.theta;
    orbit.phi = f.phi;
    orbit.radius = f.radius;
    orbit.lookY = f.lookY;
  }
}

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

// -----------------------------------------------------------------------------
// UNBOXING STATE & INTERACTIONS
// -----------------------------------------------------------------------------
const headingEl = document.getElementById('cardHeading');
const headingTextEl = document.getElementById('cardHeadingText');
const btnUnseal = document.getElementById('btnUnseal');
const coverHintEl = document.getElementById('coverHint');

let card, cardWrap, envelope, sealTl;
let isSealed = !startOpen;
let isBusy = false;
let awaitingCover = false;
let currentOpening = startOpen ? 1 : 0;
let targetOpening = startOpen ? 1 : 0;
let coverBreathTime = 0;
let coverLiftFloor = 0;
const coverDrag = { active: false, startY: 0, progress: 0, springTween: null };
const lighting = { glow: startOpen ? 1 : 0, lamp: startOpen ? 1 : 0 };

function updateLighting() {
  hemiLight.intensity = 0.50 + 0.28 * lighting.glow;
  sunLight.intensity = 0.92 + 0.44 * lighting.glow;
  fillLight.intensity = 0.18 + 0.18 * lighting.glow;
  roomLampLight.intensity = 3.8 * lighting.glow * lighting.lamp;
}

function openCover(fromProgress = 0) {
  if (!awaitingCover) return;
  awaitingCover = false;
  coverDrag.active = false;
  coverDrag.springTween?.kill();
  coverLiftFloor = THREE.MathUtils.clamp(fromProgress, 0, 0.85);
  coverDrag.progress = 0;
  coverHintEl.classList.add('hidden');
  audioBtn.classList.remove('hidden');
  sealTl.resume();
  startMusic(true);
}

function runUnseal() {
  if (isBusy || !isSealed) return;
  isBusy = true;
  headingEl.classList.add('hidden');
  btnUnseal.classList.add('hidden');
  unlockAudioSilently();
  coverLiftFloor = 0;
  sealTl?.kill();
  const closedCam = computeCameraTarget(false);
  const openCam = computeCameraTarget(true);
  const upright = { targetTheta: 0, targetPhi: 1.08, targetRadius: closedCam.radius * 1.08, targetLookY: 0.45 };
  const desk = { targetTheta: 0, targetPhi: 0.36, targetRadius: closedCam.radius, targetLookY: 0.05 };
  const finished = { targetTheta: 0, targetPhi: 0.42, targetRadius: closedCam.radius * 0.96, targetLookY: 0.08 };
  const rest = { targetTheta: openCam.theta, targetPhi: openCam.phi, targetRadius: openCam.radius, targetLookY: openCam.lookY };
  sealTl = mailMotion({
    env: envelope,
    card: cardWrap,
    packing: false,
    opening: 0,
    fold: (o) => {
      currentOpening = Math.max(coverLiftFloor, o);
      targetOpening = currentOpening;
      card.setOpening(currentOpening);
    },
    camera: orbit,
    upright,
    desk,
    finished,
    rest,
    lighting,
    onCover: () => {
      awaitingCover = true;
      coverBreathTime = 0;
      coverHintEl.classList.remove('hidden');
    },
    onComplete: () => {
      isSealed = false;
      isBusy = false;
      currentOpening = 1;
      targetOpening = 1;
      card.setOpening(1);
      focusCamera(true);
    },
  });
}

btnUnseal.addEventListener('click', () => {
  if (awaitingCover) openCover();
  else runUnseal();
});

// Pointer orbit + upward cover lift
const activePointers = new Map();
let dragging = false, pointerMoved = false, lastX = 0, lastY = 0, lastPinchDist = 0;

canvas.addEventListener('pointerdown', (e) => {
  if (isBusy && !awaitingCover) return;
  canvas.setPointerCapture(e.pointerId);
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (activePointers.size === 1) {
    dragging = true; pointerMoved = false; lastX = e.clientX; lastY = e.clientY;
    if (awaitingCover) {
      unlockAudioSilently();
      coverDrag.springTween?.kill();
      coverDrag.active = true;
      coverDrag.startY = e.clientY;
      coverDrag.progress = currentOpening;
      coverHintEl.classList.add('hidden');
    }
  } else if (activePointers.size === 2) {
    dragging = false; coverDrag.active = false; pointerMoved = true;
    const pts = [...activePointers.values()];
    lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (activePointers.size === 2) {
    const pts = [...activePointers.values()];
    const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    if (lastPinchDist > 0) orbit.targetRadius = THREE.MathUtils.clamp(orbit.targetRadius - (dist - lastPinchDist) * 0.025, 5.5, 28);
    lastPinchDist = dist;
    return;
  }
  if (!dragging) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  if (Math.abs(dx) + Math.abs(dy) > 4) pointerMoved = true;
  lastX = e.clientX; lastY = e.clientY;
  if (awaitingCover && coverDrag.active) {
    const pullUp = Math.max(0, coverDrag.startY - e.clientY);
    const travel = Math.min(260, Math.max(150, window.innerHeight * 0.34));
    coverDrag.progress = THREE.MathUtils.clamp(pullUp / travel, 0, 0.82);
    currentOpening = coverDrag.progress;
    card.setOpening(currentOpening);
    return;
  }
  if (!isSealed) {
    orbit.targetTheta = THREE.MathUtils.clamp(orbit.targetTheta - dx * 0.006, -1.25, 1.25);
    orbit.targetPhi = THREE.MathUtils.clamp(orbit.targetPhi - dy * 0.005, 0.34, 1.28);
  }
});

canvas.addEventListener('pointerup', (e) => {
  activePointers.delete(e.pointerId);
  if (activePointers.size < 2) lastPinchDist = 0;
  if (activePointers.size === 0) {
    const wasClick = dragging && !pointerMoved;
    dragging = false;
    if (awaitingCover && coverDrag.active) {
      coverDrag.active = false;
      if (coverDrag.progress >= 0.22 || wasClick) openCover(coverDrag.progress);
      else {
        coverHintEl.classList.remove('hidden');
        const proxy = { v: currentOpening };
        coverDrag.springTween = gsap.to(proxy, { v: 0, duration: 0.4, ease: 'power2.out', onUpdate: () => { currentOpening = proxy.v; card.setOpening(currentOpening); } });
      }
      return;
    }
    if (wasClick && isSealed && !isBusy) runUnseal();
  }
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  orbit.targetRadius = THREE.MathUtils.clamp(orbit.targetRadius + e.deltaY * 0.008, 5.5, 28);
}, { passive: false });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  focusCamera(!isSealed);
});

// -----------------------------------------------------------------------------
// BOOTSTRAP
// -----------------------------------------------------------------------------
async function init() {
  document.title = CARD_CONFIG.title || '3D 立体贺卡';
  headingTextEl.textContent = CARD_CONFIG.heading || '爱你的人寄来一张圣诞贺卡';
  updateAudioUI();

  if (document.fonts) {
    try {
      await Promise.all([
        document.fonts.load('400 48px "Mountains of Christmas"'),
        document.fonts.load('700 66px "Mountains of Christmas"'),
        document.fonts.load('400 48px "ZCOOL XiaoWei"'),
        document.fonts.ready,
      ]);
    } catch {}
  }

  const tpl = CARD_CONFIG.scene;
  const [floorImg, wallImg, frameImg, artImg] = await Promise.all([
    loadImage(tpl.assets.floor),
    loadImage(tpl.assets.wall),
    loadImage(CARD_CONFIG.cover.frameSrc),
    loadImage(tpl.assets.cover),
  ]);

  card = createVerticalPopUpCard({
    floorImg,
    wallImg,
    coverWindowImg: null,
    theme: { ...tpl, initialGreeting: CARD_CONFIG.greeting },
  });
  card.updateCover({
    coverFrameImg: frameImg,
    coverArtImg: artImg,
    nextTheme: tpl,
    windowBox: CARD_CONFIG.cover.windowBox,
    alignY: CARD_CONFIG.cover.focalY ?? 0.5,
  });

  cardWrap = new THREE.Group();
  cardWrap.add(card.root);
  scene.add(cardWrap);

  envelope = createEnvelopeSystem();
  envelope.root.visible = false;
  scene.add(envelope.root);

  const setFold = await mountTemplatePopUp(card.stage, tpl);
  card.setOnFold(setFold);

  if (startOpen) {
    card.setOpening(1);
    audioBtn.classList.remove('hidden');
    focusCamera(true, true);
  } else {
    card.setOpening(0);
    showSealed(envelope, cardWrap);
    focusCamera(false, true);
    headingEl.classList.remove('hidden');
    btnUnseal.classList.remove('hidden');
  }

  let prevTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - prevTime) / 1000);
    prevTime = now;
    if (awaitingCover && !coverDrag.active) {
      coverBreathTime += dt;
      const breath = 0.03 + 0.065 * (0.5 - 0.5 * Math.cos(coverBreathTime * 2.1));
      currentOpening = breath;
      card.setOpening(currentOpening);
    }
    orbit.theta += (orbit.targetTheta - orbit.theta) * 0.1;
    orbit.phi += (orbit.targetPhi - orbit.phi) * 0.1;
    orbit.radius += (orbit.targetRadius - orbit.radius) * 0.1;
    orbit.lookY += (orbit.targetLookY - orbit.lookY) * 0.1;

    const sinP = Math.sin(orbit.phi);
    camera.position.set(
      orbit.radius * sinP * Math.sin(orbit.theta),
      orbit.lookY + orbit.radius * Math.cos(orbit.phi),
      orbit.radius * sinP * Math.cos(orbit.theta)
    );
    camera.lookAt(0, orbit.lookY, 0);
    updateLighting();
    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
}

init();
