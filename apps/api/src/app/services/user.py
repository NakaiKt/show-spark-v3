import asyncpg
from fastapi import HTTPException

from app.auth import CLAIM_EMAIL, CLAIM_NAME, CLAIM_PICTURE
from app.db import get_pool
from app.repositories import app_user


async def get_user(claims: dict) -> dict | None:
    """行が無ければ 404"""
    sub = claims.get("sub")
    if not sub:
        raise HTTPException(status_code=401, detail="Unauthorized")

    pool = await get_pool()
    async with pool.acquire() as conn:
        row = await app_user.get_by_sub(conn, sub)

    if not row:
        raise HTTPException(status_code=404, detail="User not found")
    return dict(row)


async def sync_from_claims(claims: dict) -> dict:
    """
    クレームの内容で app_user を作成・更新する
    email が別アカウントで使われていれば 409
    """
    sub = claims.get("sub")
    email = claims.get(CLAIM_EMAIL)
    if not sub or not email:
        raise HTTPException(status_code=401, detail="Unauthorized")

    pool = await get_pool()
    async with pool.acquire() as conn:
        try:
            row = await app_user.upsert(
                conn,
                sub=sub,
                email=email.lower(),
                name=claims.get(CLAIM_NAME),
                picture=claims.get(CLAIM_PICTURE),
            )
        except asyncpg.UniqueViolationError:
            raise HTTPException(
                status_code=409,
                detail="このメールアドレスは別のアカウントで使われています",
            )
    return dict(row)
