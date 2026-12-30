<img src="pictures/banner.jpg" alt="Ubuntu Liquid Glass: a clear glass dock with icons swelling under the mouse">

# Ubuntu Liquid Glass

![Ubuntu 26.04](https://img.shields.io/badge/Ubuntu%2026.04-E95420?style=flat-square) ![GNOME 50](https://img.shields.io/badge/GNOME%2050-4A86CF?style=flat-square) ![GNOME Shell extension](https://img.shields.io/badge/GNOME%20Shell%20extension-3A2A5A?style=flat-square)

A glass dock and top bar for Ubuntu. The dock's icons swell under the mouse; the bar gets glass capsules,
a system menu and the name of the app in front. The app **Dock and Bar** changes size, colours and behaviour.

<img src="pictures/dock.gif" alt="The mouse moves along the dock and the icons swell as it passes">

**Needs Ubuntu 26.04 (GNOME 50)** with its standard desktop and dock.

## Make it yours

Open **Dock and Bar** and drag. Everything changes on the desktop while you do it: size, corners, how much the icons
grow, how plump, frosted or tinted the glass is.

<img src="pictures/settings.gif" alt="Sliders in Dock and Bar change the size, the corners and the glass of the dock live">

| Any colour of glass | A system menu |
|---|---|
| <img src="pictures/colours.png" alt="The dock in blue, purple and green glass"> | <img src="pictures/menu.png" alt="The glass system menu at the top left"> |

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

## More for your Ubuntu

- [**Paint**](https://github.com/Itzkrisppy/Ubuntu-paint): mark up a screenshot and paste it
- [**Services**](https://github.com/Itzkrisppy/Ubuntu-services): see what runs in the background, and fix it

Wallpaper in the pictures: *Red Acer* by mendhak, from Ubuntu's own collection.
