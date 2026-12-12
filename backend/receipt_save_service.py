from decimal import Decimal
from sqlalchemy.exc import IntegrityError
from schemas import ReceiptSaveRequest
from receipt_file_service import validate_receipt_file
from category_service import CATEGORY_KEYWORDS

from receipt_reconciliation import reconcile_receipt
from receipt_allocation import allocate_receipt_amounts
from sqlalchemy.orm import Session

import models
import hashlib
import json
import unicodedata
# ==========================================
# ALLOWED RECEIPT CATEGORIES
# ==========================================

ALLOWED_CATEGORIES = set(CATEGORY_KEYWORDS.keys())


# ==========================================
# CONVERT RUPEES TO PAISE
# ==========================================

def to_paise(amount):

    return int(Decimal(str(amount)) * 100)


# ==========================================
# VALIDATE RECEIPT BEFORE SAVING
# ==========================================

def validate_receipt_for_save(data: ReceiptSaveRequest):

    # Verify user confirmation

    if not data.user_confirmed:

        raise ValueError(
            "Please confirm the receipt details before saving."
        )

    # Validate merchant name

    if not data.merchant_name.strip():

        raise ValueError(
            "Merchant name is required."
        )

    # Validate individual products

    items = []

    for index, item in enumerate(data.items, start=1):

        name = item.name.strip()

        category = item.category.strip()

        if not name:

            raise ValueError(
                f"Product {index}: Product name is required."
            )

        if category not in ALLOWED_CATEGORIES:

            raise ValueError(
                f"Product {index}: Please select a valid category."
            )

        items.append({

            "name": name,

            "category": category,

            "quantity": (
                str(item.quantity)
                if item.quantity is not None
                else None
            ),

            "unit_price": (
                str(item.unit_price)
                if item.unit_price is not None
                else None
            ),

            "amount": str(item.amount)

        })

    # Calculate final receipt amount independently

    reconciliation = reconcile_receipt(

        items=items,

        receipt_total=data.receipt_total,

        tax=data.tax,

        discount=data.discount,

        round_off=data.round_off,

        tax_included=data.tax_included,

        discount_included=data.discount_included

    )

    # Reject incorrect totals

    if not reconciliation.get("totals_match"):

        raise ValueError(
            "Receipt amount mismatch. "
            "Please verify products, tax and discounts."
        )

    # Return validated receipt information

    return {

        "merchant_name": data.merchant_name.strip(),

        "receipt_date": data.receipt_date,

        "items": items,

        "reconciliation": reconciliation

    }
# ==========================================
# PREPARE CATEGORY-WISE TRANSACTIONS
# ==========================================

def prepare_category_transactions(data: ReceiptSaveRequest):

    # Validate receipt information

    validated = validate_receipt_for_save(data)

    # Allocate GST, discount and round-off

    allocation = allocate_receipt_amounts(

        items=validated["items"],

        reconciliation=validated["reconciliation"]

    )

    allocated_items = allocation.get("items", [])

    if not allocated_items:

        raise ValueError(
            "Unable to allocate receipt amounts."
        )

    if len(allocated_items) != len(validated["items"]):

        raise ValueError(
            "Receipt item allocation is incomplete."
        )

    # Group product amounts by category

    category_totals = {}

    for item in allocated_items:

        category = item["category"]

        amount = to_paise(item["allocated_amount"])

        if amount < 0:

            raise ValueError(
                "Invalid allocated product amount."
            )

        category_totals[category] = (
            category_totals.get(category, 0) + amount
        )

    # Verify final allocated amount

    allocated_total = sum(category_totals.values())

    expected_total = to_paise(data.receipt_total)

    if allocated_total != expected_total:

        raise ValueError(
            "Category allocation does not match receipt total."
        )

    # Prepare individual category transactions

    transactions = []

    for category, amount in category_totals.items():

        if amount == 0:
            continue

        transactions.append({

            "title": (
                f"{validated['merchant_name']} - {category}"
            )[:100],

            "category": category,

            "amount": amount,

            "type": "expense",

            "date": validated["receipt_date"],

            "description": (
                f"Receipt expense for {category}"
            )

        })

    return {

        "merchant_name": validated["merchant_name"],

        "receipt_date": validated["receipt_date"],

        "reconciliation": validated["reconciliation"],

        "allocated_items": allocated_items,

        "transactions": transactions,

        "total_amount": allocated_total

    }
# ==========================================
# SAVE COMPLETE RECEIPT ATOMICALLY
# ==========================================

