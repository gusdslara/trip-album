#!/usr/bin/env bash
# Gera as texturas servidas pelo app a partir de images/earth.
# Requer ffmpeg, cwebp e toktx (KTX-Software 4.4+). Use TOKTX=/caminho/toktx se não estiver no PATH.
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=images/earth
OUT=public/earth
TOKTX=${TOKTX:-toktx}
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$OUT"

# Cor 4K: camada base, carrega em qualquer aparelho.
ffmpeg -v error -y -i $SRC/earth_texture_10k.jpg -vf scale=4096:2048:flags=lanczos "$TMP/color4k.png"
cwebp -quiet -q 80 -m 6 "$TMP/color4k.png" -o $OUT/color-4k.webp

# Relevo (R) + rugosidade (G) em uma textura só: metade da memória e dos downloads.
ffmpeg -v error -y -i $SRC/earth_bump_10k.jpg -i $SRC/earth_specular_10k.jpg -filter_complex \
  "[0]scale=4096:2048,format=gray,split[r][x];[1]scale=4096:2048,format=gray,lut=y=235-val*0.5[g];[x]lut=y=0[b];[g][b][r]mergeplanes=0x001020:gbrp" \
  -frames:v 1 "$TMP/surface.png"
cwebp -quiet -q 82 -m 6 "$TMP/surface.png" -o $OUT/surface-4k.webp

# --lower_left_maps_to_s0t0 já inverte a imagem para a convenção do three; não usar vflip.
# Cor 8K em KTX2/Basis. 8192 é o limite padrão de textura do WebGPU (os 10800 px originais não cabem).
ffmpeg -v error -y -i $SRC/earth_texture_10k.jpg -vf scale=8192:4096:flags=lanczos "$TMP/color8k.png"
"$TOKTX" --t2 --encode etc1s --clevel 4 --qlevel 255 --genmipmap --assign_oetf srgb --lower_left_maps_to_s0t0 $OUT/color-8k.ktx2 "$TMP/color8k.png"
ls -l "$OUT"
