#!/bin/bash
# Builds the package, installs it, and switches it on for you.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
stop() { echo "$*" >&2; exit 1; }

[ "$(id -u)" -ne 0 ] || stop "Run this as yourself, without sudo. It asks for your password when it needs it."
command -v gnome-shell >/dev/null || stop "This needs Ubuntu Desktop (GNOME)."
have=$(gnome-shell --version | grep -oE '[0-9]+' | head -1)
[ "$have" = 50 ] || stop "This needs GNOME 50, which comes with Ubuntu 26.04. This computer has GNOME $have."

./build.sh
# From a folder apt's own user can read.
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
chmod 755 "$tmp"
cp dist/liquid-glass_*_all.deb "$tmp/liquid-glass.deb"
sudo apt-get install -y --reinstall "$tmp/liquid-glass.deb"

# A copy put in the home folder by hand would be used instead of the package: set it aside.
data=${XDG_DATA_HOME:-$HOME/.local/share}
aside=$data/liquid-glass/replaced-$(date +%Y%m%d-%H%M%S)
for old in gnome-shell/extensions/liquid-glass@krisppy.local applications/local.krisppy.LiquidGlass.desktop; do
    if [ -e "$data/$old" ]; then
        mkdir -p "$aside"
        mv "$data/$old" "$aside/"
        echo "Set aside an older copy: $aside/$(basename "$old")"
    fi
done

liquid-glass on
echo "To change its size and look, open the app Dock and Bar."
