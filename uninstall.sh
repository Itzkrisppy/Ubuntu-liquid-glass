#!/bin/bash
# Switches the glass off, puts the dock back where it was, and removes the package.
set -euo pipefail
[ "$(id -u)" -ne 0 ] || { echo "Run this as yourself, without sudo." >&2; exit 1; }
if command -v liquid-glass >/dev/null; then
    liquid-glass off
fi
sudo apt-get remove -y liquid-glass
