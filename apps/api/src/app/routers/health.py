import logging

from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.db import get_pool

logger = logging.getLogger(__name__)

router = APIRouter()


@router.get("/health")
async def health():
    """
    API と DB の疎通状態を返す
    DB に届かないときは 503 にし、API だけ応答できる状態と区別する
    """
    try:
        pool = await get_pool()
        async with pool.acquire() as conn:
            await conn.fetchval("select 1")
    except Exception:
        # 接続失敗の例外は種類が多く、絞ると取りこぼすため広く受ける
        # 例外の内容は接続文字列を含みうるため、ログにだけ残す
        logger.exception("ヘルスチェックのDB疎通に失敗しました")
        return JSONResponse(status_code=503, content={"status": "degraded"})

    return {"status": "ok"}
