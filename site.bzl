"""Assembles the static GitHub Pages site directory and shared asset helpers."""

# The last Safari for older iPads. Regular expressions are not translated for it.
OLDEST_BROWSER = "safari15.6"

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
    out = ctx.actions.declare_output("site", dir = True)
    redirect_stub = ctx.actions.write("_redirect.html", _REDIRECT_HTML)
    script = [
        'out="$1"; root="$2"; stub="$3"; shift 3',
        'mkdir -p "$out"',
        'cp -RL "$root/." "$out/"',
        ': > "$out/.nojekyll"',
        'for sub in "$@"; do',
        '  mkdir -p "$out/$sub"',
        '  cp "$stub" "$out/$sub/index.html"',
        'done',
    ]
    cmd = cmd_args(
        "sh",
        "-c",
        "\n".join(script),
        "sh",
        out.as_output(),
        ctx.attrs.root[DefaultInfo].default_outputs[0],
        redirect_stub,
    )
    for sub in ctx.attrs.redirects:
        cmd.add(sub)
    ctx.actions.run(cmd, category = "site_bundle")
    return [DefaultInfo(default_output = out)]

site_bundle = rule(
    impl = _site_bundle_impl,
    attrs = {
        "root": attrs.dep(),
        "redirects": attrs.list(attrs.string(), default = []),
    },
)

def _asset_dir_impl(ctx):
    out = ctx.actions.declare_output(ctx.label.name, dir = True)
    script = [
        'out="$1"; shift',
        'mkdir -p "$out"',
        'while [ "$#" -ge 2 ]; do',
        '  rel="$1"; src="$2"; shift 2',
        '  mkdir -p "$out/$(dirname "$rel")"',
        '  cp -L "$src" "$out/$rel"',
        'done',
    ]
    cmd = cmd_args("sh", "-c", "\n".join(script), "sh", out.as_output())
    for src in ctx.attrs.srcs:
        cmd.add(src.short_path, src)
    ctx.actions.run(cmd, category = "asset_dir")
    return [DefaultInfo(default_output = out)]

asset_dir = rule(
    impl = _asset_dir_impl,
    attrs = {
        "srcs": attrs.list(attrs.source()),
    },
)
