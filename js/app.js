/**
 * New Year 2027 (2570) — Interactive 3D Pop-Out Gift Experience Controller
 * Features:
 *  - Strict In-App Browser detection (LINE, Facebook, Instagram, Messenger, TikTok)
 *  - Printed A6 Card acts purely as Magic Key Portal -> immediate smooth fly-out to Full-Screen Free View
 *  - MindAR near-plane safe framing (near=10 -> z=-400; demo near=0.005 -> z=-2.6)
 *  - Interactive 3-Tap / Phone-Shake Unboxing with rising golden light rays & charge build-up
 *  - 4-Layer 3D Pop-Out Diorama (Bokeh BG + Gold Shadowbox + Out-of-Bounds Santa + Floating 500 Card)
 *    with Dynamic Holographic Foil Sheen & Interactive Golden Mystery Seal Reveal
 *  - Audio-Reactive Beat Pulse, 3D Ambient Sparkles, and Interactive 3D Fireworks ("จุดพลุ")
 *  - Gyroscope 3D Parallax + Multi-Touch (1-Finger 360° Rotate, 2-Finger Pinch-Zoom/Twist/Pan, Double-Tap)
 *  - Live Camera + 3D Composite Photo Snapshot & Share Modal ("ถ่ายรูป")
 *  - Instant 1-line Classic Rollback via config.js (experienceStyle: 'classic') or ?style=classic
 */
