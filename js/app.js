/**
 * WebAR New Year 2027 (2570) — Lotus's Gift Card 500 THB Controller
 * Handles:
 *  - Strict In-App Browser detection (LINE, Facebook, Instagram, Messenger, TikTok)
 *  - Pre-flight assets/targets.mind validation + soft Fallback 3D switch
 *  - MindAR 1.2.5 + A-Frame 1.5.0 with Anti-Flip Camera-Aligned Upright Anchor
 *  - Option B ('brief-anchor'): Large upright box on A6 card briefly, then smooth
 *    one-way detach into Free Full-Screen Floating AR over live camera (never shrinks back!)
 *  - Option A ('instant-popout'): Immediate pop-out from A6 card to full-screen AR
 *  - Multi-touch controls: 1-finger 360° rotate, 2-finger pinch-zoom + twist + pan,
 *    double-tap zoom, plus toolbar buttons (-/+, flip, 90° fullscreen, reset)
 *  - Uninterrupted Web Audio BGM even after moving away from the printed A6 card
 *  - Instant ?demo=true test mode (zero camera needed)
 */
(function () {
  'use strict';

  const AUTO_OPEN_MS = 2200;
  const PARTICLE_COUNT = 24;
  const FLOAT_DIST = 2.6;
  const MIN_ZOOM = 0.55;
  const MAX_ZOOM_PORTRAIT = 2.5;
  const MAX_ZOOM_LANDSCAPE = 1.75;

  // Query parameters
  const params = new URLSearchParams(window.location.search);
  const isDemoQuery = params.get('demo') === 'true' || params.get('demo') === '1';
  const forceInAppPreview = params.get('previewInApp'); // optional test helper: 'line' | 'fb'
  const arModeQuery = params.get('arMode'); // optional override: 'brief' | 'instant'

  function getARPopoutMode() {
    if (arModeQuery === 'instant' || arModeQuery === '1' || arModeQuery === 'a') {
      return 'instant-popout';
    }
    if (arModeQuery === 'brief' || arModeQuery === '2' || arModeQuery === 'b') {
      return 'brief-anchor';
    }
    const cfg = window.GIFT_CONFIG || {};
    return cfg.arPopoutMode === 'instant-popout' ? 'instant-popout' : 'brief-anchor';
  }

  // State machine
  const state = {
    mode: 'idle',          // 'idle' | 'ar' | 'studio'
    phase: 0,              // 0: idle/scanning, 1: box wobble, 2: burst, 3: card reveal, 4: controls shown
    targetVisible: false,
    stageAttach: 'studio', // 'ar' | 'camera-float' | 'studio'
    freeMode: false,       // One-way detach lock: once true, targetFound never shrinks it back onto tiny A6 card
    texturesReady: false,
    arStarted: false,
    phase1Elapsed: 0,
    phase1StartTime: 0,
    lastWobbleTickStep: -1,
    burstElapsed: 0,
    cardElapsed: 0,

    // Interactive 3D Card transform (1-finger rotate, 2-finger pinch-zoom/twist/pan, buttons)
    dragging: false,
    pinching: false,
    userInteracted: false,
    cardRotY: 0,
    cardRotX: 0,
    cardRollZ: 0,
    targetRollZ: 0,
    cardVelY: 0,
    cardVelX: 0,
    flipAnimTargetY: null,

    // Smooth zoom & pan
    currentZoom: 1.0,
    targetZoom: 1.0,
    panX: 0,
    panY: 0,
    targetPanX: 0,
    targetPanY: 0,
    isRotated90: false,

    // Double-tap tracking
    lastTapTime: 0,
    lastTapX: 0,
    lastTapY: 0,

    timers: []
  };

  // Core instances
  const audio = new window.GiftAudioEngine();
  let textures = null;
  let particles = [];
  let toastTimer = null;

  // DOM References
  const dom = {
    inappScreen: document.getElementById('inapp-screen'),
    inappDesc: document.getElementById('inapp-desc'),
    inappSteps: document.getElementById('inapp-steps'),
    inappUrlPreview: document.getElementById('inapp-url-preview'),
    copyLinkBtn: document.getElementById('copy-link-btn'),

    studioBackdrop: document.getElementById('studio-backdrop'),
    landingScreen: document.getElementById('landing-screen'),
    demoModeChip: document.getElementById('demo-mode-chip'),
    startBtn: document.getElementById('start-btn'),

    scanningHud: document.getElementById('scanning-hud'),
    fallbackBtn: document.getElementById('fallback-btn'),

    touchStage: document.getElementById('touch-stage'),
    phase1Hud: document.getElementById('phase1-hud'),
    tapOpenBtn: document.getElementById('tap-open-btn'),
    autoOpenFill: document.getElementById('auto-open-fill'),

    revealHud: document.getElementById('reveal-hud'),
    prizeBanner: document.getElementById('prize-banner'),
    swipePill: document.getElementById('swipe-pill'),
    lockPill: document.getElementById('lock-pill'),
    viewControls: document.getElementById('view-controls'),
    zoomOutBtn: document.getElementById('zoom-out-btn'),
    zoomInBtn: document.getElementById('zoom-in-btn'),
    flipBtn: document.getElementById('flip-btn'),
    rotate90Btn: document.getElementById('rotate90-btn'),
    resetViewBtn: document.getElementById('reset-view-btn'),
    actionBar: document.getElementById('action-bar'),
    replayBtn: document.getElementById('replay-btn'),
    muteBtn: document.getElementById('mute-btn'),

    toastBanner: document.getElementById('toast-banner'),

    // A-Frame Entities
    scene: document.getElementById('ar-scene'),
    camera: document.getElementById('ar-camera'),
    arTarget: document.getElementById('ar-target'),
    giftStage: document.getElementById('gift-stage'),
    auraGroup: document.getElementById('aura-group'),
    auraFloor: document.getElementById('aura-floor'),
    auraBack: document.getElementById('aura-back'),
    auraRing: document.getElementById('aura-ring'),
    giftBoxRoot: document.getElementById('gift-box-root'),
    boxBase: document.getElementById('box-base'),
    boxLid: document.getElementById('box-lid'),
    burstParticles: document.getElementById('burst-particles'),
    giftCardRig: document.getElementById('gift-card-rig'),
    cardFront: document.getElementById('card-front'),
    cardBack: document.getElementById('card-back'),
    thaiPlaque: document.getElementById('thai-plaque'),
    keyLight: document.getElementById('key-light')
  };

  /* ========================================================================
     Utilities & Toast
     ======================================================================== */
  function showToast(message, durationMs = 3400) {
    dom.toastBanner.textContent = message;
    dom.toastBanner.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toastBanner.classList.remove('show');
    }, durationMs);
  }

  function scheduleTimer(fn, ms) {
    const id = setTimeout(fn, ms);
    state.timers.push(id);
    return id;
  }

  function clearScheduledTimers() {
    state.timers.forEach((id) => clearTimeout(id));
    state.timers = [];
  }

  function easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  /* ========================================================================
     1. Strict In-App Browser Detection (LINE / Facebook / IG / Messenger)
     ======================================================================== */
  function detectInAppBrowser() {
    const ua = navigator.userAgent || navigator.vendor || '';
    const isIOS = /iPhone|iPad|iPod/i.test(ua);

    if (forceInAppPreview) {
      return {
        detected: true,
        app: forceInAppPreview === 'fb' ? 'Facebook' : 'LINE',
        isIOS
      };
    }

    if (/\bLine\//i.test(ua)) {
      return { detected: true, app: 'LINE', isIOS };
    }
    if (/FBAN|FBAV|FB_IAB|Messenger/i.test(ua)) {
      return { detected: true, app: 'Facebook', isIOS };
    }
    if (/Instagram/i.test(ua)) {
      return { detected: true, app: 'Instagram', isIOS };
    }
    if (/BytedanceWebview|Musical_ly|TikTok/i.test(ua)) {
      return { detected: true, app: 'TikTok', isIOS };
    }

    return { detected: false, app: null, isIOS };
  }

  function setupInAppBlockingScreen(info) {
    const targetBrowser = info.isIOS ? 'Safari' : 'Chrome';
    const menuHint = info.app === 'LINE'
      ? (info.isIOS ? 'ปุ่ม <strong>แชร์ / •••</strong> มุมขวาล่างหรือมุมขวาบน' : 'ปุ่ม <strong>⋮</strong> มุมขวาบน')
      : 'ปุ่ม <strong>•••</strong> หรือ <strong>⋮</strong> มุมขวาบน';

    dom.inappDesc.textContent =
      `ตรวจพบการเปิดผ่านแอป ${info.app} ซึ่งไม่สามารถเปิดกล้องได้เต็มรูปแบบ กรุณาเปิดลิงก์นี้ใน ${targetBrowser} เพื่อเปิดรับของขวัญครับ`;

    dom.inappSteps.innerHTML = `
      <div class="inapp-step-row">
        <span class="step-num">1</span>
        <div>แตะที่ ${menuHint} ของหน้าจอ</div>
      </div>
      <div class="inapp-step-row">
        <span class="step-num">2</span>
        <div>เลือก <strong>"เปิดด้วยเบราว์เซอร์เริ่มต้น"</strong> หรือ <strong>"เปิดใน ${targetBrowser}"</strong></div>
      </div>
      <div class="inapp-step-row">
        <span class="step-num">3</span>
        <div>หรือกดปุ่มด้านล่างเพื่อคัดลอกลิงก์ แล้วนำไปวางในแอป <strong>${targetBrowser}</strong></div>
      </div>
    `;

    dom.inappUrlPreview.textContent = window.location.href;
    dom.inappScreen.classList.remove('hidden');
    dom.landingScreen.classList.add('hidden');

    dom.copyLinkBtn.addEventListener('click', () => {
      const url = window.location.href;
      const done = () => {
        dom.copyLinkBtn.textContent = 'คัดลอกลิงก์แล้ว — นำไปวางใน Safari / Chrome ได้เลย';
        showToast('คัดลอกลิงก์เรียบร้อยแล้ว', 2600);
        setTimeout(() => {
          dom.copyLinkBtn.textContent = 'คัดลอกลิงก์ไปวางใน Safari / Chrome';
        }, 3200);
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done).catch(() => fallbackCopy(url, done));
      } else {
        fallbackCopy(url, done);
      }
    });
  }

  function fallbackCopy(text, onSuccess) {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      area.setSelectionRange(0, text.length);
      document.execCommand('copy');
      document.body.removeChild(area);
      onSuccess();
    } catch (_) {
      showToast('กรุณากดค้างที่ลิงก์ด้านล่างเพื่อคัดลอก', 3000);
    }
  }

  /* ========================================================================
     2. Canvas Texture Binding & 3D Particle Pool Setup
     ======================================================================== */
  function applyTextureToEntity(entityEl, texture, extraProps = {}) {
    const apply = () => {
      const mesh = entityEl.getObject3D('mesh');
      if (!mesh || !mesh.material) return false;
      mesh.frustumCulled = false;
      mesh.material.map = texture;
      Object.keys(extraProps).forEach((k) => {
        mesh.material[k] = extraProps[k];
      });
      mesh.material.needsUpdate = true;
      return true;
    };

    if (!apply()) {
      entityEl.addEventListener('object3dset', apply, { once: true });
    }
  }

  function buildBurstParticles(sparkleTexture) {
    const THREE = window.THREE;
    dom.burstParticles.innerHTML = '';
    particles = [];

    const palette = ['#ffe680', '#00e5c3', '#ffd040', '#ffffff', '#7dffea'];

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const isStarSprite = i % 2 === 0;
      const el = document.createElement(isStarSprite ? 'a-plane' : 'a-octahedron');

      if (isStarSprite) {
        const s = 0.09 + (i % 4) * 0.035;
        el.setAttribute('width', String(s));
        el.setAttribute('height', String(s));
        el.setAttribute('material', 'transparent: true; depthWrite: false; side: double; shader: flat; opacity: 0;');
        applyTextureToEntity(el, sparkleTexture, {
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false
        });
      } else {
        const r = 0.025 + (i % 3) * 0.012;
        el.setAttribute('radius', String(r));
        el.setAttribute(
          'material',
          `color: ${palette[i % palette.length]}; metalness: 0.85; roughness: 0.15; emissive: ${palette[i % palette.length]}; emissiveIntensity: 0.45; transparent: true; opacity: 0;`
        );
      }

      el.setAttribute('visible', 'false');
      dom.burstParticles.appendChild(el);

      const angle = (i / PARTICLE_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const speedH = 0.55 + Math.random() * 0.95;
      const speedY = 1.15 + Math.random() * 1.1;

      particles.push({
        el,
        vx: Math.cos(angle) * speedH,
        vy: speedY,
        vz: Math.sin(angle) * speedH,
        spinX: (Math.random() - 0.5) * 8,
        spinY: (Math.random() - 0.5) * 8,
        x: 0,
        y: 0,
        z: 0,
        life: 0,
        maxLife: 1.15 + Math.random() * 0.65
      });
    }
  }

  async function initTextures() {
    if (state.texturesReady) return;
    textures = await window.GiftTextures.createAll();
    const THREE = window.THREE;

    applyTextureToEntity(dom.cardFront, textures.cardFront, {
      transparent: true,
      alphaTest: 0.05
    });
    applyTextureToEntity(dom.cardBack, textures.cardBack, {
      transparent: true,
      alphaTest: 0.05
    });
    applyTextureToEntity(dom.thaiPlaque, textures.plaque, {
      transparent: true,
      alphaTest: 0.02
    });
    applyTextureToEntity(dom.auraFloor, textures.aura, {
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    applyTextureToEntity(dom.auraBack, textures.aura, {
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    buildBurstParticles(textures.sparkle);
    state.texturesReady = true;
  }

  /* ========================================================================
     3. Smart Frustum Framing, Anti-Flip Upright Anchor & Free AR Controller
     ======================================================================== */
  function getMaxZoom() {
    const w = window.innerWidth || 375;
    const h = window.innerHeight || 812;
    return (w / Math.max(1, h)) > 1.05 ? MAX_ZOOM_LANDSCAPE : MAX_ZOOM_PORTRAIT;
  }

  function getFloatDist() {
    const threeCam = dom.camera && dom.camera.getObject3D('camera');
    if (threeCam && Number.isFinite(threeCam.near) && Number.isFinite(threeCam.far)) {
      // MindAR 1.2.5 sets camera.near = 10 and camera.far = 100000!
      // Stay safely ~40x past camera.near (e.g. 400 in MindAR, 2.6 in Demo/Studio) so the 3D card
      // NEVER gets clipped by the near plane even at 2.5x zoom spinning 360°.
      const minSafe = Math.max(FLOAT_DIST, threeCam.near * 40);
      const maxSafe = Math.max(minSafe, threeCam.far * 0.15);
      return Math.min(minSafe, maxSafe);
    }
    return FLOAT_DIST;
  }

  function getFrustumSizeAt(dist) {
    const threeCam = dom.camera && dom.camera.getObject3D('camera');
    if (threeCam && threeCam.projectionMatrix) {
      const e = threeCam.projectionMatrix.elements;
      const m00 = Math.abs(e[0]);
      const m11 = Math.abs(e[5]);
      if (m00 > 0.01 && m11 > 0.01 && Number.isFinite(m00) && Number.isFinite(m11)) {
        return {
          visW: (2 * dist) / m00,
          visH: (2 * dist) / m11
        };
      }
    }
    const w = window.innerWidth || 375;
    const h = window.innerHeight || 812;
    const aspect = w / Math.max(1, h);
    const vFovRad = (60 * Math.PI) / 180;
    const visH = 2 * dist * Math.tan(vFovRad / 2);
    return {
      visW: visH * aspect,
      visH
    };
  }

  function getCameraFloatPose() {
    const floatDist = getFloatDist();
    const { visW, visH } = getFrustumSizeAt(floatDist);
    const isReveal = state.phase >= 3;

    if (!isReveal) {
      // Phase 1 & 2 floating gift box: prominent & centered
      const boxScale = Math.min((visW * 0.56) / 0.64, (visH * 0.34) / 0.68);
      return {
        posY: -0.24 * boxScale,
        posZ: -floatDist,
        scale: boxScale,
        visW,
        visH
      };
    }

    // Phase 3+: Exact frustum-fitted Hero 3D Frame (1.32 x 0.825)
    // Automatically expands dramatically when rotated 90° on portrait phones!
    const cosR = Math.abs(Math.cos(state.cardRollZ));
    const sinR = Math.abs(Math.sin(state.cardRollZ));
    const effW = 1.32 * cosR + 0.825 * sinR;
    const effH = 1.32 * sinR + 0.825 * cosR;

    const isPortrait = visW < visH;
    const safeW = visW * (isPortrait ? 0.94 : 0.84);
    const safeH = visH * (state.isRotated90 ? 0.69 : (isPortrait ? 0.64 : 0.66));
    const fitScale = Math.min(safeW / effW, safeH / effH);

    // Subtle vertical balance keeps card cleanly clear of top pills and bottom toolbar
    const centerY = isPortrait ? (state.isRotated90 ? -0.01 * visH : 0.03 * visH) : 0.02 * visH;

    return {
      posY: centerY,
      posZ: -floatDist,
      scale: fitScale,
      visW,
      visH
    };
  }

  function updateBannerCompactUI() {
    const shouldCompact = state.phase >= 3 && (state.isRotated90 || state.targetZoom > 1.3);
    dom.prizeBanner.classList.toggle('compact', shouldCompact);
    if (dom.rotate90Btn) {
      dom.rotate90Btn.classList.toggle('active', state.isRotated90);
    }
  }

  function registerSmartAnimatorComponent() {
    if (!window.AFRAME || window.AFRAME.components['gift-stage-controller']) return;

    const THREE = window.THREE;
    // Slight charming downward presentation tilt facing the camera (NEVER upside-down!)
    const arBoxTiltQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.14, 0, 0));
    const floatBoxTiltQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.11, 0, 0));
    const floatCardTiltQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.02, 0, 0));
    const tmpPos = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();
    const tmpScale = new THREE.Vector3();
    const camPos = new THREE.Vector3();
    const camQuat = new THREE.Quaternion();
    const camUp = new THREE.Vector3();
    const localOffset = new THREE.Vector3();
    const cardEuler = new THREE.Euler(0, 0, 0, 'XYZ');
    let snappedOnce = false;

    window.AFRAME.registerComponent('gift-stage-controller', {
      tick: function (time, deltaMs) {
        const dt = Math.min((deltaMs || 16) / 1000, 0.05);
        const stageObj = dom.giftStage.object3D;

        if (state.phase === 0) {
          snappedOnce = false;
          return;
        }

        const camObj = dom.camera.object3D;
        const targetObj = dom.arTarget.object3D;
        camObj.updateMatrixWorld(true);
        camObj.getWorldPosition(camPos);
        camObj.getWorldQuaternion(camQuat);

        // Smoothly damp zoom, roll, and pan
        const smoothK = 1 - Math.exp(-10 * dt);
        state.currentZoom += (state.targetZoom - state.currentZoom) * smoothK;
        state.cardRollZ += (state.targetRollZ - state.cardRollZ) * smoothK;

        if (state.targetZoom <= 1.05 && !state.pinching) {
          state.targetPanX *= Math.exp(-6 * dt);
          state.targetPanY *= Math.exp(-6 * dt);
        }
        state.panX += (state.targetPanX - state.panX) * smoothK;
        state.panY += (state.targetPanY - state.panY) * smoothK;

        // 1. Update Stage Transform:
        //    - Brief Anchor Mode (Phase 1-2 on A6 card): follows A6 card's 3D position,
        //      scaled LARGE relative to screen frustum, and ALWAYS camera-aligned upright (never upside-down!)
        //    - Free Full-Screen AR / Studio Mode: smoothly glides to Hero Center over live camera!
        let anchoredToValidTarget = false;
        if (state.stageAttach === 'ar' && state.targetVisible && !state.freeMode) {
          targetObj.updateMatrixWorld(true);
          targetObj.matrixWorld.decompose(tmpPos, tmpQuat, tmpScale);
          const rawDist = tmpPos.distanceTo(camPos);

          if (rawDist > 0.15 && Number.isFinite(rawDist)) {
            anchoredToValidTarget = true;
            const { visW, visH } = getFrustumSizeAt(rawDist);
            const minDim = Math.min(visW, visH);

            // Prominent scale on the small A6 card (~50% to 66% of screen width, never tiny!)
            const minScreenScale = (visW * 0.48) / 0.64;
            const maxScreenScale = (minDim * 0.66) / 0.64;
            const boostedPhysical = tmpScale.x * 1.9;
            const anchorScale = Math.min(maxScreenScale, Math.max(minScreenScale, boostedPhysical));

            // Center the box nicely on the A6 card in camera-upright orientation
            camUp.set(0, 1, 0).applyQuaternion(camQuat);
            tmpPos.addScaledVector(camUp, -0.22 * anchorScale);
            tmpQuat.copy(camQuat).multiply(arBoxTiltQuat);
            tmpScale.set(anchorScale, anchorScale, anchorScale);

            if (!snappedOnce) {
              stageObj.position.copy(tmpPos);
              stageObj.quaternion.copy(tmpQuat);
              stageObj.scale.copy(tmpScale);
              snappedOnce = true;
            } else {
              const alpha = 1 - Math.exp(-12 * dt);
              stageObj.position.lerp(tmpPos, alpha);
              stageObj.quaternion.slerp(tmpQuat, alpha);
              stageObj.scale.lerp(tmpScale, alpha);
            }
          }
        }

        if (!anchoredToValidTarget) {
          // Free Full-Screen Floating AR over live camera (or Studio 3D mode)
          const pose = getCameraFloatPose();

          // Clamp pan so the enlarged card never leaves the visible screen
          const maxPanX = pose.visW * 0.42 * Math.max(0.2, state.currentZoom - 0.55);
          const maxPanY = pose.visH * 0.34 * Math.max(0.2, state.currentZoom - 0.55);
          state.targetPanX = Math.max(-maxPanX, Math.min(maxPanX, state.targetPanX));
          state.targetPanY = Math.max(-maxPanY, Math.min(maxPanY, state.targetPanY));

          localOffset.set(state.panX, pose.posY + state.panY, pose.posZ).applyQuaternion(camQuat);
          tmpPos.copy(camPos).add(localOffset);
          tmpQuat.copy(camQuat).multiply(state.phase >= 3 ? floatCardTiltQuat : floatBoxTiltQuat);
          tmpScale.set(pose.scale, pose.scale, pose.scale);

          if (!snappedOnce) {
            // If Option A ('instant-popout') just detected the card with a valid pose, start from card position so it flies out!
            let usedTargetStart = false;
            if (state.mode === 'ar' && state.targetVisible) {
              targetObj.updateMatrixWorld(true);
              targetObj.getWorldPosition(stageObj.position);
              if (stageObj.position.distanceTo(camPos) > 0.15) {
                stageObj.quaternion.copy(tmpQuat);
                stageObj.scale.setScalar(pose.scale * 0.55);
                usedTargetStart = true;
              }
            }
            if (!usedTargetStart) {
              stageObj.position.copy(tmpPos);
              stageObj.quaternion.copy(tmpQuat);
              stageObj.scale.copy(tmpScale);
            }
            snappedOnce = true;
          } else {
            const lerpRate = state.phase >= 3 ? 6.8 : 8.5;
            const alpha = 1 - Math.exp(-lerpRate * dt);
            stageObj.position.lerp(tmpPos, alpha);
            stageObj.quaternion.slerp(tmpQuat, alpha);
            stageObj.scale.lerp(tmpScale, alpha);
          }
        }

        // 2. Subtle Golden Aura Pulse & Slow Rotation
        const tSec = time / 1000;
        const auraScale = 1 + Math.sin(tSec * 3.4) * 0.08;
        const hideBase = state.phase >= 3 && (state.currentZoom > 1.18 || Math.abs(Math.sin(state.cardRollZ)) > 0.25);
        const floorTargetScale = hideBase ? 0.001 : (state.phase >= 3 ? 0.55 : 1.0);
        const curFloorS = dom.auraFloor.object3D.scale.x || 1;
        const nextFloorS = curFloorS + (floorTargetScale * auraScale - curFloorS) * (1 - Math.exp(-7 * dt));

        dom.auraFloor.object3D.rotation.z = tSec * 0.45;
        dom.auraFloor.object3D.scale.set(nextFloorS, nextFloorS, 1);
        dom.auraFloor.object3D.position.y = state.phase >= 3 ? -0.76 : 0.01;

        dom.auraRing.object3D.position.y = state.phase >= 3 ? -0.75 : 0.02;
        const ringS = hideBase ? 0.001 : (state.phase >= 3 ? 0.55 : 1.0) * (1 + Math.sin(tSec * 4) * 0.05);
        dom.auraRing.object3D.scale.set(ringS, ringS, 1);

        // Keep back aura safely behind full 360° card rotation radius (z = -0.82)
        const backAuraS = state.phase >= 3 ? (1.15 + (state.currentZoom - 1) * 0.35) : 1.0;
        dom.auraBack.object3D.position.set(0, state.phase >= 3 ? 0.02 : 0.45, state.phase >= 3 ? -0.82 : -0.34);
        dom.auraBack.object3D.rotation.z = -tSec * 0.35;
        dom.auraBack.object3D.scale.set(backAuraS, backAuraS, 1);

        // Moving subtle highlight light for specular shimmer on the card
        dom.keyLight.object3D.position.set(
          Math.sin(tSec * 0.9) * 1.9,
          2.2,
          2.6 + Math.cos(tSec * 0.9) * 0.5
        );

        // 3. Phase 1: Box Wobble + Pop-in + Auto-Open Countdown (never stalls if card moves away!)
        if (state.phase === 1) {
          state.phase1Elapsed += deltaMs || 16;

          const progress = Math.min(1, state.phase1Elapsed / AUTO_OPEN_MS);
          dom.autoOpenFill.style.width = `${(progress * 100).toFixed(1)}%`;

          // Pop-in scale during first 0.42s
          const popT = Math.min(1, state.phase1Elapsed / 420);
          const popScale = easeOutBack(popT);

          // Increasing anticipatory wobble intensity
          const wobbleSpeed = 11 + progress * 10;
          const wobbleAmp = 0.08 + progress * 0.09;
          const phase1Sec = state.phase1Elapsed / 1000;

          dom.giftBoxRoot.object3D.scale.set(popScale, popScale, popScale);
          dom.giftBoxRoot.object3D.position.y = Math.abs(Math.sin(phase1Sec * 6.5)) * 0.045;
          dom.giftBoxRoot.object3D.rotation.z = Math.sin(phase1Sec * wobbleSpeed) * wobbleAmp;
          dom.giftBoxRoot.object3D.rotation.y = Math.sin(phase1Sec * 3.8) * 0.22;

          // Lid subtly rattles before bursting
          dom.boxLid.object3D.position.set(0, 0.475 + Math.abs(Math.sin(phase1Sec * 14)) * 0.028, 0);
          dom.boxLid.object3D.rotation.set(0, 0, Math.cos(phase1Sec * 14) * 0.05);

          // Gentle wobble rattle sound ticks at 0.6s, 1.2s, 1.8s
          const tickStep = Math.floor(state.phase1Elapsed / 600);
          if (tickStep > state.lastWobbleTickStep && tickStep >= 1 && tickStep <= 3) {
            state.lastWobbleTickStep = tickStep;
            audio.playWobbleTick(tickStep);
          }

          if (state.phase1Elapsed >= AUTO_OPEN_MS) {
            triggerPhase2Open();
          }
        }

        // 4. Phase 2+: Lid Burst Fly-off & 3D Star Particles Physics
        if (state.phase >= 2) {
          state.burstElapsed += dt;

          // In Phase 3, gracefully tuck the gift box low beneath the giant hero card
          // (and fade/hide it when zoomed in or rotated 90° so the photo gets 100% of the stage!)
          const targetBoxScale = state.phase >= 3 ? (hideBase ? 0.001 : 0.46) : 1.0;
          const targetBoxY = state.phase >= 3 ? (hideBase ? -1.05 : -0.78) : 0;
          const curScale = dom.giftBoxRoot.object3D.scale.x || 1;
          const nextBoxScale = curScale + (targetBoxScale - curScale) * (1 - Math.exp(-6.5 * dt));
          const curBoxY = dom.giftBoxRoot.object3D.position.y;
          const nextBoxY = curBoxY + (targetBoxY - curBoxY) * (1 - Math.exp(-6.5 * dt));

          dom.giftBoxRoot.object3D.rotation.z *= Math.exp(-10 * dt);
          dom.giftBoxRoot.object3D.rotation.y *= Math.exp(-6 * dt);
          dom.giftBoxRoot.object3D.position.y = nextBoxY;
          dom.giftBoxRoot.object3D.scale.set(nextBoxScale, nextBoxScale, nextBoxScale);

          // Fly lid upward, tilted backward, and fade cleanly out
          if (state.burstElapsed < 1.1) {
            const lt = Math.min(1, state.burstElapsed / 0.85);
            const e = easeOutCubic(lt);
            dom.boxLid.object3D.position.set(0.28 * e, 0.475 + 1.15 * e, -0.58 * e);
            dom.boxLid.object3D.rotation.set(-1.35 * e, 0.55 * e, -0.85 * e);
            const lidScale = Math.max(0.001, 1 - Math.max(0, (lt - 0.55) / 0.45));
            dom.boxLid.object3D.scale.set(lidScale, lidScale, lidScale);
            if (lt >= 0.99) {
              dom.boxLid.setAttribute('visible', 'false');
            }
          }

          // Update 3D burst particles
          particles.forEach((p) => {
            if (p.life <= 0) return;
            p.life -= dt;
            if (p.life <= 0) {
              p.el.setAttribute('visible', 'false');
              return;
            }
            p.vy -= 2.25 * dt; // soft gravity
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            p.el.object3D.position.set(p.x, p.y, p.z);
            p.el.object3D.rotation.x += p.spinX * dt;
            p.el.object3D.rotation.y += p.spinY * dt;

            const ratio = Math.max(0, p.life / p.maxLife);
            const s = 0.55 + ratio * 0.75;
            p.el.object3D.scale.set(s, s, s);
            const mesh = p.el.getObject3D('mesh');
            if (mesh && mesh.material) {
              mesh.material.opacity = Math.min(1, ratio * 1.4);
            }
          });
        }

        // 5. Phase 3+: BIG Centered Hero 3D Frame with Pinch-Zoom, 360° Rotate, Flip & 90° Fullscreen
        if (state.phase >= 3) {
          state.cardElapsed += dt;
          const riseT = Math.min(1, state.cardElapsed / 0.75);
          const riseEase = easeOutBack(riseT);

          // Rises from inside the box up to dead center (y = 0.02) so zooming stays perfectly centered!
          const bob = (state.currentZoom <= 1.25 && !state.dragging && !state.pinching)
            ? Math.sin(state.cardElapsed * 1.8) * 0.016
            : 0;
          const cardY = -0.35 + (0.02 - (-0.35)) * Math.min(1.04, riseEase) + (riseT >= 1 ? bob : 0);
          const baseRiseScale = Math.max(0.001, Math.min(1.02, riseEase));
          const finalCardScale = baseRiseScale * state.currentZoom;

          dom.giftCardRig.object3D.position.set(0, cardY, 0.04);
          dom.giftCardRig.object3D.scale.set(finalCardScale, finalCardScale, finalCardScale);

          if (state.flipAnimTargetY !== null) {
            // Smooth programmatic 180° flip animation
            const diff = state.flipAnimTargetY - state.cardRotY;
            state.cardRotY += diff * (1 - Math.exp(-9.5 * dt));
            state.cardRotX += (0 - state.cardRotX) * (1 - Math.exp(-7 * dt));
            if (Math.abs(diff) < 0.006) {
              state.cardRotY = state.flipAnimTargetY;
              state.flipAnimTargetY = null;
            }
          } else if (!state.dragging && !state.pinching) {
            if (!state.userInteracted) {
              // Gentle front-facing luxury showcase sway so the photo is immediately clear & upright!
              const targetSwayY = Math.sin(state.cardElapsed * 1.25) * 0.11;
              state.cardRotY += (targetSwayY - state.cardRotY) * (1 - Math.exp(-4.5 * dt));
              state.cardRotX += (0.02 - state.cardRotX) * (1 - Math.exp(-4.5 * dt));
            } else {
              // Smooth manual swipe inertia — stays where the user turns it!
              state.cardRotY += state.cardVelY * dt;
              state.cardVelY *= Math.exp(-4.2 * dt);
              state.cardRotX += state.cardVelX * dt;
              state.cardVelX *= Math.exp(-5.2 * dt);
            }
          }
          state.cardRotX = Math.max(-0.85, Math.min(0.85, state.cardRotX));

          // Euler 'XYZ' applies local Z roll first (e.g. 90° fullscreen), then screen Y yaw, then X pitch
          cardEuler.set(state.cardRotX, state.cardRotY, state.cardRollZ, 'XYZ');
          dom.giftCardRig.object3D.quaternion.setFromEuler(cardEuler);

          // Keep floating 3D plaque hidden in Free AR mode (crisp HTML prize banner is at top)
          dom.thaiPlaque.setAttribute('visible', 'false');
        }
      }
    });
  }

  /* ========================================================================
     4. Confetti Burst (canvas-confetti)
     ======================================================================== */
  function fireNewYearConfetti() {
    if (typeof window.confetti !== 'function') return;

    const colors = ['#00d2b4', '#f5c542', '#ffe694', '#ffffff', '#00a896'];
    try {
      window.confetti({
        particleCount: 75,
        spread: 76,
        startVelocity: 42,
        origin: { x: 0.5, y: 0.58 },
        colors,
        zIndex: 35,
        disableForReducedMotion: false
      });

      scheduleTimer(() => {
        window.confetti({
          particleCount: 42,
          angle: 60,
          spread: 58,
          origin: { x: 0.08, y: 0.65 },
          colors,
          zIndex: 35
        });
        window.confetti({
          particleCount: 42,
          angle: 120,
          spread: 58,
          origin: { x: 0.92, y: 0.65 },
          colors,
          zIndex: 35
        });
      }, 320);
    } catch (_) {
      // Safe guard if canvas-confetti fails
    }
  }

  /* ========================================================================
     5. 4-Phase Reveal State Machine (Brief Anchor -> Free Full-Screen AR)
     ======================================================================== */
  function resetViewTransform(withSound = false) {
    state.userInteracted = true;
    state.flipAnimTargetY = null;
    state.cardVelY = 0;
    state.cardVelX = 0;
    state.targetZoom = 1.0;
    state.targetPanX = 0;
    state.targetPanY = 0;
    state.isRotated90 = false;
    state.targetRollZ = 0;

    // Smoothly turn back to face straight front (nearest multiple of 2π)
    const nearestFront = Math.round(state.cardRotY / (Math.PI * 2)) * Math.PI * 2;
    state.flipAnimTargetY = nearestFront;

    updateBannerCompactUI();
    if (withSound) audio.playButtonClick();
  }

  function reset3DObjects() {
    clearScheduledTimers();
    state.phase1Elapsed = 0;
    state.lastWobbleTickStep = -1;
    state.burstElapsed = 0;
    state.cardElapsed = 0;
    state.dragging = false;
    state.pinching = false;
    state.userInteracted = false;
    state.cardRotY = 0; // Faces straight forward clearly on reveal!
    state.cardRotX = 0.02;
    state.cardRollZ = 0;
    state.targetRollZ = 0;
    state.cardVelY = 0;
    state.cardVelX = 0;
    state.flipAnimTargetY = null;
    state.currentZoom = 1.0;
    state.targetZoom = 1.0;
    state.panX = 0;
    state.panY = 0;
    state.targetPanX = 0;
    state.targetPanY = 0;
    state.isRotated90 = false;

    dom.autoOpenFill.style.width = '0%';
    dom.giftBoxRoot.object3D.position.set(0, 0, 0);
    dom.giftBoxRoot.object3D.rotation.set(0, 0, 0);
    dom.giftBoxRoot.object3D.scale.set(0.001, 0.001, 0.001);

    dom.auraFloor.object3D.position.set(0, 0.01, 0);
    dom.auraFloor.object3D.scale.set(1, 1, 1);
    dom.auraRing.object3D.position.set(0, 0.02, 0);
    dom.auraRing.object3D.scale.set(1, 1, 1);
    dom.auraBack.object3D.position.set(0, 0.45, -0.34);
    dom.auraBack.object3D.scale.set(1, 1, 1);

    dom.boxLid.setAttribute('visible', 'true');
    dom.boxLid.object3D.position.set(0, 0.475, 0);
    dom.boxLid.object3D.rotation.set(0, 0, 0);
    dom.boxLid.object3D.scale.set(1, 1, 1);

    dom.giftCardRig.setAttribute('visible', 'false');
    dom.giftCardRig.object3D.position.set(0, -0.35, 0.04);
    dom.giftCardRig.object3D.rotation.set(0, 0, 0);
    dom.giftCardRig.object3D.scale.set(0.001, 0.001, 0.001);

    dom.thaiPlaque.setAttribute('visible', 'false');
    dom.thaiPlaque.object3D.scale.set(0.001, 0.001, 0.001);

    particles.forEach((p) => {
      p.life = 0;
      p.el.setAttribute('visible', 'false');
    });

    // Reset HUD transitions
    dom.prizeBanner.classList.remove('visible', 'compact');
    dom.swipePill.classList.add('hidden');
    dom.lockPill.classList.add('hidden');
    if (dom.viewControls) dom.viewControls.classList.remove('visible');
    if (dom.rotate90Btn) dom.rotate90Btn.classList.remove('active');
    dom.actionBar.classList.remove('visible');
    dom.revealHud.classList.add('hidden');
  }

  function detachToFreeAR() {
    state.freeMode = true;
    if (state.mode === 'ar') {
      state.stageAttach = 'camera-float';
    }
    updateLockPillVisibility();
  }

  function startPhase1() {
    reset3DObjects();
    state.phase = 1;

    dom.scanningHud.classList.add('hidden');
    dom.phase1Hud.classList.remove('hidden');
    dom.touchStage.classList.remove('hidden');

    const popoutMode = getARPopoutMode();
    if (state.mode === 'ar') {
      // Option B ('brief-anchor'): anchor upright & large on A6 card briefly during Phase 1-2
      // Option A ('instant-popout'): fly straight out to center-screen immediately!
      if (popoutMode === 'brief-anchor' && state.targetVisible) {
        state.freeMode = false;
        state.stageAttach = 'ar';
      } else {
        state.freeMode = true;
        state.stageAttach = 'camera-float';
      }
    } else {
      state.freeMode = true;
      state.stageAttach = 'studio';
    }

    dom.giftStage.setAttribute('visible', 'true');
    // Start or keep continuous luxury festive music gently playing
    audio.ensureRunning();
    audio.startBGM(0.45);
    audio.playBoxAppear();
  }

  function triggerPhase2Open() {
    if (state.phase !== 1) return;
    state.phase = 2;
    state.burstElapsed = 0;

    dom.phase1Hud.classList.add('hidden');
    audio.ensureRunning();

    // Launch 3D star particles
    particles.forEach((p) => {
      p.x = (Math.random() - 0.5) * 0.14;
      p.y = 0.02;
      p.z = (Math.random() - 0.5) * 0.14;
      const angle = Math.random() * Math.PI * 2;
      const hSpeed = 0.55 + Math.random() * 1.05;
      p.vx = Math.cos(angle) * hSpeed;
      p.vy = 1.2 + Math.random() * 1.15;
      p.vz = Math.sin(angle) * hSpeed;
      p.life = p.maxLife;
      p.el.object3D.position.set(p.x, p.y, p.z);
      p.el.setAttribute('visible', 'true');
    });

    audio.playOpenFanfare();
    fireNewYearConfetti();

    // Advance to Phase 3 (Big 3D Photo Reveal & Free Full-Screen AR Detach)
    scheduleTimer(startPhase3Card, 480);
  }

  function startPhase3Card() {
    if (state.phase < 2) return;
    state.phase = 3;
    state.cardElapsed = 0;

    // One-way smooth glide from A6 card -> BIG Free Floating AR over live camera!
    detachToFreeAR();

    dom.giftCardRig.setAttribute('visible', 'true');
    dom.thaiPlaque.setAttribute('visible', 'false');
    dom.revealHud.classList.remove('hidden');

    // Slight frame delay so CSS transitions animate cleanly
    requestAnimationFrame(() => {
      dom.prizeBanner.classList.add('visible');
      dom.swipePill.classList.remove('hidden');
      updateLockPillVisibility();
      updateBannerCompactUI();
    });

    // Reveal interactive zoom/flip/90° toolbar & Replay/Mute controls promptly
    scheduleTimer(startPhase4Controls, 550);
  }

  function startPhase4Controls() {
    if (state.phase < 3) return;
    state.phase = 4;
    if (dom.viewControls) dom.viewControls.classList.add('visible');
    dom.actionBar.classList.add('visible');
  }

  function updateLockPillVisibility() {
    if (state.mode === 'ar' && state.stageAttach === 'camera-float' && state.phase >= 2) {
      dom.lockPill.classList.remove('hidden');
    } else {
      dom.lockPill.classList.add('hidden');
    }
  }

  /* ========================================================================
     6. Multi-Touch Controls (1-Finger 360° Rotate, 2-Finger Pinch/Twist/Pan, Double-Tap)
     ======================================================================== */
  function setupTouchControls() {
    const stage = dom.touchStage;
    const activePointers = new Map();
    const pinchState = { dist: 0, angle: 0, midX: 0, midY: 0 };
    const singleDrag = { downX: 0, downY: 0, downTime: 0, moved: false, lastX: 0, lastY: 0 };

    function getTwoPointerMetrics() {
      const pts = Array.from(activePointers.values());
      const p1 = pts[0];
      const p2 = pts[1];
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      return {
        dist: Math.hypot(dx, dy),
        angle: Math.atan2(dy, dx),
        midX: (p1.x + p2.x) * 0.5,
        midY: (p1.y + p2.y) * 0.5
      };
    }

    stage.addEventListener('pointerdown', (e) => {
      audio.ensureRunning();

      if (state.phase === 1) {
        triggerPhase2Open();
        return;
      }
      if (state.phase < 3) return;

      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        stage.setPointerCapture(e.pointerId);
      } catch (_) {
        // Safe ignore
      }

      state.flipAnimTargetY = null;

      if (activePointers.size === 1) {
        state.dragging = true;
        state.pinching = false;
        singleDrag.downX = e.clientX;
        singleDrag.downY = e.clientY;
        singleDrag.lastX = e.clientX;
        singleDrag.lastY = e.clientY;
        singleDrag.downTime = performance.now();
        singleDrag.moved = false;
        state.cardVelY = 0;
        state.cardVelX = 0;
      } else if (activePointers.size === 2) {
        state.dragging = false;
        state.pinching = true;
        state.userInteracted = true;
        singleDrag.moved = true;
        const m = getTwoPointerMetrics();
        pinchState.dist = m.dist;
        pinchState.angle = m.angle;
        pinchState.midX = m.midX;
        pinchState.midY = m.midY;
      }
    });

    stage.addEventListener('pointermove', (e) => {
      if (!activePointers.has(e.pointerId) || state.phase < 3) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 1 && state.dragging) {
        const dx = e.clientX - singleDrag.lastX;
        const dy = e.clientY - singleDrag.lastY;
        singleDrag.lastX = e.clientX;
        singleDrag.lastY = e.clientY;

        if (!singleDrag.moved && Math.hypot(e.clientX - singleDrag.downX, e.clientY - singleDrag.downY) > 6) {
          singleDrag.moved = true;
          state.userInteracted = true;
        }

        state.cardRotY += dx * 0.011;
        state.cardRotX += dy * 0.008;
        state.cardVelY = dx * 0.13;
        state.cardVelX = dy * 0.06;
      } else if (activePointers.size >= 2) {
        const m = getTwoPointerMetrics();
        if (pinchState.dist > 8 && m.dist > 8) {
          // 1. Pinch-to-zoom
          const ratio = m.dist / pinchState.dist;
          state.targetZoom = Math.max(MIN_ZOOM, Math.min(getMaxZoom(), state.targetZoom * ratio));

          // 2. Two-finger twist (rotate in screen plane)
          let dAngle = m.angle - pinchState.angle;
          if (dAngle > Math.PI) dAngle -= Math.PI * 2;
          if (dAngle < -Math.PI) dAngle += Math.PI * 2;
          state.targetRollZ -= dAngle;

          // Keep 90° button highlight synced if user manually twists away
          const diff90 = state.targetRollZ - (-Math.PI / 2);
          const distFromNeg90 = Math.abs(Math.atan2(Math.sin(diff90), Math.cos(diff90)));
          state.isRotated90 = distFromNeg90 < 0.35;

          // 3. Two-finger pan (reposition while zoomed)
          const { visW, visH } = getFrustumSizeAt(getFloatDist());
          const sw = Math.max(1, window.innerWidth);
          const sh = Math.max(1, window.innerHeight);
          state.targetPanX += ((m.midX - pinchState.midX) / sw) * visW;
          state.targetPanY -= ((m.midY - pinchState.midY) / sh) * visH;

          updateBannerCompactUI();
        }
        pinchState.dist = m.dist;
        pinchState.angle = m.angle;
        pinchState.midX = m.midX;
        pinchState.midY = m.midY;
      }
    });

    const endPointer = (e) => {
      const wasSingleTap =
        activePointers.size === 1 &&
        !state.pinching &&
        !singleDrag.moved &&
        state.phase >= 3 &&
        performance.now() - singleDrag.downTime < 280;

      if (wasSingleTap) {
        const now = performance.now();
        const isDoubleTap =
          now - state.lastTapTime < 340 &&
          Math.hypot(e.clientX - state.lastTapX, e.clientY - state.lastTapY) < 44;

        if (isDoubleTap) {
          state.userInteracted = true;
          if (state.targetZoom > 1.22) {
            state.targetZoom = 1.0;
            state.targetPanX = 0;
            state.targetPanY = 0;
          } else {
            state.targetZoom = Math.min(getMaxZoom(), 1.65);
          }
          audio.playButtonClick();
          updateBannerCompactUI();
          state.lastTapTime = 0;
        } else {
          state.lastTapTime = now;
          state.lastTapX = e.clientX;
          state.lastTapY = e.clientY;
        }
      }

      activePointers.delete(e.pointerId);

      if (activePointers.size === 1) {
        // Seamlessly transition remaining finger to drag without jump
        const remaining = Array.from(activePointers.values())[0];
        singleDrag.lastX = remaining.x;
        singleDrag.lastY = remaining.y;
        singleDrag.moved = true;
        state.pinching = false;
        state.dragging = true;
        pinchState.dist = 0;
      } else if (activePointers.size === 0) {
        state.dragging = false;
        state.pinching = false;
        pinchState.dist = 0;
      }
    };

    stage.addEventListener('pointerup', endPointer);
    stage.addEventListener('pointercancel', endPointer);

    // Desktop mouse wheel zoom support
    stage.addEventListener(
      'wheel',
      (e) => {
        if (state.phase < 3) return;
        e.preventDefault();
        state.userInteracted = true;
        const factor = e.deltaY < 0 ? 1.1 : 0.91;
        state.targetZoom = Math.max(MIN_ZOOM, Math.min(getMaxZoom(), state.targetZoom * factor));
        updateBannerCompactUI();
      },
      { passive: false }
    );
  }

  /* ========================================================================
     7. MindAR Lifecycle, Pre-flight Target Check & Fallback Studio Mode
     ======================================================================== */
  async function checkTargetsMindAvailable() {
    try {
      const res = await fetch('./assets/targets.mind', { method: 'HEAD', cache: 'no-store' });
      if (!res.ok) return false;
      const contentLength = res.headers.get('content-length');
      if (contentLength !== null && Number(contentLength) < 128) return false;
      return true;
    } catch (_) {
      return false;
    }
  }

  function stopMindARIfRunning() {
    if (!state.arStarted) return;
    try {
      const arSystem = dom.scene.systems && dom.scene.systems['mindar-image-system'];
      if (arSystem && typeof arSystem.stop === 'function') {
        arSystem.stop();
      }
    } catch (_) {
      // Ignore clean stop error
    }
    state.arStarted = false;
  }

  async function enterStudioFallbackMode(reasonToast) {
    stopMindARIfRunning();
    state.mode = 'studio';
    state.stageAttach = 'studio';
    state.freeMode = true;

    dom.landingScreen.classList.add('hidden');
    dom.scanningHud.classList.add('hidden');
    dom.studioBackdrop.classList.remove('hidden');

    if (reasonToast) {
      showToast(reasonToast, 3800);
    }

    await initTextures();
    startPhase1();
  }

  async function startARCameraMode() {
    dom.startBtn.disabled = true;
    dom.startBtn.textContent = 'กำลังเตรียมกล้อง...';

    await initTextures();

    // Check browser mediaDevices support (requires HTTPS on iOS/Android)
    const hasCameraApi = Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    if (!hasCameraApi) {
      dom.startBtn.disabled = false;
      dom.startBtn.textContent = 'แตะเพื่อเปิดกล้องรับของขวัญ';
      await enterStudioFallbackMode('เปิดกล้องไม่ได้ — เปิดโหมดรับของขวัญสำรองให้แล้วครับ');
      return;
    }

    // Pre-flight check for assets/targets.mind so web never crashes before deployment setup
    const hasTargetFile = await checkTargetsMindAvailable();
    if (!hasTargetFile) {
      dom.startBtn.disabled = false;
      dom.startBtn.textContent = 'แตะเพื่อเปิดกล้องรับของขวัญ';
      await enterStudioFallbackMode('เปิดโหมดรับของขวัญสำรองให้แล้วครับ');
      return;
    }

    const arSystem = dom.scene.systems && dom.scene.systems['mindar-image-system'];
    if (!arSystem) {
      dom.startBtn.disabled = false;
      dom.startBtn.textContent = 'แตะเพื่อเปิดกล้องรับของขวัญ';
      await enterStudioFallbackMode('เปิดโหมดรับของขวัญสำรองให้แล้วครับ');
      return;
    }

    try {
      state.mode = 'ar';
      dom.landingScreen.classList.add('hidden');
      dom.studioBackdrop.classList.add('hidden');
      dom.scanningHud.classList.remove('hidden');

      state.arStarted = true;
      await arSystem.start();
      audio.ensureRunning();
    } catch (_) {
      state.arStarted = false;
      await enterStudioFallbackMode('ไม่สามารถเปิดกล้องได้ — เปิดโหมดรับของขวัญสำรองให้แล้วครับ');
    } finally {
      dom.startBtn.disabled = false;
      dom.startBtn.textContent = 'แตะเพื่อเปิดกล้องรับของขวัญ';
    }
  }

  /* ========================================================================
     8. Scene & UI Event Wiring
     ======================================================================== */
  function attachSceneEvents() {
    registerSmartAnimatorComponent();

    const onSceneLoaded = () => {
      if (!dom.giftStage.hasAttribute('gift-stage-controller')) {
        dom.giftStage.setAttribute('gift-stage-controller', '');
      }
      if (dom.giftStage && dom.giftStage.object3D) {
        dom.giftStage.object3D.traverse((obj) => {
          obj.frustumCulled = false;
        });
      }
      // Pre-warm canvas textures right after fonts load so reveal has zero lag
      initTextures().catch(() => {});
    };

    if (dom.scene.hasLoaded) {
      onSceneLoaded();
    } else {
      dom.scene.addEventListener('loaded', onSceneLoaded, { once: true });
    }

    // Ensure music keeps running cleanly right after MindAR camera initializes on iOS Safari
    dom.scene.addEventListener('arReady', () => {
      audio.ensureRunning();
    });

    // MindAR error event -> gracefully fall back to 3D mode
    dom.scene.addEventListener('arError', () => {
      if (state.mode === 'ar' && state.phase === 0) {
        enterStudioFallbackMode('เปิดกล้องไม่สำเร็จ — สลับเข้าโหมด 3D สำรองให้แล้วครับ');
      }
    });

    // MindAR Target Found -> Start Phase 1 (Option B brief upright anchor or Option A instant pop-out)
    // Once detached into Free AR Mode (state.freeMode === true), NEVER shrink back onto tiny A6 card!
    dom.arTarget.addEventListener('targetFound', () => {
      if (state.mode !== 'ar') return;
      state.targetVisible = true;
      audio.ensureRunning();

      if (state.phase === 0) {
        startPhase1();
      } else if (!state.freeMode && state.phase <= 2) {
        state.stageAttach = 'ar';
        dom.giftStage.setAttribute('visible', 'true');
        updateLockPillVisibility();
      }
    });

    // MindAR Target Lost -> Seamless Free AR Float! Never disappear, never stall, music keeps playing!
    dom.arTarget.addEventListener('targetLost', () => {
      if (state.mode !== 'ar') return;
      state.targetVisible = false;
      audio.ensureRunning();

      if (state.phase >= 1) {
        detachToFreeAR();
      }
    });

    // Auto-unrotate 90° mode if user physically turns phone into landscape
    const handleViewportResize = () => {
      const w = window.innerWidth || 375;
      const h = window.innerHeight || 812;
      if (w > h * 1.05 && state.isRotated90) {
        state.isRotated90 = false;
        state.targetRollZ = 0;
        updateBannerCompactUI();
      }
      state.targetZoom = Math.min(state.targetZoom, getMaxZoom());
    };
    window.addEventListener('resize', handleViewportResize);
    window.addEventListener('orientationchange', handleViewportResize);
  }

  function updateMuteButtonUI() {
    const muted = audio.isMuted();
    dom.muteBtn.textContent = muted ? 'เปิดเสียง 🔇' : 'ปิดเสียง 🔊';
  }

  function attachUIEvents() {
    // Landing CTA (Always unlocks Web Audio API and begins continuous luxury festive music!)
    dom.startBtn.addEventListener('click', () => {
      audio.unlock();
      audio.playButtonClick();
      audio.startBGM(0.45);

      if (isDemoQuery) {
        enterStudioFallbackMode();
      } else {
        startARCameraMode();
      }
    });

    // Scanning HUD Fallback button ("เปิดกล้องไม่ได้ / แสงน้อย? กดเปิดรางวัลที่นี่")
    dom.fallbackBtn.addEventListener('click', () => {
      audio.unlock();
      audio.playButtonClick();
      enterStudioFallbackMode();
    });

    // Phase 1 explicit button
    dom.tapOpenBtn.addEventListener('click', () => {
      audio.unlock();
      triggerPhase2Open();
    });

    // Interactive 3D Controls Toolbar
    if (dom.zoomOutBtn) {
      dom.zoomOutBtn.addEventListener('click', () => {
        audio.ensureRunning();
        audio.playButtonClick();
        state.userInteracted = true;
        state.targetZoom = Math.max(MIN_ZOOM, Number((state.targetZoom - 0.25).toFixed(2)));
        updateBannerCompactUI();
      });
    }

    if (dom.zoomInBtn) {
      dom.zoomInBtn.addEventListener('click', () => {
        audio.ensureRunning();
        audio.playButtonClick();
        state.userInteracted = true;
        state.targetZoom = Math.min(getMaxZoom(), Number((state.targetZoom + 0.28).toFixed(2)));
        updateBannerCompactUI();
      });
    }

    if (dom.flipBtn) {
      dom.flipBtn.addEventListener('click', () => {
        audio.ensureRunning();
        audio.playButtonClick();
        state.userInteracted = true;
        state.cardVelY = 0;
        state.cardVelX = 0;
        const mod = ((state.cardRotY % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const showingFront = mod < Math.PI * 0.5 || mod > Math.PI * 1.5;
        const baseTurns = Math.round(state.cardRotY / (Math.PI * 2)) * Math.PI * 2;
        state.flipAnimTargetY = showingFront ? baseTurns + Math.PI : baseTurns;
      });
    }

    if (dom.rotate90Btn) {
      dom.rotate90Btn.addEventListener('click', () => {
        audio.ensureRunning();
        audio.playButtonClick();
        state.userInteracted = true;
        state.isRotated90 = !state.isRotated90;
        state.targetRollZ = state.isRotated90 ? -Math.PI / 2 : 0;
        state.targetPanX = 0;
        state.targetPanY = 0;
        if (state.isRotated90) {
          // Ensure clean full-screen fit without over-zoom clipping
          state.targetZoom = Math.min(state.targetZoom, 1.35);
          if (state.targetZoom < 1.0) state.targetZoom = 1.0;
        }
        updateBannerCompactUI();
      });
    }

    if (dom.resetViewBtn) {
      dom.resetViewBtn.addEventListener('click', () => {
        audio.ensureRunning();
        resetViewTransform(true);
      });
    }

    // Phase 4 Replay button ("ดูอีกรอบ ↻")
    dom.replayBtn.addEventListener('click', () => {
      audio.unlock();
      audio.playButtonClick();
      startPhase1();
    });

    // Phase 4 Mute / Unmute button ("ปิด/เปิดเสียง 🔊")
    dom.muteBtn.addEventListener('click', () => {
      audio.unlock();
      audio.toggleMute();
      updateMuteButtonUI();
    });

    setupTouchControls();
  }

  function applyUserConfig() {
    const cfg = window.GIFT_CONFIG;
    if (!cfg) return;
    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el && typeof val === 'string') el.textContent = val;
    };
    setText('landing-crest', cfg.landingCrest);
    setText('landing-title', cfg.landingTitle);
    setText('landing-sub', cfg.landingSub);
    if (!isDemoQuery && cfg.startButtonText) {
      dom.startBtn.textContent = cfg.startButtonText;
    }
    setText('banner-eyebrow', cfg.bannerEyebrow);
    setText('banner-lead', cfg.bannerLead);
    setText('banner-prize', cfg.bannerPrize);
    setText('scan-prompt-prefix', cfg.scanPromptPrefix);
    setText('scan-prompt-highlight', cfg.scanPromptHighlight);
    if (cfg.fallbackButtonText) {
      dom.fallbackBtn.textContent = cfg.fallbackButtonText;
    }
  }

  /* ========================================================================
     Bootstrap
     ======================================================================== */
  function bootstrap() {
    applyUserConfig();

    const inAppInfo = detectInAppBrowser();
    if (inAppInfo.detected) {
      setupInAppBlockingScreen(inAppInfo);
      return;
    }

    if (isDemoQuery) {
      dom.demoModeChip.classList.remove('hidden');
      dom.startBtn.textContent = 'แตะเพื่อเปิดของขวัญ';
    }

    updateMuteButtonUI();
    attachSceneEvents();
    attachUIEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})();
