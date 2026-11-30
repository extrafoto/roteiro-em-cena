import { FFmpeg } from '@ffmpeg/ffmpeg';
import { paint, width, height, fps, entranceFrames, fadeFrames } from './layout.js';

export async function exportVideo(scenes, report) {
  const ffmpeg = new FFmpeg();
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const ctx = canvas.getContext('2d');
  const base = new URL('ffmpeg/', document.baseURI);
  const run = async args => {
    if (await ffmpeg.exec(args)) throw new Error('O FFmpeg não conseguiu montar o vídeo.');
  };

  try {
    report('Carregando o FFmpeg no navegador…');
    await ffmpeg.load({
      coreURL: new URL('ffmpeg-core.js', base).href,
      wasmURL: new URL('ffmpeg-core.wasm', base).href,
    });
    const segments = [];
    for (const [index, scene] of scenes.entries()) {
      report('Renderizando cena ' + (index + 1) + ' de ' + scenes.length + '…');
      const files = [];
      const frameCount = scene.closing ? 1 : entranceFrames;
      for (let frame = 0; frame < frameCount; frame += 1) {
        paint(ctx, scene, scene.details, frame);
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .94));
        if (!blob) throw new Error('Não foi possível gerar a imagem da cena.');
        const file = 'frame-' + frame + '.jpg';
        await ffmpeg.writeFile(file, new Uint8Array(await blob.arrayBuffer()));
        files.push(file);
      }
      const segment = 'cena-' + index + '.mp4';
      const frames = Math.round(scene.details.seconds * fps);
      const filters = ['tpad=stop_mode=clone:stop=' + (frames - frameCount)];
      if (index > 0) filters.push('fade=in:s=0:n=' + fadeFrames);
      if (index + 1 < scenes.length) filters.push('fade=out:s=' + (frames - 1 - fadeFrames) + ':n=' + fadeFrames);
      await run(['-framerate', String(fps), '-start_number', '0', '-i', 'frame-%d.jpg',
        '-vf', filters.join(','), '-frames:v', String(frames),
        '-an', '-c:v', 'libx264', '-threads', '1', '-preset', 'ultrafast', '-crf', '21',
        '-pix_fmt', 'yuv420p', segment]);
      for (const file of files) await ffmpeg.deleteFile(file);
      segments.push("file '" + segment + "'");
    }
    await ffmpeg.writeFile('cenas.txt', new TextEncoder().encode(segments.join('\n')));
    await run(['-f', 'concat', '-safe', '0', '-i', 'cenas.txt', '-c', 'copy', '-movflags', '+faststart', 'saida.mp4']);
    return new Blob([await ffmpeg.readFile('saida.mp4')], { type: 'video/mp4' });
  } finally {
    ffmpeg.terminate();
  }
}
