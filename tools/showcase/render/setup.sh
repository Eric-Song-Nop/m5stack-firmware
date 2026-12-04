#!/bin/sh
# Prepares the renders' work directory, .pocket-build/showcase-render (or
# $SHOWCASE_RENDER_DIR): ThreeRT at a pinned commit with threert-hdri.patch,
# built with Open Image Denoise, and the scene's downloads and textures. Run it
# again to redo what is missing. Needs git, bun, node 24 and rustup.
set -eu
here=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
root=$(CDPATH='' cd -- "$here/../../.." && pwd)
work=${SHOWCASE_RENDER_DIR:-$root/.pocket-build/showcase-render}
threert=$work/threert
commit=a8567d0414a42c49ad7c9c9517c66e3b15484b16

# fetch <url> <file> <sha256>
fetch() {
  [ -f "$2" ] || curl -fL --retry 3 -o "$2.part" "$1"
  [ -f "$2" ] || mv "$2.part" "$2"
  echo "$3  $2" | shasum -a 256 -c - >/dev/null || { echo "$2: unexpected contents" >&2; exit 1; }
}

mkdir -p "$work"
if [ ! -d "$threert/.git" ]; then
  git init -q "$threert"
  git -C "$threert" fetch -q --depth 1 https://github.com/meshy-dev/ThreeRT "$commit"
  git -C "$threert" checkout -q FETCH_HEAD
  git -C "$threert" apply "$here/threert-hdri.patch"
fi

hw=$threert/assets/hw
mkdir -p "$hw"
fetch https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/oak_veneer_01/oak_veneer_01_diff_2k.jpg \
  "$hw/oak_veneer_01_diff.jpg" 0718c2e1a209afe6138ccb41d70e1a18cd825d1e73db33ad7cf80806fa9ce5a4
fetch https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/oak_veneer_01/oak_veneer_01_nor_gl_2k.jpg \
  "$hw/oak_veneer_01_nor.jpg" e74a9d3ddcd86473a21815a28464f4dac4ceb8f86e7f170226dede8ed70d8eb9
fetch https://dl.polyhaven.org/file/ph-assets/HDRIs/exr/2k/brown_photostudio_02_2k.exr \
  "$hw/brown_photostudio_02.exr" 5c57ce3eade978cdb85789f4b7375a816d306df943f907261deec4ccda64567a
fetch https://raw.githubusercontent.com/m5stack/M5_Hardware/98f478a296bf1cd28f1adf86e13a711c9ebe02fa/Products/C145_Tab5/Structures/Tab5.stl \
  "$work/Tab5.stl" 5e8e6398d85e4183af9040e9b12b1462fe74629b0ee6065581c7c897a8ba1a74
bun "$here/assets.ts" "$threert" "$work/Tab5.stl"

# Without it (another platform, no OIDN_DIR) ThreeRT denoises with its own filter.
if [ -z "${OIDN_DIR:-}" ] && [ "$(uname -sm)" = "Darwin arm64" ]; then
  fetch https://github.com/RenderKit/oidn/releases/download/v2.5.1/oidn-2.5.1.arm64.macos.tar.gz \
    "$work/oidn.tar.gz" 98e0aca8e7ab69e9f4f0191582a500fd8b0d9085d68662f18ab6469e934a6efd
  [ -d "$work/oidn" ] || { mkdir "$work/oidn" && tar xzf "$work/oidn.tar.gz" -C "$work/oidn" --strip-components 1; }
  export OIDN_DIR="$work/oidn"
fi
cd "$threert"
[ -d node_modules ] || npm ci --no-audit --no-fund
bun renderer/build.ts
