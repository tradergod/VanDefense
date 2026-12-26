#!/usr/bin/env bash
# app/build.gradle 의 버전으로 시험 → 서명 빌드 → 태그 → GitHub 릴리즈.   --build 를 주면 빌드까지만 한다.
set -euo pipefail
cd "$(dirname "$0")/.."
die() { echo "중단: $*" >&2; exit 1; }
NAME=$(sed -nE "s/^ *versionName '([0-9.]+)'.*/\1/p" app/build.gradle)
CODE=$(sed -nE "s/^ *versionCode ([0-9]+).*/\1/p" app/build.gradle)
TAG=v$NAME; APK=LastCamper-$TAG.apk
[ -f keystore.properties ] || die "keystore.properties 가 없어 서명할 수 없습니다"
NOTES=$(awk -v h="## $NAME" '$0==h{f=1;next} /^## /{f=0} f&&NF' CHANGELOG.md)
[ -n "$NOTES" ] || die "CHANGELOG.md 에 '## $NAME' 항목이 없습니다"
if [ "${1:-}" != --build ]; then
  [ -z "$(git status --porcelain)" ] || die "커밋하지 않은 변경이 있습니다"
  [ -z "$(git ls-remote --tags origin "$TAG")" ] || die "$TAG 는 이미 있습니다"
  LAST=$(git show "$(git describe --tags --abbrev=0 2>/dev/null || echo none)":app/build.gradle 2>/dev/null | sed -nE "s/^ *versionCode ([0-9]+).*/\1/p" || true)
  [ "$CODE" -gt "${LAST:-0}" ] || die "versionCode($CODE)가 지난 릴리즈(${LAST})보다 커야 업데이트가 됩니다"
fi

node tools/test.js | tail -1
bash tools/test-update.sh | tail -1
./gradlew --offline -q assembleGithubRelease bundlePlayRelease
rm -rf dist/release; mkdir -p dist/release
cp app/build/outputs/apk/github/release/app-github-release.apk "dist/release/$APK"
cp app/build/outputs/bundle/playRelease/app-play-release.aab "dist/LastCamper-$TAG-play.aab"
# 앱이 읽는 업데이트 안내
{ echo "versionCode=$CODE"; echo "versionName=$NAME"; echo "apk=$APK"
  echo "size=$(wc -c < "dist/release/$APK" | tr -d ' ')"
  echo "sha256=$(sha256sum "dist/release/$APK" | cut -d' ' -f1)"
  echo "notes=$(sed 's/\\/\\\\/g; s/^- /· /' <<< "$NOTES" | awk 'NR>1{printf "\\n"}{printf "%s",$0}')"
} > dist/release/update.properties
echo "빌드 완료: dist/release/$APK"
[ "${1:-}" = --build ] && exit 0

git tag -a "$TAG" -m "라스트 캠퍼 $NAME"
git push origin HEAD "$TAG"
# 파일이 다 올라간 뒤에 공개해야 앱이 반쪽짜리 릴리즈를 보지 않는다
gh release create "$TAG" --draft --verify-tag --title "라스트 캠퍼 $NAME" --notes "$NOTES" "dist/release/$APK" dist/release/update.properties
gh release edit "$TAG" --draft=false --latest
