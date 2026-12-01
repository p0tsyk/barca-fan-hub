
import urllib.request
import xml.etree.ElementTree as ET

from app import create_app
from app.extensions import db
from app.models import Post, Source
import html as _html
import re

app = create_app()

BARCA_KEYWORDS = [
    "barcelona", "barça", "barca", "blaugrana", "camp nou", "yamal", "raphinha",
    "pedri", "gavi", "cubarsi", "cubarsí", "kounde", "koundé", "balde", "cancelo",
    "fermin", "fermín", "olmo", "rodri", "bernal", "flick", "lewandowski",
    "ter stegen", "szczesny", "szczęsny", "de jong", "christensen", "bardghji",
    "adeyemi", "fariñas", "farinas", "tunkara", "goren",
]

FEEDS = [
    ("Barça News Wire",
     "https://news.google.com/rss/search?q=%22FC+Barcelona%22&hl=en-US&gl=US&ceid=US:en",
     "media", 2, None),
    ("ESPN Soccer",
     "https://www.espn.com/espn/rss/soccer/news",
     "media", 3, BARCA_KEYWORDS),
]


def fetch_items(url, limit=8):
    req = urllib.request.Request(url, headers={"User-Agent": "BarcaFanHub/1.0"})
    with urllib.request.urlopen(req, timeout=20) as r:
        root = ET.fromstring(r.read())
    items = []
    for item in root.iter("item"):
        title = (item.findtext("title") or "").strip()
        desc = (item.findtext("description") or "").strip()
        link = (item.findtext("link") or "").strip()
        if title:
            items.append((title, clean_text(desc) or title))        if len(items) >= limit:
            break
    return items


with app.app_context():
    added = 0
    for name, url, stype, tier, keywords in FEEDS:
        source = Source.query.filter_by(name=name).first()
        if not source:
            source = Source(name=name, source_type=stype, tier=tier,
                            reliability_score=70.0)
            db.session.add(source)
            db.session.flush()
        try:
            items = fetch_items(url)
        except Exception as e:
            print(f"! {name}: лента недоступна ({e}) — пропускаю")
            continue
        for title, content in items:
            if keywords:
                text = (title + " " + content).lower()
                if not any(k in text for k in keywords):
                    continue
            if Post.query.filter_by(title=title).first():
                continue
            db.session.add(Post(title=title, content=content,
                                post_type="official" if stype == "official" else "insider",
                                source_id=source.id))
            added += 1
        print(f"✓ {name}: проверено")
    db.session.commit()
    print(f"Добавлено новостей: {added}")
    
    def clean_text(s):
    s = re.sub(r"<[^>]+>", " ", s or "")
    s = _html.unescape(s)
    return re.sub(r"\s+", " ", s).strip()