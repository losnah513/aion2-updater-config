#!/bin/bash
set -euo pipefail
mkdir -p "$PLAY_TOOLS"
cd "$PLAY_TOOLS"
release=https://josvoltpktvwysrasffq.supabase.co/functions/v1/kinojo-mobile-release
fetch() {
  echo "Fetching $1"
  curl -A 'KINOJO Android Mobile release QA' -fsSL --retry 3 --retry-all-errors --max-time 180 "$2" -o "$1"
}
fetch direct.apk "$release?download=android&edition=next"
fetch 38.apk "$release?download=android&edition=next&baseline=38"
fetch apktool.jar https://github.com/iBotPeaches/Apktool/releases/download/v2.11.1/apktool_2.11.1.jar
fetch bundletool.jar https://github.com/google/bundletool/releases/download/1.18.2/bundletool-all-1.18.2.jar
fetch sdk37.zip https://dl.google.com/android/repository/platform-37.0_r02.zip
fetch tools.zip https://dl.google.com/android/repository/build-tools_r36_linux.zip
sha256sum -c <<'HASH'
840b23e827f96e64aea4c89a1194aac3dc5f6bad37edb231c5c795d890330e8d  sdk37.zip
5d9ac77fb6ff43d9da518a337b4fcf8f9097113df531d99ccefe80ef7ce8250b  tools.zip
HASH
unzip -qo sdk37.zip
unzip -qo tools.zip
