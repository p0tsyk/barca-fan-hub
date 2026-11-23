"""Синхронизация состава с официальным списком клуба (ноябрь 2026).
Запуск: cd backend && python update_squad.py
"""
from app import create_app
from app.extensions import db
from app.models import LineupItem, MatchVote, Player, PlayerPosition

app = create_app()

# (номер, имя, группа, страна, позиции, статус)
SQUAD = [
    # Вратари
    (1, "Joan García", "GK", "Spain", ["GK"], "available"),
    (13, "Wojciech Szczęsny", "GK", "Poland", ["GK"], "available"),
    (25, "Dominik Livaković", "GK", "Croatia", ["GK"], "available"),
    (31, "Eder Aller", "GK", "Spain", ["GK"], "available"),
    # Защитники
    (5, "Pau Cubarsí", "DEF", "Spain", ["DC"], "available"),
    (23, "Jules Koundé", "DEF", "France", ["DR"], "injured"),
    (2, "João Cancelo", "DEF", "Portugal", ["DR", "DL"], "available"),
    (3, "Alejandro Balde", "DEF", "Spain", ["DL"], "available"),
    (12, "Xavi Espart", "DEF", "Spain", ["DR"], "injured"),
    (15, "Andreas Christensen", "DEF", "Denmark", ["DC"], "available"),
    (24, "Eric García", "DEF", "Spain", ["DC", "DR", "MC"], "available"),
    (18, "Gerard Martín", "DEF", "Spain", ["DC", "DL"], "available"),
    (33, "Jordi Pesquer", "DEF", "Spain", ["DL"], "available"),
    # Полузащитники
    (10, "Lamine Yamal", "MID", "Spain", ["RW"], "available"),
    (11, "Raphinha", "MID", "Brazil", ["LW"], "available"),
    (8, "Pedri", "MID", "Spain", ["MC", "DM"], "available"),
    (6, "Gavi", "MID", "Spain", ["MC", "LW"], "available"),
    (16, "Rodri", "MID", "Spain", ["DM", "MC"], "injured"),
    (21, "Frenkie de Jong", "MID", "Netherlands", ["MC", "DM"], "injured"),
    (7, "Fermín López", "MID", "Spain", ["AM", "MC"], "available"),
    (20, "Dani Olmo", "MID", "Spain", ["AM", "MC"], "injured"),
    (22, "Marc Bernal", "MID", "Spain", ["MC", "DM"], "available"),
    (27, "Jesse Bisiwu", "MID", "Belgium", ["LW"], "available"),
    (4, "Brian Fariñas", "MID", "Spain", ["MC", "DR"], "available"),
    (30, "Ebrima Tunkara", "MID", "Spain", ["MC"], "available"),
    (32, "Orian Goren", "MID", "Israel", ["MC"], "available"),
    # Нападающие
    (17, "Anthony Gordon", "FWD", "England", ["LW"], "available"),
    (29, "Hamza Abdelkarim", "FWD", "Egypt", ["ST"], "available"),
    (9, "Gabriel Jesus", "FWD", "Brazil", ["ST"], "available"),
    (14, "Karim Adeyemi", "FWD", "Germany", ["RW", "LW", "AM"], "available"),
    (19, "Roony Bardghji", "FWD", "Sweden", ["RW"], "injured"),
]

with app.app_context():
    names = {row[1] for row in SQUAD}

    # 1. Убираем тех, кого нет в списке клуба (если не заняты в составах/голосах)
    removed = 0
    for p in Player.query.all():
        if p.name in names:
            continue
        used = (LineupItem.query.filter_by(player_id=p.id).first()
                or MatchVote.query.filter_by(player_id=p.id).first())
        if used:
            print(f"- {p.name}: оставлен (есть в твоих составах/голосах)")
            continue
        db.session.delete(p)
        removed += 1
    db.session.flush()

    # 2. Обновляем или создаём игроков из официального списка
    for shirt, name, group, nat, positions, status in SQUAD:
        p = Player.query.filter_by(name=name).first()
        if not p:
            p = Player(shirt_number=shirt, name=name, position_group=group,
                       nationality=nat, status=status)
            db.session.add(p)
            db.session.flush()
            print(f"+ добавлен: {name}")
        else:
            p.shirt_number = shirt
            p.position_group = group
            p.nationality = nat
            p.status = status
        PlayerPosition.query.filter_by(player_id=p.id).delete()
        for code in positions:
            db.session.add(PlayerPosition(player_id=p.id, position_code=code))
    db.session.commit()
    print(f"✓ Состав синхронизирован: {Player.query.count()} игроков, удалено: {removed}")