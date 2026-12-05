"""Медали рейтинга: подмена файлов, общих для профиля, списка игроков и других окон."""

from .cat_helpers import sub, texture

ROOT = "panorama/images/rank_tier_icons/"
RANKS = (("0", "Без ранга"), ("1", "Рекрут"), ("2", "Страж"), ("3", "Рыцарь"),
         ("4", "Герой"), ("5", "Легенда"), ("6", "Властелин"), ("7", "Божество"),
         ("8", "Титан"), ("8a", "Титан — вариант 2"), ("8b", "Титан — вариант 3"),
         ("8c", "Титан — вариант 4"), ("8inactive", "Титан — неактивный"))


def medals():
    controls = []
    for rank, title in RANKS:
        paths = [f"{ROOT}rank{rank}_psd"]
        if rank.isdigit():
            paths.append(f"{ROOT}mini/rank{rank}_psd")
        if rank in ("8", "8a", "8b", "8c"):
            paths.append(f"{ROOT}rank{rank}_mini_psd")
        control = texture(f"rank.medal{rank}", title, paths,
                          "Одна картинка заменяет медаль и её маленькие версии. Звёзды меняются отдельно.")
        controls.append({**control, "shape": control["preview"]})
    return [
        *sub("Медали", controls),
        *sub("Звёзды", [texture(f"rank.pip{n}", title, [f"{ROOT}pip{n}_psd"])
                        for n, title in enumerate(("1 звезда", "2 звезды", "3 звезды", "4 звезды", "5 звёзд",
                                                   "6 звёзд", "7 звёзд"), 1)]),
        *sub("Отдельная звезда", texture("rank.star", "Золотая звезда", [ROOT + "star_yellow_png"]),
             texture("rank.starShadow", "Тень звезды", [ROOT + "star_shadow_png"])),
    ]