def save_receipt(
    db: Session,
    data: ReceiptSaveRequest,
    user_id: int,
    file_name=None,
    content_type=None,
    file_data=None
):

    # Validate and prepare category transactions

    prepared = prepare_category_transactions(data)
        # Generate receipt fingerprint

    fingerprint = generate_receipt_fingerprint(data)
        # Prepare original receipt file

    validated_file = {
        "file_name": None,
        "file_content_type": None,
        "file_sha256": None,
        "file_data": None
    }

    if file_data is not None:

        validated_file = validate_receipt_file(
            file_name=file_name,
            content_type=content_type,
            file_data=file_data
        )

        # Check duplicate original file

        existing_file = db.query(
            models.Receipt.id
        ).filter(
            models.Receipt.user_id == user_id,
            models.Receipt.file_sha256 ==
            validated_file["file_sha256"]
        ).first()

        if existing_file is not None:

            raise ValueError(
                "This receipt file has already been saved."
            )

    # Check whether receipt already exists

    existing_receipt = db.query(
        models.Receipt
    ).filter(
        models.Receipt.user_id == user_id,
        models.Receipt.receipt_fingerprint == fingerprint
    ).first()

    if existing_receipt is not None:

        raise ValueError(
            "This receipt has already been saved."
        )
    try:

        # Create parent receipt

        receipt = models.Receipt(

            user_id=user_id,

            receipt_fingerprint=fingerprint,
            file_name=validated_file["file_name"],

            file_content_type=validated_file["file_content_type"],

            file_sha256=validated_file["file_sha256"],

            file_data=validated_file["file_data"],

            merchant_name=prepared["merchant_name"],

            receipt_date=prepared["receipt_date"],

            total_amount=prepared["total_amount"],

            items_total=sum(
                to_paise(item.amount)
                for item in data.items
            ),

            tax_amount=to_paise(data.tax),

            discount_amount=to_paise(data.discount),

            round_off=to_paise(data.round_off),

            tax_included=data.tax_included,

            discount_included=data.discount_included

        )

        db.add(receipt)

        # Generate receipt ID without committing

        db.flush()

        receipt_id = receipt.id


        # Save individual receipt products

        for item in prepared["allocated_items"]:

            receipt_item = models.ReceiptItem(

                receipt_id=receipt_id,

                product_name=item["name"],

                category=item["category"],

                quantity=(
                    str(item["quantity"])
                    if item.get("quantity") is not None
                    else None
                ),

                unit_price=(
                    to_paise(item["unit_price"])
                    if item.get("unit_price") is not None
                    else None
                ),

                original_amount=to_paise(
                    item["original_amount"]
                ),

                allocated_amount=to_paise(
                    item["allocated_amount"]
                ),

                adjustment_amount=to_paise(
                    item["adjustment_amount"]
                )

            )

            db.add(receipt_item)


        # Save category-wise transactions

        for item in prepared["transactions"]:

            transaction = models.Transaction(

                user_id=user_id,

                receipt_id=receipt_id,

                title=item["title"],

                amount=item["amount"],

                type=item["type"],

                category=item["category"],

                date=item["date"],

                description=item["description"]

            )

            db.add(transaction)


        # Commit all records together

        db.commit()

        return {

            "status": "success",

            "message": "Receipt saved successfully.",

            "receipt_id": receipt_id,

            "total_products": len(
                prepared["allocated_items"]
            ),

            "total_transactions": len(
                prepared["transactions"]
            ),

            "total_amount": (
                Decimal(prepared["total_amount"]) / 100
            ).quantize(Decimal("0.01")).to_eng_string()

        }
    except IntegrityError as error:

        db.rollback()

        if validated_file["file_sha256"] is not None:

            existing_file = db.query(
                models.Receipt.id
            ).filter(
                models.Receipt.user_id == user_id,
                models.Receipt.file_sha256 ==
                validated_file["file_sha256"]
            ).first()

            if existing_file is not None:

                raise ValueError(
                    "This receipt file has already been saved."
                ) from error

        existing_receipt = db.query(
            models.Receipt.id
        ).filter(
            models.Receipt.user_id == user_id,
            models.Receipt.receipt_fingerprint == fingerprint
        ).first()

        if existing_receipt is not None:

            raise ValueError(
                "This receipt has already been saved."
            ) from error

        raise
    except Exception:
        db.rollback()
        raise
# ==========================================
# NORMALIZE RECEIPT TEXT
# ==========================================

def normalize_receipt_text(value):

    text = unicodedata.normalize(
        "NFKC",
        str(value or "")
    )

    return " ".join(text.casefold().split())


# ==========================================
# GENERATE RECEIPT FINGERPRINT
# ==========================================

def generate_receipt_fingerprint(data: ReceiptSaveRequest):

    normalized_items = []

    for item in data.items:

        normalized_items.append({

            "name": normalize_receipt_text(item.name),

            "amount": to_paise(item.amount)

        })

    # Product order should not affect fingerprint

    normalized_items.sort(
        key=lambda item: (
            item["name"],
            item["amount"]
        )
    )

    fingerprint_data = {

        "merchant": normalize_receipt_text(
            data.merchant_name
        ),

        "receipt_date": data.receipt_date.isoformat(),

        "receipt_total": to_paise(
            data.receipt_total
        ),

        "items": normalized_items

    }

    # Convert receipt information into consistent JSON

    fingerprint_json = json.dumps(
        fingerprint_data,
        sort_keys=True,
        ensure_ascii=False,
        separators=(",", ":")
    )

    # Generate SHA-256 fingerprint

    return hashlib.sha256(
        fingerprint_json.encode("utf-8")
    ).hexdigest()