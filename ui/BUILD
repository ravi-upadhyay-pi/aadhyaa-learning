load("@rules_rolldown//:defs.bzl", "rolldown_lib", "rolldown_test")

# Shared Solid v2 component primitives, CSS tokens, and bundled Kannada font.
rolldown_lib(
    name = "ui",
    srcs = glob([
        "*.tsx",
        "*.ts",
        "*.css",
        "fonts/*.woff2",
    ]),
    exports = {
        ".": "index.ts",
        "./tokens.css": "tokens.css",
    },
    module_name = "@aadhyaa/ui",
    platforms = ["browser"],
    # Uses the repo-level `config = {"rolldown": ...}` toolchain with the Solid JSX transform and TS typecheck config.
    plugins = ["@rolldown_plugin_solid//:solid"],
    # Pre-compile Solid JSX and CSS Modules once so downstream apps consume a single shared module.
    prebundle = True,
    visibility = ["PUBLIC"],
    deps = [
        "@third_party_npm//npm/scopes/solidjs/web/2.0.6:web",
        "@third_party_npm//npm/solid-js/2.0.6:solid-js",
    ],
)

# Fast Happy DOM component suite validating UI primitives without launching Chrome.
rolldown_test(
    name = "ui_test",
    srcs = ["tests/ui.test.tsx"],
    env = "happy-dom",
    plugins = ["@rolldown_plugin_solid//:solid"],
    deps = [
        ":ui",
        "//core:core",
        "@third_party_npm//npm/scopes/solidjs/testing-library/1.0.0-rc.2:testing-library",
        "@third_party_npm//npm/solid-js/2.0.6:solid-js",
    ],
)
