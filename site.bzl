"""Assembles the static multi-game GitHub Pages site directory."""

def _site_bundle_impl(ctx):
    out = ctx.actions.declare_output("site", dir = True)
    apps = ctx.attrs.apps
    script = [
        'out="$1"; index="$2"; shift 2',
        'mkdir -p "$out"',
        'cp "$index" "$out/index.html"',
        ': > "$out/.nojekyll"',
        'while [ "$#" -ge 2 ]; do',
        '  sub="$1"; dir="$2"; shift 2',
        '  mkdir -p "$out/$sub"',
        '  cp -RL "$dir/." "$out/$sub/"',
        'done',
    ]
    cmd = cmd_args("sh", "-c", "\n".join(script), "sh", out.as_output(), ctx.attrs.index)
    for subpath, target in apps.items():
        cmd.add(subpath, target[DefaultInfo].default_outputs[0])
    ctx.actions.run(cmd, category = "site_bundle")
    return [DefaultInfo(default_output = out)]

site_bundle = rule(
    impl = _site_bundle_impl,
    attrs = {
        "index": attrs.source(),
        "apps": attrs.dict(attrs.string(), attrs.dep(), default = {}),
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
