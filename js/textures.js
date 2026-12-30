/**
 * High-DPI HTML5 Canvas Texture Generator for WebAR 3D Objects
 * Waits for `document.fonts.ready` AND portrait image load before drawing so
 * the half-body portrait presenting the Lotus's 500.- card and Thai text render
 * 100% crisply (NEVER uses A-Frame <a-text> for Thai text).
 */
(function (global) {
  'use strict';

  const PORTRAIT_URL = './assets/gift-giver-portrait.jpg';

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

  function drawFirework(ctx, cx, cy, radius, rays, color, alpha = 0.42) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2;
      const r0 = radius * 0.24;
      const r1 = i % 2 === 0 ? radius : radius * 0.72;
      ctx.lineWidth = i % 2 === 0 ? 3.5 : 2.2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * (r1 + 6), cy + Math.sin(a) * (r1 + 6), 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawImageCover(ctx, img, dx, dy, dw, dh, alignY = 0.22) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const scale = Math.max(dw / iw, dh / ih);
    const sw = dw / scale;
    const sh = dh / scale;
    const sx = (iw - sw) / 2;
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
   * 1. Front Face — Big Vertical Half-Body Portrait presenting Lotus's 500.- (1024 x 1324)
   */
  function createPortraitFrontCanvas(portraitImg) {
    const w = 1024;
    const h = 1324;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, w, h);

    // Clip to luxury rounded portrait frame
    ctx.save();
    roundRectPath(ctx, 14, 14, w - 28, h - 28, 56);
    ctx.clip();

    // Base rich emerald gradient fallback
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#05463f');
    bg.addColorStop(0.5, '#022a26');
    bg.addColorStop(1, '#011816');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Draw high-res half-body portrait prominently edge-to-edge
    if (portraitImg) {
      drawImageCover(ctx, portraitImg, 14, 14, w - 28, h - 28, 0.2);
    }

    // Subtle festive vignette at very top & bottom edges for gold readability
    const bottomFade = ctx.createLinearGradient(0, h - 250, 0, h);
    bottomFade.addColorStop(0, 'rgba(2, 26, 24, 0)');
    bottomFade.addColorStop(0.55, 'rgba(2, 26, 24, 0.62)');
    bottomFade.addColorStop(1, 'rgba(2, 24, 22, 0.92)');
    ctx.fillStyle = bottomFade;
    ctx.fillRect(0, h - 250, w, 250);

    // Delicate corner golden stars
    drawFourPointStar(ctx, 96, 102, 26, 8, '#ffe89e', 0.95);
    drawFourPointStar(ctx, w - 96, 102, 26, 8, '#ffe89e', 0.95);
    drawFourPointStar(ctx, 144, 152, 12, 4, '#ffffff', 0.8);
    drawFourPointStar(ctx, w - 144, 152, 12, 4, '#ffffff', 0.8);

    // Sleek luxury gold inner border
    roundRectPath(ctx, 34, 34, w - 68, h - 68, 42);
    const innerBorder = ctx.createLinearGradient(0, 0, w, h);
    innerBorder.addColorStop(0, '#fff2bc');
    innerBorder.addColorStop(0.5, '#f2bd37');
    innerBorder.addColorStop(1, '#fff0b0');
    ctx.strokeStyle = innerBorder;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Compact bottom festive pill (sits cleanly at bottom edge, never covers hands/card)
    roundRectPath(ctx, 112, h - 146, w - 224, 78, 39);
    ctx.fillStyle = 'rgba(2, 34, 30, 0.84)';
    ctx.fill();
    ctx.strokeStyle = '#ffd966';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const textGrad = ctx.createLinearGradient(0, h - 140, 0, h - 76);
    textGrad.addColorStop(0, '#fff9df');
    textGrad.addColorStop(1, '#f5c542');
    ctx.fillStyle = textGrad;
    ctx.font = '800 36px "Prompt", sans-serif';
    ctx.fillText('✨ สวัสดีปีใหม่ ๒๕๗๐ • NEW YEAR 2027 ✨', w / 2, h - 106);

    // Diagonal subtle studio glass reflection sheen
    const sheen = ctx.createLinearGradient(0, 0, w * 0.85, h * 0.65);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
    sheen.addColorStop(0.24, 'rgba(255, 255, 255, 0.02)');
    sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0.05)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);

    ctx.restore();

    // Thick outer metallic gold rim
    roundRectPath(ctx, 14, 14, w - 28, h - 28, 56);
    const rimGrad = ctx.createLinearGradient(0, 0, w, h);
    rimGrad.addColorStop(0, '#ffe89e');
    rimGrad.addColorStop(0.5, '#d9981e');
    rimGrad.addColorStop(1, '#fff1b8');
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 10;
    ctx.stroke();

    return canvas;
  }

  /**
   * 2. Back Face — Luxury Emerald-Gold New Year 2027 Edition with Circular Portrait Cameo (1024 x 1324)
   */
  function createPortraitBackCanvas(portraitImg) {
    const w = 1024;
    const h = 1324;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, w, h);

    ctx.save();
    roundRectPath(ctx, 14, 14, w - 28, h - 28, 56);
    ctx.clip();

    // Rich satin emerald gradient
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#055249');
    bg.addColorStop(0.5, '#033530');
    bg.addColorStop(1, '#011c19');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Golden festive fireworks
    drawFirework(ctx, 195, 220, 120, 16, '#ffe590', 0.34);
    drawFirework(ctx, 835, 250, 100, 14, '#00e5c3', 0.28);
    drawFirework(ctx, 820, 1080, 118, 16, '#ffe590', 0.28);
    drawFirework(ctx, 210, 1060, 90, 12, '#00e5c3', 0.24);

    // Inner gold double border
    roundRectPath(ctx, 40, 40, w - 80, h - 80, 38);
    ctx.strokeStyle = '#f5c542';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Top festive badge
    roundRectPath(ctx, 212, 86, w - 424, 68, 34);
    ctx.fillStyle = 'rgba(245, 197, 66, 0.16)';
    ctx.fill();
    ctx.strokeStyle = '#ffe285';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff0b8';
    ctx.font = '700 32px "Prompt", sans-serif';
    ctx.fillText('✨ HAPPY NEW YEAR 2027 ✨', w / 2, 121);

    // Circular gold-framed portrait cameo in center-upper area
    const cx = w / 2;
    const cy = 478;
    const radius = 268;

    // Soft golden glow behind cameo
    const glow = ctx.createRadialGradient(cx, cy, radius * 0.7, cx, cy, radius * 1.28);
    glow.addColorStop(0, 'rgba(255, 226, 138, 0.42)');
    glow.addColorStop(1, 'rgba(255, 226, 138, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.28, 0, Math.PI * 2);
    ctx.fill();

    if (portraitImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();
      drawImageCover(ctx, portraitImg, cx - radius, cy - radius, radius * 2, radius * 2, 0.18);
      ctx.restore();
    }

    // Metallic ring around cameo
    ctx.strokeStyle = '#ffe48c';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Big Thai celebration typography below cameo
    const headlineGrad = ctx.createLinearGradient(0, 790, 0, 885);
    headlineGrad.addColorStop(0, '#fff9de');
    headlineGrad.addColorStop(1, '#f5c542');
    ctx.fillStyle = headlineGrad;
    ctx.font = '800 66px "Prompt", sans-serif';
    ctx.fillText('🎉 ยินดีด้วย!', w / 2, 845);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 44px "Prompt", sans-serif';
    ctx.fillText('สวัสดีปีใหม่ ๒๕๗๐', w / 2, 926);

    // Sleek mint-gold Lotus's 500.- prize pill
    roundRectPath(ctx, 136, 994, w - 272, 168, 34);
    const prizeBg = ctx.createLinearGradient(136, 994, w - 136, 1162);
    prizeBg.addColorStop(0, 'rgba(0, 185, 160, 0.34)');
    prizeBg.addColorStop(1, 'rgba(2, 42, 38, 0.85)');
    ctx.fillStyle = prizeBg;
    ctx.fill();
    ctx.strokeStyle = '#ffd966';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#a6fff0';
    ctx.font = '600 34px "Prompt", sans-serif';
    ctx.fillText("บัตรของขวัญโลตัส (Lotus's)", w / 2, 1046);

    ctx.fillStyle = '#ffe694';
    ctx.font = '800 58px "Prompt", sans-serif';
    ctx.fillText('มูลค่า 500.- บาท', w / 2, 1114);

    // Small decorative stars
    drawFourPointStar(ctx, 130, 845, 20, 6, '#ffe590', 0.9);
    drawFourPointStar(ctx, w - 130, 845, 20, 6, '#ffe590', 0.9);

    ctx.restore();

    // Thick outer metallic gold rim
    roundRectPath(ctx, 14, 14, w - 28, h - 28, 56);
    ctx.strokeStyle = '#f5c542';
    ctx.lineWidth = 10;
    ctx.stroke();

    return canvas;
  }

  /**
   * 3. Floating 3D Thai Plaque above the portrait (1024 x 250, transparent exterior)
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
    bg.addColorStop(0, 'rgba(3, 62, 55, 0.94)');
    bg.addColorStop(1, 'rgba(2, 30, 27, 0.96)');
    ctx.fillStyle = bg;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 5;
    ctx.fill();
    ctx.restore();

    roundRectPath(ctx, 24, 22, w - 48, h - 44, 42);
    const borderGrad = ctx.createLinearGradient(24, 0, w - 24, 0);
    borderGrad.addColorStop(0, '#c98c1e');
    borderGrad.addColorStop(0.5, '#fff0b3');
    borderGrad.addColorStop(1, '#c98c1e');
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 6;
    ctx.stroke();

    drawFourPointStar(ctx, 84, h / 2, 22, 7, '#ffe590', 0.95);
    drawFourPointStar(ctx, w - 84, h / 2, 22, 7, '#ffe590', 0.95);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titleGrad = ctx.createLinearGradient(0, 56, 0, 128);
    titleGrad.addColorStop(0, '#fff7d4');
    titleGrad.addColorStop(1, '#f5c542');
    ctx.fillStyle = titleGrad;
    ctx.font = '800 50px "Prompt", sans-serif';
    ctx.fillText('🎉 ยินดีด้วย! สวัสดีปีใหม่ 2570', w / 2, 95);

    ctx.fillStyle = '#a4fff0';
    ctx.font = '600 36px "Prompt", sans-serif';
    ctx.fillText('บัตรของขวัญโลตัส มูลค่า 500 บาท', w / 2, 166);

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
    grad.addColorStop(0, 'rgba(255, 240, 170, 0.92)');
    grad.addColorStop(0.28, 'rgba(245, 197, 66, 0.56)');
    grad.addColorStop(0.62, 'rgba(0, 210, 180, 0.22)');
    grad.addColorStop(1, 'rgba(0, 210, 180, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(c, c);
    for (let i = 0; i < 12; i++) {
      ctx.rotate((Math.PI * 2) / 12);
      const rayGrad = ctx.createLinearGradient(0, 0, 0, -c * 0.92);
      rayGrad.addColorStop(0, 'rgba(255, 236, 158, 0.36)');
      rayGrad.addColorStop(1, 'rgba(255, 236, 158, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(-10, -24);
      ctx.lineTo(10, -24);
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
    glow.addColorStop(0, 'rgba(255, 250, 220, 1)');
    glow.addColorStop(0.35, 'rgba(255, 216, 98, 0.65)');
    glow.addColorStop(1, 'rgba(255, 216, 98, 0)');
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
          document.fonts.load('800 66px "Prompt"')
        ]);
        await document.fonts.ready;
      }
    } catch (_) {
      // Proceed gracefully with fallback sans-serif if offline
    }
  }

  async function createAll() {
    const [, portraitImg] = await Promise.all([
      waitForThaiFonts(),
      loadImageSafe(PORTRAIT_URL)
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
