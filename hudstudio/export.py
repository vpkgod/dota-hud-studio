"""Готовит данные сайта: каталог настроек, стили игры и картинки превью.

Запуск: python3 -m hudstudio.export. Повторять после каждого обновления Dota 2.
"""

import json
import shutil
import struct
import sys
import tempfile
from pathlib import Path

from . import catalog, cat_items, resource
from .assets import Assets, preview_manifest, shop_images, shop_layout
from .config import Config, load_config
from .pak import reader_args
from .tools import run_tool

STYLE_DIR = "panorama/styles/"


def style_files() -> list:
    return sorted({target["file"] for control in catalog.controls().values() for target in control["emit"]})


def preview_images() -> list:
    manifest = preview_manifest()
    listed = [manifest["hero"], *manifest["team"], *manifest["icons"], *manifest["spells"], *manifest["items"], manifest["overview"],
              manifest["innate"], manifest["gold"], manifest["treeIcon"], manifest["ultReady"], *manifest["ui"].values()]
    return sorted({*listed, *originals()})


def originals() -> list:
    """Файлы игры, которые заменяют картинки-настройки: их можно скачать на сайте в родном размере."""
    return sorted({path for c in catalog.controls().values() if c["type"] == "image" for path in c["originals"]})


def png_size(path: Path) -> list:
    head = path.read_bytes()[:24]
    if head[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError(f"{path} — не PNG")
    return list(struct.unpack(">II", head[16:24]))


def _dump_raw(cfg: Config, paths: list, dest: Path, run) -> None:
    """Достаёт файлы из pak01 как есть, без расшифровки."""
    code, log = run([cfg.decompiler, *reader_args(cfg), "-f", ",".join(paths), "-o", str(dest)])
    missing = [p for p in paths if not (dest / p).is_file()]
    if missing:
        raise FileNotFoundError(f"В pak01_dir.vpk нет файлов: {', '.join(missing)}\n{log}")


def _game_version(cfg: Config) -> dict:
    info = {}
    try:
        for line in (cfg.game_dir / "steam.inf").read_text("utf8").splitlines():
            key, _, value = line.partition("=")
            info[key.strip()] = value.strip()
    except OSError:
        pass
    return {"build": info.get("ClientVersion", ""), "date": info.get("VersionDate", "")}


def _write_styles(raw: Path, site: Path) -> None:
    target_root = site / "gamecss"
    shutil.rmtree(target_root, ignore_errors=True)
    for name in style_files():
        compiled = raw / STYLE_DIR / Path(name).with_suffix(".vcss_c")
        target = target_root / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(resource.panorama_text(compiled.read_bytes()), "utf8")


def _write_images(cache_root: Path, site: Path, extra=()) -> None:
    target_root = site / "game"
    shutil.rmtree(target_root, ignore_errors=True)
    for rel in [*preview_images(), *extra]:
        source = cache_root / rel
        if not source.is_file():
            raise FileNotFoundError(f"В кэше игры нет картинки {rel}")
        target = target_root / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)


def _write_catalog(cfg: Config, site: Path, shop=None, game=None) -> None:
    """game сохраняет сборку уже выгруженных стилей при добавлении настроек без обновления всей игры."""
    sizes = {rel: png_size(site / "game" / rel) for rel in originals()}
    data = {"areas": catalog.AREAS, "groups": catalog.groups(), "preview": {**preview_manifest(), "shop": shop or {}},
            "styles": style_files(), "game": _game_version(cfg) if game is None else game, "sizes": sizes}
    target = site / "data/catalog.json"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), "utf8")


def export(cfg: Config, run=run_tool, refresh_items=False) -> None:
    assets = Assets(cfg, run)
    assets.prepare()
    if assets.status["state"] != "ready":
        raise RuntimeError(assets.status["message"])
    if refresh_items:
        cat_items.refresh(assets.root)
    site = cfg.site_dir
    styles = style_files()
    with tempfile.TemporaryDirectory() as tmp:
        raw = Path(tmp)
        _dump_raw(cfg, [f"{STYLE_DIR}{Path(name).with_suffix('.vcss_c')}" for name in styles], raw, run)
        _write_styles(raw, site)
    shop = shop_layout(assets.root)
    _write_images(assets.root, site, shop_images(shop))
    _write_catalog(cfg, site, shop)


def main() -> None:
    cfg = load_config()
    try:
        export(cfg, refresh_items=True)
    except (OSError, ValueError, RuntimeError) as exc:
        sys.exit(f"Не получилось подготовить сайт: {exc}")
    print(f"Готово: данные сайта обновлены в {cfg.site_dir}")


if __name__ == "__main__":
    main()
