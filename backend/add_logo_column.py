from sqlalchemy import text

from app import create_app
from app.extensions import db

app = create_app()
with app.app_context():
    with db.engine.begin() as conn:
        result = conn.execute(text(
            "SELECT column_name FROM information_schema.columns "
            "WHERE table_name='teams' AND column_name='logo_url'"
        )).fetchone()
        if not result:
            conn.execute(text("ALTER TABLE teams ADD COLUMN logo_url VARCHAR(500)"))
            print("✓ Колонка logo_url добавлена")
        else:
            print("Колонка logo_url уже есть")