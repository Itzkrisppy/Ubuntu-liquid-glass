// The app Dock and Bar: the settings in a window of their own.
// Started from the menu at the top left, from the list of apps, or with: liquid-glass settings
import Adw from 'gi://Adw?version=1';
import GLib from 'gi://GLib';
import {pages, resetButton} from './rows.js';
import {isLoaded, isOn, on} from './setup.js';

const APP = 'local.krisppy.LiquidGlass';

/** A line at the top while the glass is off, or is on but waits for the next login. */
function notice() {
    const banner = new Adw.Banner();
    const sync = () => {
        const lit = isOn();
        banner.title = lit ? 'Log out and back in to see the glass' : 'The glass is switched off';
        banner.button_label = lit ? null : 'Turn On';
        banner.revealed = !lit || !isLoaded();
    };
    banner.connect('button-clicked', () => {
        on();
        sync();
    });
    sync();
    return banner;
}

function open(app) {
    if (app.active_window) {
        app.active_window.present();
        return;
    }
    const stack = new Adw.ViewStack();
    for (const page of pages())
        stack.add_titled_with_icon(page, page.title, page.title, page.icon_name);
    const top = new Adw.HeaderBar({title_widget: new Adw.ViewSwitcher({stack, policy: Adw.ViewSwitcherPolicy.WIDE})});
    top.pack_start(resetButton());
    const view = new Adw.ToolbarView({content: stack});
    view.add_top_bar(top);
    view.add_top_bar(notice());
    new Adw.ApplicationWindow({application: app, title: 'Dock and Bar', default_width: 680, default_height: 820, content: view}).present();
}

GLib.set_prgname(APP);
GLib.set_application_name('Dock and Bar');
const app = new Adw.Application({application_id: APP});
app.connect('activate', () => open(app));
await app.runAsync([]);
