// The top bar: a capsule of glass at each end. Left the system menu and the app in front, right the status and the clock.
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as SystemActions from 'resource:///org/gnome/shell/misc/systemActions.js';
import * as Util from 'resource:///org/gnome/shell/misc/util.js';
import {Glass, chosen} from './glass.js';

const SystemMenu = GObject.registerClass(class GlassSystemMenu extends PanelMenu.Button {
    _init() {
        super._init(0.0, 'System menu');
        this.add_child(new St.Icon({icon_name: 'start-here-symbolic', style_class: 'system-status-icon glass-logo'}));
        const actions = SystemActions.getDefault();
        const line = () => this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        const add = (words, go) => this.menu.addAction(words, go);
        const open = id => Shell.AppSystem.get_default().lookup_app(id)?.activate();
        add('About This Computer', () => Util.spawn(['gnome-control-center', 'system', 'about']));
        line();
        add('System Settings…', () => open('org.gnome.Settings.desktop'));
        add('Dock and Bar…', () => open('local.krisppy.LiquidGlass.desktop'));
        add('App Center…', () => open('snap-store_snap-store.desktop'));
        line();
        add('All Windows', () => Main.overview.show());
        add('All Apps', () => Main.overview.showApps());
        line();
        add('Sleep', () => actions.activateSuspend());
        add('Restart…', () => actions.activateRestart());
        add('Shut Down…', () => actions.activatePowerOff());
        line();
        add('Lock Screen', () => actions.activateLockScreen());
        add('Log Out…', () => actions.activateLogout());
    }
});

const AppMenu = GObject.registerClass(class GlassAppMenu extends PanelMenu.Button {
    _init() {
        super._init(0.0, 'App menu');
        this._name = new St.Label({style_class: 'glass-app-name', y_align: Clutter.ActorAlign.CENTER});
        this.add_child(this._name);
        this._tracker = Shell.WindowTracker.get_default();
        this._tracker.connectObject('notify::focus-app', () => this._sync(), this);
        this.menu.connectObject('open-state-changed', (_m, open) => open && this._fill(), this);
        this._fill();
        this._sync();
    }

    _sync() {
        this._app = this._tracker.focus_app;
        this._name.text = this._app?.get_name() ?? 'Desktop';
        if (this.menu.isOpen)
            this.menu.close();
    }

    _fill() {
        this.menu.removeAll();
        const app = this._app;
        if (!app) {
            this.menu.addAction('Open Files', () => Shell.AppSystem.get_default().lookup_app('org.gnome.Nautilus.desktop')?.activate());
            this.menu.addAction('Change Background…', () => Util.spawn(['gnome-control-center', 'background']));
            return;
        }
        if (app.can_open_new_window())
            this.menu.addAction('New Window', () => app.open_new_window(-1));
        const info = app.get_app_info();
        for (const action of info?.list_actions() ?? [])
            if (!/^new-?window$/i.test(action))
                this.menu.addAction(info.get_action_name(action), () => app.launch_action(action, global.get_current_time(), -1));
        const windows = app.get_windows();
        if (windows.length > 0) {
            this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
            for (const w of windows.slice(0, 10)) {
                const item = this.menu.addAction(w.title || app.get_name(), () => Main.activateWindow(w));
                item.label.add_style_class_name('glass-window-name');
                if (w.has_focus())
                    item.setOrnament(PopupMenu.Ornament.CHECK);
            }
        }
        const front = global.display.focus_window;
        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        if (front) {
            this.menu.addAction('Minimise', () => front.minimize());
            this.menu.addAction('Close Window', () => front.delete(global.get_current_time()));
        }
        this.menu.addAction(`Quit ${app.get_name()}`, () => app.request_quit());
    }
});

export class GlassBar {
    constructor() {
        const panel = Main.panel;
        this._system = new SystemMenu();
        this._app = new AppMenu();
        panel.addToStatusArea('liquid-glass-system', this._system, 0, 'left');
        panel.addToStatusArea('liquid-glass-app', this._app, 1, 'left');
        panel.statusArea.activities?.container.hide();
        this._clock(chosen['bar-clock-right']);
        panel.add_style_class_name('liquid-glass');
        const under = Main.layoutManager.panelBox;
        const look = {round: 'bar-radius', tint: 0.2, milk: 0.15, drift: 0.13, blur: 14, bend: 14, top: -4, bottom: -4};
        this._sheets = [panel._leftBox, panel._centerBox, panel._rightBox].map(box => new Glass(box, look));
        for (const sheet of this._sheets)
            Main.layoutManager.uiGroup.insert_child_below(sheet, under);
        this._menus = new Map();
        this._watched = Main.uiGroup.connect('child-added', (_g, child) => this._take(child));
        for (const child of Main.uiGroup.get_children())
            this._take(child);
    }

    /** Every menu that opens over the desktop lies on glass too. */
    _take(pointer) {
        // The quick settings keep theirs one layer deeper.
        const bubble = pointer._border ? pointer : pointer.get_children().find(c => c._border);
        const box = bubble?.bin?.child;
        if (!box || this._menus.has(pointer))
            return;
        bubble.add_style_class_name('liquid-glass');
        const sheet = new Glass(box, {radius: 20, tint: 0.45, milk: 0.10, drift: 0.08, blur: 24, bend: 20});
        Main.uiGroup.insert_child_below(sheet, pointer);
        this._menus.set(pointer, {bubble, sheet});
        pointer.connectObject('destroy', () => this._menus.delete(pointer), this);
    }

    /** The clock at the far right, or in the middle where the desktop has it. */
    _clock(right) {
        const clock = Main.panel.statusArea.dateMenu?.container;
        const box = right ? Main.panel._rightBox : Main.panel._centerBox;
        if (!clock || clock.get_parent() === box)
            return;
        clock.get_parent()?.remove_child(clock);
        box.add_child(clock);
    }

    /** The settings changed. */
    tune() {
        this._clock(chosen['bar-clock-right']);
        for (const sheet of [...this._sheets, ...[...this._menus.values()].map(m => m.sheet)])
            sheet.tune();
    }

    follow(away) {
        for (const sheet of this._sheets)
            sheet.follow(away || Main.overview.visible && !Main.panel.visible);
        for (const [pointer, {sheet}] of this._menus) {
            if (pointer.mapped && sheet.get_next_sibling() !== pointer)
                Main.uiGroup.set_child_below_sibling(sheet, pointer);
            sheet.follow(false);
        }
    }

    drift(time) {
        for (const sheet of this._sheets)
            sheet.drift(time);
        for (const {sheet} of this._menus.values())
            sheet.drift(time);
    }

    destroy() {
        const panel = Main.panel;
        Main.uiGroup.disconnect(this._watched);
        for (const [pointer, {bubble, sheet}] of this._menus) {
            pointer.disconnectObject(this);
            bubble.remove_style_class_name('liquid-glass');
            sheet.destroy();
        }
        for (const sheet of this._sheets)
            sheet.destroy();
        panel.remove_style_class_name('liquid-glass');
        this._system.destroy();
        this._app.destroy();
        panel.statusArea.activities?.container.show();
        this._clock(false);
    }
}
