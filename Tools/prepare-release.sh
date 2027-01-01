#!/bin/bash
# Exercise the exact source ZIP that would be offered to users.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -n "$(git status --porcelain --untracked-files=all)" ]]; then
  echo "Commit or set aside local changes before preparing a source archive." >&2
  exit 1
fi
commit=$(git rev-parse HEAD)
node Tools/check-source.mjs "$commit"
version=$(plutil -extract CFBundleShortVersionString raw Resources/Info.plist)
build=$(plutil -extract CFBundleVersion raw Resources/Info.plist)
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && "$build" =~ ^[0-9]+$ ]] || exit 1
heading=$(grep -m1 '^## ' CHANGELOG.md)
case "$heading" in
  "## v$version (build $build)") folder="Themisto-v$version" ;;
  *) echo "First changelog entry must match v$version (build $build)" >&2; exit 1 ;;
esac
dest="$PWD/build/releases/$version-$build-${commit:0:12}"
mkdir -p "$dest"
tmp=$(mktemp -d "$dest/check.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
archive="$folder-source.zip"
git archive --format=zip --prefix="$folder/" -o "$tmp/$archive" "$commit"
unzip -q "$tmp/$archive" -d "$tmp"
# Check the archive against Git objects, independent of local ignored files.
git ls-tree -r --name-only "$commit" | LC_ALL=C sort > "$tmp/expected"
(cd "$tmp/$folder" && find . -type f | sed 's|^\./||' | LC_ALL=C sort) > "$tmp/actual"
diff -u "$tmp/expected" "$tmp/actual"
while IFS= read -r path; do
  git show "$commit:$path" | cmp - "$tmp/$folder/$path"
done < "$tmp/expected"
(
  cd "$tmp/$folder"
  [[ ! -e .themisto-bundle-id && ! -e .env && ! -e build && ! -e .build ]]
  [[ -s Documentation/dashboard.png && -s LICENSE && -s THIRD_PARTY.md ]]
  grep -qx 'MIT License' LICENSE
  ./test.sh
  THEMISTO_SIGN_IDENTITY=- ./build.sh
  name=$(plutil -extract CFBundleName raw Resources/Info.plist)
  bundle="build/$name.app/Contents"
  for key in CFBundleIdentifier CFBundleShortVersionString CFBundleVersion LSMinimumSystemVersion; do
    [[ "$(plutil -extract "$key" raw Resources/Info.plist)" == "$(plutil -extract "$key" raw "$bundle/Info.plist")" ]]
  done
  minimum=$(plutil -extract LSMinimumSystemVersion raw Resources/Info.plist)
  actual=$(otool -l "$bundle/MacOS/$name" | awk '$1=="minos" {print $2}')
  [[ "$actual" == "$minimum" ]] || { echo "Expected macOS $minimum, got $actual" >&2; exit 1; }
  [[ "$(find "$bundle/Resources" -type f | wc -l | tr -d ' ')" == 9 ]]
  for resource in Mail.js Themisto.icns Web/{app.css,index.html,start.js,themisto.svg}; do
    [[ -s "$bundle/Resources/$resource" ]]
  done
  cmp LICENSE "$bundle/Resources/LICENSE"
  cmp THIRD_PARTY.md "$bundle/Resources/THIRD_PARTY.md"
  cmp .build/themisto.js "$bundle/Resources/Web/themisto.js"
)
mv "$tmp/$archive" "$dest/$archive"
cd "$dest"
shasum -a 256 "$archive" > "$archive.sha256"
shasum -a 256 -c "$archive.sha256"
echo "Verified source for $commit at $dest/$archive"
