/**
 * High-DPI HTML5 Canvas Texture Generator for WebAR 3D Objects
 * Wide Cinematic Luxury Frame (1280 x 800) displaying the FULL uncropped
 * festive Santa photo presenting the Lotus's 500 Gift Card, plus a matching
 * Champagne-Gold & Velvet-Emerald New Year 2027 reverse face.
 */
(function (global) {
  'use strict';

  function getConfig() {
    return global.GIFT_CONFIG || {};
  }

  function getPortraitUrl() {
    const base = getConfig().photoPath || './assets/gift-giver-portrait.jpg';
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

  function toThreeTexture(canvas) {
    const THREE = global.THREE;
    const texture = new THREE.CanvasTexture(canvas);
    if ('SRGBColorSpace' in THREE) {
      texture.colorSpace = THREE.SRGBColorSpace;
    }
    texture.anisotropy = 4;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }

  /**
   * 1. Front Face — Full Uncropped Cinematic Santa Photo holding Lotus's 500 Card (1280 x 800)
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

    // Rich emerald base fallback
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#043832');
    bg.addColorStop(1, '#011815');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Draw full landscape photo with 0% important clipping (shows card + face + fist!)
    if (portraitImg) {
      drawImageCover(ctx, portraitImg, 14, 14, w - 28, h - 28, 0.5, 0.38);
    }

    // Refined inner champagne-gold hairline frame (no text obscuring the photo!)
    roundRectPath(ctx, 32, 32, w - 64, h - 64, 34);
    const innerGrad = ctx.createLinearGradient(0, 0, w, h);
    innerGrad.addColorStop(0, 'rgba(255, 244, 204, 0.92)');
    innerGrad.addColorStop(0.5, 'rgba(236, 197, 101, 0.72)');
    innerGrad.addColorStop(1, 'rgba(255, 244, 204, 0.92)');
    ctx.strokeStyle = innerGrad;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Delicate corner sparkle accents
    drawFourPointStar(ctx, 76, 76, 20, 6, '#fff4cc', 0.92);
    drawFourPointStar(ctx, w - 76, 76, 20, 6, '#fff4cc', 0.92);
    drawFourPointStar(ctx, 76, h - 76, 16, 5, '#ffe694', 0.85);
    drawFourPointStar(ctx, w - 76, h - 76, 16, 5, '#ffe694', 0.85);

    ctx.restore();

    // Outer solid metallic champagne-gold rim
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
   * 2. Back Face — Luxury Velvet-Emerald & Champagne-Gold New Year 2027 Reverse (1280 x 800)
   */
  function createPortraitBackCanvas(portraitImg) {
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

    // Deep velvet emerald satin background
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#05463e');
    bg.addColorStop(0.5, '#022a26');
    bg.addColorStop(1, '#011513');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle luxury golden fireworks
    drawFirework(ctx, 1100, 175, 110, 16, '#f2cf78', 0.3);
    drawFirework(ctx, 1125, 640, 88, 12, '#00d4b4', 0.22);
    drawFirework(ctx, 180, 165, 80, 12, '#f2cf78', 0.22);

    // Double hairline champagne-gold border
    roundRectPath(ctx, 36, 36, w - 72, h - 72, 32);
    ctx.strokeStyle = '#ecc565';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Left circular portrait cameo centered cleanly on her smiling Santa face
    const cx = 318;
    const cy = h / 2;
    const radius = 212;

    const glow = ctx.createRadialGradient(cx, cy, radius * 0.72, cx, cy, radius * 1.28);
    glow.addColorStop(0, 'rgba(255, 240, 186, 0.38)');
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
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Right side luxury typography block (reads from config.js)
    const cfg = getConfig();
    const rx = 870;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#f2cf78';
    ctx.font = '700 28px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(cfg.backTopEnglish || 'H A P P Y   N E W   Y E A R   2 0 2 7', rx, 195);

    const headlineGrad = ctx.createLinearGradient(0, 245, 0, 345);
    headlineGrad.addColorStop(0, '#fff9e2');
    headlineGrad.addColorStop(1, '#ecc565');
    ctx.fillStyle = headlineGrad;
    ctx.font = '800 66px "Prompt", sans-serif';
    ctx.fillText(cfg.backHeadline || 'ยินดีด้วย!', rx, 290);

    ctx.fillStyle = '#ffffff';
    ctx.font = '600 40px "Prompt", sans-serif';
    ctx.fillText(cfg.backYearThai || 'สวัสดีปีใหม่ ๒๕๗๐', rx, 375);

    // Champagne-gold prize badge
    roundRectPath(ctx, 598, 444, 544, 178, 30);
    const pillGrad = ctx.createLinearGradient(598, 444, 1142, 622);
    pillGrad.addColorStop(0, 'rgba(0, 172, 148, 0.28)');
    pillGrad.addColorStop(1, 'rgba(2, 34, 30, 0.88)');
    ctx.fillStyle = pillGrad;
    ctx.fill();
    ctx.strokeStyle = '#f2cf78';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = '#a8fff0';
    ctx.font = '500 32px "Prompt", sans-serif';
    ctx.fillText(cfg.backPrizeName || "บัตรของขวัญโลตัส (Lotus's)", rx, 502);

    ctx.fillStyle = '#fff1be';
    ctx.font = '800 58px "Prompt", sans-serif';
    ctx.fillText(cfg.backPrizeAmount || 'มูลค่า 500.- บาท', rx, 568);

    drawFourPointStar(ctx, 646, 290, 18, 6, '#f6dc8d', 0.9);
    drawFourPointStar(ctx, 1094, 290, 18, 6, '#f6dc8d', 0.9);

    ctx.restore();

    // Outer solid metallic gold rim
    roundRectPath(ctx, 14, 14, w - 28, h - 28, 46);
    ctx.strokeStyle = '#ecc565';
    ctx.lineWidth = 10;
    ctx.stroke();

    return canvas;
  }

  /**
   * 3. Floating 3D Thai Plaque (Anchored physical card mode only)
   */
  function createThaiPlaqueCanvas() {
    const w = 1024;
    const h = 250;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, w, h);

    ctx.save();
    roundRectPath(ctx, 24, 22, w - 48, h - 44, 42);
    const bg = ctx.createLinearGradient(0, 22, 0, h - 22);
    bg.addColorStop(0, 'rgba(3, 52, 46, 0.95)');
    bg.addColorStop(1, 'rgba(2, 24, 21, 0.97)');
    ctx.fillStyle = bg;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 5;
    ctx.fill();
    ctx.restore();

    roundRectPath(ctx, 24, 22, w - 48, h - 44, 42);
    const borderGrad = ctx.createLinearGradient(24, 0, w - 24, 0);
    borderGrad.addColorStop(0, '#c9942a');
    borderGrad.addColorStop(0.5, '#fff4cc');
    borderGrad.addColorStop(1, '#c9942a');
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 5;
    ctx.stroke();

    drawFourPointStar(ctx, 84, h / 2, 20, 6, '#f6dc8d', 0.95);
    drawFourPointStar(ctx, w - 84, h / 2, 20, 6, '#f6dc8d', 0.95);

    const cfg = getConfig();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titleGrad = ctx.createLinearGradient(0, 56, 0, 128);
    titleGrad.addColorStop(0, '#fff9df');
    titleGrad.addColorStop(1, '#ecc565');
    ctx.fillStyle = titleGrad;
    ctx.font = '700 48px "Prompt", sans-serif';
    ctx.fillText(`${cfg.backHeadline || 'ยินดีด้วย!'} ${cfg.backYearThai || 'สวัสดีปีใหม่ ๒๕๗๐'}`, w / 2, 95);

    ctx.fillStyle = '#a4fff0';
    ctx.font = '500 34px "Prompt", sans-serif';
    ctx.fillText(cfg.bannerPrize || 'บัตรของขวัญโลตัส มูลค่า 500 บาท', w / 2, 166);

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

  async function waitForThaiFonts() {
    try {
      if (document.fonts && document.fonts.ready) {
        await Promise.allSettled([
          document.fonts.load('500 28px "Prompt"'),
          document.fonts.load('600 36px "Prompt"'),
          document.fonts.load('700 48px "Prompt"'),
          document.fonts.load('800 66px "Prompt"'),
          document.fonts.load('700 28px "Cormorant Garamond"')
        ]);
        await document.fonts.ready;
      }
    } catch (_) {
      // Proceed gracefully
    }
  }

  async function createAll() {
    const [, portraitImg] = await Promise.all([
      waitForThaiFonts(),
      loadImageSafe(getPortraitUrl())
    ]);

    return {
      cardFront: toThreeTexture(createPortraitFrontCanvas(portraitImg)),
      cardBack: toThreeTexture(createPortraitBackCanvas(portraitImg)),
      plaque: toThreeTexture(createThaiPlaqueCanvas()),
      aura: toThreeTexture(createAuraCanvas()),
      sparkle: toThreeTexture(createSparkleCanvas())
    };
  }

  global.GiftTextures = {
    createAll,
    waitForThaiFonts
  };
})(window);
