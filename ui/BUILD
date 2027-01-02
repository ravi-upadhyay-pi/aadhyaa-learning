load("@rules_rolldown//rules:defs.weld", rolldown)

// Shared Solid v2 component primitives, CSS tokens, and bundled Fredoka font.
rolldown.rolldown_lib(
    name: "ui",
    srcs: glob([
        "*.tsx",
        "*.ts",
        "*.css",
        "fonts/*.woff2",
    ]),
    exports: {
        ".": "index.ts",
        "./tokens.css": "tokens.css",
    },
    module_name: "@aadhyaa/ui",
    platforms: ["browser"],
    // Uses the repo-level `toolchain_type: "rolldown"` toolchain with the Solid JSX transform and TS typecheck config.
    plugins: ["@rolldown_plugin_solid//:solid"],
    // Pre-compile Solid JSX and CSS Modules once so downstream apps consume a single shared module.
    prebundle: true,
    visibility: ["PUBLIC"],
    deps: [
        "//:npm_solid_web",
        "//:npm_solid_js",
    ],
)

// Fast Happy DOM component suite validating UI primitives without launching Chrome.
rolldown.rolldown_test(
    name: "ui_test",
    srcs: ["tests/ui.test.tsx"],
    env: "happy-dom",
    plugins: ["@rolldown_plugin_solid//:solid"],
    deps: [
        ":ui",
        "//core:core",
        "//:npm_solid_testing_library",
        "//:npm_solid_js",
    ],
)
