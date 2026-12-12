from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from database import Base
from schemas import ReceiptSaveRequest
from receipt_save_service import save_receipt

import models


# Create temporary database

engine = create_engine("sqlite:///:memory:")


@event.listens_for(engine, "connect")
def enable_foreign_keys(connection, record):

    connection.execute("PRAGMA foreign_keys=ON")


Base.metadata.create_all(bind=engine)

TestingSession = sessionmaker(bind=engine)

db = TestingSession()


try:

    # Create temporary user

    user = models.User(
        full_name="Rollback Test User",
        email="rollback-test@example.com",
        hashed_password="test-only"
    )

    db.add(user)
    db.commit()

    user_id = user.id


    # Prepare valid receipt

    data = ReceiptSaveRequest(

        merchant_name="Rollback Test Store",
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


    # Simulate transaction insertion failure

    @event.listens_for(models.Transaction, "before_insert")
    def simulate_failure(mapper, connection, target):

        raise RuntimeError(
            "Simulated transaction saving failure."
        )


    print("\n========== ROLLBACK TEST ==========")

    try:

        save_receipt(
            db=db,
            data=data,
            user_id=user_id
        )

    except RuntimeError as error:

        assert str(error) == (
            "Simulated transaction saving failure."
        )

        print("Expected error:", error)

    else:

        raise AssertionError(
            "Saving should have failed."
        )

    finally:

        event.remove(
            models.Transaction,
            "before_insert",
            simulate_failure
        )


    # Verify rollback

    receipt_count = db.query(
        models.Receipt
    ).count()

    item_count = db.query(
        models.ReceiptItem
    ).count()

    transaction_count = db.query(
        models.Transaction
    ).count()

    user_count = db.query(
        models.User
    ).count()


    print("\nDatabase records after rollback:")

    print("Receipts:", receipt_count)

    print("Receipt Items:", item_count)

    print("Transactions:", transaction_count)

    print("Existing Users:", user_count)


    assert receipt_count == 0

    assert item_count == 0

    assert transaction_count == 0

    assert user_count == 1


    print("\nAtomic rollback test passed!")


finally:

    db.close()

    engine.dispose()

    print("Temporary test database closed.")