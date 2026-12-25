#!/bin/bash
# Makes dist/liquid-glass_<version>_all.deb. Needs nothing beyond what Ubuntu Desktop comes with.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
uuid=liquid-glass@krisppy.local
version=$(sed -n 's/.*"version-name": "\(.*\)".*/\1/p' extension/metadata.json)
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT
ext=$root/usr/share/gnome-shell/extensions/$uuid

install -d "$ext/schemas" "$root/DEBIAN"
install -p -m 644 extension/*.js extension/stylesheet.css extension/metadata.json "$ext"
install -p -m 644 extension/schemas/*.xml "$ext/schemas"
glib-compile-schemas --strict "$ext/schemas"
install -D -m 755 bin/liquid-glass "$root/usr/bin/liquid-glass"
install -D -m 644 data/local.krisppy.LiquidGlass.desktop "$root/usr/share/applications/local.krisppy.LiquidGlass.desktop"
install -D -m 644 data/local.krisppy.LiquidGlass.svg "$root/usr/share/icons/hicolor/scalable/apps/local.krisppy.LiquidGlass.svg"

cat > "$root/DEBIAN/control" <<END
Package: liquid-glass
Version: $version
Architecture: all
Maintainer: Itzkrisppy <275197237+Itzkrisppy@users.noreply.github.com>
Section: gnome
Priority: optional
Depends: gnome-shell (>= 50~), gnome-shell (<< 51~), gnome-shell-ubuntu-extensions | gnome-shell-extension-ubuntu-dock, gjs, gir1.2-adw-1, gir1.2-gtk-4.0
Description: Glass dock and top bar for the Ubuntu desktop
 Puts Ubuntu's dock and top bar on frosted glass: the dock's icons swell under
 the mouse, and the bar gets a system menu and the name of the app in front.
 Comes with the app Dock and Bar to change its size and look.
END
chmod -R u=rwX,go=rX "$root"
mkdir -p dist
dpkg-deb --root-owner-group --build "$root" "dist/liquid-glass_${version}_all.deb"
