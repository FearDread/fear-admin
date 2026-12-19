import { T as createIcon } from "../libs/button.js";

/**
 * FEAR GUI icon module.
 *
 * Register:
 *   import { registerIcons } from "./icons.module.js";
 *   registerIcons(FEAR);
 *   FEAR.start("icons");
 *
 * Access:
 *   const icons = FEAR.registry.get("icons");
 *   icons.get("arrow-up");
 */

const ICON_DEFINITIONS = {
    "arrow-up": {
        name: "arrow-up",
        size: 24,
        node: [
            ["path", { d: "m5 12 7-7 7 7", key: "hav0vg" }],
            ["path", { d: "M12 19V5", key: "x0mq9r" }]
        ]
    },

    bug: {
        name: "bug",
        size: 24,
        node: [
            ["path", { d: "M12 20v-9", key: "1qisl0" }],
            ["path", { d: "M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z", key: "uouzyp" }],
            ["path", { d: "M14.12 3.88 16 2", key: "qol33r" }],
            ["path", { d: "M21 21a4 4 0 0 0-3.81-4", key: "1b0z45" }],
            ["path", { d: "M21 5a4 4 0 0 1-3.55 3.97", key: "5cxbf6" }],
            ["path", { d: "M22 13h-4", key: "1jl80f" }],
            ["path", { d: "M3 21a4 4 0 0 1 3.81-4", key: "1fjd4g" }],
            ["path", { d: "M3 5a4 4 0 0 0 3.55 3.97", key: "1d7oge" }],
            ["path", { d: "M6 13H2", key: "82j7cp" }],
            ["path", { d: "m8 2 1.88 1.88", key: "fmnt4t" }],
            ["path", { d: "M9 7.13V6a3 3 0 1 1 6 0v1.13", key: "1vgav8" }]
        ]
    },

    radar: {
        name: "radar",
        size: 24,
        node: [
            ["path", { d: "M19.07 4.93A10 10 0 0 0 6.99 3.34", key: "z3du51" }],
            ["path", { d: "M4 6h.01", key: "oypzma" }],
            ["path", { d: "M2.29 9.62A10 10 0 1 0 21.31 8.35", key: "qzzz0" }],
            ["path", { d: "M16.24 7.76A6 6 0 1 0 8.23 16.67", key: "1yjesh" }],
            ["path", { d: "M12 18h.01", key: "mhygvu" }],
            ["path", { d: "M17.99 11.66A6 6 0 0 1 15.77 16.67", key: "1u2y91" }],
            ["circle", { cx: "12", cy: "12", r: "2", key: "1c9p78" }],
            ["path", { d: "m13.41 10.59 5.66-5.66", key: "mhq4k0" }]
        ]
    }
};

/**
 * Create the icon API.
 */
const createIcons = () => {
    const icons = Object.fromEntries(
        Object.entries(ICON_DEFINITIONS).map(([name, definition]) => [
            name,
            createIcon(definition)
        ])
    );

    return {
        ...icons,

        // Original export aliases.
        n: icons.bug,
        r: icons["arrow-up"],
        t: icons.radar,

        definitions: ICON_DEFINITIONS,

        get(name) {
            return icons[name] || null;
        },

        has(name) {
            return Object.prototype.hasOwnProperty.call(icons, name);
        },

        list() {
            return Object.keys(ICON_DEFINITIONS);
        }
    };
};

/**
 * Register icons as a FEAR GUI module.
 */
export function registerIcons(gui, options = {}) {
    if (!gui || typeof gui.create !== "function") {
        throw new TypeError(
            "registerIcons requires a FEAR GUI instance"
        );
    }

    gui.create(
        options.moduleId || "icons",
        (sandbox) => {
            const iconAPI = createIcons();

            return {
                ...iconAPI,

                load() {
                    sandbox.log(
                        "Icons module loaded",
                        iconAPI.list()
                    );

                    return Promise.resolve();
                },

                unload() {
                    sandbox.log("Icons module unloaded");

                    return Promise.resolve();
                }
            };
        },
        options
    );

    return gui;
}

export {
    ICON_DEFINITIONS,
    createIcons
};

export default registerIcons;