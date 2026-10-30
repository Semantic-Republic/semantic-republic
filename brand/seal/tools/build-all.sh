#!/usr/bin/env bash
# Regenerates the whole seal kit from source/seal-master-render.jpg.
# Requires: python3 with Pillow and numpy, ImageMagick (convert), potrace, ghostscript.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 tools/build.py
mkdir -p vector
convert trace-input.pbm -threshold 50% vector/in.pbm
potrace vector/in.pbm -s -o vector/seal-black.svg --turdsize 4 --alphamax 1.0 --opttolerance 0.2
potrace vector/in.pbm -b pdf -o vector/seal-black.pdf --turdsize 4
potrace vector/in.pbm -e -o vector/seal-black.eps --turdsize 4
rm -f vector/in.pbm trace-input.pbm
python3 tools/mark.py
python3 tools/mock.py
