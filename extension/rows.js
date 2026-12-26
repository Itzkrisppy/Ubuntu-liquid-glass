// The sliders and switches for the dock and the top bar: every change shows on the desktop at once.
// Shown by settings.js (the app Dock and Bar) and by prefs.js (the settings button in Extension Manager).
import Adw from 'gi://Adw?version=1';
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk?version=4.0';

const here = Gio.File.new_for_uri(import.meta.url).get_parent();
const source = Gio.SettingsSchemaSource.new_from_directory(here.get_child('schemas').get_path(), Gio.SettingsSchemaSource.get_default(), false);
const own = new Gio.Settings({settings_schema: source.lookup('org.gnome.shell.extensions.liquid-glass', false)});
const dock = new Gio.Settings({schema_id: 'org.gnome.shell.extensions.dash-to-dock'});

const px = v => `${Math.round(v)} px`;
const percent = v => `${Math.round(v * 100)}%`;

const PAGES = [
    ['Dock', 'view-app-grid-symbolic', [
        ['Size', [
            {key: 'dock-space', name: 'Height', from: -4, to: 60, step: 1, say: v => px(dock.get_int('dash-max-icon-size') + 14 + 2 * v)},
            {key: 'dock-width', name: 'Width', hint: 'Beyond what the icons need', from: 0, to: 2000, step: 10, say: v => v < 1 ? 'Fits' : `+${Math.round(v)} px`},
            {on: dock, key: 'dash-max-icon-size', normal: 48, name: 'Icon size', from: 24, to: 96, step: 2, say: px},
            {key: 'dock-between', name: 'Room between the icons', from: 0, to: 40, step: 1, say: px},
            {key: 'dock-edge', name: 'Distance from the edge', from: 0, to: 40, step: 1, say: px},
            {key: 'dock-radius', name: 'Round corners', from: 0, to: 48, step: 1, say: px},
        ]],
        ['Under the mouse', [
            {key: 'dock-growth', name: 'Icons grow by', from: 0, to: 1, step: 0.05, say: percent},
            {key: 'dock-reach', name: 'Neighbours that grow too', hint: 'How far to each side', from: 60, to: 400, step: 10, say: px},
        ]],
        ['Behaviour', [
            {on: dock, key: 'dock-fixed', flip: true, normal: false, name: 'Hide when a window is in the way', hint: 'Off: always in sight, windows stay above it'},
        ]],
    ]],
    ['Top Bar', 'focus-top-bar-symbolic', [
        ['Size', [
            {key: 'bar-height', name: 'Height', from: 30, to: 64, step: 1, say: px},
            {key: 'bar-text', name: 'Text and icons', from: 0.8, to: 1.6, step: 0.05, say: percent},
            {key: 'bar-radius', name: 'Round corners', from: 0, to: 32, step: 1, say: px},
        ]],
        ['Clock', [
            {key: 'bar-clock-right', name: 'Clock at the far right', hint: 'Off: in the middle'},
        ]],
    ]],
    ['Glass', 'weather-fog-symbolic', [
        ['Kind', [
            {key: 'glass-clear', name: 'Clear glass', hint: 'Off: frosted, milky and blurred all over'},
            {key: 'puff', name: 'Puffiness', hint: 'How plump clear glass is; all the way down it is flat', from: 0, to: 2, step: 0.05, say: v => v < 0.01 ? 'Flat' : percent(v)},
        ]],
        ['Frost', [
            {key: 'frost', name: 'Amount', hint: 'How milky the glass is', from: 0, to: 2, step: 0.05, say: percent},
            {key: 'frost-colour', name: 'Colour', colour: true},
            {key: 'grain', name: 'Grain', hint: 'How rough it looks', from: 0, to: 3, step: 0.1, say: percent},
            {key: 'blur', name: 'Blur', hint: 'How soft what lies behind is', from: 0, to: 2, step: 0.1, say: percent},
        ]],
        ['Glass', [
            {key: 'dark', name: 'Tint', hint: 'How strong its colour is', from: 0, to: 2, step: 0.05, say: percent},
            {key: 'glass-colour', name: 'Colour', hint: 'Dark ones keep white text easy to read', colour: true},
            {key: 'vivid', name: 'Colours behind it', hint: 'At 0% they turn grey', from: 0, to: 2, step: 0.1, say: percent},
        ]],
        ['Edge', [
            {key: 'edge', name: 'Brightness', from: 0, to: 2, step: 0.1, say: percent},
            {key: 'edge-colour', name: 'Colour', colour: true},
        ]],
        ['Moving light', [
            {key: 'light', name: 'Brightness', hint: 'At 0% the glass stands still', from: 0, to: 2, step: 0.1, say: percent},
            {key: 'light-colour', name: 'Colour', colour: true},
        ]],
    ]],
];

