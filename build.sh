#!/usr/bin/env bash
# Baut nec2c als WebAssembly (WASI) und erzeugt die eigenständige index.html.
# Voraussetzung: zig (z. B. "pip install ziglang") und python3.
set -euo pipefail
cd "$(dirname "$0")"
ZIG="${ZIG:-python3 -m ziglang}"
SRC="calculations.c geometry.c input.c matrix.c network.c shared.c fields.c ground.c main.c misc.c radiation.c somnec.c"
mkdir -p build
( cd nec2c && $ZIG cc -target wasm32-wasi -O2 -s -DPACKAGE_STRING='"nec2c"' \
    -D_WASI_EMULATED_PROCESS_CLOCKS -lwasi-emulated-process-clocks \
    -Wl,-z,stack-size=4194304 -o ../build/nec2c.wasm $SRC )
gzip -9 -n -c build/nec2c.wasm > build/nec2c.wasm.gz
python3 - <<'PY'
import base64
src = open('web/index.src.html', encoding='utf-8').read()
wasm = base64.b64encode(open('build/nec2c.wasm.gz', 'rb').read()).decode()
worker = open('web/worker.js', encoding='utf-8').read()
app = open('web/app.js', encoding='utf-8').read()
for name, txt in (('worker.js', worker), ('app.js', app)):
    assert '</script' not in txt.lower(), name + ' enthält </script'
out = src.replace('__WASM_B64__', wasm).replace('__WORKER_JS__', worker).replace('__APP_JS__', app)
open('index.html', 'w', encoding='utf-8').write(out)
print('index.html:', len(out) // 1024, 'KiB')
PY
