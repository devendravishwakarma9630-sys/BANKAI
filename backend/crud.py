from decimal import Decimal
from sqlalchemy.orm import Session
import models
import schemas


# Convert database amount from paise to rupees
def format_transaction(transaction):

    return {
        "id": transaction.id,
        "receipt_id": transaction.receipt_id,
        "title": transaction.title,
        "amount": Decimal(transaction.amount) / Decimal(100),
        "type": transaction.type,
        "category": transaction.category,
        "date": transaction.date,
        "description": transaction.description,
        "created_at": transaction.created_at
    }


# Get all transactions of logged-in user
def get_transactions(db: Session, user_id: int):

    transactions = db.query(models.Transaction).filter(
        models.Transaction.user_id == user_id
    ).order_by(
        models.Transaction.date.desc(),
        models.Transaction.id.desc()
    ).all()

    return [
        format_transaction(transaction)
        for transaction in transactions
    ]


# Get single transaction of logged-in user
def get_transaction(
    db: Session,
    transaction_id: int,
    user_id: int
):

    return db.query(models.Transaction).filter(
        models.Transaction.id == transaction_id,
        models.Transaction.user_id == user_id
    ).first()


# Create transaction
def create_transaction(
    db: Session,
    transaction: schemas.TransactionCreate,
    user_id: int
):

    data = transaction.model_dump()

    data["amount"] = int(transaction.amount * 100)

    # Prevent manual transactions from being linked to receipts
    data.pop("receipt_id", None)
    data.pop("id", None)

    data["user_id"] = user_id

    db_transaction = models.Transaction(**data)

    db.add(db_transaction)
    db.commit()
    db.refresh(db_transaction)

    return format_transaction(db_transaction)


# Update transaction
def update_transaction(
    db: Session,
    transaction_id: int,
    transaction: schemas.TransactionUpdate,
    user_id: int
):

    db_transaction = get_transaction(
        db,
        transaction_id,
        user_id
    )

    if db_transaction is None:
        return None

    # Prevent editing of receipt-linked transactions
    if db_transaction.receipt_id is not None:
        raise ValueError(
            "Receipt-linked transactions cannot be edited individually."
        )

    data = transaction.model_dump()

    data["amount"] = int(transaction.amount * 100)

    # Prevent changes to ownership and receipt linkage
    data.pop("user_id", None)
    data.pop("id", None)
    data.pop("receipt_id", None)

    for key, value in data.items():
        setattr(db_transaction, key, value)

    db.commit()
    db.refresh(db_transaction)

    return format_transaction(db_transaction)


# Delete transaction
def delete_transaction(
    db: Session,
    transaction_id: int,
    user_id: int
):

    db_transaction = get_transaction(
        db,
        transaction_id,
        user_id
    )

    if db_transaction is None:
        return False

    # Prevent deletion of receipt-linked transactions
    if db_transaction.receipt_id is not None:
        raise ValueError(
            "Receipt-linked transactions cannot be deleted individually."
        )

    db.delete(db_transaction)
    db.commit()

    return True


# Calculate financial summary of logged-in user
def get_summary(db: Session, user_id: int):

    transactions = db.query(models.Transaction).filter(
        models.Transaction.user_id == user_id
    ).all()

    total_income = sum(
        t.amount for t in transactions
        if t.type == "income"
    )

    total_expenses = sum(
        t.amount for t in transactions
        if t.type == "expense"
    )

    balance = total_income - total_expenses

    return {
        "total_income": str(Decimal(total_income) / 100),
        "total_expenses": str(Decimal(total_expenses) / 100),
        "balance": str(Decimal(balance) / 100),
        "transaction_count": len(transactions)
    }