import sqlite3
from pathlib import Path

from database import Base, engine
import models

DB_PATH = Path(__file__).with_name("banking.db")

# Check existing database
if not DB_PATH.exists():
    raise FileNotFoundError("banking.db not found")

# Create users table
Base.metadata.create_all(bind=engine)

# Connect to existing database
connection = sqlite3.connect(DB_PATH)

try:
    connection.execute("PRAGMA foreign_keys = ON")

    cursor = connection.cursor()

    # Check existing transaction columns
    cursor.execute("PRAGMA table_info(transactions)")

    columns = [column[1] for column in cursor.fetchall()]

    # Add user_id if it does not exist
    if "user_id" not in columns:

        cursor.execute("""
            ALTER TABLE transactions
            ADD COLUMN user_id INTEGER
            REFERENCES users(id)
        """)

        print("user_id column added successfully.")

    else:
        print("user_id column already exists.")

    cursor.execute("""
        CREATE INDEX IF NOT EXISTS
        ix_transactions_user_id
        ON transactions(user_id)
    """)

    connection.commit()

    print("Database migration completed successfully.")

except Exception:
    connection.rollback()
    raise

finally:
    connection.close()