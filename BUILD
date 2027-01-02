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
    rev: "caa08e435bed3a06bd575de8087b2d8ecf0262e7",
)

git_dep(
    name: "rules_rolldown",
    url: "https://github.com/ravi-upadhyay-pi/rules-rolldown.git",
    rev: "28018bb2d34cefebc175d4ff90b5bf2229b67663",
)

git_dep(
    name: "rolldown_plugin_solid",
    url: "https://github.com/ravi-upadhyay-pi/rolldown-plugin-solid.git",
    rev: "8bcad4224e2755c6e928982c9c53cdb12e9b698c",
)

git_dep(
    name: "third_party_npm",
    url: "https://github.com/ravi-upadhyay-pi/third-party-npm.git",
    rev: "97dc4bc185fb188377014ca30f2089bd39c455ef",
)

git_dep(
    name: "third_party",
    url: "https://github.com/ravi-upadhyay-pi/third-party.git",
    rev: "00cd2aa540692bfc2ab4807b925be01a0069388d",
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
