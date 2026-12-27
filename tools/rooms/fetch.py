"""Downloads the materials and models that the rooms use, and checks each file.

Everything comes from Poly Haven under CC0: https://polyhaven.com/license. The files stay out of
Git; sources.json holds their addresses and hashes.

Usage:
  python fetch.py                    downloads what is missing
  python fetch.py --add oak_veneer_01 [--maps diff,nor_gl,arm] [--model]
"""

import argparse
import hashlib
import json
import urllib.request
from pathlib import Path

HERE = Path(__file__).parent
CACHE = HERE / ".cache" / "sources"
SOURCES = HERE / "sources.json"
API = "https://api.polyhaven.com/files/"


def get(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": "room-tools"})
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read()


def wanted(slug: str, maps: list[str], model: bool) -> dict[str, str]:
    """The path in the cache and the address of every file of one asset, in 1K."""
    files = json.loads(get(API + slug))
    if not model:
        names = {"diff": "Diffuse", "nor_gl": "nor_gl", "arm": "arm"}
        return {f"{slug}/{name}.jpg": files[names[name]]["1k"]["jpg"]["url"] for name in maps}
    gltf = files["gltf"]["1k"]["gltf"]
    found = {f"{slug}/{slug}.gltf": gltf["url"]}
    found |= {f"{slug}/{path}": item["url"] for path, item in gltf["include"].items()}
    return found


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--add", nargs="*", default=[])
    parser.add_argument("--maps", default="diff,nor_gl")
    parser.add_argument("--model", action="store_true")
    options = parser.parse_args()
    sources = json.loads(SOURCES.read_text()) if SOURCES.exists() else {}
    for slug in options.add:
        for path, url in wanted(slug, options.maps.split(","), options.model).items():
            content = get(url)
            sources[path] = {"url": url, "sha256": hashlib.sha256(content).hexdigest()}
            (CACHE / path).parent.mkdir(parents=True, exist_ok=True)
            (CACHE / path).write_bytes(content)
    if options.add:
        SOURCES.write_text(json.dumps(dict(sorted(sources.items())), indent=2) + "\n")
    for path, source in sources.items():
        file = CACHE / path
        if not file.exists():
            content = get(source["url"])
            if hashlib.sha256(content).hexdigest() != source["sha256"]:
                raise SystemExit(f"{path} is not the file we know")
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_bytes(content)
    print(f"{len(sources)} files ready")


if __name__ == "__main__":
    main()
