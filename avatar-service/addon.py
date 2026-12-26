"""Installs the VRM add-on for Blender, exactly the version that the converter was tested with.

Usage: BLENDER_USER_EXTENSIONS=<directory> python addon.py
"""

import hashlib
import io
import os
import urllib.request
import zipfile
from pathlib import Path

URL = (
    "https://github.com/saturday06/VRM-Addon-for-Blender/releases/download/v4.10.2/"
    "VRM_Addon_for_Blender-Extension-4_10_2.zip"
)
SHA256 = "228e622d158fbbf070b1b49547708f360a223873f00fa81a42170794492e6db9"


def main() -> None:
    target = Path(os.environ["BLENDER_USER_EXTENSIONS"]) / "user_default" / "vrm"
    if (target / "blender_manifest.toml").exists():
        return
    with urllib.request.urlopen(URL, timeout=60) as response:  # noqa: S310
        archive = response.read()
    if hashlib.sha256(archive).hexdigest() != SHA256:
        raise SystemExit("The VRM add-on is not the file we know")
    target.mkdir(parents=True)
    with zipfile.ZipFile(io.BytesIO(archive)) as files:
        files.extractall(target)


if __name__ == "__main__":
    main()
