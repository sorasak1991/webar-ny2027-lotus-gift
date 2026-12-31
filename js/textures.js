/**
 * High-DPI HTML5 Canvas Texture Generator for 3D Pop-Out New Year 2027 Gift Experience
 * Generates:
 *  - 4-Layer 3D Pop-Out Diorama textures (Inpainted Bokeh BG, Ornate Gold Shadowbox Frame,
 *    Out-of-Bounds Santa Cutout, Floating Lotus's 500 Card, Animated Holographic Foil Sheen,
 *    and Interactive Golden Mystery Seal covering the 500 card before reveal)
 *  - Classic 1-layer portrait front face (for 'classic' rollback mode or custom user photos)
 *  - Luxury Champagne-Gold & Velvet-Emerald New Year 2027 Back Face
 *  - Magic Key Portal Ring, Golden Aura Halo, and 3D Star/Firework Sparkle sprites
 */
(function (global) {
  'use strict';

  // Exact fitted Lotus's 500 Gift Card quad on the 1280 x 800 layered canvas
  const CARD_QUAD = {
    cx: 383.7,
    cy: 460.4,
    w: 474.0,
    h: 235.8,
    angleRad: (15.47 * Math.PI) / 180
  };

  // Shadowbox inner frame bounds (top edge at y=112 so Santa's hat pops OUT above the gold frame!)
  const FRAME_BOX = {
    x: 46,
    y: 112,
    w: 1188,
    h: 656,
    r: 42
  };

  function getConfig() {
    return global.GIFT_CONFIG || {};
  }

  function isDefaultPortraitPath() {
    const p = (getConfig().photoPath || './assets/gift-giver-portrait.jpg').toLowerCase();
    return p.includes('gift-giver-portrait.jpg');
  }

  function withCacheBust(base) {
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}t=${Date.now()}`;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function drawFourPointStar(ctx, cx, cy, outerR, innerR, color, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (i * Math.PI) / 4;
      const px = cx + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawFirework(ctx, cx, cy, radius, rays, color, alpha = 0.36) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2;
      const r0 = radius * 0.24;
      const r1 = i % 2 === 0 ? radius : radius * 0.72;
      ctx.lineWidth = i % 2 === 0 ? 3.2 : 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * (r1 + 5), cy + Math.sin(a) * (r1 + 5), 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawImageCover(ctx, img, dx, dy, dw, dh, alignX = 0.5, alignY = 0.5) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const scale = Math.max(dw / iw, dh / ih);
    const sw = dw / scale;
    const sh = dh / scale;
    const sx = Math.max(0, Math.min(iw - sw, (iw - sw) * alignX));
    const sy = Math.max(0, Math.min(ih - sh, (ih - sh) * alignY));
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  }

  function loadImageSafe(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function toThreeTexture(canvas, options = {}) {
    const THREE = global.THREE;
    const texture = new THREE.CanvasTexture(canvas);
    if ('SRGBColorSpace' in THREE) {
      texture.colorSpace = THREE.SRGBColorSpace;
    }
    texture.anisotropy = 4;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    if (options.wrapS) texture.wrapS = options.wrapS;
    if (options.wrapT) texture.wrapT = options.wrapT;
    texture.needsUpdate = true;
    return texture;
  }

  /**
   * 1A. Classic Flat Front Face (Used in 'classic' rollback mode or when custom photoPath is set)
   */
  function createPortraitFrontCanvas(portraitImg) {
    const w = 1280;
    const h = 800;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, w, h);

    ctx.save();
    roundRectPath(ctx, 14, 14, w - 28, h - 28, 46);
    ctx.clip();

    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#043832');
    bg.addColorStop(1, '#011815');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    if (portraitImg) {
      drawImageCover(ctx, portraitImg, 14, 14, w - 28, h - 28, 0.5, 0.38);
    }

    roundRectPath(ctx, 32, 32, w - 64, h - 64, 34);
    const innerGrad = ctx.createLinearGradient(0, 0, w, h);
    innerGrad.addColorStop(0, 'rgba(255, 244, 204, 0.92)');
    innerGrad.addColorStop(0.5, 'rgba(236, 197, 101, 0.72)');
    innerGrad.addColorStop(1, 'rgba(255, 244, 204, 0.92)');
    ctx.strokeStyle = innerGrad;
    ctx.lineWidth = 4;
    ctx.stroke();

    drawFourPointStar(ctx, 76, 76, 20, 6, '#fff4cc', 0.92);
    drawFourPointStar(ctx, w - 76, 76, 20, 6, '#fff4cc', 0.92);
    drawFourPointStar(ctx, 76, h - 76, 16, 5, '#ffe694', 0.85);
    drawFourPointStar(ctx, w - 76, h - 76, 16, 5, '#ffe694', 0.85);

    ctx.restore();

    roundRectPath(ctx, 14, 14, w - 28, h - 28, 46);
    const rimGrad = ctx.createLinearGradient(0, 0, w, h);
    rimGrad.addColorStop(0, '#fff2c2');
    rimGrad.addColorStop(0.5, '#d6a134');
    rimGrad.addColorStop(1, '#fff2c2');
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 10;
    ctx.stroke();

    return canvas;
  }

  /**
   * 1B. Pop-Out Layer 0: Deep Emerald Bokeh Backdrop inside Shadowbox (1280 x 800)
   */
  function createPopoutBgCanvas(bgImg) {
    const w = 1280;
    const h = 800;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const F = FRAME_BOX;

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    roundRectPath(ctx, F.x, F.y, F.w, F.h, F.r);
    ctx.clip();

    const fallback = ctx.createLinearGradient(0, F.y, w, F.y + F.h);
    fallback.addColorStop(0, '#043c35');
    fallback.addColorStop(1, '#011815');
    ctx.fillStyle = fallback;
    ctx.fillRect(F.x, F.y, F.w, F.h);

    if (bgImg) {
      ctx.drawImage(bgImg, 0, 0, w, h);
    }

    // Subtle luxury golden fireworks in the deep background sky
    drawFirework(ctx, 215, 225, 86, 14, '#ffe694', 0.42);
    drawFirework(ctx, 1085, 230, 92, 14, '#ffe694', 0.42);
    drawFirework(ctx, 1055, 620, 62, 10, '#00e0c0', 0.28);

    // Rich inner depth shadowbox vignette
    const vig = ctx.createRadialGradient(w * 0.5, F.y + F.h * 0.48, F.h * 0.34, w * 0.5, F.y + F.h * 0.5, F.w * 0.64);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(1, 18, 16, 0.56)');
    ctx.fillStyle = vig;
    ctx.fillRect(F.x, F.y, F.w, F.h);

    ctx.restore();
    return canvas;
  }

  /**
   * 1C. Pop-Out Layer 1: Champagne-Gold Luxury Shadowbox Frame + Embossed 2027 Accents (1280 x 800)
   */
  function createPopoutFrameCanvas() {
    const w = 1280;
    const h = 800;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const F = FRAME_BOX;

    ctx.clearRect(0, 0, w, h);

    // Subtle top-left & top-right luxury 2027 filigree inside open upper corners
    ctx.save();
    roundRectPath(ctx, F.x, F.y, F.w, F.h, F.r);
    ctx.clip();

    // Inner delicate gold hairline border
    roundRectPath(ctx, F.x + 18, F.y + 18, F.w - 36, F.h - 36, F.r - 12);
    const innerGrad = ctx.createLinearGradient(F.x, F.y, F.x + F.w, F.y + F.h);
    innerGrad.addColorStop(0, 'rgba(255, 245, 206, 0.92)');
    innerGrad.addColorStop(0.5, 'rgba(232, 186, 82, 0.62)');
    innerGrad.addColorStop(1, 'rgba(255, 245, 206, 0.92)');
    ctx.strokeStyle = innerGrad;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Luxury serif "2027" watermark in top-left & "๒๕๗๐" in top-right (never covered by Santa!)
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(255, 242, 194, 0.88)';
    ctx.font = '700 42px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('2027', F.x + 42, F.y + 34);

    ctx.font = '600 17px "Cormorant Garamond", Georgia, serif';
    ctx.fillStyle = 'rgba(242, 207, 120, 0.78)';
    ctx.fillText('HAPPY NEW YEAR', F.x + 42, F.y + 82);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255, 242, 194, 0.86)';
    ctx.font = '700 34px "Prompt", sans-serif';
    ctx.fillText('๒๕๗๐', F.x + F.w - 42, F.y + 38);

    // Sparkling 4-point corner accents
    drawFourPointStar(ctx, F.x + 52, F.y + F.h - 50, 18, 5, '#fff4cc', 0.92);
    drawFourPointStar(ctx, F.x + F.w - 52, F.y + F.h - 50, 18, 5, '#fff4cc', 0.92);
    drawFourPointStar(ctx, F.x + F.w - 148, F.y + 56, 13, 4, '#ffe694', 0.85);
    ctx.restore();

    // Outer metallic bevelled champagne-gold border
    roundRectPath(ctx, F.x, F.y, F.w, F.h, F.r);
    const rimGrad = ctx.createLinearGradient(F.x, F.y, F.x + F.w, F.y + F.h);
    rimGrad.addColorStop(0, '#fff5ce');
    rimGrad.addColorStop(0.28, '#e3b349');
    rimGrad.addColorStop(0.55, '#fff0b8');
    rimGrad.addColorStop(0.82, '#c89228');
    rimGrad.addColorStop(1, '#fff5ce');
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 11;
    ctx.stroke();

    return canvas;
  }

  /**
   * 1D. Pop-Out Layer 2: Out-of-Bounds Santa Woman Cutout (Breaks ABOVE top gold border!)
   * Cleanly clips ONLY the bottom edge inside the bottom gold border so her torso emerges
   * seamlessly from the shadowbox while her Santa hat, pom-pom & hands float freely outside!
   */
  function createPopoutPersonCanvas(personImg) {
    const w = 1280;
    const h = 800;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const F = FRAME_BOX;

    ctx.clearRect(0, 0, w, h);
    if (!personImg) return canvas;

    // Clip ONLY the bottom line at F.y + F.h (with rounded bottom corners), leaving TOP completely open!
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, F.y + F.h - F.r);
    ctx.lineTo(F.x + F.w, F.y + F.h - F.r);
    ctx.quadraticCurveTo(F.x + F.w, F.y + F.h, F.x + F.w - F.r, F.y + F.h);
    ctx.lineTo(F.x + F.r, F.y + F.h);
    ctx.quadraticCurveTo(F.x, F.y + F.h, F.x, F.y + F.h - F.r);
    ctx.lineTo(0, F.y + F.h - F.r);
    ctx.closePath();
    ctx.clip();

    // Subtle dark drop shadow behind cutout for extra 3D floating depth
    ctx.shadowColor = 'rgba(0, 14, 12, 0.55)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 8;
    ctx.drawImage(personImg, 0, 0, w, h);
    ctx.restore();

    return canvas;
  }

  /**
   * 1E. Pop-Out Layer 3: Floating Crisp Lotus's 500 Gift Card (Closest hero layer!)
   */
  function createPopoutCardCanvas(cardImg) {
    const w = 1280;
    const h = 800;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, w, h);
    if (!cardImg) return canvas;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 12, 10, 0.52)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 10;
    ctx.drawImage(cardImg, 0, 0, w, h);
    ctx.restore();

    return canvas;
  }

  /**
   * 1F. Dynamic Holographic Foil Shimmer (Animated on card tilt & music beat!)
   * Returns { canvas, texture, render(phase, intensity) }
   */
  function createHoloShimmerController() {
    const w = 1280;
    const h = 800;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const texture = toThreeTexture(canvas);
    texture.minFilter = global.THREE.LinearFilter;
    texture.generateMipmaps = false;

    function render(sweepPos, intensity) {
      ctx.clearRect(0, 0, w, h);
      if (intensity <= 0.01) {
        texture.needsUpdate = true;
        return;
      }

      ctx.save();
      ctx.translate(CARD_QUAD.cx, CARD_QUAD.cy);
      ctx.rotate(CARD_QUAD.angleRad);
      roundRectPath(ctx, -CARD_QUAD.w / 2 + 4, -CARD_QUAD.h / 2 + 4, CARD_QUAD.w - 8, CARD_QUAD.h - 8, 18);
      ctx.clip();

      // Primary diagonal champagne-pearl-mint prismatic sheen band
      const bandX = (sweepPos - 0.5) * CARD_QUAD.w * 1.9;
      const grad = ctx.createLinearGradient(bandX - 150, -CARD_QUAD.h * 0.7, bandX + 150, CARD_QUAD.h * 0.7);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      grad.addColorStop(0.28, `rgba(120, 255, 232, ${(0.22 * intensity).toFixed(3)})`);
      grad.addColorStop(0.46, `rgba(255, 248, 210, ${(0.56 * intensity).toFixed(3)})`);
      grad.addColorStop(0.56, `rgba(255, 215, 110, ${(0.42 * intensity).toFixed(3)})`);
      grad.addColorStop(0.72, `rgba(255, 182, 242, ${(0.18 * intensity).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.fillStyle = grad;
      ctx.fillRect(-CARD_QUAD.w, -CARD_QUAD.h, CARD_QUAD.w * 2, CARD_QUAD.h * 2);

      // Crisp specular edge glint along top/bottom rim of the 500 card
      ctx.strokeStyle = `rgba(255, 248, 214, ${(0.45 * intensity).toFixed(3)})`;
      ctx.lineWidth = 4;
      roundRectPath(ctx, -CARD_QUAD.w / 2 + 6, -CARD_QUAD.h / 2 + 6, CARD_QUAD.w - 12, CARD_QUAD.h - 12, 16);
      ctx.stroke();

      ctx.restore();
      texture.needsUpdate = true;
    }

    render(0.5, 0.5);
    return { canvas, texture, render };
  }

  /**
   * 1G. Golden Mystery Foil Seal (Covers the Lotus's 500 card until user taps/peels!)
   */
  function createMysteryVeilCanvas() {
    const w = 1280;
    const h = 800;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.translate(CARD_QUAD.cx, CARD_QUAD.cy);
    ctx.rotate(CARD_QUAD.angleRad);

    const vw = CARD_QUAD.w + 10;
    const vh = CARD_QUAD.h + 10;

    // Soft glow behind golden seal
    ctx.shadowColor = 'rgba(255, 224, 120, 0.65)';
    ctx.shadowBlur = 24;
    roundRectPath(ctx, -vw / 2, -vh / 2, vw, vh, 22);
    const foil = ctx.createLinearGradient(-vw / 2, -vh / 2, vw / 2, vh / 2);
    foil.addColorStop(0, '#fff2bc');
    foil.addColorStop(0.25, '#e8b94d');
    foil.addColorStop(0.5, '#fff6d1');
    foil.addColorStop(0.75, '#cf9428');
    foil.addColorStop(1, '#fbe08a');
    ctx.fillStyle = foil;
    ctx.fill();
    ctx.restore();

    // Decorative clipped interior pattern + crisp Thai mystery prompt
    ctx.save();
    ctx.translate(CARD_QUAD.cx, CARD_QUAD.cy);
    ctx.rotate(CARD_QUAD.angleRad);
    roundRectPath(ctx, -vw / 2, -vh / 2, vw, vh, 22);
    ctx.clip();

    // Subtle luxury diamond crosshatch shimmer
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    for (let x = -vw; x < vw; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x, -vh);
      ctx.lineTo(x + vh, vh);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + vh, -vh);
      ctx.lineTo(x, vh);
      ctx.stroke();
    }

    // Deep velvet emerald inner ribbon band for crisp high-contrast readability
    roundRectPath(ctx, -vw / 2 + 16, -vh / 2 + 16, vw - 32, vh - 32, 16);
    ctx.strokeStyle = 'rgba(28, 18, 3, 0.45)';
    ctx.lineWidth = 3;
    ctx.stroke();

    roundRectPath(ctx, -vw * 0.41, -48, vw * 0.82, 96, 22);
    const pillBg = ctx.createLinearGradient(-vw * 0.4, -48, vw * 0.4, 48);
    pillBg.addColorStop(0, 'rgba(3, 44, 38, 0.92)');
    pillBg.addColorStop(1, 'rgba(2, 22, 19, 0.95)');
    ctx.fillStyle = pillBg;
    ctx.fill();
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff5cc';
    ctx.font = '700 34px "Prompt", sans-serif';
    ctx.fillText('แตะเปิดลุ้นรางวัล', 0, -13);

    ctx.fillStyle = '#9ef9ea';
    ctx.font = '500 22px "Prompt", sans-serif';
    ctx.fillText('SPECIAL GIFT 2027 ✨', 0, 24);

    drawFourPointStar(ctx, -vw / 2 + 46, -vh / 2 + 42, 18, 5, '#ffffff', 0.95);
    drawFourPointStar(ctx, vw / 2 - 46, vh / 2 - 42, 18, 5, '#ffffff', 0.95);
    ctx.restore();

    return canvas;
  }

  /**
   * 2. Back Face — Luxury Velvet-Emerald & Champagne-Gold New Year 2027 Reverse (1280 x 800)
   */
  function createPortraitBackCanvas(portraitImg) {
    const w = 1280;
    const h = 800;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const F = FRAME_BOX;

    ctx.clearRect(0, 0, w, h);

    ctx.save();
    roundRectPath(ctx, F.x, F.y, F.w, F.h, F.r);
    ctx.clip();

    const bg = ctx.createLinearGradient(0, F.y, w, F.y + F.h);
    bg.addColorStop(0, '#05463e');
    bg.addColorStop(0.5, '#022a26');
    bg.addColorStop(1, '#011513');
    ctx.fillStyle = bg;
    ctx.fillRect(F.x, F.y, F.w, F.h);

    drawFirework(ctx, F.x + F.w - 140, F.y + 135, 96, 16, '#f2cf78', 0.34);
    drawFirework(ctx, F.x + F.w - 125, F.y + F.h - 120, 76, 12, '#00d4b4', 0.26);
    drawFirework(ctx, F.x + 145, F.y + 125, 72, 12, '#f2cf78', 0.24);

    roundRectPath(ctx, F.x + 20, F.y + 20, F.w - 40, F.h - 40, F.r - 12);
    ctx.strokeStyle = '#ecc565';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Left circular portrait cameo
    const cx = F.x + 270;
    const cy = F.y + F.h / 2;
    const radius = 186;

    const glow = ctx.createRadialGradient(cx, cy, radius * 0.72, cx, cy, radius * 1.28);
    glow.addColorStop(0, 'rgba(255, 240, 186, 0.4)');
    glow.addColorStop(1, 'rgba(255, 240, 186, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.28, 0, Math.PI * 2);
    ctx.fill();

    if (portraitImg) {
      const cfg = getConfig();
      const alignX = typeof cfg.backCameoAlignX === 'number' ? cfg.backCameoAlignX : 0.62;
      const alignY = typeof cfg.backCameoAlignY === 'number' ? cfg.backCameoAlignY : 0.32;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();
      drawImageCover(ctx, portraitImg, cx - radius, cy - radius, radius * 2, radius * 2, alignX, alignY);
      ctx.restore();
    }

    ctx.strokeStyle = '#f6dc8d';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    const cfg = getConfig();
    const rx = F.x + 790;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#f2cf78';
    ctx.font = '700 26px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(cfg.backTopEnglish || 'H A P P Y   N E W   Y E A R   2 0 2 7', rx, F.y + 148);

    const headlineGrad = ctx.createLinearGradient(0, F.y + 195, 0, F.y + 285);
    headlineGrad.addColorStop(0, '#fff9e2');
    headlineGrad.addColorStop(1, '#ecc565');
    ctx.fillStyle = headlineGrad;
    ctx.font = '800 60px "Prompt", sans-serif';
    ctx.fillText(cfg.backHeadline || 'ยินดีด้วย!', rx, F.y + 235);

    ctx.fillStyle = '#ffffff';
    ctx.font = '600 36px "Prompt", sans-serif';
    ctx.fillText(cfg.backYearThai || 'สวัสดีปีใหม่ ๒๕๗๐', rx, F.y + 312);

    // Champagne-gold prize badge
    roundRectPath(ctx, rx - 256, F.y + 372, 512, 166, 28);
    const pillGrad = ctx.createLinearGradient(rx - 256, F.y + 372, rx + 256, F.y + 538);
    pillGrad.addColorStop(0, 'rgba(0, 172, 148, 0.3)');
    pillGrad.addColorStop(1, 'rgba(2, 34, 30, 0.9)');
    ctx.fillStyle = pillGrad;
    ctx.fill();
    ctx.strokeStyle = '#f2cf78';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = '#a8fff0';
    ctx.font = '500 30px "Prompt", sans-serif';
    ctx.fillText(cfg.backPrizeName || "บัตรของขวัญโลตัส (Lotus's)", rx, F.y + 426);

    ctx.fillStyle = '#fff1be';
    ctx.font = '800 54px "Prompt", sans-serif';
    ctx.fillText(cfg.backPrizeAmount || 'มูลค่า 500.- บาท', rx, F.y + 488);

    drawFourPointStar(ctx, rx - 210, F.y + 235, 16, 5, '#f6dc8d', 0.9);
    drawFourPointStar(ctx, rx + 210, F.y + 235, 16, 5, '#f6dc8d', 0.9);

    ctx.restore();

    roundRectPath(ctx, F.x, F.y, F.w, F.h, F.r);
    ctx.strokeStyle = '#ecc565';
    ctx.lineWidth = 10;
    ctx.stroke();

    return canvas;
  }

  /**
   * 3. Magic Key Portal Ring Texture (512 x 512)
   */
  function createPortalRingCanvas() {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const c = size / 2;

    // Soft radiant mint-gold glow
    const glow = ctx.createRadialGradient(c, c, 36, c, c, c);
    glow.addColorStop(0, 'rgba(255, 249, 218, 0.85)');
    glow.addColorStop(0.32, 'rgba(242, 207, 120, 0.48)');
    glow.addColorStop(0.68, 'rgba(0, 210, 180, 0.25)');
    glow.addColorStop(1, 'rgba(0, 210, 180, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);

    // Outer ornate double rings
    ctx.strokeStyle = 'rgba(255, 244, 198, 0.95)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(c, c, 216, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(0, 232, 198, 0.82)';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.arc(c, c, 192, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(245, 208, 112, 0.88)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(c, c, 162, 0, Math.PI * 2);
    ctx.stroke();

    // 12 compass star markers around the portal rim
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const sx = c + Math.cos(a) * 204;
      const sy = c + Math.sin(a) * 204;
      drawFourPointStar(ctx, sx, sy, i % 3 === 0 ? 18 : 10, i % 3 === 0 ? 5 : 3, '#fff6d4', 0.95);
    }

    return canvas;
  }

  /**
   * 4. Golden Aura Glow (512 x 512)
   */
  function createAuraCanvas() {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const c = size / 2;

    const grad = ctx.createRadialGradient(c, c, 12, c, c, c);
    grad.addColorStop(0, 'rgba(255, 244, 198, 0.88)');
    grad.addColorStop(0.28, 'rgba(242, 207, 120, 0.50)');
    grad.addColorStop(0.62, 'rgba(0, 196, 167, 0.18)');
    grad.addColorStop(1, 'rgba(0, 196, 167, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(c, c);
    for (let i = 0; i < 12; i++) {
      ctx.rotate((Math.PI * 2) / 12);
      const rayGrad = ctx.createLinearGradient(0, 0, 0, -c * 0.92);
      rayGrad.addColorStop(0, 'rgba(255, 242, 188, 0.34)');
      rayGrad.addColorStop(1, 'rgba(255, 242, 188, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(-9, -24);
      ctx.lineTo(9, -24);
      ctx.lineTo(2, -c * 0.92);
      ctx.lineTo(-2, -c * 0.92);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    return canvas;
  }

  /**
   * 5. 3D Star Particle Texture (256 x 256)
   */
  function createSparkleCanvas() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const c = size / 2;

    const glow = ctx.createRadialGradient(c, c, 4, c, c, c * 0.9);
    glow.addColorStop(0, 'rgba(255, 250, 224, 1)');
    glow.addColorStop(0.35, 'rgba(242, 207, 120, 0.62)');
    glow.addColorStop(1, 'rgba(242, 207, 120, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);

    drawFourPointStar(ctx, c, c, c * 0.85, c * 0.22, '#fff9db', 1);
    return canvas;
  }

  /**
   * 6. Vertical Golden Light Beam Texture (for Gift Box Seam & Magic Portal)
   */
  function createLightRayCanvas() {
    const w = 256;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, 'rgba(255, 245, 195, 0.95)');
    grad.addColorStop(0.45, 'rgba(242, 207, 120, 0.48)');
    grad.addColorStop(0.8, 'rgba(0, 212, 180, 0.14)');
    grad.addColorStop(1, 'rgba(255, 245, 195, 0)');

    const hMask = ctx.createLinearGradient(0, 0, w, 0);
    hMask.addColorStop(0, 'rgba(255,255,255,0)');
    hMask.addColorStop(0.3, 'rgba(255,255,255,0.85)');
    hMask.addColorStop(0.5, 'rgba(255,255,255,1)');
    hMask.addColorStop(0.7, 'rgba(255,255,255,0.85)');
    hMask.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = hMask;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
    return canvas;
  }

  async function waitForThaiFonts() {
    try {
      if (document.fonts && document.fonts.ready) {
        await Promise.allSettled([
          document.fonts.load('500 28px "Prompt"'),
          document.fonts.load('600 36px "Prompt"'),
          document.fonts.load('700 48px "Prompt"'),
          document.fonts.load('800 66px "Prompt"'),
          document.fonts.load('700 42px "Cormorant Garamond"')
        ]);
        await document.fonts.ready;
      }
    } catch (_) {
      // Proceed gracefully
    }
  }

  async function createAll() {
    const portraitUrl = withCacheBust(getConfig().photoPath || './assets/gift-giver-portrait.jpg');
    const wantPopout = (getConfig().experienceStyle !== 'classic') && isDefaultPortraitPath();

    const loaders = [
      waitForThaiFonts(),
      loadImageSafe(portraitUrl),
      wantPopout ? loadImageSafe('./assets/layer-bg.jpg?v=8') : Promise.resolve(null),
      wantPopout ? loadImageSafe('./assets/layer-person.webp?v=8') : Promise.resolve(null),
      wantPopout ? loadImageSafe('./assets/layer-card.webp?v=8') : Promise.resolve(null)
    ];

    const [, portraitImg, bgImg, personImg, cardImg] = await Promise.all(loaders);
    const hasPopoutLayers = Boolean(wantPopout && bgImg && personImg && cardImg);
    const holoController = createHoloShimmerController();

    return {
      hasPopoutLayers,
      cardFront: toThreeTexture(createPortraitFrontCanvas(portraitImg)),
      cardBack: toThreeTexture(createPortraitBackCanvas(portraitImg)),
      popoutBg: hasPopoutLayers ? toThreeTexture(createPopoutBgCanvas(bgImg)) : null,
      popoutFrame: hasPopoutLayers ? toThreeTexture(createPopoutFrameCanvas()) : null,
      popoutPerson: hasPopoutLayers ? toThreeTexture(createPopoutPersonCanvas(personImg)) : null,
      popoutCard: hasPopoutLayers ? toThreeTexture(createPopoutCardCanvas(cardImg)) : null,
      holoShimmer: holoController.texture,
      updateHoloShimmer: holoController.render,
      mysteryVeil: toThreeTexture(createMysteryVeilCanvas()),
      portalRing: toThreeTexture(createPortalRingCanvas()),
      lightRay: toThreeTexture(createLightRayCanvas()),
      aura: toThreeTexture(createAuraCanvas()),
      sparkle: toThreeTexture(createSparkleCanvas())
    };
  }

  global.GiftTextures = {
    createAll,
    waitForThaiFonts,
    CARD_QUAD,
    FRAME_BOX
  };
})(window);
