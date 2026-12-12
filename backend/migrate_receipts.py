from sqlalchemy import inspect, text

from database import engine, Base

import models


def migrate_receipts():

    print("Starting receipt database migration...")

    # Create missing tables
    Base.metadata.create_all(bind=engine)

    # Update existing transactions table
    with engine.begin() as connection:

        inspector = inspect(connection)

        columns = [
            column["name"]
            for column in inspector.get_columns(
                "transactions"
            )
        ]

        if "receipt_id" not in columns:

            connection.execute(
                text("""
                    ALTER TABLE transactions
                    ADD COLUMN receipt_id INTEGER
                    REFERENCES receipts(id)
                """)
            )

            print("receipt_id column added.")

        else:

            print("receipt_id column already exists.")

        # Create index for receipt transactions
        connection.execute(
            text("""
                CREATE INDEX IF NOT EXISTS
                ix_transactions_receipt_id
                ON transactions(receipt_id)
            """)
        )

    # Verify database structure
    inspector = inspect(engine)

    tables = inspector.get_table_names()

    print("\nAvailable database tables:")

    for table in tables:
        print("-", table)

    columns = [
        column["name"]
        for column in inspector.get_columns(
            "transactions"
        )
    ]

    if (
        "receipts" in tables
        and "receipt_items" in tables
        and "receipt_id" in columns
    ):

        print("\nMigration completed successfully!")

    else:

        raise RuntimeError(
            "Receipt migration verification failed."
        )


if __name__ == "__main__":
    migrate_receipts()