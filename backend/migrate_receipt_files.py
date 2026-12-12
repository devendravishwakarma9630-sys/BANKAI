from sqlalchemy import inspect, text
from database import engine


def migrate_receipt_files():

    columns_to_add = {
        "file_name": "VARCHAR(255)",
        "file_content_type": "VARCHAR(100)",
        "file_sha256": "VARCHAR(64)",
        "file_data": "BLOB"
    }

    with engine.begin() as connection:

        inspector = inspect(connection)

        existing_columns = {
            column["name"]
            for column in inspector.get_columns("receipts")
        }

        for column_name, column_type in columns_to_add.items():

            if column_name not in existing_columns:

                connection.execute(
                    text(
                        f"ALTER TABLE receipts "
                        f"ADD COLUMN {column_name} {column_type}"
                    )
                )

                print(f"Added column: {column_name}")

            else:

                print(f"Column already exists: {column_name}")

        # Prevent duplicate files for the same user

        connection.execute(
            text(
                """
                CREATE UNIQUE INDEX IF NOT EXISTS
                uq_user_receipt_file_hash
                ON receipts (user_id, file_sha256)
                """
            )
        )

        print("File hash unique index created.")

    # Verify migration

    inspector = inspect(engine)

    final_columns = {
        column["name"]
        for column in inspector.get_columns("receipts")
    }

    for column_name in columns_to_add:

        assert column_name in final_columns

    indexes = inspector.get_indexes("receipts")

    assert any(
        index["name"] == "uq_user_receipt_file_hash"
        and index["unique"]
        and index["column_names"] == ["user_id", "file_sha256"]
        for index in indexes
    )

    print("\nReceipt file storage migration successful!")


if __name__ == "__main__":

    migrate_receipt_files()
    