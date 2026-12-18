"""Тесты JWT-аутентификации.

Запуск из каталога backend:
    python -m unittest discover -s tests -v
"""
import base64
from datetime import datetime, timedelta, timezone
import json
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")
os.environ.setdefault("SECRET_KEY", "test-secret-key-0123456789abcdef01234567")

import jwt  # noqa: E402
from werkzeug.security import generate_password_hash  # noqa: E402

from app import create_app  # noqa: E402
from app.extensions import db  # noqa: E402
from app.models import RefreshToken, User  # noqa: E402


class JWTAuthTest(unittest.TestCase):
    def setUp(self):
        self.app = create_app({
            "TESTING": True,
            "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
            "SECRET_KEY": "test-secret-key-0123456789abcdef01234567",
            "ACCESS_TOKEN_EXPIRE_MINUTES": 30,
            "REFRESH_TOKEN_EXPIRE_DAYS": 14,
        })
        self.client = self.app.test_client()
        with self.app.app_context():
            db.drop_all()
            db.create_all()

    def register(self, username="fan", email="fan@example.com"):
        return self.client.post("/api/auth/register", json={
            "username": username, "email": email, "password": "secret123",
        })

    def login(self, email="fan@example.com"):
        return self.client.post("/api/auth/login", json={
            "email": email, "password": "secret123",
        })

    @staticmethod
    def auth(token):
        return {"Authorization": f"Bearer {token}"}

    def test_01_register_login_me(self):
        self.assertEqual(self.register().status_code, 201)
        res = self.login()
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn("access_token", data)
        self.assertIn("refresh_token", data)
        self.assertEqual(data["token_type"], "bearer")

        me = self.client.get("/api/auth/me", headers=self.auth(data["access_token"]))
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.get_json()["username"], "fan")

        no_token = self.client.get("/api/auth/me")
        self.assertEqual(no_token.status_code, 401)
        self.assertEqual(no_token.headers["WWW-Authenticate"], "Bearer")

    def test_02_payload_forgery_and_expiration(self):
        self.register()
        token = self.login().get_json()["access_token"]

        # payload читается без ключа: sub строкой, есть exp/iat/type
        payload = jwt.decode(token, options={"verify_signature": False})
        self.assertEqual(payload["sub"], "1")
        self.assertEqual(payload["type"], "access")
        self.assertIn("iat", payload)
        self.assertIn("exp", payload)

        # подмена role без ключа: подпись не сходится -> 401
        header, body, signature = token.split(".")
        fake_body = base64.urlsafe_b64encode(
            json.dumps({**payload, "role": "admin"}).encode()
        ).rstrip(b"=").decode()
        forged = f"{header}.{fake_body}.{signature}"
        self.assertEqual(
            self.client.get("/api/auth/me", headers=self.auth(forged)).status_code, 401)

        # просроченный access -> отдельное сообщение
        expired = jwt.encode(
            {**payload, "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
            self.app.config["SECRET_KEY"], algorithm="HS256")
        res = self.client.get("/api/auth/me", headers=self.auth(expired))
        self.assertEqual(res.status_code, 401)
        self.assertIn("Срок", res.get_json()["error"])

        # refresh нельзя подсунуть вместо access
        refresh = self.login().get_json()["refresh_token"]
        self.assertEqual(
            self.client.get("/api/auth/me", headers=self.auth(refresh)).status_code, 401)

    def test_03_protected_endpoints(self):
        self.assertEqual(self.client.get("/api/lineups").status_code, 401)
        self.register()
        token = self.login().get_json()["access_token"]
        res = self.client.get("/api/lineups", headers=self.auth(token))
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json(), [])

    def test_04_refresh_rotation_and_logout(self):
        self.register()
        first = self.login().get_json()

        with self.app.app_context():
            row = RefreshToken.query.one()
            self.assertEqual(len(row.token_hash), 64)
            self.assertNotEqual(row.token_hash, first["refresh_token"])
            self.assertFalse(row.revoked)

        second_res = self.client.post("/api/auth/refresh",
                                      json={"refresh_token": first["refresh_token"]})
        self.assertEqual(second_res.status_code, 200)
        second = second_res.get_json()
        self.assertNotEqual(second["refresh_token"], first["refresh_token"])

        # старый refresh отозван ротацией
        self.assertEqual(self.client.post(
            "/api/auth/refresh",
            json={"refresh_token": first["refresh_token"]}).status_code, 401)

        logout = self.client.post("/api/auth/logout",
                                  json={"refresh_token": second["refresh_token"]})
        self.assertEqual(logout.status_code, 200)
        self.assertEqual(self.client.post(
            "/api/auth/refresh",
            json={"refresh_token": second["refresh_token"]}).status_code, 401)

        # access продолжает работать до своего exp
        self.assertEqual(self.client.get(
            "/api/auth/me", headers=self.auth(second["access_token"])).status_code, 200)

    def test_05_roles(self):
        self.register()
        with self.app.app_context():
            db.session.add(User(
                username="boss", email="boss@example.com",
                password_hash=generate_password_hash("secret123"),
                role="admin", is_active=True))
            db.session.commit()

        user_token = self.login().get_json()["access_token"]
        admin_token = self.login("boss@example.com").get_json()["access_token"]

        self.assertEqual(self.client.get(
            "/api/users", headers=self.auth(user_token)).status_code, 403)
        res = self.client.get("/api/users", headers=self.auth(admin_token))
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(res.get_json()), 2)

    def test_06_inactive_user(self):
        self.register()
        token = self.login().get_json()["access_token"]
        with self.app.app_context():
            User.query.filter_by(username="fan").one().is_active = False
            db.session.commit()

        self.assertEqual(self.client.get(
            "/api/auth/me", headers=self.auth(token)).status_code, 401)
        self.assertEqual(self.login().status_code, 401)


if __name__ == "__main__":
    unittest.main()
