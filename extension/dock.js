// Ubuntu's own dock on a sheet of glass; its icons grow the closer the mouse comes, from the side and from above.
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Glass, chosen} from './glass.js';

const ABOVE = 90;     // how far above the dock it begins (pixels)
const SHOWN = 2500;   // how long it stays in sight after a change in the settings (milliseconds)
const EASE = 45;      // how quickly they follow (milliseconds)

/** Room under the icons, down to the edge of the screen. */
export const footRoom = () => chosen['dock-space'] + 2 + chosen['dock-edge'];

const SIDE = 13;      // room beside the first and the last icon, as in stylesheet.css (pixels)
const MOST = 0.88;    // the widest it gets, as a part of the screen

/** Everything set about the dock itself. */
const shape = () => ['icon', 'dock-growth', 'dock-reach', 'dock-space', 'dock-width', 'dock-between', 'dock-edge', 'dock-radius'].map(k => chosen[k]);

const smooth = v => v * v * (3 - 2 * v);

const find = (actor, name) => {
    if (actor.name === name)
        return actor;
    for (const child of actor.get_children()) {
        const hit = find(child, name);
        if (hit)
            return hit;
    }
    return null;
};

export class GlassDock {
    constructor() {
        this._swell = 0;
        this._mouse = null;
        this._was = shape();
        this._added = Main.layoutManager.uiGroup.connect('child-added', () => (this._look = 0));
        this._look = 0;
    }

    /** The dock is made again when its settings change: then this takes hold of the new one. */
    _catch() {
        if (this._dash || this._look > 0) {
            this._look--;
            return;
        }
        this._look = 30;
        const dock = Main.layoutManager.uiGroup.get_children().find(c => c.name === 'dashtodockContainer');
        const dash = dock ? find(dock, 'dash') : null;
        if (!dash?._background || !dash._box)
            return;
        this._dock = dock;
        this._dash = dash;
        this._row = find(dock, 'dashtodockDashContainer');
        dock.add_style_class_name('liquid-glass');
        dash._background.opacity = 0;
        this._glass = new Glass(dash._background, {round: 'dock-radius', tint: 0.10, milk: 0.20, drift: 0.16, blur: 16, bend: 24, solid: dash});
        Main.layoutManager.uiGroup.insert_child_below(this._glass, dock);
        this._gone = dash.connect('destroy', () => {
            this._dash = this._dock = this._glass = this._rest = null;
            this._swell = 0;
            this._look = 0;
        });
    }

    follow(away) {
        this._catch();
        if (!this._dash)
            return;
        this._dash._background.opacity = 0;
        // Its background is see-through now, so the glass takes how solid it is from the dock itself.
        // The dock counts the room above and below its line twice when the icons change size: the line would grow for ever.
        const line = this._dash._separator;
        if (line && line.height !== this._dash.iconSize) {
            line.remove_all_transitions();
            line.height = this._dash.iconSize;
        }
        this._magnify(away);
        if (this._swell === 0)
            this._rim(this._items().reduce((sum, item) => sum + item.get_preferred_width(-1)[1], 0), 0);
        this._glass.follow(away);
    }

    _items() {
        return [...this._dash._box.get_children(), this._dash._showAppsIcon].filter(c => c?.visible);
    }

    /** Room beside the icons: as much as was chosen, and so much that the glass keeps its width while they grow and shrink. */
    _rim(now, grown) {
        const rest = this._rest ? this._rest.wide : now;
        const most = Main.layoutManager.primaryMonitor.width * MOST - 2 * SIDE;
        const glass = Math.max(rest + grown, Math.min(most, rest + chosen['dock-width']));
        const room = Math.max(0, Math.round(glass) - now) + 2 * SIDE;
        const left = Math.floor(room / 2);
        const style = room === 2 * SIDE ? null : `padding: 0 ${room - left}px 0 ${left}px;`;
        if (this._row.style !== style)
            this._row.style = style;
    }

    drift(time) {
        this._glass?.drift(time);
    }

    /** The settings changed: measured anew, and in sight for a moment. When it's about how the icons grow, they show that too. */
    tune() {
        if (!this._dash)
            return;
        this._glass.tune();
        const key = shape();
        const other = key.map((v, i) => v !== this._was?.[i]);
        this._was = key;
        if (!other.includes(true))
            return;
        this._release();
        if (other[0])
            this._swell = 0;
        this._anew = true;
        this._pose = other[1] || other[2];
        this._dash.requiresVisibility = true;
        this._dash.queue_redraw();
        this._unshow();
        this._shown = GLib.timeout_add(GLib.PRIORITY_DEFAULT, SHOWN, () => {
            this._shown = 0;
            this._pose = false;
            if (this._dash) {
                this._dash.requiresVisibility = false;
                this._dash.queue_redraw();
            }
            return GLib.SOURCE_REMOVE;
        });
    }

    _unshow() {
        if (this._shown)
            GLib.source_remove(this._shown);
        this._shown = 0;
    }

    /** The icons at rest: how wide each is. Read again whenever they are all small, or one came or went. */
    _measure(items) {
        const key = items.length;
        if (this._rest && this._swell > 0 && key === this._rest.key && items.every(i => this._rest.widths.has(i)))
            return;
        this._release();
        const widths = new Map();
        const over = chosen.head + chosen['dock-space'] + this._dash.iconSize;
        const foot = over / (over + footRoom()); // where the icon stands
        for (const item of items) {
            widths.set(item, item.get_preferred_width(-1)[1]);
            if (!item.child)
                continue;
            item.child.x_align = Clutter.ActorAlign.CENTER;
            item.child.set_pivot_point(0.5, foot);
            // Drawn at twice the size and shown at half, so it stays sharp when it grows.
            const picture = item.child.icon?.icon;
            const size = this._dash.iconSize;
            if (picture?.icon_size === size) {
                picture.icon_size = size * 2;
                picture.set_size(size, size);
            }
        }
        this._rest = {key, widths, wide: items.reduce((sum, item) => sum + widths.get(item), 0), grown: 0};
        // The most they ever take together, wherever the mouse is.
        for (let spot = 0; spot <= this._rest.wide; spot += 8)
            this._rest.grown = Math.max(this._rest.grown, this._lay(items, spot - this._rest.wide / 2, 1).wide - this._rest.wide);
    }

