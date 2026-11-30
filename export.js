import { FFmpeg } from '@ffmpeg/ffmpeg';
import { paint, width, height } from './layout.js';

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
      paint(ctx, scene, scene.details);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .94));
      if (!blob) throw new Error('Não foi possível gerar a imagem da cena.');
      const frame = 'frame.jpg';
      const segment = 'cena-' + index + '.mp4';
      await ffmpeg.writeFile(frame, new Uint8Array(await blob.arrayBuffer()));
      await run(['-loop', '1', '-framerate', '30', '-i', frame, '-t', String(scene.details.seconds),
        '-an', '-c:v', 'libx264', '-threads', '1', '-preset', 'ultrafast', '-crf', '21',
        '-pix_fmt', 'yuv420p', segment]);
      await ffmpeg.deleteFile(frame);
      segments.push("file '" + segment + "'");
    }
    await ffmpeg.writeFile('cenas.txt', new TextEncoder().encode(segments.join('\n')));
    await run(['-f', 'concat', '-safe', '0', '-i', 'cenas.txt', '-c', 'copy', '-movflags', '+faststart', 'saida.mp4']);
    return new Blob([await ffmpeg.readFile('saida.mp4')], { type: 'video/mp4' });
  } finally {
    ffmpeg.terminate();
  }
}
