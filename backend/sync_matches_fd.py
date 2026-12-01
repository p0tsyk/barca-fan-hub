import json
import os
import urllib.request
from datetime import datetime

from app import create_app
from app.extensions import db
from app.models import Match, Team

app = create_app()

API = "https://api.football-data.org/v4"
BARCA_TEAM_ID = 81
COMPETITIONS = {"PD": "La Liga", "CL": "UEFA Champions League"}
STATUS_MAP = {
    "SCHEDULED": "scheduled", "TIMED": "scheduled",
    "IN_PLAY": "live", "PAUSED": "live",
    "FINISHED": "finished", "AFTER_PENALTIES": "finished", "AWARDED": "finished",
}
ALIASES = {
    "Sevilla FC": "Sevilla", "Real Madrid CF": "Real Madrid",
    "Atlético de Madrid": "Atlético Madrid", "Deportivo Alavés": "Alavés",
    "Paris Saint-Germain FC": "Paris Saint-Germain", "Paris SG": "Paris Saint-Germain",
    "Real Betis Balompié": "Real Betis", "Valencia CF": "Valencia",
    "Levante UD": "Levante", "Elche CF": "Elche",
    "Rayo Vallecano de Madrid": "Rayo Vallecano", "Villarreal CF": "Villarreal",
    "RC Celta de Vigo": "Celta", "RCD Mallorca": "Mallorca",
    "Real Sociedad de Fútbol": "Real Sociedad", "Aston Villa FC": "Aston Villa",
    "Galatasaray SK": "Galatasaray", "Feyenoord Rotterdam": "Feyenoord",
    "Racing de Santander": "Racing Santander", "Getafe CF": "Getafe",
}


def norm(name):
    return ALIASES.get(name, name)


def fetch(path):
    req = urllib.request.Request(
        API + path, headers={"X-Auth-Token": os.getenv("FOOTBALL_DATA_KEY", "").strip()})
            with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r)


def get_team(name):
    t = Team.query.filter_by(name=name).first()
    if not t:
        t = Team(name=name, country="?", stadium="?")
        db.session.add(t)
        db.session.flush()
    return t


with app.app_context():
    data = fetch(f"/teams/{BARCA_TEAM_ID}/matches")
    added = updated = 0
    for m in data.get("matches", []):
        code = (m.get("competition") or {}).get("code")
        if code not in COMPETITIONS:
            continue
        status = STATUS_MAP.get(m.get("status"))
        if not status:
            continue
        kt = datetime.fromisoformat(m["utcDate"].replace("Z", "+00:00"))
        home = get_team(norm(m["homeTeam"]["name"]))
        away = get_team(norm(m["awayTeam"]["name"]))
        score = ((m.get("score") or {}).get("fullTime") or {})
        hs, as_ = score.get("home"), score.get("away")

        existing = Match.query.filter_by(
            home_team_id=home.id, away_team_id=away.id,
        ).filter(db.func.date(Match.kickoff_at) == kt.date()).first()
        if existing:
            existing.status = status
            existing.home_score, existing.away_score = hs, as_
            existing.external_id = str(m["id"])
            existing.competition = COMPETITIONS[code]
            updated += 1
        else:
            db.session.add(Match(
                competition=COMPETITIONS[code],
                home_team_id=home.id, away_team_id=away.id,
                kickoff_at=kt, status=status,
                home_score=hs, away_score=as_, external_id=str(m["id"])))
            added += 1
    db.session.commit()
    print(f"Матчей добавлено: {added}, обновлено: {updated}")