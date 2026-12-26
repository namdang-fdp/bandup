import subprocess
import sys
from pathlib import Path

import pytest

MANNEQUIN = Path(__file__).with_name("mannequin.py")


def _made(directory: Path, *arguments: str) -> Path:
    target = directory / "mannequin.glb"
    subprocess.run(  # noqa: S603
        [sys.executable, str(MANNEQUIN), str(target), *arguments],
        check=True,
        capture_output=True,
        timeout=60,
    )
    return target


@pytest.fixture(scope="session")
def mannequin(tmp_path_factory: pytest.TempPathFactory) -> Path:
    return _made(tmp_path_factory.mktemp("speaking"))


@pytest.fixture(scope="session")
def still(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """What an export of type T1 looks like to us."""
    return _made(tmp_path_factory.mktemp("still"), "still")
