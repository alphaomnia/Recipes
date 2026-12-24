#!/bin/sh
# Bump the app version in the three places that must always agree:
#   index.html   VERSION  -> what the running page reports
#   version.json          -> what the update check compares against
#   sw.js        BUILD    -> what makes the browser install a fresh worker
# Forget sw.js and the update banner appears but the old cached copy is served.
# Usage: ./bump.sh 1.0.28
set -e
[ -n "$1" ] || { echo "usage: $0 <version>"; exit 1; }
d=$(dirname "$0")
sed -i.bak -E "s/var VERSION=\"[^\"]+\";/var VERSION=\"$1\";/" "$d/index.html"
sed -i.bak -E "s/var BUILD = \"[^\"]+\";/var BUILD = \"$1\";/" "$d/sw.js"
printf '{"version":"%s"}\n' "$1" > "$d/version.json"
rm -f "$d"/*.bak
grep -h 'var VERSION=\|var BUILD = ' "$d/index.html" "$d/sw.js"
cat "$d/version.json"
