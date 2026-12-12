from sqlalchemy import inspect, text

from database import engine


def migrate_receipt_fingerprint():

    print("Starting receipt fingerprint migration...")

    with engine.begin() as connection:

        inspector = inspect(connection)

        columns = [
            column["name"]
            for column in inspector.get_columns("receipts")
        ]

        # Add fingerprint column

        if "receipt_fingerprint" not in columns:

            connection.execute(
                text("""
                    ALTER TABLE receipts
                    ADD COLUMN receipt_fingerprint VARCHAR(64)
                """)
            )

            print("Receipt fingerprint column added.")

        else:

            print("Fingerprint column already exists.")

        # Create database-level unique index

        connection.execute(
            text("""
                CREATE UNIQUE INDEX IF NOT EXISTS
                uq_user_receipt_fingerprint
                ON receipts(user_id, receipt_fingerprint)
            """)
        )

        print("Unique receipt index created.")

    # Verify migration

    inspector = inspect(engine)

    columns = [
        column["name"]
        for column in inspector.get_columns("receipts")
    ]

    indexes = inspector.get_indexes("receipts")

    assert "receipt_fingerprint" in columns

    assert any(
        index["unique"]
        and index["column_names"] == [
            "user_id",
            "receipt_fingerprint"
        ]
        for index in indexes
    )

    print("\nFingerprint migration completed successfully!")


if __name__ == "__main__":

    migrate_receipt_fingerprint()