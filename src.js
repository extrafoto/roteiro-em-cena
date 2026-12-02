import './style.css';
import { layout, paint, fps, fadeFrames, brandReady, closingSeconds, defaultLetteringY, minLetteringY, maxLetteringY } from './layout.js';

const find = id => document.getElementById(id);
const ctx = find('frame').getContext('2d');
const scenes = [];
/* ÁUDIO PAUSADO — catálogo de faixas reservado para retomada futura.
const audioTracks = Object.entries(import.meta.glob('./audio/*.{mp3,wav,m4a,aac,ogg,webm}', { eager: true, query: '?url', import: 'default' }))
  .map(([path, url]) => { const filename = path.split('/').pop(); return { id: path, filename, name: filename.slice(0, filename.lastIndexOf('.')) || filename, url }; });
let selectedAudioId = '';
*/
let active = 0;
let timer;
let exporting = false;
let downloadURL;

function element(tag, text, action) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (action) node.addEventListener('click', action);
  return node;
}

function createScene(text = '') {
  return { text, image: null, filename: '', credit: '', letteringY: defaultLetteringY };
}

function stop() {
  cancelAnimationFrame(timer);
  timer = undefined;
  find('play').textContent = '▶ Reproduzir';
}

function details(scene) {
  return layout(ctx, scene.text, find('mode').value);
}

function preview(frame, fade) {
  const scene = scenes[active];
  if (!scene) {
    paint(ctx, { closing: true }, null, frame, fade);
    find('clock').textContent = 'Fechamento · ' + closingSeconds + ' s';
    return;
  }
  paint(ctx, scene, details(scene), frame, fade);
  find('clock').textContent = 'Cena ' + (active + 1) + ' de ' + scenes.length;
}

function revealActiveScene() {
  const editor = find('editor');
  const row = find('editor-scene-' + active);
  if (!row) return;
  const viewport = editor.getBoundingClientRect();
  const bounds = row.getBoundingClientRect();
  if (bounds.top < viewport.top || bounds.bottom > viewport.bottom) {
    editor.scrollTop += bounds.top - viewport.top;
  }
}

function refresh() {
  const cards = find('cards');
  const buttons = [];
  let total = 0;
  for (const [index, scene] of scenes.entries()) {
    const data = details(scene);
    total += data.seconds;
    const card = element('button', 'Cena ' + (index + 1) + ' · ' + data.seconds + ' s', () => {
      stop();
      active = index;
      refresh();
      revealActiveScene();
    });
    card.className = 'card';
    card.style.width = Math.max(105, data.seconds * 12) + 'px';
    card.setAttribute('aria-current', String(index === active));
    card.append(element('small', scene.image ? 'Foto anexada' : 'Fundo padrão'));
    buttons.push(card);
    find('editor-scene-' + index).setAttribute('aria-current', String(index === active));
    const badge = find('badge-' + index);
    if (badge) {
      badge.textContent = data.count + ' palavras · ' + data.lines.length + ' linhas · ' + data.seconds + ' s'
        + (data.overflow ? ' · Texto excede a tela' : data.warning ? ' · Considere dividir' : '');
      badge.className = data.overflow || data.warning ? 'warn' : '';
    }
  }
  const closing = element('button', 'Fechamento · ' + closingSeconds + ' s', () => {
    stop();
    active = scenes.length;
    refresh();
  });
  closing.className = 'card';
  closing.setAttribute('aria-current', String(active === scenes.length));
  buttons.push(closing);
  total += closingSeconds;
  cards.replaceChildren(...buttons);
  find('total').textContent = 'Total · ' + total.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' s';
  find('export').disabled = exporting || scenes.some(scene => !scene.text.trim() || details(scene).overflow);
  preview();
}

function updateStructure() {
  stop();
  renderEditor();
  refresh();
}

