// A sheet of frosted glass: what lies behind it, blurred and milky with a fine grain, bent at the rim.
// Light drifts slowly through it, follows the mouse, and sweeps across once when the sheet appears.
import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const UUID = 'liquid-glass@krisppy.local';
const source = Gio.SettingsSchemaSource.new_from_directory(
    Main.extensionManager.lookup(UUID).dir.get_child('schemas').get_path(), Gio.SettingsSchemaSource.get_default(), false);
/** What the settings window (settings.js) writes. */
export const settings = new Gio.Settings({settings_schema: source.lookup('org.gnome.shell.extensions.liquid-glass', false)});
export const dockSettings = new Gio.Settings({schema_id: 'org.gnome.shell.extensions.dash-to-dock'});

/** The chosen values by name, kept at hand because they are needed every frame. */
export const chosen = {};
export function choose() {
    for (const key of settings.settings_schema.list_keys())
        chosen[key] = settings.get_value(key).deepUnpack();
    chosen.icon = dockSettings.get_int('dash-max-icon-size');
    // Room over the dock's glass for its icons to grow into.
    chosen.head = Math.round(chosen.icon * chosen['dock-growth']) + 10;
}
choose();

const now = () => GLib.get_monotonic_time() / 1000;
/** Off when the desktop's own animations are switched off (Settings, Accessibility). */
export const moving = () => St.Settings.get().enable_animations && chosen.light > 0;

export const PAD = 28; // room round the glass for its shadow, and for what the rim bends in

const DECLARATIONS = `
uniform sampler2D behind;
uniform vec2 size;
uniform float radius;
uniform float tint;
uniform float bend;
uniform float milk;
uniform float drift;
uniform float time;
uniform float sweep;
uniform vec2 mouse;
uniform vec3 frost_colour;
uniform vec3 glass_colour;
uniform vec3 edge_colour;
uniform vec3 light_colour;
uniform float grainy;
uniform float edgy;
uniform float vivid;
float shape(vec2 p, vec2 half_size, float r) {
  vec2 q = abs(p) - half_size + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}
float speck(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float cloud(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(speck(i), speck(i + vec2(1.0, 0.0)), f.x),
             mix(speck(i + vec2(0.0, 1.0)), speck(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;

const CODE = `
const float pad = ${PAD}.0;
vec2 at = cogl_tex_coord_in[0].xy * size;
vec2 middle = size * 0.5;
vec2 half_size = middle - pad;
vec2 p = at - middle;
float r = min(radius, min(half_size.x, half_size.y));
float d = shape(p, half_size, r);
vec2 n = vec2(shape(p + vec2(0.7, 0.0), half_size, r) - shape(p - vec2(0.7, 0.0), half_size, r),
              shape(p + vec2(0.0, 0.7), half_size, r) - shape(p - vec2(0.0, 0.7), half_size, r));
n = n / max(length(n), 0.0001);

// The rim is a lens; the rough face scatters what comes through, so every pixel looks a little to the side.
float rim = min(16.0, min(half_size.x, half_size.y) * 0.8);
float depth = clamp(-d / rim, 0.0, 1.0);
float lens = pow(1.0 - depth, 2.4) * bend;
vec2 pixel = floor(at);
float grain = speck(pixel);
vec2 rough = (vec2(speck(pixel + 17.0), speck(pixel + 71.0)) - 0.5) * 9.0 * min(grainy, 1.6);
vec3 c;
c.r = texture2D(behind, clamp((at + rough - n * lens * 0.90) / size, 0.0, 1.0)).r;
c.g = texture2D(behind, clamp((at + rough - n * lens) / size, 0.0, 1.0)).g;
c.b = texture2D(behind, clamp((at + rough - n * lens * 1.12) / size, 0.0, 1.0)).b;

float grey = dot(c, vec3(0.299, 0.587, 0.114));
c = clamp(mix(vec3(grey), c, 1.25 * vivid), 0.0, 1.0);
// Dark enough to read white letters on: the brighter what lies behind, the darker the glass.
// That part is always a deep shade of the glass's own colour, however light the colour is.
float deeper = 0.42 * smoothstep(0.35, 0.95, grey);
vec3 deep = glass_colour * min(1.0, 0.085 / max(dot(glass_colour, vec3(0.299, 0.587, 0.114)), 0.001));
c = mix(c, mix(deep, glass_colour, tint / max(tint + deeper, 0.001)), clamp(tint + deeper, 0.0, 0.86));
c = mix(c, frost_colour, milk * (1.0 - 0.6 * smoothstep(0.4, 0.95, grey)));
float down = clamp((p.y + half_size.y) / (2.0 * half_size.y), 0.0, 1.0);
c += vec3(0.06) * (1.0 - down);                       // light from above

