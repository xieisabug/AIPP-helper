"""Build AIPP's local capability packs and the previews consumed by the desktop installer."""
import base64
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "src/worker/data"
PUBLIC = ROOT / "public"
REPO = "xieisabug/AIPP-helper"


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def length(value):
    return len(value).to_bytes(8, "little")


def build_pack(slug, meta):
    folder = "plugins/" + slug
    source = {"repo": REPO, "git_ref": "HEAD", "path": folder}
    key = sha256(f"{REPO.lower()}/{folder}".encode()).hexdigest()[:24]
    root = ROOT / folder
    manifest_path = ".codex-plugin/plugin.json"
    files = {}
    for path in sorted(root.rglob("*"), key=lambda item: item.as_posix()):
        if not path.is_file():
            continue
        name = path.relative_to(root).as_posix()
        if path.is_symlink() or name not in {
            manifest_path, "icon.png", ".mcp.json", f"skills/aipp-{slug}/SKILL.md",
        } and not (slug == "firebase" and name == "firebase.cjs"):
            raise ValueError(f"Unexpected file in pack: {path}")
        files[name] = path.read_bytes() if name == "icon.png" else path.read_text(encoding="utf-8").encode()
    manifest = json.loads(files[manifest_path])
    if manifest["name"] != slug or files["icon.png"] != (PUBLIC / "agent-plugin-icons" / meta["icon"]).read_bytes():
        raise ValueError(f"Invalid identity or icon for {slug}")
    skill_name = "aipp-" + slug
    skill_path = f"skills/{skill_name}"
    skill = files[skill_path + "/SKILL.md"].decode()
    if not skill.startswith(f"---\nname: {skill_name}\ndescription: "):
        raise ValueError(f"Invalid skill for {slug}")
    servers = json.loads(files[".mcp.json"])["mcpServers"] if ".mcp.json" in files else {}
    # Mirror format::digest and Preview::set_permissions in the AIPP installer.
    content = sha256()
    output = BytesIO()
    with ZipFile(output, "w") as archive:
        for name, body in files.items():
            path = name.encode()
            content.update(length(path) + path + length(body) + body)
            info = ZipInfo(f"AIPP-helper/{folder}/{name}")
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, body, compress_type=ZIP_DEFLATED)
    digest = sha256(content.hexdigest().encode())
    for name in files:
        path = name.encode()
        digest.update(length(path) + path + (0o644).to_bytes(4, "little"))

    blob = output.getvalue()
    checksum = sha256(blob).hexdigest()
    archive_path = f"/agent-plugin-archives/{key}-{checksum}.zip"
    (PUBLIC / archive_path[1:]).write_bytes(blob)
    identity = dict(key=key, source=source, digest=digest.hexdigest(),
                    name=manifest["interface"]["displayName"], version=manifest["version"])
    preview = dict(**identity, description=manifest["description"], publisher="AIPP", manifest=manifest,
                   skills=[dict(id=f"agent_plugin:{key}/{skill_path}", path=skill_path + "/SKILL.md",
                                kind="skill", name=skill_name, description=skill.splitlines()[2].removeprefix("description: "), content=skill, files=[])],
                   servers=[dict(name=name, config=config, reason=None) for name, config in servers.items()],
                   notices=[], files=list(files), installed_revision=None, locally_modified=False,
                   file_hashes={p: sha256(b).hexdigest() for p, b in files.items()},
                   icon="data:image/png;base64," + base64.b64encode(files["icon.png"]).decode(),
                   permissions={p: 0o644 for p in files}, content_digest=content.hexdigest(), agents=[], dependencies=[])
    entry = dict(**identity, category=meta["category"], description=meta["description"],
                 archive=dict(path=archive_path, bytes=len(blob), sha256=checksum),
                 skill_count=1, connector_count=len(servers), icon_dark=None, icon_small=None,
                 icon="https://aipp-helper.xiejingyang.com/agent-plugin-icons/" + meta["icon"])
    return entry, preview


def build():
    catalog = json.loads((ROOT / "plugins/catalog.json").read_text(encoding="utf-8"))
    entries, previews = zip(*(build_pack(slug, meta) for slug, meta in catalog.items()))
    revision = sha256(json.dumps(entries, sort_keys=True).encode()).hexdigest()[:40]
    for preview in previews:
        preview["revision"] = revision
        write_json(PUBLIC / "agent-plugins" / (preview["key"] + ".json"), preview)
    write_json(DATA / "aipp-packs.json", dict(revision=revision, entries=entries))


if __name__ == "__main__":
    build()