function renderEditor() {
  const rows = scenes.map((scene, index) => {
    const row = element('article');
    row.id = 'editor-scene-' + index;
    row.addEventListener('click', () => {
      if (active === index || scenes[index] !== scene || !row.isConnected) return;
      stop();
      active = index;
      refresh();
    });
    row.addEventListener('focusin', () => {
      if (active === index) return;
      stop();
      active = index;
      refresh();
    });
    const id = 'scene-' + index;
    const label = element('label', 'Cena ' + (index + 1));
    label.htmlFor = id;
    const input = element('textarea');
    input.id = id;
    input.rows = 3;
    input.value = scene.text;
    const badge = element('small');
    badge.id = 'badge-' + index;
    input.addEventListener('input', () => {
      stop();
      scene.text = input.value;
      active = index;
      refresh();
    });

    const file = element('input');
    file.type = 'file';
    file.accept = 'image/png,image/jpeg,image/webp';
    file.hidden = true;
    file.addEventListener('change', async () => {
      const selected = file.files[0];
      if (!selected) return;
      try {
        const image = await createImageBitmap(selected);
        if (!scenes.includes(scene)) {
          image.close();
          return;
        }
        scene.image?.close();
        scene.image = image;
        scene.filename = selected.name;
        active = scenes.indexOf(scene);
        updateStructure();
      } catch {
        find('status').textContent = 'Não foi possível abrir a imagem. Use JPG, PNG ou WebP.';
      }
    });
    const credit = element('input');
    credit.type = 'text';
    credit.placeholder = 'Crédito da imagem';
    credit.setAttribute('aria-label', 'Crédito da cena ' + (index + 1));
    credit.maxLength = 100;
    credit.value = scene.credit;
    credit.addEventListener('input', () => {
      stop();
      scene.credit = credit.value;
      active = index;
      refresh();
    });
    const position = element('input');
    position.id = 'lettering-' + index;
    position.type = 'range';
    position.max = String(maxLetteringY);
    position.step = '1';
    const positionLabel = element('label', 'Altura do texto');
    positionLabel.htmlFor = position.id;
    const positionRow = element('div');
    positionRow.className = 'lettering-control';
    const syncPosition = () => {
      const minimum = minLetteringY(details(scene).lines.length);
      position.min = String(minimum);
      position.value = String(Math.max(minimum, scene.letteringY));
      const percent = Math.round((Number(position.value) - minimum) * 100 / (maxLetteringY - minimum || 1));
      position.setAttribute('aria-valuetext', percent + '% do percurso de cima para baixo');
    };
    const reset = element('button', 'Restaurar altura', () => {
      stop();
      scene.letteringY = defaultLetteringY;
      active = index;
      syncPosition();
      refresh();
    });
    position.addEventListener('input', () => {
      stop();
      active = index;
      scene.letteringY = Number(position.value);
      syncPosition();
      refresh();
    });
    input.addEventListener('input', syncPosition);
    syncPosition();
    positionRow.append(positionLabel, position, reset);
    const footer = element('footer');
    const attach = element('button', scene.image ? 'Trocar foto' : 'Anexar foto', () => file.click());
    const split = element('button', 'Dividir no cursor', () => {
      const position = input.selectionStart;
      const before = input.value.slice(0, position).trim();
      const after = input.value.slice(position).trim();
      if (!before || !after) {
        find('status').textContent = 'Posicione o cursor entre dois trechos do texto.';
        return;
      }
      scene.text = before;
      scenes.splice(index + 1, 0, { ...createScene(after), letteringY: scene.letteringY });
      active = index + 1;
      updateStructure();
      find('scene-' + active).focus();
    });
    const remove = element('button', 'Excluir cena', () => {
      scene.image?.close();
      scenes.splice(index, 1);
      if (!scenes.length) scenes.push(createScene());
      active = Math.min(index, scenes.length - 1);
      updateStructure();
    });
    footer.append(attach, file, split, remove);
    const creditLabel = element('label', 'Crédito da imagem (opcional)');
    creditLabel.className = 'credit-field';
    creditLabel.append(credit);
    footer.append(creditLabel);
    if (scene.image) footer.prepend(element('small', scene.filename));
    row.append(label, input, badge, positionRow, footer);
    return row;
  });
  find('editor').replaceChildren(...rows);
}

