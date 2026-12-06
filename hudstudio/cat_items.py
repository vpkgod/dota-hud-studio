"""Иконки предметов, доступных в обычном магазине."""
import json
import re
from pathlib import Path

from .assets import item_image, shop_layout
from .cat_helpers import sub, texture

MANIFEST = Path(__file__).with_name("item_icons.json")
ROOT = "panorama/images/items/"


def refresh(root: Path):
    """Обновляется вместе с файлами игры; обычный каталог работает без установленной Dota."""
    names = {}
    for lang in ("russian", "english"):
        path = root / f"resource/localization/abilities_{lang}.txt"
        text = path.read_text("utf-8-sig") if path.is_file() else ""
        names[lang] = {key.lower(): value for key, value in re.findall(
            r'"DOTA_Tooltip_Ability_item_([^"\s]+)"\s*"([^"\r\n]+)"', text, re.I)}
    items = []
    shop = shop_layout(root)
    seen = set()
    for tab in ("basics", "upgrades"):
        for section in shop.get(tab, []):
            for key in section["items"]:
                if key in seen:
                    continue
                seen.add(key)
                fallback = key.replace("_", " ").title()
                english = names["english"].get(key, fallback)
                items.append({"path": item_image(key), "tab": tab,
                              "name": names["russian"].get(key, english), "english": english})
    if not items:
        raise FileNotFoundError("Нет иконок предметов в кэше игры")
    MANIFEST.write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n", "utf8")


def icons():
    items = json.loads(MANIFEST.read_text("utf8"))
    return sub("Иконки предметов", [
        {**texture("item." + item["path"][len(ROOT):-4].replace("/", "."), item["name"], [item["path"][:-4]]),
         "item_icon": True, "shop_tab": item["tab"], "english": item["english"],
         "search": f'{item["name"]} {item["english"]} {item["path"]}'} for item in items])
