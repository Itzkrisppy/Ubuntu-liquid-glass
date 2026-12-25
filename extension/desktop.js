// Puts the parts together and keeps them moving.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {GlassBar} from './bar.js';
import {GlassDock, footRoom} from './dock.js';
import {choose, chosen, dockSettings, measure, moving, settings, unmeasure} from './glass.js';

const STEP = 50; // the drifting light moves on every so many milliseconds

const SETTLE = 40; // a dragged slider changes things at most every so many milliseconds

/** The part of the style that follows the settings; the rest is in stylesheet.css. */
function sizes() {
    const c = chosen;
    const bar = Math.max(c['bar-height'], Math.round(18 * c['bar-text']) + 12); // never too low for its text
    const round = Math.max(0, c['bar-radius'] - 4);
    const over = c.head + c['dock-space'], under = footRoom(), side = c['dock-between'];
    const dock = '#dashtodockContainer.bottom.liquid-glass #dash';
    return `
#panel.liquid-glass { height: ${bar}px; font-size: ${c['bar-text']}em; }
#panel.liquid-glass .panel-button { border-radius: ${round}px; }
${dock} .dash-background { margin: ${c.head}px 0 ${c['dock-edge']}px 0; }
${dock} .dash-item-container .app-well-app, ${dock} .dash-item-container .show-apps, ${dock} .dash-item-container .overview-tile { padding: ${over}px ${side}px ${under}px ${side}px; }
${dock} .dash-separator { margin: ${over + 4}px ${side + 4}px ${under + 4}px ${side + 4}px; }
${dock} .app-grid-running-dot, ${dock} .app-well-app-running-dot { margin-bottom: ${c['dock-edge'] + (c['dock-space'] < 0 ? 0 : 1)}px; }
`;
}

export class Desktop {
    constructor() {
        this._style();
        const later = () => {
            this._wait ||= GLib.timeout_add(GLib.PRIORITY_DEFAULT, SETTLE, () => {
                this._wait = 0;
                choose();
                this._style();
                for (const part of this._parts)
                    part.tune();
                return GLib.SOURCE_REMOVE;
            });
        };
        this._watch = [settings.connect('changed', later), dockSettings.connect('changed::dash-max-icon-size', later)];
        this._parts = [new GlassBar(), new GlassDock()];
        this._start = GLib.get_monotonic_time();
        this._frame = global.stage.connect('before-update', () => {
            const screen = Main.layoutManager.primaryMonitor;
            const away = !screen || screen.inFullscreen; // a game or film fills the screen: rest
            measure();
            for (const part of this._parts)
                part.follow(away);
            this._run(!away && moving());
        });
    }

    /** Writes the sizes as a style of their own. Two files in turn: the new one is there before the old one goes. */
    _style() {
        const css = sizes();
        if (css === this._css)
            return;
        this._css = css;
        this._turn = !this._turn;
        const file = Gio.File.new_for_path(GLib.build_filenamev([GLib.get_user_runtime_dir(), 'liquid-glass', `sizes-${Number(this._turn)}.css`]));
        file.replace_contents(css, null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, null);
        const old = this._sizes;
        this._sizes = file;
        const theme = St.ThemeContext.get_for_stage(global.stage).get_theme();
        theme.load_stylesheet(file);
        if (old)
            theme.unload_stylesheet(old);
    }

    _run(on) {
        if (on === !!this._beat)
            return;
        if (this._beat)
            GLib.source_remove(this._beat);
        this._beat = !on ? 0 : GLib.timeout_add(GLib.PRIORITY_DEFAULT_IDLE, STEP, () => {
            const time = (GLib.get_monotonic_time() - this._start) / 1e6 % 3600;
            for (const part of this._parts)
                part.drift(time);
            return GLib.SOURCE_CONTINUE;
        });
    }

    destroy() {
        this._run(false);
        global.stage.disconnect(this._frame);
        settings.disconnect(this._watch[0]);
        dockSettings.disconnect(this._watch[1]);
        if (this._wait)
            GLib.source_remove(this._wait);
        for (const part of this._parts)
            part.destroy();
        unmeasure();
        St.ThemeContext.get_for_stage(global.stage).get_theme().unload_stylesheet(this._sizes);
    }
}
