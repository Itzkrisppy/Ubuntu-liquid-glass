// The same settings behind the button in Extension Manager.
import Adw from 'gi://Adw?version=1';
import Gtk from 'gi://Gtk?version=4.0';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';
import {pages, resetButton} from './rows.js';

export default class LiquidGlassPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        window.set_default_size(680, 860);
        for (const page of pages()) {
            const group = new Adw.PreferencesGroup();
            const reset = resetButton();
            reset.halign = Gtk.Align.CENTER;
            group.add(reset);
            page.add(group);
            window.add(page);
        }
    }
}
