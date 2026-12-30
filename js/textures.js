/**
 * High-DPI HTML5 Canvas Texture Generator for WebAR 3D Objects
 * Waits for `document.fonts.ready` before drawing so Thai vowels & tone marks
 * render 100% crisply (NEVER uses A-Frame <a-text> for Thai text).
 */
(function (global) {
  'use strict';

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

  function drawFirework(ctx, cx, cy, radius, rays, color, alpha = 0.4) {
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
      ctx.arc(cx + Math.cos(a) * (r1 + 6), cy + Math.sin(a) * (r1 + 6), 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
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
   * 1. Lotus's Gift Card 500 THB — Front Face (1024 x 646, ISO ID-1 proportion)
   */
  function createCardFrontCanvas() {
    const w = 1024;
    const h = 646;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, w, h);

    // Clip to rounded PVC card silhouette
    ctx.save();
    roundRectPath(ctx, 10, 10, w - 20, h - 20, 44);
    ctx.clip();

    // Rich Lotus's Mint -> Teal -> Deep Emerald gradient
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#00d4b8');
    bg.addColorStop(0.38, '#00a390');
    bg.addColorStop(0.75, '#006d60');
    bg.addColorStop(1, '#033f39');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Decorative flowing silky ribbon waves
    ctx.save();
    ctx.globalAlpha = 0.22;
    const waveGrad = ctx.createLinearGradient(0, h * 0.2, w, h * 0.9);
    waveGrad.addColorStop(0, '#a8fff2');
    waveGrad.addColorStop(1, '#f5c542');
    ctx.fillStyle = waveGrad;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    ctx.bezierCurveTo(w * 0.28, h * 0.42, w * 0.62, h * 0.88, w, h * 0.45);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Subtle secondary diagonal mint ribbon
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(w * 0.35, 0);
    ctx.lineTo(w * 0.72, 0);
    ctx.lineTo(w * 0.44, h);
    ctx.lineTo(w * 0.16, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // New Year 2027 golden firework motifs
    drawFirework(ctx, 845, 165, 108, 16, '#ffe590', 0.34);
    drawFirework(ctx, 180, 485, 76, 12, '#fff0b8', 0.25);
    drawFourPointStar(ctx, 510, 122, 22, 7, '#ffe89e', 0.9);
    drawFourPointStar(ctx, 905, 510, 26, 8, '#ffe89e', 0.85);
    drawFourPointStar(ctx, 415, 530, 15, 5, '#ffffff', 0.75);
    drawFourPointStar(ctx, 645, 540, 13, 4, '#ffe285', 0.8);

    // Metallic gold inset frame
    roundRectPath(ctx, 28, 28, w - 56, h - 56, 30);
    const frameGrad = ctx.createLinearGradient(0, 0, w, h);
    frameGrad.addColorStop(0, '#fff2bc');
    frameGrad.addColorStop(0.5, '#f2bd37');
    frameGrad.addColorStop(1, '#fff0b0');
    ctx.strokeStyle = frameGrad;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Top-left Lotus's Brand Wordmark
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 84px "Prompt", sans-serif';
    ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0, 40, 35, 0.35)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.fillText("Lotus's", 64, 58);

    // Signature warm yellow-gold accent dot beside brand mark
    const wordWidth = ctx.measureText("Lotus's").width;
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.arc(64 + wordWidth + 20, 126, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // GIFT CARD metallic gold tag under Lotus's
    roundRectPath(ctx, 66, 162, 186, 40, 20);
    ctx.fillStyle = 'rgba(2, 42, 38, 0.56)';
    ctx.fill();
    ctx.strokeStyle = '#ffd966';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffe89e';
    ctx.font = '700 21px "Prompt", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GIFT CARD', 159, 183);

    // Top-right New Year 2027 Edition pill
    roundRectPath(ctx, 646, 66, 314, 48, 24);
    ctx.fillStyle = 'rgba(255, 240, 186, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 226, 138, 0.72)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.font = '700 22px "Prompt", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✨ HAPPY NEW YEAR 2027', 803, 91);

    // Subtle glass spotlight panel behind 500.- value
    roundRectPath(ctx, 486, 198, 474, 246, 30);
    const panelGrad = ctx.createLinearGradient(486, 198, 960, 444);
    panelGrad.addColorStop(0, 'rgba(2, 46, 41, 0.62)');
    panelGrad.addColorStop(1, 'rgba(2, 30, 27, 0.76)');
    ctx.fillStyle = panelGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 226, 138, 0.62)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Label "มูลค่า" above 500.-
    ctx.fillStyle = '#9cf8e9';
    ctx.font = '600 26px "Prompt", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('มูลค่าบัตรของขวัญ', 524, 220);

    // Huge luxury gold 500.- number
    ctx.save();
    const numGrad = ctx.createLinearGradient(520, 250, 520, 410);
    numGrad.addColorStop(0, '#fff9de');
    numGrad.addColorStop(0.45, '#ffd75e');
    numGrad.addColorStop(1, '#d9981e');
    ctx.fillStyle = numGrad;
    ctx.font = '800 124px "Prompt", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    ctx.fillText('500.-', 514, 392);

    const num500W = ctx.measureText('500.-').width;
    ctx.font = '700 36px "Prompt", sans-serif';
    ctx.fillStyle = '#ffe89e';
    ctx.fillText('บาท', 514 + num500W + 10, 388);
    ctx.restore();

    // Decorative chip icon (left middle, gives authentic gift-card look)
    roundRectPath(ctx, 68, 286, 108, 80, 14);
    const chipGrad = ctx.createLinearGradient(68, 286, 176, 366);
    chipGrad.addColorStop(0, '#fff2ba');
    chipGrad.addColorStop(0.5, '#e8b538');
    chipGrad.addColorStop(1, '#c78c1a');
    ctx.fillStyle = chipGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 58, 4, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(68, 314); ctx.lineTo(176, 314);
    ctx.moveTo(68, 338); ctx.lineTo(176, 338);
    ctx.moveTo(104, 286); ctx.lineTo(104, 366);
    ctx.moveTo(140, 286); ctx.lineTo(140, 366);
    ctx.stroke();

    // Bottom-left Thai Title & Year
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 42px "Prompt", sans-serif';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 8;
    ctx.fillText('บัตรของขวัญโลตัส', 66, 518);

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffe79b';
    ctx.font = '500 25px "Prompt", sans-serif';
    ctx.fillText('สวัสดีปีใหม่ ๒๕๗๐  •  SPECIAL PRIZE', 66, 564);

    // Bottom-right subtle festive stamp
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(220, 255, 248, 0.84)';
    ctx.font = '600 22px "Prompt", sans-serif';
    ctx.fillText('THB 500.00', w - 66, 564);

    // Diagonal glossy sheen overlay
    const sheen = ctx.createLinearGradient(0, 0, w * 0.8, h * 0.8);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
    sheen.addColorStop(0.28, 'rgba(255, 255, 255, 0.03)');
    sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0.08)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);

    ctx.restore();

    // Outer subtle metallic edge stroke
    roundRectPath(ctx, 10, 10, w - 20, h - 20, 44);
    ctx.strokeStyle = '#f5c542';
    ctx.lineWidth = 6;
    ctx.stroke();

    return canvas;
  }

  /**
   * 2. Lotus's Gift Card — Back Face (1024 x 646)
   */
  function createCardBackCanvas() {
    const w = 1024;
    const h = 646;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, w, h);

    ctx.save();
    roundRectPath(ctx, 10, 10, w - 20, h - 20, 44);
    ctx.clip();

    // Satin deep emerald background
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#044c44');
    bg.addColorStop(0.55, '#03332e');
    bg.addColorStop(1, '#021e1b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle decorative starburst watermark
    drawFirework(ctx, 860, 480, 130, 16, '#f5c542', 0.14);

    // Magnetic stripe across top
    ctx.fillStyle = '#121817';
    ctx.fillRect(0, 74, w, 92);
    const stripeTrim = ctx.createLinearGradient(0, 0, w, 0);
    stripeTrim.addColorStop(0, '#c98c1e');
    stripeTrim.addColorStop(0.5, '#ffe694');
    stripeTrim.addColorStop(1, '#c98c1e');
    ctx.fillStyle = stripeTrim;
    ctx.fillRect(0, 166, w, 5);

    // Info cream panel
    roundRectPath(ctx, 58, 210, w - 116, 178, 22);
    ctx.fillStyle = 'rgba(255, 253, 246, 0.94)';
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#006b5e';
    ctx.font = '700 32px "Prompt", sans-serif';
    ctx.fillText("บัตรของขวัญโลตัส (Lotus's Gift Card)", 90, 234);

    ctx.fillStyle = '#1a3834';
    ctx.font = '600 25px "Prompt", sans-serif';
    ctx.fillText('มูลค่า 500 บาท  •  ของขวัญจับฉลากปีใหม่ 2027 (2570)', 90, 286);

    ctx.fillStyle = '#b4720d';
    ctx.font = '600 23px "Prompt", sans-serif';
    ctx.fillText('🤫 อย่าลืมพลิกค้นใต้กระดาษฝอยก้นกล่อง บัตรตัวจริงรออยู่!', 90, 332);

    // Left bottom brand signature
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 54px "Prompt", sans-serif';
    ctx.fillText("Lotus's", 64, 448);
    ctx.fillStyle = '#ffe590';
    ctx.font = '500 22px "Prompt", sans-serif';
    ctx.fillText('HAPPY NEW YEAR 2027', 66, 518);

    // Right bottom crisp vector barcode box
    roundRectPath(ctx, 560, 428, 404, 152, 18);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Deterministic clean barcode bars
    const pattern = '1011001010011101001011010011010110010101110010110101001101011001';
    const startX = 594;
    const barW = 5.2;
    ctx.fillStyle = '#111111';
    for (let i = 0; i < pattern.length; i++) {
      if (pattern[i] === '1') {
        ctx.fillRect(startX + i * barW, 448, barW - 0.8, 82);
      }
    }
    ctx.fillStyle = '#222222';
    ctx.font = '600 22px "Prompt", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NY2027 - 0500 - 2570', 762, 540);

    ctx.restore();

    roundRectPath(ctx, 10, 10, w - 20, h - 20, 44);
    ctx.strokeStyle = '#f5c542';
    ctx.lineWidth = 6;
    ctx.stroke();

    return canvas;
  }

  /**
   * 3. Floating 3D Thai Plaque above the card (1024 x 280, transparent exterior)
   */
  function createThaiPlaqueCanvas() {
    const w = 1024;
    const h = 280;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, w, h);

    // Outer glow & emerald glass plaque
    ctx.save();
    roundRectPath(ctx, 26, 26, w - 52, h - 52, 42);
    const bg = ctx.createLinearGradient(0, 26, 0, h - 26);
    bg.addColorStop(0, 'rgba(3, 62, 55, 0.94)');
    bg.addColorStop(1, 'rgba(2, 30, 27, 0.96)');
    ctx.fillStyle = bg;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.fill();
    ctx.restore();

    // Luxury gold border
    roundRectPath(ctx, 26, 26, w - 52, h - 52, 42);
    const borderGrad = ctx.createLinearGradient(26, 0, w - 26, 0);
    borderGrad.addColorStop(0, '#c98c1e');
    borderGrad.addColorStop(0.5, '#fff0b3');
    borderGrad.addColorStop(1, '#c98c1e');
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 6;
    ctx.stroke();

    // Corner sparkles
    drawFourPointStar(ctx, 84, 140, 22, 7, '#ffe590', 0.95);
    drawFourPointStar(ctx, w - 84, 140, 22, 7, '#ffe590', 0.95);

    // Line 1: 🎉 ยินดีด้วย! สวัสดีปีใหม่ 2570
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titleGrad = ctx.createLinearGradient(0, 68, 0, 146);
    titleGrad.addColorStop(0, '#fff7d4');
    titleGrad.addColorStop(1, '#f5c542');
    ctx.fillStyle = titleGrad;
    ctx.font = '800 54px "Prompt", sans-serif';
    ctx.fillText('🎉 ยินดีด้วย! สวัสดีปีใหม่ 2570', w / 2, 108);

    // Line 2: บัตรของขวัญโลตัส มูลค่า 500 บาท
    ctx.fillStyle = '#a4fff0';
    ctx.font = '600 40px "Prompt", sans-serif';
    ctx.fillText('บัตรของขวัญโลตัส มูลค่า 500 บาท', w / 2, 184);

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

    // Subtle soft rays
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
          document.fonts.load('800 84px "Prompt"')
        ]);
        await document.fonts.ready;
      }
    } catch (_) {
      // Proceed gracefully with fallback sans-serif if offline
    }
  }

  async function createAll() {
    await waitForThaiFonts();
    return {
      cardFront: toThreeTexture(createCardFrontCanvas()),
      cardBack: toThreeTexture(createCardBackCanvas()),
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