    _release() {
        const here = new Set([...this._dash._box.get_children(), this._dash._showAppsIcon]);
        for (const item of this._rest?.widths.keys() ?? []) {
            if (!here.has(item))
                continue; // its app was closed meanwhile
            item.set_width(-1);
            item.child?.set_scale(1, 1);
        }
        this._rest = null;
    }

    /** How large each icon is with the mouse on a spot of the dock at rest (from its middle), and where that spot then shows. */
    _lay(items, spot, swell) {
        const {widths, wide: rest} = this._rest;
        let at = -rest / 2, wide = 0, before = 0;
        const sizes = items.map(item => {
            const own = widths.get(item);
            // The first bit off its middle an icon stays at its largest, so nothing shrinks on the way to the next.
            const off = Math.max(0, Math.abs(at + own / 2 - spot) - own * 0.2);
            const size = item.child ? 1 + chosen['dock-growth'] * swell * smooth(Math.max(0, 1 - off / chosen['dock-reach'])) : 1; // the line keeps its size
            before += size * Math.max(0, Math.min(own, spot - at));
            wide += size * own;
            at += own;
            return size;
        });
        return {sizes, wide, shown: before - wide / 2};
    }

    _magnify(away) {
        const dash = this._dash;
        dash.get_allocation_box(); // laid out first, as in glass.js
        const [x, y] = dash.get_transformed_position();
        const [w, h] = dash.get_transformed_size();
        let [mx, my] = global.get_pointer();
        const beside = chosen['dock-reach'] / 2;
        const ready = !away && dash.mapped && !Main.overview.visible;
        const by = () => ready && mx > x - beside && mx < x + w + beside && my <= y + h + 12 && my > y + chosen.head - ABOVE;
        if (by())
            this._pose = false; // the mouse itself counts more than showing what was set
        else if (this._pose)
            [mx, my] = [x + w / 2, y + h];
        const near = by();
        const want = near ? smooth(Math.max(0, Math.min(1, 1 - (y + chosen.head - my) / ABOVE))) : 0;

        const now = GLib.get_monotonic_time() / 1000;
        const step = 1 - Math.exp(-Math.min(50, now - (this._then ?? now) + 1) / EASE);
        this._then = now;
        const moved = mx !== this._mx || my !== this._my || this._anew;
        this._anew = false;
        this._mx = mx;
        this._my = my;
        if (want === 0 && this._swell === 0)
            return;
        if (this._swell === 0 || this._mouse === null)
            this._mouse = mx;
        const gapX = want > 0 ? mx - this._mouse : 0;
        const gap = want - this._swell;
        if (!moved && Math.abs(gap) < 0.004 && Math.abs(gapX) < 0.3 && want > 0)
            return; // the mouse rests: so do they

        const items = this._items();
        this._measure(items);
        this._swell = Math.abs(gap) < 0.004 ? want : this._swell + gap * step;
        this._mouse += Math.abs(gapX) < 0.3 ? gapX : gapX * Math.max(step, 0.45);
        if (this._swell === 0) {
            this._release();
            return;
        }
        // Which spot of the dock at rest is the one now under the mouse? Sought by halving, so that the icon that
        // grows most is always the one a click would hit.
        const half = this._rest.wide / 2;
        const lay = spot => this._lay(items, spot, this._swell);
        const mouse = this._mouse - x - w / 2;
        let low = -half, high = half, spot = 0;
        for (let i = 0; i < 12; i++) {
            spot = (low + high) / 2;
            if (lay(spot).shown < mouse)
                low = spot;
            else
                high = spot;
        }
        const out = Math.abs(mouse) - Math.abs(lay(Math.sign(mouse) * half).shown);
        if (out > 0) // past the end: the further away, the smaller
            spot = Math.sign(mouse) * (half + out);
        const {sizes} = lay(spot);
        // Whole pixels, rounded along the row and not one by one: that would make the far end tremble.
        let end = 0, done = 0;
        items.forEach((item, i) => {
            end += this._rest.widths.get(item) * sizes[i];
            const wide = Math.round(end) - done;
            done += wide;
            if (!item.child)
                return;
            item.child.set_scale(sizes[i], sizes[i]);
            item.set_width(wide);
        });
        this._rim(done, this._rest.grown * this._swell);
        dash.queue_redraw(); // on with the next frame
    }

    destroy() {
        Main.layoutManager.uiGroup.disconnect(this._added);
        this._unshow();
        if (!this._dash)
            return;
        this._dash.requiresVisibility = false;
        this._dash.disconnect(this._gone);
        this._release();
        for (const item of [...this._dash._box.get_children(), this._dash._showAppsIcon]) {
            const picture = item?.child?.icon?.icon;
            if (picture?.icon_size === this._dash.iconSize * 2) {
                picture.icon_size = this._dash.iconSize;
                picture.set_size(-1, -1);
            }
        }
        this._dash._background.opacity = 255;
        this._row.style = null;
        this._dock.remove_style_class_name('liquid-glass');
        this._glass.destroy();
        this._dash = null;
    }
}
