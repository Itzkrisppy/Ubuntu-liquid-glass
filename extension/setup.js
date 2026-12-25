// Switches the glass on and off for the person logged in, and puts Ubuntu's dock where the glass expects it.
// Used by the command liquid-glass (on, off, status) and by the window Dock and Bar.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import System from 'system';

const UUID = 'liquid-glass@krisppy.local';
const UBUNTU_DOCK = 'ubuntu-dock@ubuntu.com';
// Ubuntu's dock starts at the left and as high as the screen; the glass is made for one at the bottom.
const DOCK = {'dock-position': new GLib.Variant('s', 'BOTTOM'), 'extend-height': new GLib.Variant('b', false)};

const shell = new Gio.Settings({schema_id: 'org.gnome.shell'});
const dock = new Gio.Settings({schema_id: 'org.gnome.shell.extensions.dash-to-dock'});
const memory = Gio.File.new_for_path(GLib.build_filenamev([GLib.get_user_state_dir(), 'liquid-glass', 'before.json']));

const without = (key, id) => {
    const list = shell.get_strv(key);
    if (list.includes(id))
        shell.set_strv(key, list.filter(i => i !== id));
};

export const isOn = () => shell.get_strv('enabled-extensions').includes(UUID) &&
    !shell.get_strv('disabled-extensions').includes(UUID) && !shell.get_boolean('disable-user-extensions');

/** Whether the desktop has found the extension; one just installed is only found at the next login. */
export function isLoaded() {
    try {
        const [info] = Gio.DBus.session.call_sync('org.gnome.Shell.Extensions', '/org/gnome/Shell/Extensions',
            'org.gnome.Shell.Extensions', 'GetExtensionInfo', new GLib.Variant('(s)', [UUID]), null,
            Gio.DBusCallFlags.NONE, 3000, null).deepUnpack();
        return Object.keys(info).length > 0;
    } catch {
        return false;
    }
}

export function on() {
    if (isOn())
        return;
    // What the dock was like, null where nothing had been chosen.
    const before = {};
    for (const key of Object.keys(DOCK))
        before[key] = dock.get_user_value(key)?.print(true) ?? null;
    GLib.mkdir_with_parents(memory.get_parent().get_path(), 0o700);
    memory.replace_contents(JSON.stringify(before), null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, null);
    for (const [key, value] of Object.entries(DOCK))
        dock.set_value(key, value);
    without('disabled-extensions', UUID);
    without('disabled-extensions', UBUNTU_DOCK);
    if (shell.get_boolean('disable-user-extensions'))
        shell.set_boolean('disable-user-extensions', false);
    const list = shell.get_strv('enabled-extensions');
    if (!list.includes(UUID))
        shell.set_strv('enabled-extensions', [...list, UUID]);
    Gio.Settings.sync();
}

export function off() {
    without('enabled-extensions', UUID);
    if (memory.query_exists(null)) {
        const before = JSON.parse(new TextDecoder().decode(memory.load_contents(null)[1]));
        for (const key of Object.keys(DOCK)) {
            // Moved elsewhere by hand since then: that stays.
            if (!dock.get_value(key).equal(DOCK[key]))
                continue;
            if (before[key])
                dock.set_value(key, GLib.Variant.parse(null, before[key], null, null));
            else
                dock.reset(key);
        }
        memory.delete(null);
    }
    Gio.Settings.sync();
}

if (GLib.path_get_basename(System.programInvocationName) === 'setup.js') {
    switch (System.programArgs[0]) {
    case 'on':
        on();
        print(isLoaded() ? 'Liquid Glass is on.' : 'Liquid Glass is on. Log out and back in to see it.');
        break;
    case 'off':
        off();
        print('Liquid Glass is off, and the dock is back where it was.');
        break;
    default:
        print(`${isOn() ? 'on' : 'off'}${isLoaded() ? '' : ' (not loaded yet: log out and back in)'}`);
    }
}
