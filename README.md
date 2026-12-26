# Ubuntu Liquid Glass

A glass dock and top bar for Ubuntu. The dock's icons swell under the mouse; the bar gets glass capsules,
a system menu and the name of the app in front. The app **Dock and Bar** changes size, colours and behaviour.

**Needs Ubuntu 26.04 (GNOME 50)** with its standard desktop and dock.

## Install

```bash
git clone https://github.com/Itzkrisppy/Ubuntu-liquid-glass.git
cd Ubuntu-liquid-glass
./install.sh
```

Then log out and back in. The installer moves Ubuntu's dock to the bottom, which is what the glass is made for.

To install on several computers, run `./build.sh` once and copy the `.deb` from `dist/`. On each one:

```bash
sudo apt install ./liquid-glass_1.1.0_all.deb
```

```bash
liquid-glass on
```

## Use

| Command | |
|---|---|
| `liquid-glass` | open the settings |
| `liquid-glass on` | switch it on for you |
| `liquid-glass off` | switch it off and put the dock back |
| `liquid-glass status` | is it on? |

## Uninstall

```bash
./uninstall.sh
```

## Working on it

The extension is in `extension/`. Its version is `version-name` in `extension/metadata.json`. Run `./install.sh`
to try a change; most show after `liquid-glass off` and `liquid-glass on`, changes to `extension.js` after the next login.
