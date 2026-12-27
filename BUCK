load(":site.bzl", "site_bundle")

site_bundle(
    name = "site",
    apps = {
        "letter_cove": "//letter_cove:app",
        "storytime_theater": "//storytime_theater:app",
        "tts": "//tts:assets",
    },
    index = "site/index.html",
    visibility = ["PUBLIC"],
)
