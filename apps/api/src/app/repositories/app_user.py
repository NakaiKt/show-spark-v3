async def get_by_sub(conn, sub: str):
    SELECT = """
    select id, sub, email, name, picture, created_at, updated_at, last_login_at
    from app_user
    where sub = $1
    """
    return await conn.fetchrow(SELECT, sub)


async def upsert(conn, sub: str, email: str, name: str | None, picture: str | None):
    """
    sub が無ければ作成し、あれば email と last_login_at だけ更新する
    name と picture は初回の値のまま
    """
    UPSERT = """
    insert into app_user (sub, email, name, picture, last_login_at)
    values ($1, $2, $3, $4, now())
    on conflict (sub) do update
    set email         = excluded.email,
        last_login_at = now()
    returning id, sub, email, name, picture, created_at, updated_at, last_login_at
    """
    return await conn.fetchrow(UPSERT, sub, email, name, picture)
