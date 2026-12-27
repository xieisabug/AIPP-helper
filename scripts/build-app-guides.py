"""Build one script-free, reproducible ZIP per AIPP connection guide."""
import hashlib
import json
import re
from pathlib import Path
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "src/worker/data"
OUT = ROOT / "public/app-guides"


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    index = {}
    for source in sorted((ROOT / "app-guides").glob("*.md")):
        skill = source.stem
        text = source.read_text(encoding="utf-8")
        if not re.fullmatch(r"aipp-[a-z0-9-]+", skill) or not text.startswith(f"---\nname: {skill}\ndescription: "):
            raise ValueError(f"Invalid guide {source}")
        title = text.split("\n# ", 1)[1].splitlines()[0]
        digest = hashlib.sha256(text.encode()).hexdigest()[:16]
        filename = f"{skill}-{digest}.zip"
        with ZipFile(OUT / filename, "w") as archive:
            # AIPP strips one enclosing folder during installation.
            entry = ZipInfo(f"guides/{skill}/SKILL.md")
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, text.encode())
        index[skill] = {"name": title, "archive": filename}
    (DATA / "app-guides.json").write_text(
        json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n"
    )


if __name__ == "__main__":
    build()
