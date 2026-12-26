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

## Backup e Google Fotos

O backup é um ZIP comum: `fotos/` por viagem, `index.html` para ver em qualquer navegador e `album.json` para importar de volta. Abrir um backup junta as viagens com as que já existem e não apaga nada.

"Importar fotos" (botão **Google Fotos**) oferece três formas 100% locais (zero storage no servidor):

1. **Conectar com Google Fotos (Picker API):** abre a janela oficial do Google para escolher fotos direto da sua conta (`photospicker.mediaitems.readonly`). Por privacidade, a API oficial do Google remove o GPS, então o app permite posicionar no globo logo após selecionar. Se o navegador bloquear o download direto por CORS (`lh3.googleusercontent.com`), use o Takeout ZIP ou um proxy stateless (`VITE_PHOTOS_PROXY_URL`).
2. **Google Takeout ZIP (GPS automático):** exporte suas fotos em [takeout.google.com](https://takeout.google.com) (Google Fotos) e abra ou arraste o `.zip` no globo. O app lê os sidecars JSON (`geoDataExif` / `geoData`), preserva as datas e agrupa automaticamente as viagens por localização — 100% offline.
3. **Fotos ou pasta do aparelho:** selecione várias fotos ou uma pasta inteira; o app lê o EXIF GPS e agrupa automaticamente por cidade e país.

### Países no globo

O app embute a base `world-atlas/countries-110m.json` (Natural Earth, ~108 KB) para funcionar 100% offline:
- **Fronteiras e bandeiras** (ligado por padrão, toggle no seletor **Estilo**).
- **Cores por país** (opcional, no seletor **Estilo**): aplica cores sólidas harmoniosas sem países vizinhos com a mesma cor, inclusive faceta a faceta no modo **Low-poly**.

"Fazer backup no Drive" funciona de duas formas:

1. **Sem configurar nada:** abre o menu de compartilhar do aparelho para escolher o Google Drive. Onde o navegador não compartilha ZIP, baixa o arquivo e mostra o atalho do Drive.
2. **Com um Client ID do Google:** envia direto para a pasta "Trip Album" e permite restaurar pela própria tela.

### Conectar ao Google Drive e Google Fotos

1. No [Google Cloud Console](https://console.cloud.google.com/), crie um projeto e ative as APIs **Google Drive API** e **Google Photos Picker API**.
2. Configure a tela de consentimento (Público / Em teste) e adicione os escopos:
   - `https://www.googleapis.com/auth/drive.file`
   - `https://www.googleapis.com/auth/photospicker.mediaitems.readonly`
3. Crie uma credencial **ID do cliente OAuth**, tipo **Aplicativo da Web**, e inclua em "Origens JavaScript autorizadas":
   - `https://albumtrips.gustavolara.pro`
   - `https://albumtrips.unrender.pro`
   - `http://localhost:5173`
4. Copie `.env.example` para `.env`, preencha `VITE_GOOGLE_CLIENT_ID` e refaça o build (ou cole o Client ID direto na tela **Google Fotos** para testar no próprio navegador).

O Client ID é público por natureza. Nenhum segredo vai para o app.

## Texturas e ícones

`bun run textures` refaz `public/earth` a partir de `images/earth` (requer ffmpeg, cwebp e toktx). `bun run icons` refaz os PNGs a partir de `public/icons/icon.svg`.

A documentação da versão anterior está em `docs/legado`.

## Créditos

Baseado em [dgreenheck/photo-earth-threejs](https://github.com/dgreenheck/photo-earth-threejs). Texturas: Planet Pixel Emporium. Nomes de lugares: © OpenStreetMap contributors.
