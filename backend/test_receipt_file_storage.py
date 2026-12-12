import hashlib

import fitz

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

    # Create test users

    user1 = models.User(
        full_name="File Test User",
        email="filetest@example.com",
        hashed_password="test-only"
    )

    user2 = models.User(
        full_name="Second Test User",
        email="filetest2@example.com",
        hashed_password="test-only"
    )

    db.add_all([user1, user2])

    db.commit()

    user1_id = user1.id
    user2_id = user2.id

    # Create temporary PDF receipt

    with fitz.open() as document:

        page = document.new_page()

        page.insert_text(
            (50, 50),
            "BankAI Receipt - Total Rs. 500"
        )

        pdf_data = document.tobytes()

    # Prepare receipt details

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

    print("\n========== FILE STORAGE TEST ==========")

    # TEST 1: Save receipt with original file

    result = save_receipt(
        db=db,
        data=data,
        user_id=user1_id,
        file_name="receipt.pdf",
        content_type="application/pdf",
        file_data=pdf_data
    )

    assert result["status"] == "success"

    print("Test 1: Receipt with original file saved.")

    # TEST 2: Verify stored file

    receipt = db.query(models.Receipt).filter(
        models.Receipt.id == result["receipt_id"]
    ).one()

    assert receipt.file_name == "receipt.pdf"

    assert receipt.file_content_type == "application/pdf"

    assert receipt.file_data == pdf_data

    print("Test 2: Original file content verified.")

    # TEST 3: Verify stored SHA-256 hash

    expected_hash = hashlib.sha256(pdf_data).hexdigest()

    assert receipt.file_sha256 == expected_hash

    print("Test 3: Stored file hash verified.")

    # TEST 4: Duplicate file with changed receipt details

    changed_data = data.model_copy(
        update={
            "merchant_name": "Different Merchant"
        }
    )

    try:

        save_receipt(
            db=db,
            data=changed_data,
            user_id=user1_id,
            file_name="renamed_receipt.pdf",
            content_type="application/pdf",
            file_data=pdf_data
        )

    except ValueError as error:

        assert str(error) == (
            "This receipt file has already been saved."
        )

        print("Test 4: Duplicate original file blocked.")

    else:

        raise AssertionError(
            "Duplicate original file was accepted."
        )

    # TEST 5: Same file by another user

    second_result = save_receipt(
        db=db,
        data=data,
        user_id=user2_id,
        file_name="receipt.pdf",
        content_type="application/pdf",
        file_data=pdf_data
    )

    assert second_result["status"] == "success"

    print("Test 5: Different user file allowed.")

    # TEST 6: Verify database records

    assert db.query(models.Receipt).count() == 2

    assert db.query(models.ReceiptItem).count() == 4

    assert db.query(models.Transaction).count() == 4

    print("Test 6: Database record counts verified.")

    # TEST 7: Verify total expenses

    for user_id in [user1_id, user2_id]:

        transactions = db.query(
            models.Transaction
        ).filter(
            models.Transaction.user_id == user_id
        ).all()

        assert sum(
            item.amount for item in transactions
        ) == 50000

    print("Test 7: No duplicate expenses created.")

    print("\nAll 7 file storage tests passed!")

finally:

    db.close()

    engine.dispose()

    print("Temporary database closed.")