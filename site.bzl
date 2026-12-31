"""Assembles the static GitHub Pages site directory and shared asset helpers."""

# The last Safari for older iPads. Regular expressions are not translated for it.
OLDEST_BROWSER = "safari15.6"

# Redirect stub preserving query parameters and hashes for bookmarked subpaths.
_REDIRECT_HTML = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Aadhyaa's World</title>
<script>location.replace("../" + location.search + location.hash);</script>
<noscript><meta http-equiv="refresh" content="0; url=../"></noscript>
</head>
<body></body>
</html>
"""

def _site_bundle_impl(ctx):
    """Merges the built root app directory with `.nojekyll` and legacy subpath redirects."""
    overlay = {".nojekyll": ctx.actions.write(".nojekyll", "")}
    redirect_stub = ctx.actions.write("_redirect.html", _REDIRECT_HTML)
    for subpath in ctx.attrs.redirects:
        overlay[subpath + "/index.html"] = redirect_stub
    out = ctx.actions.merged_dir(
        "site",
        [
            ctx.attrs.root[DefaultInfo].default_outputs[0],
            ctx.actions.copied_dir("_site_overlay", overlay),
        ],
    )
    return [DefaultInfo(default_output = out)]

site_bundle = rule(
    impl = _site_bundle_impl,
    attrs = {
        "root": attrs.dep(providers = [DefaultInfo]),
        "redirects": attrs.list(attrs.string(), default = []),
    },
)

def _asset_dir_impl(ctx):
    """Packages static files into one output directory while preserving relative paths."""
    files = {src.short_path: src for src in ctx.attrs.srcs}
    return [DefaultInfo(default_output = ctx.actions.copied_dir(ctx.label.name, files))]

asset_dir = rule(
    impl = _asset_dir_impl,
    attrs = {
        "srcs": attrs.list(attrs.source()),
    },
)
