from app import create_app
from app.extensions import db
from app.models import Comment, Post

RSS_SOURCES = {"ESPN Soccer", "BBC Football", "FC Barcelona News", "Barça News Wire"}
KEYWORDS = [
    "barcelona", "barça", "barca", "blaugrana", "camp nou", "yamal", "raphinha",
    "pedri", "gavi", "cubarsi", "cubarsí", "kounde", "koundé", "balde", "cancelo",
    "fermin", "fermín", "olmo", "rodri", "bernal", "flick", "lewandowski",
    "ter stegen", "szczesny", "szczęsny", "de jong", "christensen", "bardghji",
    "adeyemi", "fariñas", "farinas", "tunkara", "goren",
]

app = create_app()
with app.app_context():
    removed = 0
    for p in Post.query.all():
        if not p.source or p.source.name not in RSS_SOURCES:
            continue
        text = (p.title + " " + (p.content or "")).lower()
        if any(k in text for k in KEYWORDS):
            continue
        Comment.query.filter_by(post_id=p.id).update({"post_id": None})
        db.session.delete(p)
        removed += 1
    db.session.commit()
    print(f"Удалено посторонних новостей: {removed}")