// Light drifting through the frost, a touch cooler here and warmer there.
vec2 flow = vec2(at.x * 0.8 + at.y * 0.5, at.y * 1.1 - at.x * 0.25);
float veil = cloud(flow / 105.0 + vec2(-time * 0.20, time * 0.07)) * 0.65
           + cloud(flow / 46.0 + vec2(time * 0.13, -time * 0.16)) * 0.35;
vec3 hue = mix(vec3(0.72, 0.90, 1.0), vec3(1.0, 0.86, 0.93), cloud(flow / 170.0 - time * 0.06));
c += hue * light_colour * smoothstep(0.42, 0.86, veil) * drift;

// However much frost and light: never so bright that white letters are lost on it.
c *= 1.0 - 0.45 * smoothstep(0.50, 1.10, dot(c, vec3(0.299, 0.587, 0.114)));

// Light under the mouse, and the one sweep when the sheet appears.
float near = exp(-dot(at - mouse, at - mouse) / 7000.0);
c += vec3(near * 0.10);
float band = (p.x + p.y * 0.6) / (half_size.x + half_size.y) - (sweep * 3.4 - 1.7);
c += vec3(exp(-band * band * 26.0) * 0.20 * (1.0 - smoothstep(0.8, 1.0, sweep)));
c += vec3((grain - 0.5) * 0.050 * grainy);                     // the grain itself

// Light caught by the edge; where it is brightest wanders slowly to and fro.
float turn = -2.16 + 0.85 * sin(time * 0.33);
float facing = dot(n, vec2(cos(turn), sin(turn)));
float line = smoothstep(-1.9, -0.9, d) * (1.0 - smoothstep(-0.6, 0.4, d));
float glow = pow(1.0 - depth, 3.0);
float shine = 0.18 + 0.60 * pow(max(facing, 0.0), 1.6) + 0.34 * pow(max(-facing, 0.0), 2.0) + near * 0.55;
c += edge_colour * edgy * (line * shine + glow * shine * 0.16);