(function () {
  'use strict';

  const AUTO_OPEN_MS = 3800;
  const MYSTERY_AUTO_PEEL_MS = 4500;
  const MAX_CHARGE = 3;
  const PARTICLE_COUNT = 26;
  const AMBIENT_COUNT = 14;
  const FIREWORK_POOL = 48;
  const FLOAT_DIST = 2.6;
  const MIN_ZOOM = 0.55;
  const MAX_ZOOM_PORTRAIT = 2.5;
  const MAX_ZOOM_LANDSCAPE = 1.75;

  // Query parameters
  const params = new URLSearchParams(window.location.search);
  const isStudioOnlyQuery = params.get('demo') === 'studio';
  const isDemoQuery = params.get('demo') === 'true' || params.get('demo') === '1' || isStudioOnlyQuery;
  const forceInAppPreview = params.get('previewInApp'); // 'line' | 'fb'
  const styleQuery = params.get('style'); // optional test override: 'popout' | 'classic'

  function getExperienceStyle() {
    if (styleQuery === 'classic') return 'classic';
    if (styleQuery === 'popout') return 'popout';
    const cfg = window.GIFT_CONFIG || {};
    return cfg.experienceStyle === 'classic' ? 'classic' : 'popout';
  }

  function isMysteryEnabled() {
    if (getExperienceStyle() === 'classic') return false;
    const cfg = window.GIFT_CONFIG || {};
    return cfg.mysteryRevealEnabled !== false;
  }

  // State machine
  const state = {
    mode: 'idle',          // 'idle' | 'camera' | 'studio'
    phase: 0,              // 0: idle/scanning, 1: box charge/wobble, 2: burst, 3: reveal, 4: controls shown
    targetVisible: false,
    stageAttach: 'studio', // 'camera-float' | 'studio'
    freeMode: true,
    texturesReady: false,
    usePopoutLayers: false,
    arStarted: false,
    demoCameraStream: null,
    demoCameraActive: false,

    // Magic Key Portal flash state
    portalActive: false,
    portalElapsed: 0,

    // Phase 1 interactive 3-tap / shake charge state
    phase1Elapsed: 0,
    boxCharge: 0,
    boxBounceImpulse: 0,
    lastWobbleTickStep: -1,
    lastShakeTime: 0,

    // Phase 2 & 3 timelines
    burstElapsed: 0,
    cardElapsed: 0,

    // Interactive Golden Mystery Seal state
    mysteryActive: false,
    mysteryPeeling: false,
    mysteryPeelT: 0,

    // Audio-reactive & holographic animation
    beatEnergy: 0,
    lastHoloDrawTime: 0,

    // Interactive 3D Card transform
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

    // Subtle Gyroscope 3D Parallax offset
    gyroTargetX: 0,
    gyroTargetY: 0,
    gyroX: 0,
    gyroY: 0,
    gyroBaseBeta: null,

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

    // Latest captured photo blob/url for modal
    snapshotBlob: null,
    snapshotUrl: null,

    timers: []
  };

  // Core instances
  const audio = new window.GiftAudioEngine();
  let textures = null;
  let burstParticles = [];
  let ambientSparkles = [];
  let fireworkParticles = [];
  let toastTimer = null;

  // DOM References
  const dom = {
    inappScreen: document.getElementById('inapp-screen'),
    inappDesc: document.getElementById('inapp-desc'),
    inappSteps: document.getElementById('inapp-steps'),
    inappUrlPreview: document.getElementById('inapp-url-preview'),
    copyLinkBtn: document.getElementById('copy-link-btn'),

    demoCameraVideo: document.getElementById('demo-camera-video'),
    studioBackdrop: document.getElementById('studio-backdrop'),
    landingScreen: document.getElementById('landing-screen'),
    demoModeChip: document.getElementById('demo-mode-chip'),
    startBtn: document.getElementById('start-btn'),

    scanningHud: document.getElementById('scanning-hud'),
    fallbackBtn: document.getElementById('fallback-btn'),

    touchStage: document.getElementById('touch-stage'),
    shutterFlash: document.getElementById('shutter-flash'),
    phase1Hud: document.getElementById('phase1-hud'),
    tapOpenBtn: document.getElementById('tap-open-btn'),
    chargeDots: Array.from(document.querySelectorAll('.charge-dot')),
    autoOpenFill: document.getElementById('auto-open-fill'),

    revealHud: document.getElementById('reveal-hud'),
    prizeBanner: document.getElementById('prize-banner'),
    bannerLead: document.getElementById('banner-lead'),
    bannerPrize: document.getElementById('banner-prize'),
    mysteryPill: document.getElementById('mystery-pill'),
    swipePill: document.getElementById('swipe-pill'),
    lockPill: document.getElementById('lock-pill'),
    viewControls: document.getElementById('view-controls'),
    zoomOutBtn: document.getElementById('zoom-out-btn'),
    zoomInBtn: document.getElementById('zoom-in-btn'),
    flipBtn: document.getElementById('flip-btn'),
    rotate90Btn: document.getElementById('rotate90-btn'),
    fireworkBtn: document.getElementById('firework-btn'),
    resetViewBtn: document.getElementById('reset-view-btn'),
    actionBar: document.getElementById('action-bar'),
    snapshotBtn: document.getElementById('snapshot-btn'),
    replayBtn: document.getElementById('replay-btn'),
    muteBtn: document.getElementById('mute-btn'),

    snapshotModal: document.getElementById('snapshot-modal'),
    snapshotPreviewImg: document.getElementById('snapshot-preview-img'),
    snapshotCloseX: document.getElementById('snapshot-close-x'),
    snapshotShareBtn: document.getElementById('snapshot-share-btn'),
    snapshotDownloadBtn: document.getElementById('snapshot-download-btn'),

    toastBanner: document.getElementById('toast-banner'),

    // A-Frame Entities
    scene: document.getElementById('ar-scene'),
    camera: document.getElementById('ar-camera'),
    arTarget: document.getElementById('ar-target'),
    portalGroup: document.getElementById('portal-group'),
    portalRing: document.getElementById('portal-ring'),
    portalBeam: document.getElementById('portal-beam'),
    giftStage: document.getElementById('gift-stage'),
    auraGroup: document.getElementById('aura-group'),
    auraFloor: document.getElementById('aura-floor'),
    auraBack: document.getElementById('aura-back'),
    auraRing: document.getElementById('aura-ring'),
    giftBoxRoot: document.getElementById('gift-box-root'),
    boxBase: document.getElementById('box-base'),
    boxLightRays: document.getElementById('box-light-rays'),
    boxRay1: document.getElementById('box-ray-1'),
    boxRay2: document.getElementById('box-ray-2'),
    boxRay3: document.getElementById('box-ray-3'),
    boxLid: document.getElementById('box-lid'),
    burstParticles: document.getElementById('burst-particles'),
    ambientSparkles: document.getElementById('ambient-sparkles'),
    fireworksParticles: document.getElementById('fireworks-particles'),
    giftCardRig: document.getElementById('gift-card-rig'),
    cardCore: document.getElementById('card-core'),
    cardFront: document.getElementById('card-front'),
    popoutLayers: document.getElementById('popout-layers'),
    layerBg: document.getElementById('layer-bg'),
    layerFrame: document.getElementById('layer-frame'),
    layerPerson: document.getElementById('layer-person'),
    layerCard: document.getElementById('layer-card'),
    layerHolo: document.getElementById('layer-holo'),
    layerMystery: document.getElementById('layer-mystery'),
    cardBack: document.getElementById('card-back'),
    keyLight: document.getElementById('key-light')
  };

  /* ========================================================================
     Utilities & Toast
     ======================================================================== */
  function showToast(message, durationMs = 3200) {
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

  function disableFrustumCulling(rootEl) {
    if (!rootEl || !rootEl.object3D) return;
    rootEl.object3D.traverse((obj) => {
      obj.frustumCulled = false;
    });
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

    if (/\bLine\//i.test(ua)) return { detected: true, app: 'LINE', isIOS };
    if (/FBAN|FBAV|FB_IAB|Messenger/i.test(ua)) return { detected: true, app: 'Facebook', isIOS };
    if (/Instagram/i.test(ua)) return { detected: true, app: 'Instagram', isIOS };
    if (/BytedanceWebview|Musical_ly|TikTok/i.test(ua)) return { detected: true, app: 'TikTok', isIOS };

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
     2. Canvas Texture Binding & 3D Particle / Sparkle / Firework Pools
     ======================================================================== */
  function applyTextureToEntity(entityEl, texture, extraProps = {}) {
    if (!entityEl) return;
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
    const container = dom.burstParticles.object3D;
    while (container.children.length) container.remove(container.children[0]);
    burstParticles = [];

    const palette = ['#ffe680', '#00e5c3', '#ffd040', '#ffffff', '#7dffea'];
    const octGeo = new THREE.OctahedronGeometry(1, 0);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const isStarSprite = i % 2 === 0;
      let mesh;

      if (isStarSprite) {
        const s = 0.11 + (i % 4) * 0.035;
        const geo = new THREE.PlaneGeometry(s, s);
        const mat = new THREE.MeshBasicMaterial({
          map: sparkleTexture,
          color: new THREE.Color(palette[i % palette.length]),
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide
        });
        mesh = new THREE.Mesh(geo, mat);
      } else {
        const r = 0.022 + (i % 3) * 0.01;
        const mat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(palette[i % palette.length]),
          metalness: 0.85,
          roughness: 0.15,
          emissive: new THREE.Color(palette[i % palette.length]),
          emissiveIntensity: 0.5,
          transparent: true,
          opacity: 0
        });
        mesh = new THREE.Mesh(octGeo, mat);
        mesh.scale.setScalar(r);
      }

      mesh.frustumCulled = false;
      mesh.visible = false;
      container.add(mesh);

      burstParticles.push({
        mesh,
        baseRadius: isStarSprite ? 1.0 : (0.022 + (i % 3) * 0.01),
        vx: 0,
        vy: 0,
        vz: 0,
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

  function buildAmbientSparkles(sparkleTexture) {
    const THREE = window.THREE;
    const container = dom.ambientSparkles.object3D;
    while (container.children.length) container.remove(container.children[0]);
    ambientSparkles = [];

    const tints = ['#fff6cc', '#ffe38a', '#9ff9ea', '#ffffff'];

    for (let i = 0; i < AMBIENT_COUNT; i++) {
      const s = 0.065 + (i % 4) * 0.024;
      const geo = new THREE.PlaneGeometry(s, s);
      const mat = new THREE.MeshBasicMaterial({
        map: sparkleTexture,
        color: new THREE.Color(tints[i % tints.length]),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      container.add(mesh);

      ambientSparkles.push({
        mesh,
        baseX: (Math.random() - 0.5) * 1.65,
        baseY: (Math.random() - 0.5) * 1.25,
        baseZ: -0.25 + Math.random() * 0.45,
        speed: 0.14 + Math.random() * 0.18,
        phase: Math.random() * Math.PI * 2,
        drift: 0.04 + Math.random() * 0.05
      });
    }
  }

  function buildFireworkParticles(sparkleTexture) {
    const THREE = window.THREE;
    const container = dom.fireworksParticles.object3D;
    while (container.children.length) container.remove(container.children[0]);
    fireworkParticles = [];

    const colors = ['#fff3b0', '#f5c542', '#00f2cf', '#ffffff', '#ffd166', '#9cf9ea'];

    for (let i = 0; i < FIREWORK_POOL; i++) {
      const s = 0.105 + (i % 3) * 0.032;
      const geo = new THREE.PlaneGeometry(s, s);
      const mat = new THREE.MeshBasicMaterial({
        map: sparkleTexture,
        color: new THREE.Color(colors[i % colors.length]),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.visible = false;
      container.add(mesh);

      fireworkParticles.push({
        mesh,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1.0
      });
    }
  }

  function spawn3DFirework(cx, cy, cz, startIdx, count) {
    for (let k = 0; k < count; k++) {
      const p = fireworkParticles[(startIdx + k) % fireworkParticles.length];
      if (!p) continue;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 0.55 + Math.random() * 0.85;
      p.x = cx;
      p.y = cy;
      p.z = cz;
      p.vx = Math.sin(phi) * Math.cos(theta) * speed;
      p.vy = Math.cos(phi) * speed + 0.25;
      p.vz = Math.sin(phi) * Math.sin(theta) * speed * 0.5;
      p.maxLife = 0.95 + Math.random() * 0.55;
      p.life = p.maxLife;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.visible = true;
    }
  }

  function launchFireworkShow(burstCount = 2, withSound = true) {
    if (withSound) {
      audio.ensureRunning();
      audio.playFireworkBurst();
    }
    const perBurst = Math.floor(FIREWORK_POOL / 2);
    spawn3DFirework((Math.random() - 0.5) * 0.9, 0.35 + Math.random() * 0.25, -0.18, 0, perBurst);
    if (burstCount >= 2) {
      scheduleTimer(() => {
        if (withSound) audio.playFireworkBurst();
        spawn3DFirework((Math.random() - 0.5) * 0.9, 0.28 + Math.random() * 0.3, -0.12, perBurst, perBurst);
      }, 280);
    }
    fireCelebrationConfetti(42);
  }

  function configureCardModeVisuals() {
    const usePopout = Boolean(textures && textures.hasPopoutLayers && getExperienceStyle() !== 'classic');
    state.usePopoutLayers = usePopout;

    if (usePopout) {
      dom.cardFront.setAttribute('visible', 'false');
      dom.popoutLayers.setAttribute('visible', 'true');
      // Shadowbox bevelled rim sized to frame box (y: 112..768) so Santa hat pops into open air!
      dom.cardCore.setAttribute('width', '1.20');
      dom.cardCore.setAttribute('height', '0.655');
      dom.cardCore.setAttribute('depth', '0.046');
      dom.cardCore.setAttribute('position', '0 -0.041 0');
    } else {
      dom.cardFront.setAttribute('visible', 'true');
      dom.popoutLayers.setAttribute('visible', 'false');
      // Classic full-frame rim
      dom.cardCore.setAttribute('width', '1.27');
      dom.cardCore.setAttribute('height', '0.775');
      dom.cardCore.setAttribute('depth', '0.036');
      dom.cardCore.setAttribute('position', '0 0 0');
    }
  }

  async function initTextures() {
    if (state.texturesReady) {
      configureCardModeVisuals();
      return;
    }
    textures = await window.GiftTextures.createAll();
    const THREE = window.THREE;

    applyTextureToEntity(dom.cardFront, textures.cardFront, { transparent: true, alphaTest: 0.05 });
    applyTextureToEntity(dom.cardBack, textures.cardBack, { transparent: true, alphaTest: 0.05 });

    if (textures.hasPopoutLayers) {
      applyTextureToEntity(dom.layerBg, textures.popoutBg, { transparent: true, alphaTest: 0.05 });
      applyTextureToEntity(dom.layerFrame, textures.popoutFrame, { transparent: true, alphaTest: 0.02 });
      applyTextureToEntity(dom.layerPerson, textures.popoutPerson, { transparent: true, alphaTest: 0.04 });
      applyTextureToEntity(dom.layerCard, textures.popoutCard, { transparent: true, alphaTest: 0.04 });
      applyTextureToEntity(dom.layerHolo, textures.holoShimmer, {
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      applyTextureToEntity(dom.layerMystery, textures.mysteryVeil, {
        transparent: true,
        depthWrite: false
      });
    }

    applyTextureToEntity(dom.portalRing, textures.portalRing, {
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    applyTextureToEntity(dom.portalBeam, textures.lightRay, {
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    [dom.boxRay1, dom.boxRay2, dom.boxRay3].forEach((rayEl) => {
      applyTextureToEntity(rayEl, textures.lightRay, {
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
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
    buildAmbientSparkles(textures.sparkle);
    buildFireworkParticles(textures.sparkle);
    configureCardModeVisuals();
    disableFrustumCulling(dom.giftStage);
    disableFrustumCulling(dom.portalGroup);

    state.texturesReady = true;
  }

  /* ========================================================================
     3. Smart Frustum Framing, Magic Portal, Gyroscope & Audio-Reactive Tick
     ======================================================================== */
  function getMaxZoom() {
    const w = window.innerWidth || 375;
    const h = window.innerHeight || 812;
    return (w / Math.max(1, h)) > 1.05 ? MAX_ZOOM_LANDSCAPE : MAX_ZOOM_PORTRAIT;
  }

  function getFloatDist() {
    const threeCam = dom.camera && dom.camera.getObject3D('camera');
    if (threeCam && Number.isFinite(threeCam.near) && Number.isFinite(threeCam.far)) {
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
      const boxScale = Math.min((visW * 0.56) / 0.64, (visH * 0.34) / 0.68);
      return {
        posY: -0.24 * boxScale,
        posZ: -floatDist,
        scale: boxScale,
        visW,
        visH
      };
    }

    const cosR = Math.abs(Math.cos(state.cardRollZ));
    const sinR = Math.abs(Math.sin(state.cardRollZ));
    const effW = 1.32 * cosR + 0.825 * sinR;
    const effH = 1.32 * sinR + 0.825 * cosR;

    const isPortrait = visW < visH;
    const safeW = visW * (isPortrait ? 0.94 : 0.84);
    const safeH = visH * (state.isRotated90 ? 0.68 : (isPortrait ? 0.62 : 0.66));
    const fitScale = Math.min(safeW / effW, safeH / effH);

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

  function triggerMagicPortalAtCard() {
    if (!dom.portalGroup || !dom.arTarget || !dom.camera) return;
    const THREE = window.THREE;
    const targetObj = dom.arTarget.object3D;
    const camObj = dom.camera.object3D;
    camObj.updateMatrixWorld(true);
    targetObj.updateMatrixWorld(true);

    const tPos = new THREE.Vector3();
    const tQuat = new THREE.Quaternion();
    const tScale = new THREE.Vector3();
    const cPos = new THREE.Vector3();
    const cQuat = new THREE.Quaternion();

    camObj.getWorldPosition(cPos);
    camObj.getWorldQuaternion(cQuat);
    targetObj.matrixWorld.decompose(tPos, tQuat, tScale);

    const dist = tPos.distanceTo(cPos);
    if (dist > 0.15 && Number.isFinite(dist)) {
      const { visW } = getFrustumSizeAt(dist);
      const portalScale = (visW * 0.62) / 1.35;
      dom.portalGroup.object3D.position.copy(tPos);
      dom.portalGroup.object3D.quaternion.copy(cQuat);
      dom.portalGroup.object3D.scale.set(portalScale, portalScale, portalScale);
    } else {
      const floatDist = getFloatDist();
      const { visW } = getFrustumSizeAt(floatDist);
      const portalScale = (visW * 0.62) / 1.35;
      const offset = new THREE.Vector3(0, 0, -floatDist).applyQuaternion(cQuat);
      dom.portalGroup.object3D.position.copy(cPos).add(offset);
      dom.portalGroup.object3D.quaternion.copy(cQuat);
      dom.portalGroup.object3D.scale.set(portalScale, portalScale, portalScale);
    }

    state.portalActive = true;
    state.portalElapsed = 0;
    dom.portalGroup.setAttribute('visible', 'true');
  }

  function registerSmartAnimatorComponent() {
    if (!window.AFRAME || window.AFRAME.components['gift-stage-controller']) return;

    const THREE = window.THREE;
    const floatBoxTiltQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.11, 0, 0));
    const floatCardTiltQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.02, 0, 0));
    const tmpPos = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();
    const tmpScale = new THREE.Vector3();
    const camPos = new THREE.Vector3();
    const camQuat = new THREE.Quaternion();
    const localOffset = new THREE.Vector3();
    const cardEuler = new THREE.Euler(0, 0, 0, 'XYZ');
    let snappedOnce = false;

    window.AFRAME.registerComponent('gift-stage-controller', {
      tick: function (time, deltaMs) {
        const dt = Math.min((deltaMs || 16) / 1000, 0.05);
        const stageObj = dom.giftStage.object3D;
        const tSec = time / 1000;

        // 0. Magic Key Portal animation (brief golden flash where card unlocked!)
        if (state.portalActive) {
          state.portalElapsed += dt;
          const pt = Math.min(1, state.portalElapsed / 1.15);
          const expand = 0.45 + easeOutCubic(Math.min(1, pt * 1.4)) * 0.95;
          const fade = pt < 0.35 ? pt / 0.35 : Math.max(0, 1 - (pt - 0.35) / 0.65);

          dom.portalRing.object3D.rotation.z = state.portalElapsed * 2.4;
          dom.portalRing.object3D.scale.set(expand, expand, 1);
          const ringMesh = dom.portalRing.getObject3D('mesh');
          if (ringMesh && ringMesh.material) ringMesh.material.opacity = fade * 0.95;

          dom.portalBeam.object3D.scale.set(0.6 + expand * 0.5, 0.5 + expand * 0.8, 1);
          const beamMesh = dom.portalBeam.getObject3D('mesh');
          if (beamMesh && beamMesh.material) beamMesh.material.opacity = fade * 0.72;

          if (pt >= 1) {
            state.portalActive = false;
            dom.portalGroup.setAttribute('visible', 'false');
          }
        }

        if (state.phase === 0) {
          snappedOnce = false;
          return;
        }

        // Decay audio-reactive beat pulse & box bounce impulse
        state.beatEnergy *= Math.exp(-5.5 * dt);
        state.boxBounceImpulse *= Math.exp(-8.5 * dt);

        const camObj = dom.camera.object3D;
        const targetObj = dom.arTarget.object3D;
        camObj.updateMatrixWorld(true);
        camObj.getWorldPosition(camPos);
        camObj.getWorldQuaternion(camQuat);

        // Smooth zoom, roll, pan, and gyroscope parallax
        const smoothK = 1 - Math.exp(-10 * dt);
        state.currentZoom += (state.targetZoom - state.currentZoom) * smoothK;
        state.cardRollZ += (state.targetRollZ - state.cardRollZ) * smoothK;
        state.gyroX += (state.gyroTargetX - state.gyroX) * (1 - Math.exp(-6.5 * dt));
        state.gyroY += (state.gyroTargetY - state.gyroY) * (1 - Math.exp(-6.5 * dt));

        if (state.targetZoom <= 1.05 && !state.pinching) {
          state.targetPanX *= Math.exp(-6 * dt);
          state.targetPanY *= Math.exp(-6 * dt);
        }
        state.panX += (state.targetPanX - state.panX) * smoothK;
        state.panY += (state.targetPanY - state.panY) * smoothK;

        // 1. Free Full-Screen Camera-Aligned Stage Transform (Pop-Out from Magic Key -> Hero Center!)
        const pose = getCameraFloatPose();
        const maxPanX = pose.visW * 0.42 * Math.max(0.2, state.currentZoom - 0.55);
        const maxPanY = pose.visH * 0.34 * Math.max(0.2, state.currentZoom - 0.55);
        state.targetPanX = Math.max(-maxPanX, Math.min(maxPanX, state.targetPanX));
        state.targetPanY = Math.max(-maxPanY, Math.min(maxPanY, state.targetPanY));

        localOffset.set(state.panX, pose.posY + state.panY, pose.posZ).applyQuaternion(camQuat);
        tmpPos.copy(camPos).add(localOffset);
        tmpQuat.copy(camQuat).multiply(state.phase >= 3 ? floatCardTiltQuat : floatBoxTiltQuat);
        tmpScale.set(pose.scale, pose.scale, pose.scale);

        if (!snappedOnce) {
          // If unlocked via printed A6 key with a valid pose, start from the card's position so the box flies out!
          let startedFromKey = false;
          if (state.mode === 'camera' && state.targetVisible) {
            targetObj.updateMatrixWorld(true);
            targetObj.getWorldPosition(stageObj.position);
            const rawDist = stageObj.position.distanceTo(camPos);
            if (rawDist > 0.15 && Number.isFinite(rawDist)) {
              const { visW } = getFrustumSizeAt(rawDist);
              const startScale = (visW * 0.42) / 0.64;
              stageObj.quaternion.copy(tmpQuat);
              stageObj.scale.set(startScale, startScale, startScale);
              startedFromKey = true;
            }
          }
          if (!startedFromKey) {
            stageObj.position.copy(tmpPos);
            stageObj.quaternion.copy(tmpQuat);
            stageObj.scale.copy(tmpScale);
          }
          snappedOnce = true;
        } else {
          const lerpRate = state.phase === 1 ? 5.6 : 6.8;
          const alpha = 1 - Math.exp(-lerpRate * dt);
          stageObj.position.lerp(tmpPos, alpha);
          stageObj.quaternion.slerp(tmpQuat, alpha);
          stageObj.scale.lerp(tmpScale, alpha);
        }

        // 2. Audio-Reactive Golden Aura Halo & Specular Light
        const beatBoost = 1 + state.beatEnergy * 0.14;
        const auraScale = (1 + Math.sin(tSec * 3.4) * 0.06) * beatBoost;
        const hideBase = state.phase >= 3 && (state.currentZoom > 1.18 || Math.abs(Math.sin(state.cardRollZ)) > 0.25);
        const floorTargetScale = hideBase ? 0.001 : (state.phase >= 3 ? 0.52 : 1.0);
        const curFloorS = dom.auraFloor.object3D.scale.x || 1;
        const nextFloorS = curFloorS + (floorTargetScale * auraScale - curFloorS) * (1 - Math.exp(-7 * dt));

        dom.auraFloor.object3D.rotation.z = tSec * 0.45;
        dom.auraFloor.object3D.scale.set(nextFloorS, nextFloorS, 1);
        dom.auraFloor.object3D.position.y = state.phase >= 3 ? -0.76 : 0.01;

        dom.auraRing.object3D.position.y = state.phase >= 3 ? -0.75 : 0.02;
        const ringS = hideBase ? 0.001 : (state.phase >= 3 ? 0.52 : 1.0) * (1 + Math.sin(tSec * 4) * 0.05 + state.beatEnergy * 0.08);
        dom.auraRing.object3D.scale.set(ringS, ringS, 1);

        const backAuraS = state.phase >= 3 ? (1.18 + (state.currentZoom - 1) * 0.35 + state.beatEnergy * 0.1) : (1.0 + state.beatEnergy * 0.08);
        dom.auraBack.object3D.position.set(0, state.phase >= 3 ? 0.02 : 0.45, state.phase >= 3 ? -0.82 : -0.34);
        dom.auraBack.object3D.rotation.z = -tSec * 0.35;
        dom.auraBack.object3D.scale.set(backAuraS, backAuraS, 1);

        dom.keyLight.object3D.position.set(
          Math.sin(tSec * 0.9) * 1.9,
          2.2,
          2.6 + Math.cos(tSec * 0.9) * 0.5
        );

        // 3. Phase 1: Interactive 3-Tap / Shake Charge Unboxing + Light Beams
        if (state.phase === 1) {
          state.phase1Elapsed += deltaMs || 16;

          const chargeFrac = state.boxCharge / MAX_CHARGE;
          const timeFrac = Math.min(1, state.phase1Elapsed / AUTO_OPEN_MS);
          const combinedProgress = Math.max(chargeFrac, timeFrac);
          dom.autoOpenFill.style.width = `${(combinedProgress * 100).toFixed(1)}%`;

          const popT = Math.min(1, state.phase1Elapsed / 420);
          const popScale = easeOutBack(popT) * (1 + state.boxBounceImpulse * 0.16);

          const wobbleSpeed = 10 + combinedProgress * 14;
          const wobbleAmp = 0.06 + combinedProgress * 0.12 + state.boxBounceImpulse * 0.08;
          const phase1Sec = state.phase1Elapsed / 1000;

          dom.giftBoxRoot.object3D.scale.set(popScale, popScale, popScale);
          dom.giftBoxRoot.object3D.position.y = Math.abs(Math.sin(phase1Sec * 6.5)) * 0.045 + state.boxBounceImpulse * 0.1;
          dom.giftBoxRoot.object3D.rotation.z = Math.sin(phase1Sec * wobbleSpeed) * wobbleAmp;
          dom.giftBoxRoot.object3D.rotation.y = Math.sin(phase1Sec * 3.8) * 0.24;

          // Lid lifts higher with each charge tap/shake so golden light beams pour out!
          const seamLift = state.boxCharge * 0.042 + Math.abs(Math.sin(phase1Sec * 14)) * (0.025 + state.boxCharge * 0.012);
          dom.boxLid.object3D.position.set(0, 0.475 + seamLift, 0);
          dom.boxLid.object3D.rotation.set(
            -state.boxCharge * 0.04,
            0,
            Math.cos(phase1Sec * 14) * (0.05 + state.boxCharge * 0.03)
          );

          // Rising golden light rays from box seam
          const rayEnergy = Math.max(state.boxCharge / MAX_CHARGE, timeFrac * 0.55);
          if (rayEnergy > 0.12) {
            dom.boxLightRays.setAttribute('visible', 'true');
            const rayH = 0.18 + rayEnergy * 1.15 + state.beatEnergy * 0.12;
            const rayW = 0.65 + rayEnergy * 0.55;
            dom.boxLightRays.object3D.scale.set(rayW, rayH, rayW);
            dom.boxLightRays.object3D.rotation.y = tSec * 0.9;
          }

          const tickStep = Math.floor(state.phase1Elapsed / 900);
          if (tickStep > state.lastWobbleTickStep && tickStep >= 1 && tickStep <= 3) {
            state.lastWobbleTickStep = tickStep;
            audio.playWobbleTick(tickStep);
          }

          if (state.phase1Elapsed >= AUTO_OPEN_MS) {
            triggerPhase2Open();
          }
        }

        // 4. Phase 2+: Lid Fly-Off, 3D Burst Particles & 3D Fireworks Physics
        if (state.phase >= 2) {
          state.burstElapsed += dt;

          const targetBoxScale = state.phase >= 3 ? (hideBase ? 0.001 : 0.44) : 1.0;
          const targetBoxY = state.phase >= 3 ? (hideBase ? -1.05 : -0.78) : 0;
          const curScale = dom.giftBoxRoot.object3D.scale.x || 1;
          const nextBoxScale = curScale + (targetBoxScale - curScale) * (1 - Math.exp(-6.5 * dt));
          const curBoxY = dom.giftBoxRoot.object3D.position.y;
          const nextBoxY = curBoxY + (targetBoxY - curBoxY) * (1 - Math.exp(-6.5 * dt));

          dom.giftBoxRoot.object3D.rotation.z *= Math.exp(-10 * dt);
          dom.giftBoxRoot.object3D.rotation.y *= Math.exp(-6 * dt);
          dom.giftBoxRoot.object3D.position.y = nextBoxY;
          dom.giftBoxRoot.object3D.scale.set(nextBoxScale, nextBoxScale, nextBoxScale);

          // Fade box seam rays gracefully after burst
          if (state.burstElapsed < 0.6) {
            const rt = Math.max(0.001, 1 - state.burstElapsed / 0.6);
            dom.boxLightRays.object3D.scale.set(1.2, 1.4 * rt, 1.2);
          } else {
            dom.boxLightRays.setAttribute('visible', 'false');
          }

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
        }

        // Update 3D burst particles (active in Phase 1 charge sparks + Phase 2 explosion)
        burstParticles.forEach((p) => {
          if (p.life <= 0) return;
          p.life -= dt;
          if (p.life <= 0) {
            p.mesh.visible = false;
            return;
          }
          p.vy -= 2.25 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.mesh.position.set(p.x, p.y, p.z);
          p.mesh.rotation.x += p.spinX * dt;
          p.mesh.rotation.y += p.spinY * dt;

          const ratio = Math.max(0, p.life / p.maxLife);
          const s = p.baseRadius * (0.55 + ratio * 0.75);
          p.mesh.scale.set(s, s, s);
          p.mesh.material.opacity = Math.min(1, ratio * 1.4);
        });

        // Update 3D fireworks particles
        fireworkParticles.forEach((p) => {
          if (p.life <= 0) return;
          p.life -= dt;
          if (p.life <= 0) {
            p.mesh.visible = false;
            return;
          }
          p.vx *= Math.exp(-1.5 * dt);
          p.vz *= Math.exp(-1.5 * dt);
          p.vy -= 1.05 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.mesh.position.set(p.x, p.y, p.z);
          p.mesh.rotation.z += 3.5 * dt;

          const ratio = Math.max(0, p.life / p.maxLife);
          const s = (0.35 + ratio * 0.95) * (1 + state.beatEnergy * 0.18);
          p.mesh.scale.set(s, s, 1);
          p.mesh.material.opacity = Math.min(1, ratio * 1.5);
        });

        // 5. Phase 3+: BIG Centered 4-Layer Pop-Out Diorama, Holo Sheen, Mystery Peel & Gyro Parallax
        if (state.phase >= 3) {
          state.cardElapsed += dt;
          const riseT = Math.min(1, state.cardElapsed / 0.78);
          const riseEase = easeOutBack(riseT);

          const bob = (state.currentZoom <= 1.25 && !state.dragging && !state.pinching)
            ? Math.sin(state.cardElapsed * 1.8) * 0.016
            : 0;
          const cardY = -0.35 + (0.02 - (-0.35)) * Math.min(1.04, riseEase) + (riseT >= 1 ? bob : 0);
          const baseRiseScale = Math.max(0.001, Math.min(1.02, riseEase));
          const finalCardScale = baseRiseScale * state.currentZoom;

          dom.giftCardRig.object3D.position.set(0, cardY, 0.04);
          dom.giftCardRig.object3D.scale.set(finalCardScale, finalCardScale, finalCardScale);

          if (state.flipAnimTargetY !== null) {
            const diff = state.flipAnimTargetY - state.cardRotY;
            state.cardRotY += diff * (1 - Math.exp(-9.5 * dt));
            state.cardRotX += (0 - state.cardRotX) * (1 - Math.exp(-7 * dt));
            if (Math.abs(diff) < 0.006) {
              state.cardRotY = state.flipAnimTargetY;
              state.flipAnimTargetY = null;
            }
          } else if (!state.dragging && !state.pinching) {
            if (!state.userInteracted) {
              // Graceful 3D parallax showcase sway (±11°) so the 4 depth layers gleam immediately!
              const targetSwayY = Math.sin(state.cardElapsed * 1.35) * 0.19;
              const targetSwayX = Math.cos(state.cardElapsed * 0.95) * 0.05;
              state.cardRotY += (targetSwayY - state.cardRotY) * (1 - Math.exp(-4.5 * dt));
              state.cardRotX += (targetSwayX - state.cardRotX) * (1 - Math.exp(-4.5 * dt));
            } else {
              state.cardRotY += state.cardVelY * dt;
              state.cardVelY *= Math.exp(-4.2 * dt);
              state.cardRotX += state.cardVelX * dt;
              state.cardVelX *= Math.exp(-5.2 * dt);
            }
          }
          state.cardRotX = Math.max(-0.85, Math.min(0.85, state.cardRotX));

          // Blend subtle gyroscope tilt for living 3D spatial hologram depth
          const effectiveRotX = Math.max(-0.92, Math.min(0.92, state.cardRotX + state.gyroX));
          const effectiveRotY = state.cardRotY + state.gyroY;

          cardEuler.set(effectiveRotX, effectiveRotY, state.cardRollZ, 'XYZ');
          dom.giftCardRig.object3D.quaternion.setFromEuler(cardEuler);

          // Update animated Holographic Foil Shimmer across Lotus's 500 card (~24fps throttled)
          if (state.usePopoutLayers && textures && textures.updateHoloShimmer && (time - state.lastHoloDrawTime > 42)) {
            state.lastHoloDrawTime = time;
            const facingFront = Math.cos(effectiveRotY) > 0.1;
            if (facingFront && !state.mysteryActive) {
              const sweep = ((tSec * 0.36 + effectiveRotY * 0.75 + effectiveRotX * 0.4) % 1 + 1) % 1;
              const intensity = 0.58 + state.beatEnergy * 0.42;
              textures.updateHoloShimmer(sweep, intensity);
            } else {
              textures.updateHoloShimmer(0.5, 0);
            }
          }

          // Animate Golden Mystery Seal peel-away dissolution
          if (state.mysteryPeeling) {
            state.mysteryPeelT += dt / 0.52;
            const pt = Math.min(1, state.mysteryPeelT);
            const e = easeOutCubic(pt);
            const s = 1 + e * 0.24;
            dom.layerMystery.object3D.scale.set(s, s, 1);
            dom.layerMystery.object3D.position.set(0, 0.08 * e, 0.172 + 0.09 * e);
            const mesh = dom.layerMystery.getObject3D('mesh');
            if (mesh && mesh.material) {
              mesh.material.opacity = Math.max(0, 1 - e);
            }
            if (pt >= 1) {
              state.mysteryPeeling = false;
              dom.layerMystery.setAttribute('visible', 'false');
            }
          } else if (state.mysteryActive) {
            // Subtle beckoning shimmer pulse on the mystery golden seal
            const pulse = 1 + Math.sin(tSec * 4.2) * 0.015 + state.beatEnergy * 0.012;
            dom.layerMystery.object3D.scale.set(pulse, pulse, 1);
          }

          // Update gentle floating 3D ambient sparkles (audio-reactive twinkle!)
          ambientSparkles.forEach((sp) => {
            const yLoop = (((sp.baseY + tSec * sp.speed + 0.7) % 1.45) - 0.72);
            const xSway = sp.baseX + Math.sin(tSec * 1.4 + sp.phase) * sp.drift;
            sp.mesh.position.set(xSway, yLoop, sp.baseZ);
            sp.mesh.rotation.z = tSec * 0.9 + sp.phase;
            const twinkle = 0.28 + 0.48 * Math.abs(Math.sin(tSec * 2.6 + sp.phase)) + state.beatEnergy * 0.24;
            sp.mesh.material.opacity = Math.min(0.95, twinkle);
          });
        }
      }
    });
  }

  /* ========================================================================
     4. Confetti Burst (canvas-confetti)
     ======================================================================== */
  function fireCelebrationConfetti(count = 72) {
    if (typeof window.confetti !== 'function') return;
    const colors = ['#00d2b4', '#f5c542', '#ffe694', '#ffffff', '#00a896'];
    try {
      window.confetti({
        particleCount: count,
        spread: 76,
        startVelocity: 42,
        origin: { x: 0.5, y: 0.56 },
        colors,
        zIndex: 35,
        disableForReducedMotion: false
      });

      if (count >= 65) {
        scheduleTimer(() => {
          window.confetti({
            particleCount: 40,
            angle: 60,
            spread: 58,
            origin: { x: 0.08, y: 0.65 },
            colors,
            zIndex: 35
          });
          window.confetti({
            particleCount: 40,
            angle: 120,
            spread: 58,
            origin: { x: 0.92, y: 0.65 },
            colors,
            zIndex: 35
          });
        }, 300);
      }
    } catch (_) {
      // Safe guard
    }
  }

  /* ========================================================================
     5. Interactive Reveal State Machine
     ======================================================================== */
  function updateChargeUI() {
    dom.chargeDots.forEach((dot, idx) => {
      dot.classList.toggle('lit', idx < state.boxCharge);
    });
    if (state.boxCharge === 0) {
      dom.tapOpenBtn.textContent = 'แตะหรือเขย่ากล่องเพื่อเปิด (0/3)';
    } else if (state.boxCharge === 1) {
      dom.tapOpenBtn.textContent = 'แตะอีกครั้ง! แสงกำลังพุ่งออก (1/3)';
    } else {
      dom.tapOpenBtn.textContent = 'อีกนิดเดียว! แตะเปิดเลย (2/3)';
    }
  }

  function spawnMiniChargeSparks() {
    for (let i = 0; i < 8; i++) {
      const p = burstParticles[i % burstParticles.length];
      if (!p) continue;
      p.x = (Math.random() - 0.5) * 0.24;
      p.y = 0.08;
      p.z = (Math.random() - 0.5) * 0.24;
      const angle = Math.random() * Math.PI * 2;
      const hSpeed = 0.35 + Math.random() * 0.55;
      p.vx = Math.cos(angle) * hSpeed;
      p.vy = 0.85 + Math.random() * 0.75;
      p.vz = Math.sin(angle) * hSpeed;
      p.life = 0.65 + Math.random() * 0.35;
      p.maxLife = p.life;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.visible = true;
    }
  }

  function chargeGiftBox() {
    if (state.phase !== 1) return;
    audio.ensureRunning();
    state.boxCharge += 1;
    state.boxBounceImpulse = 1.0;
    updateChargeUI();

    if (state.boxCharge >= MAX_CHARGE) {
      triggerPhase2Open();
    } else {
      audio.playBoxCharge(state.boxCharge);
      spawnMiniChargeSparks();
    }
  }

  function peelMysteryVeil() {
    if (!state.mysteryActive || state.mysteryPeeling) return;
    state.mysteryActive = false;
    state.mysteryPeeling = true;
    state.mysteryPeelT = 0;

    dom.mysteryPill.classList.add('hidden');
    dom.swipePill.classList.remove('hidden');

    // Reveal the real Lotus's 500 THB prize headline dramatically!
    const cfg = window.GIFT_CONFIG || {};
    dom.bannerLead.textContent = cfg.bannerLead || 'ยินดีด้วย! คุณได้รับ';
    dom.bannerPrize.textContent = cfg.bannerPrize || 'บัตรของขวัญโลตัส มูลค่า 500 บาท';

    audio.ensureRunning();
    audio.playMysteryPeel();
    launchFireworkShow(2, false);
  }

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

    const nearestFront = Math.round(state.cardRotY / (Math.PI * 2)) * Math.PI * 2;
    state.flipAnimTargetY = nearestFront;

    updateBannerCompactUI();
    if (withSound) audio.playButtonClick();
  }

  function reset3DObjects() {
    clearScheduledTimers();
    state.phase1Elapsed = 0;
    state.boxCharge = 0;
    state.boxBounceImpulse = 0;
    state.lastWobbleTickStep = -1;
    state.burstElapsed = 0;
    state.cardElapsed = 0;
    state.mysteryActive = false;
    state.mysteryPeeling = false;
    state.mysteryPeelT = 0;
    state.dragging = false;
    state.pinching = false;
    state.userInteracted = false;
    state.cardRotY = 0;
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
    updateChargeUI();

    dom.giftBoxRoot.object3D.position.set(0, 0, 0);
    dom.giftBoxRoot.object3D.rotation.set(0, 0, 0);
    dom.giftBoxRoot.object3D.scale.set(0.001, 0.001, 0.001);

    dom.boxLightRays.setAttribute('visible', 'false');
    dom.boxLightRays.object3D.scale.set(0.8, 0.01, 0.8);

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

    dom.layerMystery.setAttribute('visible', 'false');
    dom.layerMystery.object3D.position.set(0, 0, 0.172);
    dom.layerMystery.object3D.scale.set(1, 1, 1);
    const mMesh = dom.layerMystery.getObject3D('mesh');
    if (mMesh && mMesh.material) mMesh.material.opacity = 1;

    burstParticles.forEach((p) => {
      p.life = 0;
      p.mesh.visible = false;
    });
    fireworkParticles.forEach((p) => {
      p.life = 0;
      p.mesh.visible = false;
    });

    dom.ambientSparkles.setAttribute('visible', 'false');

    // Reset HUD transitions
    dom.prizeBanner.classList.remove('visible', 'compact');
    dom.mysteryPill.classList.add('hidden');
    dom.swipePill.classList.add('hidden');
    dom.lockPill.classList.add('hidden');
    if (dom.viewControls) dom.viewControls.classList.remove('visible');
    if (dom.rotate90Btn) dom.rotate90Btn.classList.remove('active');
    dom.actionBar.classList.remove('visible');
    dom.revealHud.classList.add('hidden');
  }

  function startPhase1(fromMagicKey = false) {
    reset3DObjects();
    state.phase = 1;
    state.freeMode = true;
    state.stageAttach = state.mode === 'camera' ? 'camera-float' : 'studio';

    dom.scanningHud.classList.add('hidden');
    dom.phase1Hud.classList.remove('hidden');
    dom.touchStage.classList.remove('hidden');
    dom.giftStage.setAttribute('visible', 'true');

    audio.ensureRunning();
    audio.startBGM(0.45);
    if (fromMagicKey) {
      triggerMagicPortalAtCard();
      audio.playPortalUnlock();
    } else {
      audio.playBoxAppear();
    }
  }

  function triggerPhase2Open() {
    if (state.phase !== 1) return;
    state.phase = 2;
    state.burstElapsed = 0;
    state.boxCharge = MAX_CHARGE;
    updateChargeUI();

    dom.phase1Hud.classList.add('hidden');
    audio.ensureRunning();

    // Launch 3D star burst particles
    burstParticles.forEach((p) => {
      p.x = (Math.random() - 0.5) * 0.14;
      p.y = 0.02;
      p.z = (Math.random() - 0.5) * 0.14;
      const angle = Math.random() * Math.PI * 2;
      const hSpeed = 0.55 + Math.random() * 1.05;
      p.vx = Math.cos(angle) * hSpeed;
      p.vy = 1.2 + Math.random() * 1.15;
      p.vz = Math.sin(angle) * hSpeed;
      p.maxLife = 1.15 + Math.random() * 0.65;
      p.life = p.maxLife;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.visible = true;
    });

    audio.playOpenFanfare();
    fireCelebrationConfetti(75);
    launchFireworkShow(2, false);

    scheduleTimer(startPhase3Card, 480);
  }

  function startPhase3Card() {
    if (state.phase < 2) return;
    state.phase = 3;
    state.cardElapsed = 0;
    state.freeMode = true;
    if (state.mode === 'camera') {
      state.stageAttach = 'camera-float';
    }

    configureCardModeVisuals();
    dom.giftCardRig.setAttribute('visible', 'true');
    dom.ambientSparkles.setAttribute('visible', 'true');
    dom.revealHud.classList.remove('hidden');

    const cfg = window.GIFT_CONFIG || {};
    const useMystery = state.usePopoutLayers && isMysteryEnabled();

    if (useMystery) {
      state.mysteryActive = true;
      state.mysteryPeeling = false;
      state.mysteryPeelT = 0;
      dom.layerMystery.setAttribute('visible', 'true');
      dom.layerMystery.object3D.position.set(0, 0, 0.172);
      dom.layerMystery.object3D.scale.set(1, 1, 1);
      const mMesh = dom.layerMystery.getObject3D('mesh');
      if (mMesh && mMesh.material) mMesh.material.opacity = 1;

      // Tease mystery before peeling so revealing 500 feels magical!
      dom.bannerLead.textContent = 'คุณได้รับของขวัญปีใหม่สุดพิเศษ';
      dom.bannerPrize.textContent = 'แตะที่บัตรสีทองเพื่อเปิดลุ้นรางวัล ✨';

      // Auto-peel gracefully if user just watches without tapping
      scheduleTimer(() => {
        if (state.mysteryActive) peelMysteryVeil();
      }, MYSTERY_AUTO_PEEL_MS);
    } else {
      state.mysteryActive = false;
      dom.layerMystery.setAttribute('visible', 'false');
      dom.bannerLead.textContent = cfg.bannerLead || 'ยินดีด้วย! คุณได้รับ';
      dom.bannerPrize.textContent = cfg.bannerPrize || 'บัตรของขวัญโลตัส มูลค่า 500 บาท';
    }

    requestAnimationFrame(() => {
      dom.prizeBanner.classList.add('visible');
      if (useMystery) {
        dom.mysteryPill.classList.remove('hidden');
        dom.swipePill.classList.add('hidden');
      } else {
        dom.mysteryPill.classList.add('hidden');
        dom.swipePill.classList.remove('hidden');
      }
      updateLockPillVisibility();
      updateBannerCompactUI();
    });

    scheduleTimer(startPhase4Controls, 550);
  }

  function startPhase4Controls() {
    if (state.phase < 3) return;
    state.phase = 4;
    if (dom.viewControls) dom.viewControls.classList.add('visible');
    dom.actionBar.classList.add('visible');
  }

  function updateLockPillVisibility() {
    if (state.mode === 'camera' && !state.demoCameraActive && state.stageAttach === 'camera-float' && state.phase >= 2) {
      dom.lockPill.classList.remove('hidden');
    } else {
      dom.lockPill.classList.add('hidden');
    }
  }

  /* ========================================================================
     6. Gyroscope Parallax & Phone Shake Detection (Graceful iOS/Android)
     ======================================================================== */
  function attachMotionSensors() {
    // Subtle 3D Gyroscope parallax on tilt
    window.addEventListener('deviceorientation', (e) => {
      if (state.phase < 3 || state.dragging || state.pinching) return;
      if (typeof e.gamma !== 'number' || typeof e.beta !== 'number') return;

      if (state.gyroBaseBeta === null) {
        state.gyroBaseBeta = e.beta;
      }
      const dGamma = Math.max(-35, Math.min(35, e.gamma));
      const dBeta = Math.max(-25, Math.min(25, e.beta - state.gyroBaseBeta));

      state.gyroTargetY = (dGamma / 35) * 0.24;
      state.gyroTargetX = (dBeta / 25) * 0.14;
    });

    // Shake phone in Phase 1 to charge & open gift box!
    window.addEventListener('devicemotion', (e) => {
      if (state.phase !== 1) return;
      const acc = e.accelerationIncludingGravity || e.acceleration;
      if (!acc) return;
      const mag = Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0);
      const now = performance.now();
      // Earth gravity is ~9.8; crisp shake exceeds ~19.5 m/s²
      if (mag > 19.5 && now - state.lastShakeTime > 420) {
        state.lastShakeTime = now;
        chargeGiftBox();
      }
    });
  }

  function requestMotionPermissionsIfSupported() {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        DeviceOrientationEvent.requestPermission().catch(() => {});
      }
      if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        DeviceMotionEvent.requestPermission().catch(() => {});
      }
    } catch (_) {
      // Safe ignore on unsupported browsers
    }
  }

  /* ========================================================================
     7. Multi-Touch Controls (Tap Charge / Peel Mystery / 360° Rotate / Pinch / Twist / Pan)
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
        chargeGiftBox();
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
        if (state.mysteryActive) peelMysteryVeil();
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
          // Swiping across the mystery foil also peels it cleanly!
          if (state.mysteryActive) peelMysteryVeil();
        }

        state.cardRotY += dx * 0.011;
        state.cardRotX += dy * 0.008;
        state.cardVelY = dx * 0.13;
        state.cardVelX = dy * 0.06;
      } else if (activePointers.size >= 2) {
        const m = getTwoPointerMetrics();
        if (pinchState.dist > 8 && m.dist > 8) {
          const ratio = m.dist / pinchState.dist;
          state.targetZoom = Math.max(MIN_ZOOM, Math.min(getMaxZoom(), state.targetZoom * ratio));

          let dAngle = m.angle - pinchState.angle;
          if (dAngle > Math.PI) dAngle -= Math.PI * 2;
          if (dAngle < -Math.PI) dAngle += Math.PI * 2;
          state.targetRollZ -= dAngle;

          const diff90 = state.targetRollZ - (-Math.PI / 2);
          const distFromNeg90 = Math.abs(Math.atan2(Math.sin(diff90), Math.cos(diff90)));
          state.isRotated90 = distFromNeg90 < 0.35;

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
        if (state.mysteryActive) {
          peelMysteryVeil();
        } else {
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
      }

      activePointers.delete(e.pointerId);

      if (activePointers.size === 1) {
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
     8. Photo Snapshot & Share Composer (Live Camera + 3D Scene + Luxury Frame)
     ======================================================================== */
  async function capturePhotoSnapshot() {
    audio.ensureRunning();
    audio.playCameraShutter();

    // Quick camera shutter flash animation
    dom.shutterFlash.classList.add('flash');
    setTimeout(() => dom.shutterFlash.classList.remove('flash'), 120);

    try {
      // Force one fresh WebGL render right before reading pixels
      if (dom.scene && dom.scene.renderer && dom.scene.object3D && dom.scene.camera) {
        dom.scene.renderer.render(dom.scene.object3D, dom.scene.camera);
      }

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const vw = Math.max(320, window.innerWidth || 390);
      const vh = Math.max(480, window.innerHeight || 844);
      const outW = Math.round(vw * dpr);
      const outH = Math.round(vh * dpr);

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');

      // 1. Draw live camera <video> (cover-cropped 1:1 with viewport) OR velvet emerald studio backdrop
      let videoEl = null;
      if (state.demoCameraActive && dom.demoCameraVideo) {
        videoEl = dom.demoCameraVideo;
      } else if (state.mode === 'camera') {
        const videos = Array.from(document.querySelectorAll('video'));
        videoEl = videos.find((v) => v !== dom.demoCameraVideo && v.readyState >= 2 && v.videoWidth > 0) || null;
      }
      if (videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
        const vidAspect = videoEl.videoWidth / videoEl.videoHeight;
        const viewAspect = outW / outH;
        let dw, dh, dx, dy;
        if (vidAspect > viewAspect) {
          dh = outH;
          dw = dh * vidAspect;
          dx = (outW - dw) / 2;
          dy = 0;
        } else {
          dw = outW;
          dh = dw / vidAspect;
          dx = 0;
          dy = (outH - dh) / 2;
        }
        ctx.drawImage(videoEl, dx, dy, dw, dh);
      } else {
        const bg = ctx.createLinearGradient(0, 0, outW * 0.2, outH);
        bg.addColorStop(0, '#042e29');
        bg.addColorStop(0.55, '#021b18');
        bg.addColorStop(1, '#010e0c');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, outW, outH);
      }

      // 2. Draw 3D WebGL canvas right over the live camera
      const glCanvas = dom.scene && dom.scene.canvas;
      if (glCanvas) {
        ctx.drawImage(glCanvas, 0, 0, outW, outH);
      }

      // 3. Draw luxury champagne-gold souvenir frame & New Year 2027 caption
      const pad = Math.round(24 * dpr);
      ctx.strokeStyle = 'rgba(242, 207, 120, 0.72)';
      ctx.lineWidth = Math.max(2, Math.round(2.5 * dpr));
      ctx.strokeRect(pad, pad, outW - pad * 2, outH - pad * 2);

      // Top & bottom subtle gradient vignettes for legible typography
      const topGrad = ctx.createLinearGradient(0, 0, 0, Math.round(115 * dpr));
      topGrad.addColorStop(0, 'rgba(1, 18, 16, 0.74)');
      topGrad.addColorStop(1, 'rgba(1, 18, 16, 0)');
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, outW, Math.round(115 * dpr));

      const botGrad = ctx.createLinearGradient(0, outH - Math.round(135 * dpr), 0, outH);
      botGrad.addColorStop(0, 'rgba(1, 18, 16, 0)');
      botGrad.addColorStop(1, 'rgba(1, 18, 16, 0.82)');
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, outH - Math.round(135 * dpr), outW, Math.round(135 * dpr));

      const cfg = window.GIFT_CONFIG || {};
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.fillStyle = '#fff3c4';
      ctx.font = `700 ${Math.round(14 * dpr)}px "Cormorant Garamond", Georgia, serif`;
      ctx.fillText(cfg.bannerEyebrow || 'HAPPY NEW YEAR 2027', outW / 2, Math.round(52 * dpr));

      ctx.fillStyle = '#a4fff0';
      ctx.font = `700 ${Math.round(17 * dpr)}px "Prompt", sans-serif`;
      ctx.fillText(cfg.bannerPrize || 'บัตรของขวัญโลตัส มูลค่า 500 บาท', outW / 2, outH - Math.round(74 * dpr));

      ctx.fillStyle = 'rgba(255, 244, 204, 0.9)';
      ctx.font = `500 ${Math.round(12.5 * dpr)}px "Prompt", sans-serif`;
      ctx.fillText(cfg.snapshotCaption || 'สวัสดีปีใหม่ ๒๕๗๐ • HAPPY NEW YEAR 2027', outW / 2, outH - Math.round(46 * dpr));

      const dataUrl = canvas.toDataURL('image/png');
      state.snapshotUrl = dataUrl;
      state.snapshotBlob = null;

      dom.snapshotPreviewImg.src = dataUrl;
      dom.snapshotModal.classList.remove('hidden');

      state.snapshotBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    } catch (_) {
      showToast('ไม่สามารถบันทึกภาพได้ในขณะนี้ ลองจับภาพหน้าจอแทนได้เลยครับ', 3200);
    }
  }

  function downloadSnapshotFile() {
    if (!state.snapshotUrl) return;
    const a = document.createElement('a');
    a.href = state.snapshotUrl;
    a.download = 'happy-new-year-2027-gift.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('บันทึกรูปลงเครื่องเรียบร้อยแล้ว', 2600);
  }

  async function shareOrSaveSnapshot() {
    try {
      if (state.snapshotBlob && navigator.share && navigator.canShare) {
        const file = new File([state.snapshotBlob], 'happy-new-year-2027-gift.png', { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: 'ของขวัญปีใหม่ 2027',
            text: 'สวัสดีปีใหม่ ๒๕๗๐'
          });
          return;
        }
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
    downloadSnapshotFile();
  }

  /* ========================================================================
     9. Camera Lifecycle, Pre-flight Target Check & Fallback Studio Mode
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

  function stopCameraTrackerIfRunning() {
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

  function stopDemoLiveCamera() {
    if (state.demoCameraStream) {
      try {
        state.demoCameraStream.getTracks().forEach((t) => t.stop());
      } catch (_) {
        // Ignore track stop errors
      }
      state.demoCameraStream = null;
    }
    if (dom.demoCameraVideo) {
      dom.demoCameraVideo.srcObject = null;
      dom.demoCameraVideo.classList.add('hidden');
    }
    state.demoCameraActive = false;
  }

  async function startDemoLiveCamera() {
    if (!dom.demoCameraVideo || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return false;
    }
    if (state.demoCameraActive && state.demoCameraStream) {
      dom.demoCameraVideo.classList.remove('hidden');
      dom.studioBackdrop.classList.add('hidden');
      return true;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false
      });
      state.demoCameraStream = stream;
      state.demoCameraActive = true;
      dom.demoCameraVideo.setAttribute('playsinline', '');
      dom.demoCameraVideo.muted = true;
      dom.demoCameraVideo.srcObject = stream;
      dom.demoCameraVideo.classList.remove('hidden');
      dom.studioBackdrop.classList.add('hidden');
      try {
        await dom.demoCameraVideo.play();
      } catch (_) {
        // Autoplay may already be playing
      }
      return true;
    } catch (_) {
      stopDemoLiveCamera();
      return false;
    }
  }

  async function enterStudioFallbackMode(reasonToast, options = {}) {
    stopCameraTrackerIfRunning();
    const preferLiveCamera = Boolean(options && options.preferLiveCamera);

    let liveCamStarted = false;
    if (preferLiveCamera) {
      dom.startBtn.disabled = true;
      dom.startBtn.textContent = 'กำลังเตรียมกล้อง...';
      liveCamStarted = await startDemoLiveCamera();
      dom.startBtn.disabled = false;
      dom.startBtn.textContent = isStudioOnlyQuery ? 'แตะเพื่อเปิดของขวัญ' : 'แตะเพื่อเปิดกล้องดูของขวัญ';
    } else {
      stopDemoLiveCamera();
    }

    dom.landingScreen.classList.add('hidden');
    dom.scanningHud.classList.add('hidden');

    if (liveCamStarted) {
      state.mode = 'camera';
      state.stageAttach = 'camera-float';
      state.freeMode = true;
      dom.studioBackdrop.classList.add('hidden');
    } else {
      state.mode = 'studio';
      state.stageAttach = 'studio';
      state.freeMode = true;
      dom.studioBackdrop.classList.remove('hidden');
    }

    if (reasonToast) {
      showToast(reasonToast, 3600);
    }

    await initTextures();
    startPhase1(false);
  }

  async function startLiveCameraMode() {
    stopDemoLiveCamera();
    dom.startBtn.disabled = true;
    dom.startBtn.textContent = 'กำลังเตรียมกล้อง...';

    await initTextures();

    const hasCameraApi = Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    if (!hasCameraApi) {
      dom.startBtn.disabled = false;
      dom.startBtn.textContent = 'แตะเพื่อเปิดกล้องรับของขวัญ';
      await enterStudioFallbackMode('เปิดกล้องไม่ได้ — เปิดโหมดรับของขวัญสำรองให้แล้วครับ');
      return;
    }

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
      state.mode = 'camera';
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
     10. Scene & UI Event Wiring
     ======================================================================== */
  function attachSceneEvents() {
    registerSmartAnimatorComponent();

    const onSceneLoaded = () => {
      if (!dom.giftStage.hasAttribute('gift-stage-controller')) {
        dom.giftStage.setAttribute('gift-stage-controller', '');
      }
      disableFrustumCulling(dom.giftStage);
      disableFrustumCulling(dom.portalGroup);
      initTextures().catch(() => {});
    };

    if (dom.scene.hasLoaded) {
      onSceneLoaded();
    } else {
      dom.scene.addEventListener('loaded', onSceneLoaded, { once: true });
    }

    dom.scene.addEventListener('arReady', () => {
      audio.ensureRunning();
    });

    dom.scene.addEventListener('arError', () => {
      if (state.mode === 'camera' && state.phase === 0) {
        enterStudioFallbackMode('เปิดกล้องไม่สำเร็จ — สลับเข้าโหมดของขวัญสำรองให้แล้วครับ');
      }
    });

    // Printed A6 Card = Magic Key! One scan unlocks the golden portal & launches full-screen gift!
    dom.arTarget.addEventListener('targetFound', () => {
      if (state.mode !== 'camera') return;
      state.targetVisible = true;
      audio.ensureRunning();

      if (state.phase === 0) {
        startPhase1(true);
      }
    });

    // Moving away from the A6 card NEVER hides the gift or stops the music!
    dom.arTarget.addEventListener('targetLost', () => {
      if (state.mode !== 'camera') return;
      state.targetVisible = false;
      audio.ensureRunning();
      updateLockPillVisibility();
    });

    // Audio-reactive music beat hook
    audio.onBeat(({ isDownbeat }) => {
      state.beatEnergy = isDownbeat ? 1.0 : 0.62;
    });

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

    attachMotionSensors();
  }

  function updateMuteButtonUI() {
    const muted = audio.isMuted();
    dom.muteBtn.textContent = muted ? 'เปิดเสียง 🔇' : 'ปิดเสียง 🔊';
  }

  function attachUIEvents() {
    dom.startBtn.addEventListener('click', () => {
      audio.unlock();
      audio.playButtonClick();
      audio.startBGM(0.45);
      requestMotionPermissionsIfSupported();

      if (isDemoQuery) {
        enterStudioFallbackMode(undefined, { preferLiveCamera: !isStudioOnlyQuery });
      } else {
        startLiveCameraMode();
      }
    });

    dom.fallbackBtn.addEventListener('click', () => {
      audio.unlock();
      audio.playButtonClick();
      if (state.mode === 'camera' && state.arStarted) {
        // Keep the live MindAR camera passthrough running behind the 3D gift!
        startPhase1(false);
      } else {
        enterStudioFallbackMode(undefined, { preferLiveCamera: true });
      }
    });

    dom.tapOpenBtn.addEventListener('click', () => {
      audio.unlock();
      chargeGiftBox();
    });

    if (dom.mysteryPill) {
      dom.mysteryPill.addEventListener('click', () => {
        audio.ensureRunning();
        peelMysteryVeil();
      });
    }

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
        if (state.mysteryActive) peelMysteryVeil();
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
        if (state.mysteryActive) peelMysteryVeil();
        state.userInteracted = true;
        state.isRotated90 = !state.isRotated90;
        state.targetRollZ = state.isRotated90 ? -Math.PI / 2 : 0;
        state.targetPanX = 0;
        state.targetPanY = 0;
        if (state.isRotated90) {
          state.targetZoom = Math.min(state.targetZoom, 1.35);
          if (state.targetZoom < 1.0) state.targetZoom = 1.0;
        }
        updateBannerCompactUI();
      });
    }

    if (dom.fireworkBtn) {
      dom.fireworkBtn.addEventListener('click', () => {
        audio.ensureRunning();
        launchFireworkShow(2, true);
      });
    }

    if (dom.resetViewBtn) {
      dom.resetViewBtn.addEventListener('click', () => {
        audio.ensureRunning();
        resetViewTransform(true);
      });
    }

    if (dom.snapshotBtn) {
      dom.snapshotBtn.addEventListener('click', () => {
        capturePhotoSnapshot();
      });
    }

    if (dom.snapshotCloseX) {
      dom.snapshotCloseX.addEventListener('click', () => {
        dom.snapshotModal.classList.add('hidden');
      });
    }

    if (dom.snapshotModal) {
      dom.snapshotModal.addEventListener('click', (e) => {
        if (e.target === dom.snapshotModal) {
          dom.snapshotModal.classList.add('hidden');
        }
      });
    }

    if (dom.snapshotShareBtn) {
      dom.snapshotShareBtn.addEventListener('click', () => {
        shareOrSaveSnapshot();
      });
    }

    if (dom.snapshotDownloadBtn) {
      dom.snapshotDownloadBtn.addEventListener('click', () => {
        downloadSnapshotFile();
      });
    }

    dom.replayBtn.addEventListener('click', () => {
      audio.unlock();
      audio.playButtonClick();
      startPhase1(false);
    });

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
      dom.startBtn.textContent = isStudioOnlyQuery
        ? 'แตะเพื่อเปิดของขวัญ'
        : 'แตะเพื่อเปิดกล้องดูของขวัญ';
    }

    window.addEventListener('pagehide', stopDemoLiveCamera);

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
