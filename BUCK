load(":site.bzl", "site_bundle")

# Assembles the static site with legacy `/letter_cove/` and `/storytime_theater/` redirect stubs.
site_bundle(
    name = "site",
    redirects = [
        "letter_cove",
        "storytime_theater",
    ],
    root = "//app:app",
    visibility = ["PUBLIC"],
)
