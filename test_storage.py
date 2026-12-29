"""Storage regression test. Defaults to a disposable SQLite database.
Set BRIEF_TEST_DATABASE_URL only to a dedicated test PostgreSQL database.
Never run against the deployed database.
"""
import os
import secrets
import tempfile
from pathlib import Path

from flask import Flask
from accounts import register


def exercise(path):
    first = Flask(__name__, instance_path=str(path / "instance"))
    register(first)
    headers = {"X-Brief": "1"}
    password = "example-test-" + secrets.token_hex(8)
    name = "Storage test"
    a = {"name": name, "email": f"{secrets.token_hex(12)}@example.org", "password": password}
    b = {**a, "email": f"{secrets.token_hex(12)}@example.org"}
    c = first.test_client()
    assert c.post("/api/signup", headers=headers, json=a).status_code == 200
    assert c.post("/api/save", headers=headers, json={"doc":{"source":"Build a website","rows":[]}}).status_code == 200
    saved = c.get("/api/me").json["files"][0]
    version = saved["id"]

    # New Flask instance using the same database simulates an app restart.
    second = Flask(__name__, instance_path=str(path / "instance"))
    register(second)
    assert second.secret_key == first.secret_key
    c2 = second.test_client()
    assert c2.post("/api/login", headers=headers, json=a).json["files"][0]["id"] == version
    renamed = c2.post("/api/rename", headers=headers, json={"id": version, "name": "Renamed"}).json
    assert renamed["files"][0]["doc"]["title"] == "Renamed"

    other = second.test_client()
    assert other.post("/api/signup", headers=headers, json=b).json["files"] == []
    assert other.post("/api/delete", headers=headers, json={"id": version}).status_code == 200
    assert c2.get("/api/me").json["files"][0]["id"] == version
    assert other.post("/api/remove", headers=headers, json=b).status_code == 200
    assert c2.post("/api/remove", headers=headers, json=a).status_code == 200
    assert c2.get("/api/me").json["user"] is None
    print("Storage restart, account isolation, rename and deletion passed.")


if __name__ == "__main__":
    os.environ.pop("DATABASE_URL", None)
    os.environ["HTTPS_ONLY"] = "0"
    with tempfile.TemporaryDirectory() as directory:
        root = Path(directory)
        os.environ["BRIEF_DB"] = str(root / "test.sqlite")
        exercise(root)
        pg_test = os.environ.get("BRIEF_TEST_DATABASE_URL", "")
        if pg_test:
            os.environ["DATABASE_URL"] = pg_test
            exercise(root)
