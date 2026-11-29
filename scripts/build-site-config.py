#!/usr/bin/env python3
"""Create a separate, origin-configured static copy of the five demo sites."""
import argparse
import json
import ipaddress
import pathlib
import re
import shutil
import sys
from urllib.parse import urlsplit

ROOT = pathlib.Path(__file__).resolve().parents[1]
PEERS = {
    "supplier_alpha": "http://127.0.0.1:8101",
    "supplier_beta": "http://127.0.0.1:8102",
    "quality": "http://127.0.0.1:8103",
    "logistics": "http://127.0.0.1:8104",
}
FILES = ("app.js", "links.json", "agent-manifest.json", "buyer_procurement.hocon", "buyer_procurement.network.json")


def origin(value):
    parsed = urlsplit(value)
    try:
        port = parsed.port
    except ValueError as exc:
        raise argparse.ArgumentTypeError("invalid origin port") from exc
    if (parsed.scheme not in ("http", "https") or not parsed.hostname or
            parsed.username or parsed.password or parsed.path not in ("", "/") or
            parsed.query or parsed.fragment):
        raise argparse.ArgumentTypeError("expected an origin such as https://peer.example (no path, credentials, query or fragment)")
    if parsed.scheme != "https" and parsed.hostname not in ("localhost", "127.0.0.1", "::1"):
        raise argparse.ArgumentTypeError("non-local origins must use HTTPS")
    # Host normalization prevents a malformed port or disguised hostname from entering generated code.
    host = parsed.hostname.lower()
    if ":" in host:
        try:
            ipaddress.IPv6Address(host)
        except ValueError as exc:
            raise argparse.ArgumentTypeError("invalid IPv6 host") from exc
        host = f"[{host}]"
    elif not re.fullmatch(r"[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?", host):
        raise argparse.ArgumentTypeError("invalid ASCII hostname")
    default_port = 443 if parsed.scheme == "https" else 80
    return f"{parsed.scheme}://{host}" + (f":{port}" if port not in (None, default_port) else "")


def judge_router(value):
    parsed = urlsplit(value)
    base = origin(parsed._replace(path="").geturl())
    path = parsed.path.rstrip("/")
    if (not re.fullmatch(r"(?:/[A-Za-z0-9_-][A-Za-z0-9._~-]*)+", path)
            or path.endswith("/chat/completions")):
        raise argparse.ArgumentTypeError("expected a public API base path such as /v1")
    return base + path


def judge_model(value):
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}", value):
        raise argparse.ArgumentTypeError("expected a public model identifier")
    return value


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, type=pathlib.Path,
                        help="new directory for generated sites (must not exist)")
    for name, default in PEERS.items():
        parser.add_argument("--" + name.replace("_", "-"), type=origin, default=default)
    parser.add_argument("--judge-router", type=judge_router, help="publisher-operated API base URL, such as https://judge.example/v1")
    parser.add_argument("--judge-model", type=judge_model, help="tool-capable model identifier accepted by that router")
    args = parser.parse_args()
    values = {name: getattr(args, name) for name in PEERS}
    if len(set(values.values())) != len(values):
        parser.error("each peer must use a distinct origin")
    if bool(args.judge_router) != bool(args.judge_model):
        parser.error("--judge-router and --judge-model must be supplied together")
    if args.judge_router:
        backend = urlsplit(args.judge_router)
        if backend._replace(path="").geturl() in values.values():
            parser.error("the judge router must be separate from all peer origins")
    output = args.output.resolve()
    if output.exists():
        parser.error("output already exists; choose a new directory")
    if output == ROOT or ROOT in output.parents:
        parser.error("output must be outside the source project")
    # Confirm every expected source reference before creating any output.
    sources = {}
    for filename in FILES:
        text = (ROOT / "sites" / "buyer" / filename).read_text(encoding="utf-8")
        if any(default not in text for default in PEERS.values()):
            raise RuntimeError(f"{filename} does not contain every expected local peer origin")
        sources[filename] = text
    if args.judge_router:
        manifest = json.loads(sources["agent-manifest.json"])
        router = manifest["llm_router"]
        if backend.hostname.rstrip(".") == urlsplit(router["byok_router"]).hostname:
            parser.error("the judge router must be separate from the visitor-key provider")
        network = json.loads(sources["buyer_procurement.network.json"])
        previous_model = json.dumps(network["llm_config"]["model_name"])
        for filename in ("buyer_procurement.hocon", "buyer_procurement.network.json"):
            if sources[filename].count(previous_model) != 1:
                raise RuntimeError(f"{filename} does not have a single matching default model")
            sources[filename] = sources[filename].replace(previous_model, json.dumps(args.judge_model))
    output.mkdir(parents=True)
    try:
        shutil.copytree(ROOT / "sites", output / "sites")
        replacements = {default: values[name] for name, default in PEERS.items()}
        pattern = re.compile("|".join(re.escape(default) for default in replacements))
        for filename, text in sources.items():
            text = pattern.sub(lambda match: replacements[match.group()], text)
            if args.judge_router and filename == "agent-manifest.json":
                manifest = json.loads(text)
                manifest["llm_router"].update(base_url=args.judge_router, mock=False, publisher_funded=True)
                text = json.dumps(manifest, indent=2) + "\n"
            (output / "sites" / "buyer" / filename).write_text(text, encoding="utf-8")
        # Fail early if substitutions damaged a public JSON artifact.
        for filename in ("links.json", "agent-manifest.json", "buyer_procurement.network.json"):
            json.loads((output / "sites" / "buyer" / filename).read_text(encoding="utf-8"))
    except Exception:
        shutil.rmtree(output)
        raise
    print(f"Generated five simulated sites in {output / 'sites'}")
    print("No deployment or network connectivity check was performed.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, RuntimeError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        sys.exit(1)
