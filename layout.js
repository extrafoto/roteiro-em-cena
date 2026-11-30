export const width = 1080;
export const height = 1920;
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

export function paint(ctx, scene, details) {
  ctx.fillStyle = '#17221d';
  ctx.fillRect(0, 0, width, height);
  if (scene.image) {
    const image = scene.image;
    const scale = Math.max(width / image.width, height / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  }
  const shade = ctx.createLinearGradient(0, 800, 0, height);
  shade.addColorStop(0, '#0000');
  shade.addColorStop(1, '#0009');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
  ctx.font = font;
  ctx.textBaseline = 'middle';
  const start = 1430 - details.lines.length * 69;
  for (const [index, line] of details.lines.entries()) {
    const y = start + index * 69;
    ctx.fillStyle = '#101312cc';
    ctx.fillRect(78, y, ctx.measureText(line).width + 26, 65);
    ctx.fillStyle = '#fff';
    ctx.fillText(line, 91, y + 34);
  }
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
}
