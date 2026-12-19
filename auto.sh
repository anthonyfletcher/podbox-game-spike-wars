#!/bin/sh
# Builds a copy of the cart with the CPU playing both teams into the
# folder given, and runs it: auto.sh <dir> <seed> <ticks> [pbgvm args]
# The SDK is the one in .podbox (see CLAUDE.md), with pbgvm built.
D=$1; shift; SEED=$1; shift; T=$1; shift
HERE=$(cd "$(dirname "$0")" && pwd)
SDK="$HERE/.podbox/arcade/sdk"
VM="$SDK/host/pbgvm"
[ -x "$VM.exe" ] && VM="$VM.exe"
mkdir -p "$D/spikewars"
cp -r "$HERE/spikewars/." "$D/spikewars/"
sed -i 's/^const AUTOPLAY = 0;/const AUTOPLAY = 1;/' "$D/spikewars/main.js"
(cd "$SDK" && node pbgc.js build "$D/spikewars" >/dev/null) || exit 1
"$VM" "$D/spikewars.pbg" --seed $SEED --ticks $T --buttons 20:16,21:0 "$@"
