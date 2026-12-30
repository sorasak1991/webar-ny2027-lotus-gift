/**
 * WebAR New Year 2027 (2570) — Lotus's Gift Card 500 THB Controller
 * Handles:
 *  - Strict In-App Browser detection (LINE, Facebook, Instagram, Messenger, TikTok)
 *  - Pre-flight assets/targets.mind validation + soft Fallback 3D switch
 *  - MindAR 1.2.5 + A-Frame 1.5.0 manual lifecycle + Hybrid Smart Lock-On
 *  - 4-Phase Reveal Sequence (Wobble -> Burst+Confetti+Fanfare -> 3D Card -> Twist Hint)
 *  - Interactive Touch/Mouse drag-to-rotate with smooth inertia in Phase 3–4
 *  - Instant ?demo=true test mode (zero camera needed)
 */
(function () {
  'use strict';

  const AUTO_OPEN_MS = 2500;
  const PARTICLE_COUNT = 24;

  // Query parameters
  const params = new URLSearchParams(window.location.search);
  const isDemoQuery = params.get('demo') === 'true' || params.get('demo') === '1';
  const forceInAppPreview = params.get('previewInApp'); // optional test helper: 'line' | 'fb'

  // State machine
  const state = {
    mode: 'idle',        // 'idle' | 'ar' | 'studio'
    phase: 0,            // 0: idle/scanning, 1: box wobble, 2: burst, 3: card reveal, 4: hint shown
    targetVisible: false,
    stageAttach: 'studio', // 'ar' | 'camera-float' | 'studio'
    texturesReady: false,
    arStarted: false,
    phase1Elapsed: 0,
    phase1StartTime: 0,
    lastWobbleTickStep: -1,
    burstElapsed: 0,
    cardElapsed: 0,
    // Touch/Mouse drag-to-rotate state for 3D Lotus's Gift Card
    dragging: false,
    lastPointerX: 0,
    lastPointerY: 0,
    cardRotY: 0,
    cardRotX: 0,
    cardVelY: 0,
    cardVelX: 0,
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
     3. Smart Framing & Hybrid AR Lock-On Component (Runs every A-Frame tick)
     ======================================================================== */
  function getCameraFloatPose() {
    const w = window.innerWidth || 375;
    const h = window.innerHeight || 812;
    const aspect = w / h;
    const isReveal = state.phase >= 3;

    // Wide 16:10 luxury gold frame (1.32 x 0.825): fills ~86% of portrait phone width cleanly!
    if (aspect < 0.72) {
      return {
        posY: isReveal ? -0.66 : -0.42,
        posZ: isReveal ? -2.72 : -2.55,
        scale: aspect < 0.5 ? (isReveal ? 0.94 : 0.88) : (isReveal ? 1.0 : 0.92)
      };
    }
    return {
      posY: isReveal ? -0.68 : -0.46,
      posZ: isReveal ? -2.52 : -2.40,
      scale: isReveal ? 1.06 : 0.98
    };
  }

  function registerSmartAnimatorComponent() {
    if (!window.AFRAME || window.AFRAME.components['gift-stage-controller']) return;

    const THREE = window.THREE;
    // Rotate +90° around X so box's +Y points straight OUT (+Z) of the flat AR card
    const arUprightOffset = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
    const floatTiltQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.11, 0, 0));
    const tmpPos = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();
    const tmpScale = new THREE.Vector3();
    const camPos = new THREE.Vector3();
    const camQuat = new THREE.Quaternion();
    const localOffset = new THREE.Vector3();
    let snappedOnce = false;

    window.AFRAME.registerComponent('gift-stage-controller', {
      tick: function (time, deltaMs) {
        const dt = Math.min((deltaMs || 16) / 1000, 0.05);
        const stageObj = dom.giftStage.object3D;

        if (state.phase === 0) {
          snappedOnce = false;
          return;
        }

        // 1. Update Stage Transform (AR Target vs Camera Float / Studio)
        const camObj = dom.camera.object3D;
        const targetObj = dom.arTarget.object3D;

        if (state.stageAttach === 'ar' && state.targetVisible) {
          targetObj.updateMatrixWorld(true);
          targetObj.matrixWorld.decompose(tmpPos, tmpQuat, tmpScale);
          tmpQuat.multiply(arUprightOffset);
          // Scale nicely relative to MindAR unit-width target
          tmpScale.multiplyScalar(0.86);

          if (!snappedOnce) {
            stageObj.position.copy(tmpPos);
            stageObj.quaternion.copy(tmpQuat);
            stageObj.scale.copy(tmpScale);
            snappedOnce = true;
          } else {
            const alpha = 1 - Math.exp(-14 * dt);
            stageObj.position.lerp(tmpPos, alpha);
            stageObj.quaternion.slerp(tmpQuat, alpha);
            stageObj.scale.lerp(tmpScale, alpha);
          }
        } else {
          // Camera-float (Hybrid Smart Lock-On over live camera) or Studio 3D mode
          const pose = getCameraFloatPose();
          camObj.updateMatrixWorld(true);
          camObj.getWorldPosition(camPos);
          camObj.getWorldQuaternion(camQuat);

          localOffset.set(0, pose.posY, pose.posZ).applyQuaternion(camQuat);
          tmpPos.copy(camPos).add(localOffset);
          tmpQuat.copy(camQuat).multiply(floatTiltQuat);
          tmpScale.set(pose.scale, pose.scale, pose.scale);

          if (!snappedOnce) {
            stageObj.position.copy(tmpPos);
            stageObj.quaternion.copy(tmpQuat);
            stageObj.scale.copy(tmpScale);
            snappedOnce = true;
          } else {
            const alpha = 1 - Math.exp(-8.5 * dt);
            stageObj.position.lerp(tmpPos, alpha);
            stageObj.quaternion.slerp(tmpQuat, alpha);
            stageObj.scale.lerp(tmpScale, alpha);
          }
        }

        // 2. Subtle Golden Aura Pulse & Slow Rotation
        const tSec = time / 1000;
        const auraScale = 1 + Math.sin(tSec * 3.4) * 0.08;
        dom.auraFloor.object3D.rotation.z = tSec * 0.45;
        dom.auraFloor.object3D.scale.set(auraScale, auraScale, 1);
        dom.auraBack.object3D.rotation.z = -tSec * 0.35;
        dom.auraRing.object3D.scale.set(1 + Math.sin(tSec * 4) * 0.05, 1 + Math.sin(tSec * 4) * 0.05, 1);

        // Moving subtle highlight light for specular shimmer on the card
        dom.keyLight.object3D.position.set(
          Math.sin(tSec * 0.9) * 1.9,
          2.2,
          2.6 + Math.cos(tSec * 0.9) * 0.5
        );

        // 3. Phase 1: Box Wobble + Pop-in + 2.5s Countdown
        if (state.phase === 1) {
          // Pause countdown only if in strict AR Phase 1 and card temporarily lost
          const shouldAdvance = state.mode === 'studio' || state.targetVisible;
          if (shouldAdvance) {
            state.phase1Elapsed += deltaMs || 16;
          }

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

          // Gentle wobble rattle sound ticks at 0.65s, 1.3s, 1.95s
          const tickStep = Math.floor(state.phase1Elapsed / 650);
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

          // Gently scale box base down a touch once the giant 3D portrait rises so portrait is the hero!
          const targetBoxScale = state.phase >= 3 ? 0.72 : 1.0;
          const curScale = dom.giftBoxRoot.object3D.scale.x || 1;
          const nextBoxScale = curScale + (targetBoxScale - curScale) * (1 - Math.exp(-6 * dt));
          dom.giftBoxRoot.object3D.rotation.z *= Math.exp(-10 * dt);
          dom.giftBoxRoot.object3D.position.y *= Math.exp(-8 * dt);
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

        // 5. Phase 3+: BIG Half-Body Portrait Standee Rise, Floating Bob, Smooth 360° Spin & Swipe Inertia
        if (state.phase >= 3) {
          state.cardElapsed += dt;
          const riseT = Math.min(1, state.cardElapsed / 0.85);
          const riseEase = easeOutBack(riseT);

          // Wide luxury portrait rises cleanly ABOVE the open gift box (y=0.92) so bottom frame never clips the box!
          const bob = Math.sin(state.cardElapsed * 1.9) * 0.024;
          const cardY = 0.36 + (0.92 - 0.36) * Math.min(1.05, riseEase) + (riseT >= 1 ? bob : 0);
          const cardS = Math.max(0.001, Math.min(1.04, riseEase));

          dom.giftCardRig.object3D.position.set(0, cardY, 0.06);
          dom.giftCardRig.object3D.scale.set(cardS, cardS, cardS);

          if (!state.dragging) {
            // Smooth graceful 360° auto-spin (slows delicately when facing front so her smile & Lotus's 500 shine!)
            const frontBias = 0.22 + 0.28 * (1 - Math.max(0, Math.cos(state.cardRotY)));
            state.cardRotY += (frontBias + state.cardVelY) * dt;
            state.cardVelY *= Math.exp(-3.8 * dt);
            state.cardRotX += state.cardVelX * dt;
            state.cardVelX *= Math.exp(-5.0 * dt);
            state.cardRotX += (0.03 - state.cardRotX) * (1 - Math.exp(-2.8 * dt));
          }
          state.cardRotX = Math.max(-0.46, Math.min(0.46, state.cardRotX));

          dom.giftCardRig.object3D.rotation.set(state.cardRotX, state.cardRotY, 0);

          // Show floating 3D Thai Canvas Plaque only when anchored in physical card mode
          const showPlaque = state.stageAttach === 'ar';
          dom.thaiPlaque.setAttribute('visible', showPlaque ? 'true' : 'false');
          if (showPlaque) {
            const plaqueT = Math.min(1, Math.max(0, (state.cardElapsed - 0.22) / 0.65));
            const plaqueScale = Math.max(0.001, easeOutBack(plaqueT));
            dom.thaiPlaque.object3D.scale.set(plaqueScale, plaqueScale, plaqueScale);
            dom.thaiPlaque.object3D.position.set(0, 1.54 + Math.sin(state.cardElapsed * 1.9 + 0.8) * 0.018, 0.03);
          }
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
     5. 4-Phase Reveal State Machine
     ======================================================================== */
  function reset3DObjects() {
    clearScheduledTimers();
    state.phase1Elapsed = 0;
    state.lastWobbleTickStep = -1;
    state.burstElapsed = 0;
    state.cardElapsed = 0;
    state.dragging = false;
    state.cardRotY = -0.35; // Starts slightly angled so front Lotus's 500฿ greets viewer immediately
    state.cardRotX = 0.04;
    state.cardVelY = 0;
    state.cardVelX = 0;

    dom.autoOpenFill.style.width = '0%';
    dom.giftBoxRoot.object3D.position.set(0, 0, 0);
    dom.giftBoxRoot.object3D.rotation.set(0, 0, 0);
    dom.giftBoxRoot.object3D.scale.set(0.001, 0.001, 0.001);

    dom.boxLid.setAttribute('visible', 'true');
    dom.boxLid.object3D.position.set(0, 0.475, 0);
    dom.boxLid.object3D.rotation.set(0, 0, 0);
    dom.boxLid.object3D.scale.set(1, 1, 1);

    dom.giftCardRig.setAttribute('visible', 'false');
    dom.giftCardRig.object3D.position.set(0, 0.34, 0);
    dom.giftCardRig.object3D.rotation.set(0, -0.35, 0);
    dom.giftCardRig.object3D.scale.set(0.001, 0.001, 0.001);

    dom.thaiPlaque.setAttribute('visible', 'false');
    dom.thaiPlaque.object3D.scale.set(0.001, 0.001, 0.001);

    particles.forEach((p) => {
      p.life = 0;
      p.el.setAttribute('visible', 'false');
    });

    // Reset HUD transitions
    dom.prizeBanner.classList.remove('visible');
    dom.swipePill.classList.add('hidden');
    dom.lockPill.classList.add('hidden');
    dom.actionBar.classList.remove('visible');
    dom.revealHud.classList.add('hidden');
  }

  function startPhase1() {
    reset3DObjects();
    state.phase = 1;

    dom.scanningHud.classList.add('hidden');
    dom.phase1Hud.classList.remove('hidden');
    dom.touchStage.classList.remove('hidden');

    if (state.mode === 'ar') {
      state.stageAttach = state.targetVisible ? 'ar' : 'camera-float';
    } else {
      state.stageAttach = 'studio';
    }

    dom.giftStage.setAttribute('visible', 'true');
    // Start or keep continuous luxury festive music gently playing
    audio.startBGM(0.42);
    audio.playBoxAppear();
  }

  function triggerPhase2Open() {
    if (state.phase !== 1) return;
    state.phase = 2;
    state.burstElapsed = 0;

    dom.phase1Hud.classList.add('hidden');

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

    // Advance to Phase 3 (3D Lotus's Gift Card Reveal)
    scheduleTimer(startPhase3Card, 480);
  }

  function startPhase3Card() {
    if (state.phase < 2) return;
    state.phase = 3;
    state.cardElapsed = 0;

    dom.giftCardRig.setAttribute('visible', 'true');
    dom.thaiPlaque.setAttribute('visible', state.stageAttach === 'ar' ? 'true' : 'false');
    dom.revealHud.classList.remove('hidden');

    // Slight frame delay so CSS transitions animate cleanly
    requestAnimationFrame(() => {
      dom.prizeBanner.classList.add('visible');
      dom.swipePill.classList.remove('hidden');
      updateLockPillVisibility();
    });

    // Show Replay & Mute action bar cleanly after portrait settles (no bottom hint box)
    scheduleTimer(startPhase4Controls, 950);
  }

  function startPhase4Controls() {
    if (state.phase < 3) return;
    state.phase = 4;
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
     6. Interactive Touch / Pointer Gestures (Tap Box & Swipe-Rotate Card)
     ======================================================================== */
  function setupTouchControls() {
    const stage = dom.touchStage;

    stage.addEventListener('pointerdown', (e) => {
      if (state.phase === 1) {
        triggerPhase2Open();
        return;
      }
      if (state.phase >= 3) {
        state.dragging = true;
        state.lastPointerX = e.clientX;
        state.lastPointerY = e.clientY;
        state.cardVelY = 0;
        state.cardVelX = 0;
        try {
          stage.setPointerCapture(e.pointerId);
        } catch (_) {
          // Safe ignore
        }
      }
    });

    stage.addEventListener('pointermove', (e) => {
      if (!state.dragging || state.phase < 3) return;
      const dx = e.clientX - state.lastPointerX;
      const dy = e.clientY - state.lastPointerY;
      state.lastPointerX = e.clientX;
      state.lastPointerY = e.clientY;

      state.cardRotY += dx * 0.012;
      state.cardRotX += dy * 0.007;
      state.cardVelY = dx * 0.14;
      state.cardVelX = dy * 0.06;
    });

    const endDrag = () => {
      state.dragging = false;
    };

    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);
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
      // Pre-warm canvas textures right after fonts load so reveal has zero lag
      initTextures().catch(() => {});
    };

    if (dom.scene.hasLoaded) {
      onSceneLoaded();
    } else {
      dom.scene.addEventListener('loaded', onSceneLoaded, { once: true });
    }

    // MindAR error event -> gracefully fall back to 3D mode
    dom.scene.addEventListener('arError', () => {
      if (state.mode === 'ar' && state.phase === 0) {
        enterStudioFallbackMode('เปิดกล้องไม่สำเร็จ — สลับเข้าโหมด 3D สำรองให้แล้วครับ');
      }
    });

    // MindAR Target Found -> Start Phase 1 OR smoothly re-anchor in Phase 2+
    dom.arTarget.addEventListener('targetFound', () => {
      if (state.mode !== 'ar') return;
      state.targetVisible = true;

      if (state.phase === 0) {
        state.stageAttach = 'ar';
        startPhase1();
      } else {
        // Hybrid Smart Lock-On: smoothly glide back onto the physical card!
        state.stageAttach = 'ar';
        if (state.phase === 1) {
          dom.giftStage.setAttribute('visible', 'true');
          dom.phase1Hud.classList.remove('hidden');
        }
        updateLockPillVisibility();
      }
    });

    // MindAR Target Lost -> Hybrid Smart Lock-On!
    dom.arTarget.addEventListener('targetLost', () => {
      if (state.mode !== 'ar') return;
      state.targetVisible = false;

      if (state.phase === 1) {
        // Before box opens: keep AR integrity; show friendly nudge if card leaves frame
        showToast('ส่องกล้องกลับไปที่การ์ด หรือแตะปุ่มเพื่อเปิดกล่องได้เลย!', 2200);
      } else if (state.phase >= 2) {
        // Phase 2+: NEVER disappear! Glide smoothly to floating center-screen over live camera
        state.stageAttach = 'camera-float';
        updateLockPillVisibility();
      }
    });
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
      audio.startBGM(0.42);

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

    // Phase 4 Replay button ("ดูอีกรอบ 🔄")
    dom.replayBtn.addEventListener('click', () => {
      audio.unlock();
      audio.playButtonClick();
      if (state.mode === 'ar' && !state.targetVisible) {
        state.stageAttach = 'camera-float';
      }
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
