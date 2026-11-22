import asyncpg

from app.core.config import settings

_pool: asyncpg.Pool | None = None


async def get_pool() -> asyncpg.Pool:
    """
    接続プールを返す
    初回の呼び出しで作成し、以降は使い回す（Lambda のコンテナ再利用を前提）
    statement_cache_size=0 は Neon Pooler（PgBouncer の transaction mode）で prepared statement が使えないため

    Raises:
        OSError: DB に到達できない（接続拒否、名前解決の失敗など）
        asyncpg.PostgresError: DB が接続を拒否した（認証失敗、DB が存在しないなど）
        TimeoutError: 接続がタイムアウトした
    """
    global _pool
    if _pool is None:
        _pool = await asyncpg.create_pool(
            settings.database_url, min_size=1, max_size=5, statement_cache_size=0
        )
    return _pool


async def close_pool() -> None:
    global _pool
    if _pool is not None:
        await _pool.close()
        _pool = None
