# Trip Album

**App:** https://albumtrips.gustavolara.pro (também em https://albumtrips.unrender.pro)

Antes se chamava Photo Earth. O endereço antigo, https://photoearth.gustavolara.pro, continua no ar porque cada álbum fica salvo no navegador, por endereço. Para mudar de endereço: exporte o backup no antigo e abra no novo.

Álbum de viagens em um globo 3D. Roda inteiro no navegador, sem servidor, funciona offline e pode ser instalado como aplicativo (PWA).

## Usar

```bash
bun install
bun run dev        # desenvolvimento
bun run build      # checagem de tipos + build em dist/
bun run preview    # serve o build
bun run test       # testes unitários
bun run test:e2e   # Playwright: WebGPU, WebGL 2, celular, offline e Drive simulado
```

`deployer up` publica na VPS usando `vps-deploy.json`. A pasta `dist/` é estática e usa caminhos relativos: serve em qualquer domínio ou subpasta. Instalar como app exige HTTPS.

## Como funciona

| Parte | Tecnologia |
| --- | --- |
| Interface | Svelte 5 (runes), Tailwind 4, TypeScript |
| Globo | three.js `WebGPURenderer`, com troca automática para WebGL 2 |
| WebAssembly | Basis (textura 8K comprimida na GPU) e libheif (fotos HEIC do iPhone) |
| Dados | IndexedDB, gravado a cada mudança |
| Offline | Service worker do Workbox via `vite-plugin-pwa` |

`?renderer=webgl` na URL força o WebGL 2 para diagnóstico.

- `src/lib/domain`: regras do álbum, sem navegador
- `src/lib/storage`: IndexedDB
- `src/lib/photos`: leitura de EXIF, HEIC e redimensionamento
- `src/lib/backup`: arquivo ZIP, compartilhamento e Google Drive
- `src/lib/globe`: cena 3D
- `src/lib/state`, `src/lib/ui`: estado e telas

Fotos maiores que 2560 px (ou JPEG acima de 4 MB) são regravadas em JPEG. O app não substitui os originais.

## Backup

O backup é um ZIP comum: `fotos/` por viagem, `index.html` para ver em qualquer navegador e `album.json` para importar de volta. Abrir um backup junta as viagens com as que já existem e não apaga nada.

"Fazer backup no Drive" funciona de duas formas:

1. **Sem configurar nada:** abre o menu de compartilhar do aparelho para escolher o Google Drive. Onde o navegador não compartilha ZIP, baixa o arquivo e mostra o atalho do Drive.
2. **Com um Client ID do Google:** envia direto para a pasta "Trip Album" e permite restaurar pela própria tela.

### Conectar ao Google Drive

1. No [Google Cloud Console](https://console.cloud.google.com/), crie um projeto e ative a **Google Drive API**.
2. Configure a tela de consentimento e adicione o escopo `drive.file` (o app só acessa arquivos que ele mesmo criou).
3. Crie uma credencial **ID do cliente OAuth**, tipo **Aplicativo da Web**, e inclua em "Origens JavaScript autorizadas" o endereço do app, por exemplo `https://seu-dominio` e `http://localhost:5173`.
4. Copie `.env.example` para `.env`, preencha `VITE_GOOGLE_CLIENT_ID` e refaça o build.

O Client ID é público por natureza. Nenhum segredo vai para o app.

## Texturas e ícones

`bun run textures` refaz `public/earth` a partir de `images/earth` (requer ffmpeg, cwebp e toktx). `bun run icons` refaz os PNGs a partir de `public/icons/icon.svg`.

A documentação da versão anterior está em `docs/legado`.

## Créditos

Baseado em [dgreenheck/photo-earth-threejs](https://github.com/dgreenheck/photo-earth-threejs). Texturas: Planet Pixel Emporium. Nomes de lugares: © OpenStreetMap contributors.
