// Switches the glass on and off. The desktop keeps every file it has once read until you log out, so the parts are
// copied to a folder named after their last change and read from there: switching off and on shows a new version.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const PARTS = ['glass.js', 'dock.js', 'bar.js', 'desktop.js'];

export default class LiquidGlass extends Extension {
    enable() {
        this._on = true;
        this._load().catch(e => console.error(e));
    }

    async _load() {
        const files = PARTS.map(name => this.dir.get_child(name));
        const stamp = Math.max(...files.map(f => f.query_info('time::modified', 0, null).get_attribute_uint64('time::modified')));
        const folder = Gio.File.new_for_path(GLib.build_filenamev([GLib.get_user_runtime_dir(), 'liquid-glass', `v${stamp}`]));
        GLib.mkdir_with_parents(folder.get_path(), 0o700);
        for (const f of files)
            f.copy(folder.get_child(f.get_basename()), Gio.FileCopyFlags.OVERWRITE, null, null);
        const {Desktop} = await import(folder.get_child('desktop.js').get_uri());
        if (this._on && !this._desktop) // it may have been switched off meanwhile
            this._desktop = new Desktop();
    }

    disable() {
        this._on = false;
        this._desktop?.destroy();
        this._desktop = null;
    }
}
