/**
 * Generates a branded 9:16 (1080x1920) WhatsApp Status poster on an HTML5 Canvas
 * and downloads it as a crisp PNG ready to post on WhatsApp Status or Instagram Stories.
 */
import { formatINR } from './format';
import type { Scan } from './types';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number, maxLines = 2) {
  const words = text.split(' ');
  let line = '';
  let currentY = y;
  let lines = 0;

  for (let i = 0; i < words.length; i += 1) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      lines += 1;
      if (lines >= maxLines) {
        ctx.fillText(`${line}…`, x, currentY);
        return currentY + lineHeight;
      }
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

export async function downloadStatusCard(scan: Scan, shopLabel?: string): Promise<void> {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');

  // 1. Rich emerald-to-slate vertical gradient background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#065f46');
  bg.addColorStop(0.45, '#047857');
  bg.addColorStop(1, '#0f172a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative glow circles
  ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
  ctx.beginPath();
  ctx.arc(920, 240, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(52, 211, 153, 0.12)';
  ctx.beginPath();
  ctx.arc(140, 1680, 300, 0, Math.PI * 2);
  ctx.fill();

  // 2. Top "NEW ARRIVAL" pill
  drawRoundedRect(ctx, 320, 96, 440, 68, 34);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fill();
  ctx.fillStyle = '#fde68a';
  ctx.font = '700 30px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✨ NEW ARRIVAL ✨', W / 2, 141);

  // 3. Product photo card (rounded white frame)
  const cardX = 84;
  const cardY = 210;
  const cardW = W - 168;
  const cardH = 1020;

  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 44);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.clip();

  if (scan.imageUrl) {
    try {
      const img = await loadImage(scan.imageUrl);
      // Cover-fit image inside card
      const scale = Math.max(cardW / img.width, cardH / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      ctx.drawImage(img, cardX + (cardW - drawW) / 2, cardY + (cardH - drawH) / 2, drawW, drawH);
    } catch {
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(cardX, cardY, cardW, cardH);
    }
  }
  ctx.restore();

  // 4. Floating saffron-gold price badge overlapping bottom-right of photo
  const priceText = formatINR(scan.suggestedPrice ?? scan.costPrice);
  const badgeW = 360;
  const badgeH = 126;
  const badgeX = W - 84 - badgeW - 24;
  const badgeY = cardY + cardH - badgeH / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 32);
  const badgeGrad = ctx.createLinearGradient(badgeX, badgeY, badgeX + badgeW, badgeY + badgeH);
  badgeGrad.addColorStop(0, '#fbbf24');
  badgeGrad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = badgeGrad;
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';
  ctx.fillText('ONLY', badgeX + badgeW / 2, badgeY + 42);
  ctx.font = '900 58px system-ui, -apple-system, sans-serif';
  ctx.fillText(priceText, badgeX + badgeW / 2, badgeY + 102);

  // 5. Product details below photo
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px system-ui, -apple-system, sans-serif';
  const nextY = wrapText(ctx, scan.productName ?? 'Featured Product', 92, cardY + cardH + 135, W - 184, 68, 2);

  ctx.fillStyle = '#a7f3d0';
  ctx.font = '600 34px system-ui, -apple-system, sans-serif';
  const sub = [scan.material, scan.quality ? `${scan.quality} Quality` : null, scan.category].filter(Boolean).join('  •  ');
  ctx.fillText(sub.slice(0, 52), 92, nextY + 24);

  // 6. CTA bar & shop badge footer
  const ctaY = H - 250;
  drawRoundedRect(ctx, 84, ctaY, W - 168, 120, 30);
  ctx.fillStyle = '#10b981';
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 40px system-ui, -apple-system, sans-serif';
  ctx.fillText('📲 DM / WhatsApp Now to Order!', W / 2, ctaY + 74);

  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '600 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(shopLabel ? `${shopLabel}  •  Powered by BazaarScan AI` : 'Limited Stock  •  BazaarScan AI', W / 2, H - 68);

  // 7. Trigger PNG download
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Failed to render poster');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = (scan.productName ?? 'product').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32);
  a.href = url;
  a.download = `bazaarscan-status-${slug}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
