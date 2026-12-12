from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from database import Base
from schemas import ReceiptSaveRequest
from receipt_save_service import save_receipt

import models

# Create temporary test database

engine = create_engine("sqlite:///:memory:")

@event.listens_for(engine, "connect")
def enable_foreign_keys(connection, record):

    connection.execute("PRAGMA foreign_keys=ON")

Base.metadata.create_all(bind=engine)

TestingSession = sessionmaker(bind=engine)

db = TestingSession()

try:

    # Create two test users

    user1 = models.User(
        full_name="Test User One",
        email="user1@example.com",
        hashed_password="test-only"
    )

    user2 = models.User(
        full_name="Test User Two",
        email="user2@example.com",
        hashed_password="test-only"
    )

    db.add_all([user1, user2])
    db.commit()

    user1_id = user1.id
    user2_id = user2.id

    # Prepare sample receipt

    data = ReceiptSaveRequest(

        merchant_name="DMart",
        receipt_date="2026-12-09",
        receipt_total="500.00",

        tax="0.00",
        discount="0.00",
        round_off="0.00",

        tax_included=True,
        discount_included=True,

        user_confirmed=True,

        items=[
            {
                "name": "Rice",
                "category": "Groceries",
                "quantity": "1",
                "unit_price": "300.00",
                "amount": "300.00"
            },
            {
                "name": "LED Bulb",
                "category": "Electrical",
                "quantity": "1",
                "unit_price": "200.00",
                "amount": "200.00"
            }
        ]
    )

    print("\n========== DUPLICATE TEST ==========")

    # TEST 1: First receipt saving

    result = save_receipt(
        db=db,
        data=data,
        user_id=user1_id
    )

    assert result["status"] == "success"

    print("\nTest 1: First receipt saved successfully.")

    # TEST 2: Duplicate receipt

    try:

        save_receipt(
            db=db,
            data=data,
            user_id=user1_id
        )

    except ValueError as error:

        assert str(error) == (
            "This receipt has already been saved."
        )

        print("Test 2: Duplicate receipt blocked.")

    else:

        raise AssertionError(
            "Duplicate receipt was not blocked."
        )

    # TEST 3: Changed product order

    reordered_data = data.model_copy(
        update={
            "items": list(reversed(data.items))
        }
    )

    try:

        save_receipt(
            db=db,
            data=reordered_data,
            user_id=user1_id
        )

    except ValueError as error:

        assert str(error) == (
            "This receipt has already been saved."
        )

        print("Test 3: Reordered receipt blocked.")

    else:

        raise AssertionError(
            "Reordered duplicate was not blocked."
        )

    # TEST 4: Same receipt, different user

    result2 = save_receipt(
        db=db,
        data=data,
        user_id=user2_id
    )

    assert result2["status"] == "success"

    print("Test 4: Different user receipt allowed.")

    # Verify final database records

    receipt_count = db.query(
        models.Receipt
    ).count()

    item_count = db.query(
        models.ReceiptItem
    ).count()

    transaction_count = db.query(
        models.Transaction
    ).count()

    assert receipt_count == 2
    assert item_count == 4
    assert transaction_count == 4

    print("\nFinal database records:")

    print("Receipts:", receipt_count)
    print("Receipt Items:", item_count)
    print("Transactions:", transaction_count)

    # Verify each user's total expense

    for user_id in [user1_id, user2_id]:

        transactions = db.query(
            models.Transaction
        ).filter(
            models.Transaction.user_id == user_id
        ).all()

        total = sum(
            item.amount
            for item in transactions
        )

        assert total == 50000

        print(
            f"User {user_id} expense: Rs. {total / 100:.2f}"
        )

    print("\nAll duplicate receipt tests passed!")

finally:

    db.close()
    engine.dispose()

    print("Temporary test database closed.")