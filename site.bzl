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
    """Copies the built root app directory and adds redirect stubs for legacy subpaths."""
    out = ctx.actions.declare_output("site", dir = True)
    redirect_stub = ctx.actions.write("_redirect.html", _REDIRECT_HTML)
    cmd = cmd_args(
        ctx.attrs._bundle_script,
        out.as_output(),
        ctx.attrs.root[DefaultInfo].default_outputs[0],
        redirect_stub,
    )
    for sub in ctx.attrs.redirects:
        cmd.add(sub)
    # Skip REAPI upload because nothing downstream depends on the final packaged site directory.
    ctx.actions.run(cmd, category = "site_bundle", allow_cache_upload = False)
    return [DefaultInfo(default_output = out)]

site_bundle = rule(
    impl = _site_bundle_impl,
    attrs = {
        "root": attrs.dep(),
        "redirects": attrs.list(attrs.string(), default = []),
        "_bundle_script": attrs.source(default = "//tools:site_bundle.sh"),
    },
)

def _asset_dir_impl(ctx):
    """Packages static files into one output directory while preserving relative paths."""
    out = ctx.actions.declare_output(ctx.label.name, dir = True)
    cmd = cmd_args(ctx.attrs._asset_script, out.as_output())
    for src in ctx.attrs.srcs:
        cmd.add(src.short_path, src)
    ctx.actions.run(cmd, category = "asset_dir")
    return [DefaultInfo(default_output = out)]

asset_dir = rule(
    impl = _asset_dir_impl,
    attrs = {
        "srcs": attrs.list(attrs.source()),
        "_asset_script": attrs.source(default = "//tools:asset_dir.sh"),
    },
)
