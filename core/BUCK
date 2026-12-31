load("@rules_rolldown//:defs.bzl", "rolldown_lib", "rolldown_test", "tsconfig")

# Shared DOM standard-library types for browser-capable libraries also imported by Node tests.
tsconfig(
    name = "dom",
    lib = [
        "esnext",
        "dom",
        "dom.iterable",
    ],
)

# Shared audio, neural TTS, storage, and test utilities imported across all packages.
rolldown_lib(
    name = "core",
    srcs = glob([
        "*.ts",
        "audio/*.ts",
    ]),
    # Expose barrel exports so downstream packages import `@aadhyaa/core` directly.
    exports = {".": "index.ts"},
    module_name = "@aadhyaa/core",
    tsconfig = ":dom",
    visibility = ["PUBLIC"],
)

# Pure Node unit suite using the built-in `node:test` runner.
rolldown_test(
    name = "core_test",
    srcs = ["tests/core.test.ts"],
    env = "node",
    tsconfig = ":dom",
    types = ["@third_party_npm//npm/scopes/types/node/24.19.5:node"],
    deps = [":core"],
)

# Headless Chrome test verifying WASM SIMD128 detection and live mesm-tts synthesis.
rolldown_test(
    name = "tts_browser_test",
    srcs = ["tests/tts.browser.test.ts"],
    env = "browser",
    # Mount //tts:assets at `./tts/` on the test server to mirror production static layout.
    static_files = {"tts": "//tts:assets"},
    deps = [":core"],
)
