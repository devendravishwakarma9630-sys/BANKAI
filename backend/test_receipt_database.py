from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from database import Base
from schemas import ReceiptSaveRequest
from receipt_save_service import save_receipt

import models


# Create temporary testing database

engine = create_engine("sqlite:///:memory:")


@event.listens_for(engine, "connect")
def enable_foreign_keys(connection, record):

    connection.execute("PRAGMA foreign_keys=ON")


Base.metadata.create_all(bind=engine)

TestingSession = sessionmaker(bind=engine)

db = TestingSession()


try:

    # Create temporary test user

    user = models.User(

        full_name="Receipt Test User",

        email="receipt-test@example.com",

        hashed_password="test-only"

    )

    db.add(user)
    db.commit()

    user_id = user.id


    # Prepare test receipt

    data = ReceiptSaveRequest(

        merchant_name="Metro Mart",

        receipt_date="2026-12-09",

        receipt_total="1058.00",

        tax="89.18",

        discount="0.00",

        round_off="0.00",

        tax_included=True,

        discount_included=True,

        user_confirmed=True,

        items=[

            {
                "name": "LED Bulb",
                "category": "Electrical",
                "quantity": "2",
                "unit_price": "95.00",
                "amount": "190.00"
            },

            {
                "name": "USB-C Cable",
                "category": "Electronics",
                "quantity": "1",
                "unit_price": "249.00",
                "amount": "249.00"
            },

            {
                "name": "Cotton T-Shirt",
                "category": "Clothing",
                "quantity": "1",
                "unit_price": "499.00",
                "amount": "499.00"
            },

            {
                "name": "Cleaning Cloth",
                "category": "Home Essentials",
                "quantity": "2",
                "unit_price": "60.00",
                "amount": "120.00"
            }

        ]

    )


    # Execute atomic saving

    result = save_receipt(
        db=db,
        data=data,
        user_id=user_id
    )


    # Verify database records

    receipt_count = db.query(
        models.Receipt
    ).count()

    item_count = db.query(
        models.ReceiptItem
    ).count()

    transactions = db.query(
        models.Transaction
    ).all()

    total_expense = sum(
        item.amount
        for item in transactions
    )


    print("\n========== DATABASE TEST ==========")

    print("Save Status:", result["status"])

    print("Receipts:", receipt_count)

    print("Receipt Items:", item_count)

    print("Transactions:", len(transactions))


    print("\nCategory-wise Expenses:")

    for transaction in transactions:

        print(
            transaction.category,
            "- Rs.",
            f"{transaction.amount / 100:.2f}"
        )


    print(
        "\nTotal Expense: Rs.",
        f"{total_expense / 100:.2f}"
    )


    # Verify expected records

    assert result["status"] == "success"

    assert receipt_count == 1

    assert item_count == 4

    assert len(transactions) == 4

    assert total_expense == 105800

    assert all(
        item.user_id == user_id
        for item in transactions
    )

    assert all(
        item.receipt_id == result["receipt_id"]
        for item in transactions
    )


    print("\nDatabase saving test passed!")


finally:

    db.close()

    engine.dispose()

    print("Temporary test database closed.")
    