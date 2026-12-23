#!/bin/bash
set -euo pipefail

usage="usage: make-dmg.sh <path/to/OpenDesk.app> <output.dmg>"
app=${1:?$usage}
image=${2:?$usage}

if [[ ! -x $app/Contents/MacOS/opendesk-host ]]; then
  echo "$app is not a built OpenDesk.app" >&2
  exit 1
fi

staging=$(mktemp -d)
trap 'rm -rf "$staging"' EXIT

ditto "$app" "$staging/OpenDesk.app"
ln -s /Applications "$staging/Applications"
hdiutil create -quiet -volname OpenDesk -srcfolder "$staging" -format UDZO -ov "$image"
hdiutil verify -quiet "$image"

echo "$image"
