repo(
    name: "aadhyaa_learning",
    toolchains: [
        "@third_party//:rust",
        "@rolldown_plugin_solid//:toolchain",
    ],
)

git_dep(
    name: "weld_rules",
    url: "https://github.com/ravi-upadhyay-pi/weld.git",
    branch: "main",
)

git_dep(
    name: "rules_rolldown",
    url: "https://github.com/ravi-upadhyay-pi/rules-rolldown.git",
    rev: "660bd87a1286a55a15272515211d691efdda5e22",
)

git_dep(
    name: "rolldown_plugin_solid",
    url: "https://github.com/ravi-upadhyay-pi/rolldown-plugin-solid.git",
    rev: "1bf379de7e543cf46eb0f4ba39721a7942f48e21",
)

git_dep(
    name: "third_party_npm",
    url: "https://github.com/ravi-upadhyay-pi/third-party-npm.git",
    rev: "7efb004ed9eddc1b709ed28c8be71d09ac517ea4",
)

git_dep(
    name: "third_party",
    url: "https://github.com/ravi-upadhyay-pi/third-party.git",
    rev: "82713ab70a5deee8e6b92112941303ed36c7948e",
)

load("@rules_rolldown//rules:defs.weld", rolldown)
load(":site.weld", site)

// Wrap native `NpmPackageInfo` targets once as zero-action `RolldownInfo` deps.
rolldown.rolldown_npm_lib(name: "npm_solid_js", pkg: "@third_party_npm//npm/solid-js/2.0.6:solid-js", visibility: ["PUBLIC"])
rolldown.rolldown_npm_lib(name: "npm_solid_web", pkg: "@third_party_npm//npm/scopes/solidjs/web/2.0.6:web", visibility: ["PUBLIC"])
rolldown.rolldown_npm_lib(name: "npm_solid_testing_library", pkg: "@third_party_npm//npm/scopes/solidjs/testing-library/1.0.0-rc.2:testing-library", visibility: ["PUBLIC"])
rolldown.rolldown_npm_lib(name: "npm_types_node", pkg: "@third_party_npm//npm/scopes/types/node/24.19.5:node", visibility: ["PUBLIC"])

// Assembles the static site with legacy `/letter_cove/` and `/storytime_theater/` redirect stubs.
site.site_bundle(
    name: "site",
    redirects: [
        "letter_cove",
        "storytime_theater",
    ],
    root: "//app:app",
    visibility: ["PUBLIC"],
)
