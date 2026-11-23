"""Обновление базы: реальные позиции игроков и матчи сезона 2026/27 (август–ноябрь).
Запуск: cd backend && python update_season.py
"""
from datetime import datetime, timezone

from app import create_app
from app.extensions import db
from app.models import (Comment, Lineup, Match, MatchVote, Player,
                        PlayerPosition, Post, Team)

app = create_app()

# Реальные позиции сезона 2026/27
PLAYER_POSITIONS = {
    "Joan García": ["GK"], "Wojciech Szczęsny": ["GK"],
    "Dominik Livaković": ["GK"], "Iker Rodríguez": ["GK"],
    "João Cancelo": ["DR", "DL", "DM"],
    "Alejandro Balde": ["DL", "LW"],
    "Pau Cubarsí": ["DC", "DM"],
    "Xavi Espart": ["DR", "RM"],
    "Andreas Christensen": ["DC", "DM"],
    "Gerard Martín": ["DL", "DC"],
    "Jules Koundé": ["DR", "DC", "DM"],
    "Eric García": ["DC", "DR", "MC"],
    "Jordi Pesquer": ["DL", "DC"],
    "Brian Fariñas": ["DR", "MC", "RM"],
    "Gavi": ["MC", "LW", "RW"],
    "Fermín López": ["AM", "MC", "RW"],
    "Pedri": ["MC", "CM", "AM"],
    "Rodri": ["DM", "MC", "DC"],
    "Dani Olmo": ["AM", "MC", "LW"],
    "Frenkie de Jong": ["MC", "CM", "DM"],
    "Marc Bernal": ["MC", "DM", "DC"],
    "Jesse Bisiwu": ["LW", "LM", "AM"],
    "Lamine Yamal": ["RW", "LW", "AM", "ST"],
    "Raphinha": ["LW", "RW", "AM", "ST"],
    "Gabriel Jesus": ["ST", "AM"],
    "Karim Adeyemi": ["RW", "LW", "AM", "ST"],
    "Anthony Gordon": ["LW", "RW", "AM"],
    "Roony Bardghji": ["RW", "LW", "AM"],
    "Hamza Abdelkarim": ["ST"],
}

# (название, код, страна, стадион) — создаются, если ещё нет
TEAMS = [
    ("Elche", "ELC", "Spain", "Martínez Valero"),
    ("Athletic Club", "ATH", "Spain", "San Mamés"),
    ("Rayo Vallecano", "RAY", "Spain", "Vallecas"),
    ("Valencia", "VAL", "Spain", "Mestalla"),
    ("Racing Santander", "RAC", "Spain", "El Sardinero"),
    ("Real Betis", "BET", "Spain", "La Cartuja"),
    ("Real Madrid", "RMA", "Spain", "Santiago Bernabéu"),
    ("Alavés", "ALA", "Spain", "Mendizorrotza"),
    ("Atlético Madrid", "ATM", "Spain", "Metropolitano"),
    ("Villarreal", "VIL", "Spain", "La Cerámica"),
    ("Feyenoord", "FEY", "Netherlands", "De Kuip"),
    ("Galatasaray", "GAL", "Turkey", "Rams Park"),
    ("Paris Saint-Germain", "PSG", "France", "Parc des Princes"),
    ("Aston Villa", "AVL", "England", "Villa Park"),
]

# (соревнование, хозяева, гости, дата ISO, статус, счёт х, счёт г)
MATCHES = [
    ("La Liga", "Elche", "FC Barcelona", "2026-08-23 19:00", "finished", 0, 5),
    ("La Liga", "FC Barcelona", "Athletic Club", "2026-08-27 19:30", "finished", 2, 0),
    ("La Liga", "FC Barcelona", "Rayo Vallecano", "2026-08-31 19:30", "finished", 5, 2),
    ("La Liga", "Valencia", "FC Barcelona", "2026-09-06 17:00", "finished", 0, 5),
    ("UEFA Champions League", "FC Barcelona", "Feyenoord", "2026-09-09 19:00", "finished", 5, 1),
    ("La Liga", "Levante", "FC Barcelona", "2026-09-13 16:15", "finished", 2, 4),
    ("La Liga", "FC Barcelona", "Racing Santander", "2026-09-16 19:30", "finished", 7, 2),
    ("La Liga", "Sevilla", "FC Barcelona", "2026-09-19 19:00", "finished", 1, 3),
    ("La Liga", "FC Barcelona", "Getafe", "2026-10-10 16:15", "finished", 3, 0),
    ("UEFA Champions League", "Galatasaray", "FC Barcelona", "2026-10-13 17:45", "finished", 1, 4),
    ("La Liga", "Real Betis", "FC Barcelona", "2026-10-17 16:15", "finished", 2, 5),
    ("UEFA Champions League", "Paris Saint-Germain", "FC Barcelona", "2026-10-20 19:00", "finished", 4, 2),
    ("La Liga", "FC Barcelona", "Real Madrid", "2026-10-25 20:00", "finished", 1, 2),
    ("La Liga", "FC Barcelona", "Alavés", "2026-10-31 20:00", "finished", 6, 1),
    ("UEFA Champions League", "FC Barcelona", "Aston Villa", "2026-11-03 20:00", "finished", 3, 0),
    ("La Liga", "Atlético Madrid", "FC Barcelona", "2026-11-08 20:00", "finished", 1, 2),
    ("La Liga", "FC Barcelona", "Villarreal", "2026-11-22 16:15", "scheduled", None, None),
]

with app.app_context():
    # 1. Обновляем позиции игроков
    updated = 0
    for player in Player.query.all():
        new = PLAYER_POSITIONS.get(player.name)
        if not new:
            continue
        PlayerPosition.query.filter_by(player_id=player.id).delete()
        for code in new:
            db.session.add(PlayerPosition(player_id=player.id, position_code=code))
        updated += 1
    db.session.flush()
    print(f"✓ Позиции обновлены у {updated} игроков")

    # 2. Переименовываем Racing Club -> Racing Santander (реальное имя)
    racing = Team.query.filter_by(name="Racing Club").first()
    if racing:
        racing.name = "Racing Santander"

    # 3. Досоздаём недостающие команды
    for name, code, country, stadium in TEAMS:
        if not Team.query.filter_by(name=name).first():
            db.session.add(Team(name=name, code=code, country=country, stadium=stadium))
    db.session.flush()

    # 4. Вычищаем старые матчи (и тестовые голоса), обнуляем ссылки
    MatchVote.query.delete()
    Lineup.query.update({"match_id": None})
    Comment.query.update({"match_id": None})
    Post.query.update({"match_id": None})
    Match.query.delete()
    db.session.flush()

    # 5. Вставляем реальные матчи
    team_id = {t.name: t.id for t in Team.query.all()}
    for comp, home, away, dt, status, hs, as_ in MATCHES:
        db.session.add(Match(
            competition=comp,
            home_team_id=team_id[home], away_team_id=team_id[away],
            kickoff_at=datetime.fromisoformat(dt).replace(tzinfo=timezone.utc),
            status=status, home_score=hs, away_score=as_))
    db.session.commit()
    print(f"✓ Матчей в базе: {Match.query.count()} (16 сыгрano + 1 запланирован)")