import json
import os
import re
import secrets
import sqlite3
import time
from contextlib import closing

from flask import abort, request, session
from werkzeug.security import check_password_hash, generate_password_hash


def register(app):
    """Use SQLite locally or PostgreSQL when DATABASE_URL is supplied."""
    os.makedirs(app.instance_path, exist_ok=True)
    database_url = os.environ.get("DATABASE_URL", "").strip()
    path = os.environ.get("BRIEF_DB", os.path.join(app.instance_path, "brief.sqlite"))

    if database_url:
        import psycopg
        from psycopg.rows import dict_row

        def connect():
            return psycopg.connect(database_url, row_factory=dict_row, connect_timeout=10)

        id_type = "BIGSERIAL PRIMARY KEY"
        owner_type = "BIGINT"
    else:
        def connect():
            con = sqlite3.connect(path, timeout=8)
            con.row_factory = sqlite3.Row
            return con

        id_type = "INTEGER PRIMARY KEY"
        owner_type = "INTEGER"

    def execute(db, sql, args=()):
        return db.execute(sql.replace("?", "%s") if database_url else sql, args)

    with closing(connect()) as db, db:
        # Both implementations use the same logical schema. Existing SQLite
        # installations retain their database, accounts and brief history.
        execute(db, f"CREATE TABLE IF NOT EXISTS tokens(token TEXT PRIMARY KEY, owner {owner_type})")
        execute(db, "CREATE TABLE IF NOT EXISTS config(id INTEGER PRIMARY KEY, secret TEXT)")
        execute(db, f"CREATE TABLE IF NOT EXISTS users(id {id_type}, email TEXT UNIQUE, name TEXT, password TEXT, motion INTEGER DEFAULT 0)")
        execute(db, f"CREATE TABLE IF NOT EXISTS briefs(id {id_type}, owner {owner_type}, body TEXT)")
        execute(db, "CREATE INDEX IF NOT EXISTS briefs_owner_id ON briefs(owner, id)")
        execute(db, "CREATE INDEX IF NOT EXISTS tokens_owner ON tokens(owner)")
        execute(db, "INSERT INTO config VALUES(1, ?) ON CONFLICT(id) DO NOTHING", (secrets.token_hex(32),))
        app.secret_key = execute(db, "SELECT secret FROM config WHERE id=1").fetchone()["secret"]

    app.config.update(
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=os.getenv("HTTPS_ONLY") == "1",
    )

    def valid_token(db):
        return execute(db, "SELECT 1 FROM tokens WHERE owner=? AND token=?",
                       (session.get("uid"), session.get("token"))).fetchone() is not None

    def valid_session():
        with closing(connect()) as db:
            return valid_token(db)

    app.valid_session = valid_session

    @app.after_request
    def headers(response):
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Frame-Options"] = "SAMEORIGIN"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    @app.route("/api/<action>", methods=["GET", "POST"])
    def handle(action):
        if action not in {"me", "signup", "login", "logout", "save", "delete",
                          "rename", "settings", "password", "remove"}:
            abort(404)
        if request.method == "GET" and action != "me":
            abort(405)
        if request.method == "POST" and request.headers.get("X-Brief") != "1":
            abort(403)
        d = request.get_json(silent=True) if request.method == "POST" else {}
        if not isinstance(d, dict):
            abort(400)
        name = str(d.get("name", "")).strip()[:50]
        email = str(d.get("email", "")).strip().lower()
        pw = str(d.get("password", ""))

        with closing(connect()) as db, db:
            if action == "logout":
                execute(db, "DELETE FROM tokens WHERE token=?", (session.get("token"),))
                session.clear()
                return {"user": None}

            if action == "signup":
                if not name or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email) or len(email) > 254 or not 10 <= len(pw) <= 128:
                    return {"error": "Enter your name, a valid email and a password of 10–128 characters."}, 400
                cursor = execute(db,
                    "INSERT INTO users(email,name,password) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING",
                    (email, name, generate_password_hash(pw)))
                if cursor.rowcount == 0:
                    return {"error": "Email already registered. Sign in instead."}, 409

            if action in ("login", "signup"):
                row = execute(db, "SELECT * FROM users WHERE email=?", (email,)).fetchone()
                if not row or not check_password_hash(row["password"], pw):
                    return {"error": "Incorrect email or password."}, 401
                execute(db, "DELETE FROM tokens WHERE token=?", (session.get("token"),))
                session.clear()
                session["uid"] = row["id"]
                session["email"] = email
                session["token"] = secrets.token_hex(32)
                execute(db, "INSERT INTO tokens VALUES(?,?)", (session["token"], row["id"]))

            uid = session.get("uid")
            if not uid:
                if action == "me":
                    return {"user": None}
                abort(401)
            if action not in ("login", "signup") and not valid_token(db):
                session.clear()
                if action == "me":
                    return {"user": None}
                abort(401)

            if action in ("password", "remove"):
                row = execute(db, "SELECT password FROM users WHERE id=?", (uid,)).fetchone()
                if not row or not check_password_hash(row["password"], pw):
                    return {"error": "Incorrect current password."}, 400
                if action == "remove":
                    execute(db, "DELETE FROM tokens WHERE owner=?", (uid,))
                    execute(db, "DELETE FROM briefs WHERE owner=?", (uid,))
                    execute(db, "DELETE FROM users WHERE id=?", (uid,))
                    session.clear()
                    return {"user": None}
                new = str(d.get("new", ""))
                if not 10 <= len(new) <= 128:
                    return {"error": "Use 10–128 characters."}, 400
                execute(db, "DELETE FROM tokens WHERE owner=? AND token!=?", (uid, session["token"]))
                execute(db, "UPDATE users SET password=? WHERE id=?", (generate_password_hash(new), uid))

            if action in ("rename", "delete"):
                brief_id = d.get("id")
                if type(brief_id) is not int or brief_id <= 0:
                    abort(400)
                if action == "rename":
                    if not name:
                        abort(400)
                    row = execute(db, "SELECT body FROM briefs WHERE owner=? AND id=?", (uid, brief_id)).fetchone()
                    if row:
                        body = json.loads(row["body"])
                        body["title"] = name
                        execute(db, "UPDATE briefs SET body=? WHERE owner=? AND id=?", (json.dumps(body), uid, brief_id))
                else:
                    execute(db, "DELETE FROM briefs WHERE owner=? AND id=?", (uid, brief_id))

            if action == "settings":
                if not name:
                    return {"error": "Enter a display name."}, 400
                execute(db, "UPDATE users SET name=?,motion=? WHERE id=?", (name, int(bool(d.get("motion"))), uid))

            if action == "save":
                data = d.get("doc")
                if not isinstance(data, dict) or not isinstance(data.get("source"), str) or not isinstance(data.get("rows"), list):
                    abort(400)
                data = dict(data)
                data.pop("savedAt", None)
                # Prevent competing saves for the same account on PostgreSQL.
                if database_url:
                    execute(db, "SELECT id FROM users WHERE id=? FOR UPDATE", (uid,))
                last = execute(db, "SELECT body FROM briefs WHERE owner=? ORDER BY id DESC LIMIT 1", (uid,)).fetchone()
                prev = json.loads(last["body"]) if last else {}
                prev.pop("savedAt", None)
                if prev != data:
                    data["savedAt"] = int(time.time() * 1000)
                    execute(db, "INSERT INTO briefs(owner,body) VALUES(?,?)", (uid, json.dumps(data)))

            user = dict(execute(db, "SELECT name,email,motion FROM users WHERE id=?", (uid,)).fetchone())
            files = execute(db, "SELECT id,body FROM briefs WHERE owner=? ORDER BY id DESC", (uid,))
            return {"user": user, "files": [{"id": r["id"], "doc": json.loads(r["body"])} for r in files]}
