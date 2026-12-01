"""Подтягивает эмблемы команд из football-data.org (один раз).
Запуск: cd backend && python fetch_crests.py
"""
import json
import os
import urllib.request

from app import create_app
from app.extensions import db
from app.models import Team

app = create_app()

API = "https://api.football-data.org/v4"
COMPETITIONS = ["PD", "CL"]  # La Liga + Champions League

def fetch(path):
    req = urllib.request.Request(
        API + path, headers={"X-Auth-Token": os.getenv("FOOTBALL_DATA_KEY", "")})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r)

with app.app_context():
    updated = 0
    for comp in COMPETITIONS:
        data = fetch(f"/competitions/{comp}/teams")
        for t in data.get("teams", []):
            team = Team.query.filter_by(name=t["name"]).first()
            if team and not team.logo_url:
                team.logo_url = t.get("crest")
                updated += 1
    db.session.commit()
    print(f"✓ Эмблем обновлено: {updated}")