/* ÁUDIO PAUSADO — galeria para seleção e pré-escuta, a reativar quando houver hospedagem definida.
function renderAudioGallery() {
  const gallery = find('audio-gallery');
  const choices = [];
  const none = element('button', selectedAudioId ? 'Sem trilha' : 'Sem trilha · selecionado', () => {
    selectedAudioId = '';
    renderAudioGallery();
  });
  none.setAttribute('aria-pressed', String(!selectedAudioId));
  choices.push(none);
  if (!audioTracks.length) {
    gallery.replaceChildren(...choices, element('p', 'Nenhuma trilha disponível. Adicione arquivos à pasta src/audio/ do projeto e publique novamente.'));
    gallery.lastChild.className = 'audio-empty';
    return;
  }
  gallery.replaceChildren(...choices, ...audioTracks.map(track => {
    const item = element('div');
    item.className = 'audio-item';
    item.setAttribute('aria-current', String(track.id === selectedAudioId));
    const info = element('div');
    info.className = 'audio-info';
    const title = element('strong', track.name);
    const player = element('audio');
    player.controls = true;
    player.preload = 'metadata';
    player.src = track.url;
    const select = element('button', track.id === selectedAudioId ? 'Selecionado' : 'Usar no vídeo', () => {
      selectedAudioId = track.id;
      renderAudioGallery();
    });
    info.append(title, player);
    item.append(info, select);
    return item;
  }));
}
*/
find('add').onclick = () => {
  scenes.push(createScene());
  active = scenes.length - 1;
  updateStructure();
  find('scene-' + active).focus();
};
find('mode').onchange = () => { stop(); refresh(); };
const dialog = find('import-dialog');
find('paste').onclick = () => { dialog.returnValue = ''; dialog.showModal(); };
dialog.onclose = () => {
  if (dialog.returnValue !== 'import') return;
  const paragraphs = find('script').value.split(/\n[ \t\r]*\n/u).map(text => text.trim()).filter(Boolean);
  if (!paragraphs.length) return;
  if (scenes.length === 1 && !scenes[0].text && !scenes[0].image) scenes.pop();
  active = scenes.length;
  scenes.push(...paragraphs.map(createScene));
  find('script').value = '';
  updateStructure();
};
find('play').onclick = () => {
  if (timer) { stop(); preview(); return; }
  active = 0;
  const playNext = start => {
    const frames = Math.round((scenes[active] ? details(scenes[active]).seconds : closingSeconds) * fps);
    const step = now => {
      const frame = Math.floor((now - start) * fps / 1000);
      if (frame >= frames) {
        if (active >= scenes.length) { stop(); preview(); return; }
        active += 1;
        refresh();
        playNext(now);
        return;
      }
      const fadeIn = active > 0 ? 1 - frame / fadeFrames : 0;
      const fadeOut = active < scenes.length ? 1 - (frames - 1 - frame) / fadeFrames : 0;
      preview(frame, Math.max(0, fadeIn, fadeOut));
      timer = requestAnimationFrame(step);
    };
    timer = requestAnimationFrame(step);
  };
  refresh();
  find('play').textContent = '⏹ Parar';
  playNext(performance.now());
};
find('export').onclick = async () => {
  exporting = true;
  refresh();
  const snapshot = scenes.map(scene => ({ ...scene, details: details(scene) }));
  const copiedImages = [];
  const report = message => { find('status').textContent = message; };
  try {
    await brandReady;
    const imageCopies = await Promise.allSettled(snapshot.map(async scene => {
      if (!scene.image) return;
      scene.image = await createImageBitmap(scene.image);
      copiedImages.push(scene.image);
    }));
    const failedCopy = imageCopies.find(result => result.status === 'rejected');
    if (failedCopy) throw failedCopy.reason;
    const { exportVideo } = await import('./export.js');
    snapshot.push({ closing: true, details: { seconds: closingSeconds, defaultLetteringY, minLetteringY, maxLetteringY } });
    /* ÁUDIO PAUSADO — obtenção da faixa selecionada para a exportação.
    const selectedTrack = audioTracks.find(track => track.id === selectedAudioId);
    const selectedAudio = selectedTrack ? { name: selectedTrack.filename, data: await fetch(selectedTrack.url).then(response => {
      if (!response.ok) throw new Error('Não foi possível carregar a trilha selecionada.');
      return response.arrayBuffer();
    }) } : null;
    const blob = await exportVideo(snapshot, report, selectedAudio);
    */
    const blob = await exportVideo(snapshot, report);
    if (downloadURL) URL.revokeObjectURL(downloadURL);
    downloadURL = URL.createObjectURL(blob);
    const link = element('a', 'Baixar novamente');
    link.href = downloadURL;
    link.download = 'roteiro-em-cena.mp4';
    report('Vídeo pronto. ');
    find('status').append(link);
    link.click();
  } catch (error) {
    report('Falha na exportação. ' + error.message);
  } finally {
    copiedImages.forEach(image => image.close());
    exporting = false;
    refresh();
  }
};

scenes.push(createScene());
// ÁUDIO PAUSADO: renderAudioGallery();
updateStructure();

brandReady.then(() => { if (!timer) preview(); }).catch(() => {
  find('status').textContent = 'Não foi possível carregar a marca ou o fechamento de O Globo.';
});
