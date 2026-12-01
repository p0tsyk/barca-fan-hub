"""Чинит содержимое уже залитых RSS-новостей: убирает HTML-мусор."""
import html as _html
import re

from app import create_app
from app.extensions import db
from app.models import Post

RSS_SOURCES = {"ESPN Soccer", "Barça News Wire", "BBC Football", "FC Barcelona News"}


def clean_text(s):
    s = re.sub(r"<[^>]+>", " ", s or "")
    s = _html.unescape(s)
    return re.sub(r"\s+", " ", s).strip()


app = create_app()
with app.app_context():
    fixed = 0
    for p in Post.query.all():
        if p.source and p.source.name in RSS_SOURCES and "<" in (p.content or ""):
            p.content = clean_text(p.content)
            fixed += 1
    db.session.commit()
    print(f"✓ почищено постов: {fixed}")