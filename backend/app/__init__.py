import os

from dotenv import load_dotenv
from flask import Flask
from flask_cors import CORS

from .extensions import db
from .auth import auth as auth_bp


def create_app():
    load_dotenv()

    app = Flask(__name__)

    _db_url = (os.getenv("DATABASE_URL") or "").strip()
    if not _db_url:
        raise RuntimeError(
            "DATABASE_URL is not set! Add the DATABASE_URL secret in GitHub "
            "Actions (or the .env file locally)."
        )
    app.config["SQLALCHEMY_DATABASE_URI"] = _db_url

    app.config["SQLALCHEMY_ENGINE_OPTIONS"] = {
        "connect_args": {"prepare_threshold": None},
        "pool_pre_ping": True,
    }
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

    app.config["SECRET_KEY"] = os.getenv("SECRET_KEY") or "sb_secret_ochensecretno"

    app.register_blueprint(auth_bp, url_prefix="/api/auth")

    db.init_app(app)
    CORS(app)
    from werkzeug.middleware.proxy_fix import ProxyFix
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_prefix=1)

    from .routes import api
    app.register_blueprint(api, url_prefix="/api")

    with app.app_context():
        db.create_all()
    return app