float inside = clamp(0.5 - d, 0.0, 1.0);
float under = shape(p - vec2(0.0, 4.0), half_size, r);
float shadow = 0.30 * pow(1.0 - clamp(under / (pad - 5.0), 0.0, 1.0), 2.6) * step(0.0, under + 6.0);
float a = inside + (1.0 - inside) * shadow;
cogl_color_out = vec4(clamp(c, 0.0, 1.0) * inside, a) * cogl_color_in.a;
`;

/** '#ccd9eb' as three parts from 0 to 1. */
const parts = colour => [1, 3, 5].map(i => (parseInt(colour.slice(i, i + 2), 16) || 0) / 255);
/** 0 to 100% is none to as it was made; from there to 200% it goes on to the most there can be. */
const upTo = (made, most, v) => v <= 1 ? made * v : made + (most - made) * (v - 1);

const SWEEP = 1100; // how long the sweep takes (milliseconds)

const Lens = GObject.registerClass(class GlassLens extends Shell.GLSLEffect {
    _init() {
        super._init();
        this._at = {};
        for (const name of ['size', 'radius', 'tint', 'bend', 'milk', 'drift', 'time', 'sweep', 'mouse',
            'frost_colour', 'glass_colour', 'edge_colour', 'light_colour', 'grainy', 'edgy', 'vivid'])
            this._at[name] = this.get_uniform_location(name);
    }

    vfunc_build_pipeline() {
        this.add_glsl_snippet(Cogl.SnippetHook.FRAGMENT, DECLARATIONS, CODE, true);
    }

    put(name, ...values) {
        this.set_uniform_float(this._at[name], values.length, values);
        this.queue_repaint();
    }
});

/** Lies under a part of the screen and follows it: its place, its size and how solid it is. */
export const Glass = GObject.registerClass(class Glass extends St.Widget {
    /**
     * @param {Clutter.Actor} target what it follows
     * @param {object} look radius, tint (0 clear, 1 dark), milk (how white the frost is), drift (how bright its light), blur, bend, how far it reaches past the target on each side,
     *     round (the setting that says how round it is, instead of radius),
     *     and solid: whose opacity it takes, if not the target's
     */
    _init(target, look = {}) {
        super._init({reactive: false, visible: false, clip_to_allocation: false});
        this._target = target;
        this._look = {radius: 20, tint: 0.3, milk: 0.12, drift: 0.09, blur: 18, bend: 16, left: 0, right: 0, top: 0, bottom: 0, ...look};
        this._soft = new St.Widget({clip_to_allocation: true, style: 'background-color: #2a2a2e;'});
        this._blur = new Shell.BlurEffect({radius: 1, brightness: 1, mode: Shell.BlurMode.ACTOR});
        this._soft.add_effect(this._blur);
        this._behind = new Clutter.Clone({source: global.window_group});
        this._soft.add_child(this._behind);
        this.add_child(this._soft);
        this._lens = new Lens();
        this.add_effect(this._lens);
        this._lens.put('bend', this._look.bend);
        this.tune();
        this._lens.put('mouse', -9999, -9999);
        this._lens.put('sweep', 1);
        this._gone = target.connect('destroy', () => {
            this._target = null;
            this.destroy();
        });
        this.connect('destroy', () => {
            this._behind.source = null;
            this._target?.disconnect(this._gone);
            this._target = null;
        });
    }

    /** Takes the chosen values. */
    tune() {
        const l = this._look;
        this._blur.radius = Math.round(l.blur * 2 * chosen.blur);
        this._lens.put('radius', l.round ? chosen[l.round] : l.radius);
        this._lens.put('tint', upTo(l.tint, 0.84, chosen.dark));
        this._lens.put('milk', upTo(l.milk, 0.80, chosen.frost));
        for (const name of ['frost', 'glass', 'edge', 'light'])
            this._lens.put(`${name}_colour`, ...parts(chosen[`${name}-colour`]));
        this._lens.put('grainy', chosen.grain);
        this._lens.put('edgy', chosen.edge);
        this._lens.put('vivid', chosen.vivid);
        this._lens.put('drift', l.drift * chosen.light);
    }

    _light() {
        if (this._shown) {
            const sweep = Math.min(1, (now() - this._shown) / SWEEP);
            this._lens.put('sweep', sweep);
            if (sweep === 1)
                this._shown = 0;
        }
        const [mx, my] = global.get_pointer();
        const far = mx < this.x - 200 || my < this.y - 200 || mx > this.x + this.width + 200 || my > this.y + this.height + 200;
        const at = far ? [-9999, -9999] : [mx - this.x, my - this.y];
        if (at[0] !== this._mouse?.[0] || at[1] !== this._mouse[1]) {
            this._mouse = at;
            this._lens.put('mouse', ...at);
        }
    }

    /** The light moves on: only this sheet is drawn again, from the blur it already has. */
    drift(time) {
        if (this.visible)
            this._lens.put('time', time);
    }

    /** Every frame. Nothing is drawn, and nothing copied, while the target can't be seen or a game fills the screen. */
    follow(away) {
        const t = this._target;
        let show = !away && t !== null && t.mapped && t.width > 1 && t.height > 1;
        const opacity = show ? (this._look.solid ?? t).get_paint_opacity() : 0;
        show = show && opacity > 2;
        if (show !== this.visible) {
            this._behind.source = show ? global.window_group : null;
            this.visible = show;
            this._shown = moving() ? now() : 0;
        }
        if (!show)
            return;
        this._light();
        this._behind.visible = !Main.overview.visible; // there the windows are elsewhere: plain glass
        const l = this._look;
        // Laid out first: in the middle of a change the size read is the one wished for, margins and all.
        t.get_allocation_box();
        const [x, y] = t.get_transformed_position();
        const [w, h] = t.get_transformed_size();
        const place = [x - l.left, y - l.top, w + l.left + l.right, h + l.top + l.bottom].map(v => Math.round(v));
        if (!place.every(Number.isFinite))
            return;
        if (this.opacity !== opacity)
            this.opacity = opacity;
        const key = place.join();
        if (key === this._key)
            return;
        this._key = key;
        const [gx, gy, gw, gh] = place;
        this.set_position(gx - PAD, gy - PAD);
        this.set_size(gw + 2 * PAD, gh + 2 * PAD);
        this._soft.set_size(gw + 2 * PAD, gh + 2 * PAD);
        this._behind.set_position(PAD - gx, PAD - gy);
        this._behind.set_size(global.stage.width, global.stage.height);
        this._lens.put('size', gw + 2 * PAD, gh + 2 * PAD);
    }
});

/** The desktop's windows are a group without a size of its own; a copy of it only shows once it has one. */
export function measure() {
    const {width, height} = global.stage;
    if (global.window_group.width !== width || global.window_group.height !== height)
        global.window_group.set_size(width, height);
}

export function unmeasure() {
    global.window_group.set_size(-1, -1);
}
