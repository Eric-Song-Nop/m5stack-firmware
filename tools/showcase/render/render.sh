#!/bin/sh
# Renders one picture (setup.sh first):
#
#   tools/showcase/render/render.sh <hero|tab5|corep4x> <pocketjs|threert> <out.png> [--spp N] [--width W --height H]
#
# The screens show <work>/screens/<brand>-<board>.png: what the simulator draws,
# or a board's own picture put there first (tools/showcase/capture.ts).
set -eu
here=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
root=$(CDPATH='' cd -- "$here/../../.." && pwd)
work=${SHOWCASE_RENDER_DIR:-$root/.pocket-build/showcase-render}
threert=$work/threert
shot=$1
brand=$2
case $3 in /*) out=$3 ;; *) out=$PWD/$3 ;; esac
shift 3

for board in tab5 corep4x; do
  picture=$work/screens/$brand-$board.png
  [ -f "$picture" ] || bun "$root/tools/showcase/simulate.ts" "$board" "$brand" "$picture"
  cp "$picture" "$threert/assets/hw/"
done
mkdir -p "$threert/scenes/hw"
cp "$here/scenes/hardware-studio.ts" "$threert/scenes/"
cp "$here/scenes/hw/kit.ts" "$threert/scenes/hw/"
echo "import { studio } from \"./hardware-studio.ts\"; export default () => studio(\"$shot\", \"$brand\");" >"$threert/scenes/showcase.ts"

cd "$threert"
node tools/build-scenes.ts showcase
# The first of a repeated flag counts: the caller's come before the defaults.
if [ "$shot" = hero ]; then size="--width 3840 --height 2160"; else size="--width 2560 --height 1440"; fi
oidn=${OIDN_DIR:-$work/oidn}
# shellcheck disable=SC2086
DYLD_LIBRARY_PATH="$oidn/lib" LD_LIBRARY_PATH="$oidn/lib" renderer/target/release/threert-render \
  render out/bundles/showcase.js --assets . -o "$out" "$@" --spp 1024 $size
