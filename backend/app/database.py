import sqlite3
from contextlib import closing, contextmanager
from collections.abc import Iterator

from . import config


@contextmanager
def connection() -> Iterator[sqlite3.Connection]:
    """Commit on success and always close the connection."""
    with closing(sqlite3.connect(config.DATABASE)) as db, db:
        db.row_factory = sqlite3.Row
        yield db


def initialize() -> None:
    with connection() as db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL UNIQUE,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'student',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        """)
