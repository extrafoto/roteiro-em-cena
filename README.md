# Roteiro em Cena

Editor web que transforma roteiros em vídeos verticais com imagens de apoio, tempo de leitura adaptativo e exportação local via FFmpeg.wasm.

## Rodar localmente

Use Node.js 22. Execute `npm ci` e `npm run dev`. Para verificar a versão de produção, use `npm run build` e `npm run preview`.

## Publicar na Netlify

Importe este repositório pelo GitHub e selecione a branch `main`. O arquivo `netlify.toml` configura o comando `npm run build` e a pasta `dist`. O build inclui o núcleo WebAssembly nos arquivos estáticos. A exportação usa o núcleo de uma thread, sem funções de servidor.

## Usar

Cole um roteiro com parágrafos separados por linhas em branco ou adicione cenas manualmente. Edite os cartões, anexe fotos JPG, PNG ou WebP e revise a prévia. O ritmo adaptativo recalcula a duração durante a digitação. Cenas sem foto usam o fundo padrão. Cenas sem texto ou com texto que excede o quadro precisam de revisão antes da exportação.

A primeira versão exporta MP4 H.264 a 1080 × 1920 e 30 fps, com zoom suave nas fotos, entrada do texto pela esquerda, fade entre cenas, marca-d’água de O Globo e sem áudio. O processamento e os arquivos de mídia ficam no navegador. O editor permanece na sessão atual, então exporte antes de fechar a página.

O encerramento usa por quatro segundos o quadro final do fechamento vertical de O Globo fornecido no repositório do bot. Esse tempo é incluído na prévia e na duração total.

Use **Altura do texto** em cada cena para mover o lettering e a tarja juntos. A prévia e o MP4 usam a mesma posição.
