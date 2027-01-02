load("//:site.weld", site)

// Vendored Apache-2.0 mesm-tts v3 WebAssembly neural TTS runtime (~1.8 MB).
site.asset_dir(
    name: "assets",
    srcs: glob(
        ["**"],
        // Keep the Weld build file out of the served runtime directory.
        exclude: ["BUILD"],
    ),
    visibility: ["PUBLIC"],
)
