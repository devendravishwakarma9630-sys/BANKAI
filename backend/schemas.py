from pydantic import EmailStr
from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, Field, ConfigDict


# Common transaction fields
class TransactionBase(BaseModel):

    title: str = Field(min_length=1, max_length=100)

    amount: Decimal = Field(
        gt=0,
        max_digits=12,
        decimal_places=2
    )

    type: Literal["income", "expense"]

    category: str = Field(min_length=1, max_length=50)

    date: date

    description: str | None = Field(
        default=None,
        max_length=500
    )


# Create transaction schema
class TransactionCreate(TransactionBase):
    pass


# Update transaction schema
class TransactionUpdate(TransactionBase):
    pass


# Transaction response schema
class TransactionResponse(TransactionBase):

    id: int

    receipt_id: int | None = None

    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
    # Chat request schema
class ChatRequest(BaseModel):
    message: str = Field(
        min_length=1,
        max_length=1000
    )# Registration Schema
class UserRegister(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


# Login Schema
class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


# User Response Schema
class UserResponse(BaseModel):
    id: int
    full_name: str
    email: EmailStr

    class Config:
        from_attributes = True


# Authentication Token Schema
class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


# Chat response schema
class ChatResponse(BaseModel):
    answer: str
# ==========================================
# RECEIPT AI ASSISTANCE REQUEST
# ==========================================
class ReceiptAIRequest(BaseModel):

    product_text: str = Field(
        min_length=1,
        max_length=12000
    )

    expected_items_total: Decimal = Field(
        gt=0,
        max_digits=12,
        decimal_places=2
    )

    allow_ai: bool = False

# ==========================================
# RECEIPT ITEM SAVING SCHEMA
# ==========================================

class ReceiptItemSave(BaseModel):

    name: str = Field(
        min_length=1,
        max_length=150
    )

    category: str = Field(
        min_length=1,
        max_length=50
    )

    quantity: Decimal | None = Field(
        default=None,
        gt=0,
        max_digits=12,
        decimal_places=4
    )

    unit_price: Decimal | None = Field(
        default=None,
        ge=0,
        max_digits=12,
        decimal_places=2
    )

    amount: Decimal = Field(
        gt=0,
        max_digits=12,
        decimal_places=2
    )


# ==========================================
# COMPLETE RECEIPT SAVING SCHEMA
# ==========================================

class ReceiptSaveRequest(BaseModel):

    merchant_name: str = Field(
        min_length=1,
        max_length=150
    )

    receipt_date: date

    receipt_total: Decimal = Field(
        gt=0,
        max_digits=12,
        decimal_places=2
    )

    tax: Decimal = Field(
        ge=0,
        max_digits=12,
        decimal_places=2
    )

    discount: Decimal = Field(
        ge=0,
        max_digits=12,
        decimal_places=2
    )

    round_off: Decimal = Field(
        max_digits=12,
        decimal_places=2
    )

    tax_included: bool

    discount_included: bool

    items: list[ReceiptItemSave] = Field(
        min_length=1,
        max_length=200
    )

    user_confirmed: bool = False
# ==========================================
# MONTHLY BUDGET SCHEMAS
# ==========================================

class BudgetCreate(BaseModel):

    month: int = Field(ge=1, le=12)

    year: int = Field(ge=1900, le=2100)

    amount: Decimal = Field(
        gt=0,
        max_digits=12,
        decimal_places=2
    )


class BudgetResponse(BaseModel):

    month: int

    year: int

    budget_amount: Decimal

    total_expenses: Decimal

    remaining_budget: Decimal

    utilization_percentage: float

    status: str