const items = PAGES.flatMap(p => p[2]).flatMap(g => g[1]);
const read = item => {
    const v = (item.on ?? own).get_value(item.key).deepUnpack();
    return item.flip ? !v : v;
};
const write = (item, v) => {
    const settings = item.on ?? own;
    const type = settings.get_value(item.key).get_type_string();
    if (item.flip)
        v = !v;
    settings.set_value(item.key, new GLib.Variant(type, type === 'i' ? Math.round(v) : v));
};
const normal = item => {
    const v = item.normal ?? own.get_default_value(item.key).deepUnpack();
    return item.flip ? !v : v;
};
const same = (a, b) => typeof a === 'string' ? a.toLowerCase() === b.toLowerCase() : Math.abs(Number(a) - Number(b)) < 0.001;

/** A colour as the settings keep it: #ccd9eb. */
const hex = c => `#${[c.red, c.green, c.blue].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;

/** One line: a slider, a colour or a switch, and an arrow back to normal once it was changed. */
function row(item) {
    const line = new Adw.ActionRow({title: item.name, subtitle: item.hint ?? ''});
    const back = new Gtk.Button({icon_name: 'edit-undo-symbolic', valign: Gtk.Align.CENTER, tooltip_text: 'Back to normal', css_classes: ['flat']});
    back.connect('clicked', () => write(item, normal(item)));
    let show;
    if (item.say) {
        const scale = Gtk.Scale.new_with_range(Gtk.Orientation.HORIZONTAL, item.from, item.to, item.step);
        scale.set({width_request: 230, valign: Gtk.Align.CENTER});
        scale.update_property([Gtk.AccessibleProperty.LABEL], [item.name]);
        scale.add_mark(normal(item), Gtk.PositionType.BOTTOM, null);
        const said = new Gtk.Label({width_chars: 8, xalign: 1, css_classes: ['numeric', 'dim-label']});
        scale.connect('value-changed', () => {
            const v = item.from + Math.round((scale.get_value() - item.from) / item.step) * item.step;
            said.label = item.say(v);
            if (!same(v, read(item)))
                write(item, v);
        });
        show = v => {
            said.label = item.say(v);
            // While it is being dragged the slider leads.
            if (Math.abs(scale.get_value() - v) > item.step * 0.6)
                scale.set_value(v);
        };
        line.add_suffix(scale);
        line.add_suffix(said);
    } else if (item.colour) {
        const pick = new Gtk.ColorDialogButton({valign: Gtk.Align.CENTER, dialog: new Gtk.ColorDialog({title: item.key[0].toUpperCase() + item.key.slice(1).replace('-', ' '), with_alpha: false})});
        pick.connect('notify::rgba', () => !same(hex(pick.rgba), read(item)) && write(item, hex(pick.rgba)));
        show = v => {
            const c = new Gdk.RGBA();
            if (c.parse(v) && hex(pick.rgba) !== v)
                pick.rgba = c;
        };
        line.add_suffix(pick);
        line.activatable_widget = pick;
    } else {
        const flick = new Gtk.Switch({valign: Gtk.Align.CENTER});
        flick.connect('notify::active', () => flick.active !== read(item) && write(item, flick.active));
        show = v => (flick.active = v);
        line.add_suffix(flick);
        line.activatable_widget = flick;
    }
    line.add_suffix(back);
    const sync = () => {
        const v = read(item);
        show(v);
        const plain = same(v, normal(item));
        back.opacity = plain ? 0 : 1; // it keeps its place, so nothing jumps
        back.sensitive = !plain;
    };
    (item.on ?? own).connect(`changed::${item.key}`, sync);
    if (item.key === 'dock-space')
        dock.connect('changed::dash-max-icon-size', sync); // its height counts the icons too
    sync();
    return line;
}

/** The pages, each with its title and icon set. */
export const pages = () => PAGES.map(([title, icon_name, groups]) => {
    const page = new Adw.PreferencesPage({title, icon_name});
    for (const [name, lines] of groups) {
        const group = new Adw.PreferencesGroup({title: name});
        for (const item of lines)
            group.add(row(item));
        page.add(group);
    }
    return page;
});

/** The button that puts everything back to normal. */
export function resetButton() {
    const reset = new Gtk.Button({label: 'Reset All', tooltip_text: 'Everything back to normal'});
    reset.connect('clicked', () => items.forEach(item => !same(read(item), normal(item)) && write(item, normal(item))));
    return reset;
}
