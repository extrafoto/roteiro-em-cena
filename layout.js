export const width = 1080;
export const height = 1920;
export const fps = 30;
export const zoomAmount = 0.08;
export const defaultLetteringY = 1430;
export const maxLetteringY = 1720;

export function minLetteringY(lineCount) {
  return Math.min(maxLetteringY, 200 + lineCount * 69);
}
export const entranceFrames = 16;
export const fadeFrames = 8;
export const watermark = new Image();
watermark.src = new URL('globo-logo.png', document.baseURI).href;
export const watermarkReady = watermark.decode();

export const closingSeconds = 4;
const closingImage = new Image();
closingImage.src = new URL('fechamento-globo.jpg', document.baseURI).href;
export const brandReady = Promise.all([watermarkReady, closingImage.decode()]);

export const font = '56px Arial, sans-serif';

export function layout(ctx, text, mode) {
  ctx.font = font;
  const words = text.trim().split(/\s+/u).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? line + ' ' + word : word;
    if (line && ctx.measureText(candidate).width > 845) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  const reading = Math.max(8, Math.round((1.2 + words.length * 60 / 160) * 10) / 10);
  return {
    lines,
    count: words.length,
    seconds: mode === 'fixed' ? 10 : reading,
    overflow: lines.length > 9 || lines.some(item => ctx.measureText(item).width > 845),
    warning: reading > (mode === 'fixed' ? 10 : 11),
  };
}

export function paintBackground(ctx, image, zoom = 1) {
  ctx.fillStyle = '#17221d';
  ctx.fillRect(0, 0, width, height);
  if (image) {
    const scale = Math.max(width / image.width, height / image.height) * zoom;
    const w = image.width * scale;
    const h = image.height * scale;
    ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  }
}

export function paint(ctx, scene, details, frame, fade = 0, layers = true) {
  if (scene.closing) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, height);
    if (closingImage.complete && closingImage.naturalWidth) {
      ctx.globalAlpha = 1 - fade;
      ctx.drawImage(closingImage, 0, 0, width, height);
      ctx.globalAlpha = 1;
    }
    return;
  }
  const moving = frame !== undefined;
  frame ??= entranceFrames;
  if (layers) {
    const progress = moving ? Math.min(1, frame / (Math.round(details.seconds * fps) - 1)) : 0;
    paintBackground(ctx, scene.image, 1 + zoomAmount * progress ** 2 * (3 - 2 * progress));
  } else {
    ctx.clearRect(0, 0, width, height);
  }
  const shade = ctx.createLinearGradient(0, 800, 0, height);
  shade.addColorStop(0, '#0000');
  shade.addColorStop(1, '#0009');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.save();
  const progress = Math.min(1, frame / (entranceFrames - 1));
  ctx.translate(-width * (1 - progress) ** 3, 0);
  const bottom = Math.min(maxLetteringY, Math.max(
    minLetteringY(details.lines.length), scene.letteringY ?? defaultLetteringY,
  ));
  const start = bottom - details.lines.length * 69;
  for (const [index, line] of details.lines.entries()) {
    const y = start + index * 69;
    ctx.fillStyle = '#101312cc';
    ctx.fillRect(78, y, ctx.measureText(line).width + 26, 65);
    ctx.fillStyle = '#fff';
    ctx.fillText(line, 91, y + 34);
  }
  ctx.restore();
  if (scene.credit) {
    ctx.font = '32px Arial, sans-serif';
    ctx.fillStyle = '#101312cc';
    const creditWidth = Math.min(885, ctx.measureText(scene.credit).width) + 24;
    ctx.fillRect(1002 - creditWidth, 134, creditWidth, 50);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'right';
    ctx.fillText(scene.credit, 990, 160, 885);
    ctx.textAlign = 'left';
  }
  if (watermark.complete && watermark.naturalWidth) {
    const logoWidth = 228;
    ctx.drawImage(watermark, 78, 128, logoWidth, logoWidth * watermark.height / watermark.width);
  }
  if (fade > 0) {
    ctx.fillStyle = 'rgba(0,0,0,' + fade + ')';
    ctx.fillRect(0, 0, width, height);
  }
}
