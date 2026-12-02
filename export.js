import { FFmpeg } from '@ffmpeg/ffmpeg';
import { paint, width, height, fps, entranceFrames, fadeFrames, paintBackground, zoomAmount } from './layout.js';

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
      const moving = Boolean(scene.image);
      const extension = moving ? 'png' : 'jpg';
      const frameCount = scene.closing ? 1 : entranceFrames;
      const frames = Math.round(scene.details.seconds * fps);
      const saveFrame = async (file, type) => {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, type, .94));
        if (!blob) throw new Error('Não foi possível gerar a imagem da cena.');
        await ffmpeg.writeFile(file, new Uint8Array(await blob.arrayBuffer()));
        files.push(file);
      };

      if (moving) {
        paintBackground(ctx, scene.image);
        await saveFrame('photo.jpg', 'image/jpeg');
      }
      for (let frame = 0; frame < frameCount; frame += 1) {
        paint(ctx, scene, scene.details, frame, 0, !moving);
        await saveFrame('frame-' + frame + '.' + extension, moving ? 'image/png' : 'image/jpeg');
      }
      const segment = 'cena-' + index + '.mp4';
      const input = ['-framerate', String(fps), '-start_number', '0', '-i', 'frame-%d.' + extension];
      const pad = 'tpad=stop_mode=clone:stop=' + (frames - frameCount);
      const fade = [];
      if (index > 0) fade.push('fade=in:s=0:n=' + fadeFrames);
      if (index + 1 < scenes.length) fade.push('fade=out:s=' + (frames - 1 - fadeFrames) + ':n=' + fadeFrames);
      let filters = ['-vf', [pad, ...fade].join(',')];
      if (moving) {
        input.unshift('-i', 'photo.jpg');
        const progress = 'on/' + (frames - 1);
        const zoom = '1+' + zoomAmount + '*(' + progress + ')^2*(3-2*(' + progress + '))';
        const background = "[0:v]scale=2160:3840,zoompan=z='" + zoom +
          "':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=" + frames + ':s=1080x1920:fps=' + fps + '[photo]';
        const composite = ['[photo][text]overlay=format=yuv420', ...fade].join(',');
        filters = ['-filter_complex_threads', '1', '-filter_complex',
          [background, '[1:v]' + pad + '[text]', composite].join(';')];
      }
      await run([...input, ...filters, '-frames:v', String(frames),
        '-an', '-c:v', 'libx264', '-threads', '1', '-preset', 'ultrafast', '-crf', '21',
        '-pix_fmt', 'yuv420p', segment]);
      for (const file of files) await ffmpeg.deleteFile(file);
      segments.push("file '" + segment + "'");
    }
    await ffmpeg.writeFile('cenas.txt', new TextEncoder().encode(segments.join('\n')));
    await run(['-f', 'concat', '-safe', '0', '-i', 'cenas.txt', '-c', 'copy', '-movflags', '+faststart', 'video.mp4']);
    /* ÁUDIO PAUSADO — mux da trilha e alinhamento ao fim do vídeo.
    let output = 'video.mp4';
    if (soundtrack) {
      report('Adicionando trilha sonora…');
      const extension = soundtrack.name.includes('.') ? soundtrack.name.split('.').pop().toLowerCase() : 'mp3';
      await ffmpeg.writeFile('trilha.' + extension, new Uint8Array(soundtrack.data));
      const duration = scenes.reduce((sum, scene) => sum + Math.round((scene.details?.seconds || 0) * fps), 0) / fps;
      await run(['-i', 'video.mp4', '-stream_loop', '-1', '-i', 'trilha.' + extension, '-map', '0:v:0', '-map', '1:a:0',
        '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', duration.toFixed(3),
        '-movflags', '+faststart', 'saida.mp4']);
      output = 'saida.mp4';
    }
    */
    return new Blob([await ffmpeg.readFile('video.mp4')], { type: 'video/mp4' });
  } finally {
    ffmpeg.terminate();
  }
}
