import os

# app.core.config は import 時に環境変数を読むため、app を import する前に設定する
os.environ["APP_ENV"] = "test"
os.environ["DATABASE_URL"] = (
    "postgres://showspark:showspark@127.0.0.1:5432/showspark?sslmode=disable"
)

import base64
import json

import pytest

from app import db


def _b64url(data: dict) -> str:
    return base64.urlsafe_b64encode(json.dumps(data).encode()).rstrip(b"=").decode()


@pytest.fixture
def make_token():
    """
    署名なしの JWT を作るファクトリ
    ローカル経路は署名を検証しないため、Auth0 に接続せず任意のクレームを持たせられる
    """

    def _make(**claims) -> str:
        header = _b64url({"alg": "none", "typ": "JWT"})
        payload = _b64url(claims)
        return f"{header}.{payload}."

    return _make


@pytest.fixture(scope="session", autouse=True)
async def close_pool():
    yield
    await db.close_pool()
