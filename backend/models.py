from sqlalchemy import ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy import Column, Integer, String, Date, DateTime, Boolean
from sqlalchemy.sql import func
from database import Base
from sqlalchemy import UniqueConstraint
from sqlalchemy import LargeBinary
class Transaction(Base):

    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)

    receipt_id = Column(
        Integer,
        ForeignKey("receipts.id"),
        nullable=True,
        index=True
    )

    receipt = relationship("Receipt")

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=True,
        index=True
    )

    user = relationship(
        "User",
        back_populates="transactions"
    )

    title = Column(String(100), nullable=False)

    amount = Column(Integer, nullable=False)

    type = Column(String(10), nullable=False)

    category = Column(String(50), nullable=False)

    date = Column(Date, nullable=False)

    description = Column(String(500), nullable=True)

    created_at = Column(DateTime, server_default=func.now())
    # User database model
class User(Base):

    __tablename__ = "users"
    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    full_name = Column(
        String(100),
        nullable=False
    )

    email = Column(
        String(255),
        unique=True,
        index=True,
        nullable=False
    )

    hashed_password = Column(
        String(255),
        nullable=False
    )

    created_at = Column(
        DateTime,
        server_default=func.now()
    )
    transactions = relationship(
        "Transaction",
        back_populates="user"
    )
# ==========================================
# RECEIPT DATABASE MODEL
# ==========================================
class Receipt(Base):

    __tablename__ = "receipts"

    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "receipt_fingerprint",
            name="uq_user_receipt_fingerprint"
        ),
        UniqueConstraint(
            "user_id",
            "file_sha256",
            name="uq_user_receipt_file_hash"
        ),
    )


    file_name = Column(String(255), nullable=True)

    file_content_type = Column(String(100), nullable=True)

    file_sha256 = Column(String(64), nullable=True)

    file_data = Column(LargeBinary, nullable=True)
    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    merchant_name = Column(
        String(150),
        nullable=False
    )

    receipt_fingerprint = Column(
        String(64),
        nullable=True
    )

    receipt_date = Column(
        Date,
        nullable=False
    )

    total_amount = Column(
        Integer,
        nullable=False
    )

    items_total = Column(
        Integer,
        nullable=False
    )

    tax_amount = Column(
        Integer,
        nullable=False,
        default=0
    )

    discount_amount = Column(
        Integer,
        nullable=False,
        default=0
    )

    round_off = Column(
        Integer,
        nullable=False,
        default=0
    )

    tax_included = Column(
        Boolean,
        nullable=False
    )

    discount_included = Column(
        Boolean,
        nullable=False
    )

    created_at = Column(
        DateTime,
        server_default=func.now(),
        nullable=False
    )
# ==========================================
# RECEIPT ITEM DATABASE MODEL
# ==========================================

class ReceiptItem(Base):

    __tablename__ = "receipt_items"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    receipt_id = Column(
        Integer,
        ForeignKey("receipts.id"),
        nullable=False,
        index=True
    )

    product_name = Column(
        String(150),
        nullable=False
    )

    category = Column(
        String(50),
        nullable=False
    )

    quantity = Column(
        String(30),
        nullable=True
    )

    unit_price = Column(
        Integer,
        nullable=True
    )

    original_amount = Column(
        Integer,
        nullable=False
    )

    allocated_amount = Column(
        Integer,
        nullable=False
    )

    adjustment_amount = Column(
        Integer,
        nullable=False,
        default=0
    )

    receipt = relationship("Receipt")

    created_at = Column(
        DateTime,
        server_default=func.now(),
        nullable=False
    )
# ==========================================
# MONTHLY BUDGET DATABASE MODEL
# ==========================================

class Budget(Base):

    __tablename__ = "budgets"

    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "month",
            "year",
            name="uq_user_monthly_budget"
        ),
    )

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    month = Column(
        Integer,
        nullable=False
    )

    year = Column(
        Integer,
        nullable=False
    )

    amount = Column(
        Integer,
        nullable=False
    )

    created_at = Column(
        DateTime,
        server_default=func.now(),
        nullable=False
    )

    user = relationship("User")