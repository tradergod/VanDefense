#!/usr/bin/env bash
# 업데이트 내려받기 시험.  인자로 releases 주소를 주면 실제 릴리즈를 받아 확인한다.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -n "${JAVA_HOME:-}" ]; then J="$(cygpath -u "$JAVA_HOME" 2>/dev/null || echo "$JAVA_HOME")/bin/"; else J=; fi
O=build/updatecheck; mkdir -p "$O"
"${J}javac" -encoding UTF-8 -d "$O" app/src/github/java/com/lastcamper/game/UpdateClient.java tools/update/UpdateCheck.java
"${J}java" -Dfile.encoding=UTF-8 -Dsun.stdout.encoding=UTF-8 -cp "$O" com.lastcamper.game.UpdateCheck "$@"
