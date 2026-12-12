from datetime import date
from decimal import Decimal
from sqlalchemy import func
from fastapi import Query
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from receipt_ai_service import (
    extract_items_with_gemini,
    validate_ai_items
)
from hybrid_receipt_service import process_hybrid_receipt

from receipt_reconciliation import extract_multiline_adjustments
from fastapi.responses import Response
from urllib.parse import quote
from receipt_privacy import prepare_safe_product_text
from auth import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user
)

from sqlalchemy.exc import IntegrityError
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from fastapi import Form, File, UploadFile
from pydantic import ValidationError
from receipt_file_service import MAX_FILE_SIZE
from database import engine, Base, get_db
from receipt_save_service import save_receipt
import models
import schemas
import crud
import ai_service
from fastapi import UploadFile, File

from ocr_service import (
    extract_receipt_text,
    MAX_FILE_SIZE,
    ALLOWED_FILE_TYPES
)

# Create database tables
Base.metadata.create_all(bind=engine)


# Create FastAPI application
app = FastAPI(title="Banking AI API")


# Allow frontend to communicate with backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)


# ==========================================
# HEALTH CHECK API
# ==========================================

@app.get("/")
def home():

    return {
        "message": "Banking AI Backend is running successfully",
        "status": "success"
    }


# ==========================================
# USER REGISTRATION API
# ==========================================

@app.post(
    "/register",
    response_model=schemas.UserResponse,
    status_code=201
)
def register_user(
    user: schemas.UserRegister,
    db: Session = Depends(get_db)
):

    email = user.email.lower().strip()
    full_name = user.full_name.strip()

    if len(full_name) < 2:
        raise HTTPException(
            status_code=422,
            detail="Please enter a valid full name"
        )

    existing_user = db.query(models.User).filter(
        models.User.email == email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="Email already registered"
        )

    new_user = models.User(
        full_name=full_name,
        email=email,
        hashed_password=hash_password(user.password)
    )

    db.add(new_user)

    try:
        db.commit()

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Unable to register account"
        )

    db.refresh(new_user)

    return new_user


# ==========================================
# USER LOGIN API
# ==========================================

@app.post(
    "/login",
    response_model=schemas.TokenResponse
)
def login_user(
    user: schemas.UserLogin,
    db: Session = Depends(get_db)
):

    email = user.email.lower().strip()

    existing_user = db.query(models.User).filter(
        models.User.email == email
    ).first()

    if not existing_user:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    if not verify_password(
        user.password,
        existing_user.hashed_password
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    access_token = create_access_token(
        existing_user.id
    )

    return {
        "access_token": access_token,
        "token_type": "bearer"
    }


# ==========================================
# CURRENT USER PROFILE API
# ==========================================

@app.get(
    "/me",
    response_model=schemas.UserResponse
)
def get_my_profile(
    current_user: models.User = Depends(get_current_user)
):

    return current_user


# ==========================================
# GET ALL TRANSACTIONS
# ==========================================

@app.get(
    "/transactions",
    response_model=list[schemas.TransactionResponse]
)
def get_all_transactions(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    return crud.get_transactions(
        db,
        current_user.id
    )


# ==========================================
# GET SINGLE TRANSACTION
# ==========================================

@app.get(
    "/transactions/{transaction_id}",
    response_model=schemas.TransactionResponse
)
def get_single_transaction(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    transaction = crud.get_transaction(
        db,
        transaction_id,
        current_user.id
    )

    if transaction is None:
        raise HTTPException(
            status_code=404,
            detail="Transaction not found"
        )

    return crud.format_transaction(transaction)


# ==========================================
# CREATE TRANSACTION
# ==========================================

@app.post(
    "/transactions",
    response_model=schemas.TransactionResponse,
    status_code=201
)
def create_transaction(
    transaction: schemas.TransactionCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    return crud.create_transaction(
        db,
        transaction,
        current_user.id
    )


# ==========================================
# UPDATE TRANSACTION
# ==========================================

@app.put(
    "/transactions/{transaction_id}",
    response_model=schemas.TransactionResponse
)
def update_transaction(
    transaction_id: int,
    transaction: schemas.TransactionUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    try:
        updated_transaction = crud.update_transaction(
            db,
            transaction_id,
            transaction,
            current_user.id
        )

    except ValueError as error:
        db.rollback()

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    if updated_transaction is None:
        raise HTTPException(
            status_code=404,
            detail="Transaction not found"
        )

    return updated_transaction

# ==========================================
# DELETE TRANSACTION
# ==========================================

@app.delete("/transactions/{transaction_id}")
def delete_transaction(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    try:
        deleted = crud.delete_transaction(
            db,
            transaction_id,
            current_user.id
        )

    except ValueError as error:
        db.rollback()

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    if not deleted:
        raise HTTPException(
            status_code=404,
            detail="Transaction not found"
        )

    return {
        "message": "Transaction deleted successfully"
    }


# ==========================================
# FINANCIAL SUMMARY API
# ==========================================

@app.get("/summary")
def get_financial_summary(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    return crud.get_summary(
        db,
        current_user.id
    )


# ==========================================
# AI CHATBOT API
# ==========================================

@app.post(
    "/chat",
    response_model=schemas.ChatResponse
)
def chat_with_ai(
    request: schemas.ChatRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):

    try:

        # Retrieve only logged-in user's transactions
        transactions = crud.get_transactions(
            db,
            current_user.id
        )

        # Retrieve only logged-in user's summary
        summary = crud.get_summary(
            db,
            current_user.id
        )

        # Generate AI answer
        answer = ai_service.generate_response(
            request.message,
            transactions,
            summary
        )

        if not answer:
            raise HTTPException(
                status_code=502,
                detail="AI returned an empty response"
            )

        return {
            "answer": answer
        }

    except HTTPException:
        raise

    except Exception as e:
        print("AI ERROR TYPE:", type(e).__name__, flush=True)
        print("AI ERROR STATUS:", getattr(e, "code", "Unknown"), flush=True)
        print("AI ERROR MESSAGE:", getattr(e, "status", "Unknown"), flush=True)

        raise HTTPException(
            status_code=503,
            detail="AI service is temporarily unavailable"
        )
# ==========================================
# RECEIPT SCANNING API
# ==========================================

@app.post("/receipts/scan")
def scan_receipt(
    file: UploadFile = File(...),
    current_user: models.User = Depends(get_current_user)
):

    try:

        # Validate file type
        if file.content_type not in ALLOWED_FILE_TYPES:
            raise HTTPException(
                status_code=400,
                detail="Only JPG, PNG and PDF files are supported."
            )

        # Read file with size limit
        file_bytes = file.file.read(MAX_FILE_SIZE + 1)

        # Validate empty file
        if not file_bytes:
            raise HTTPException(
                status_code=400,
                detail="Receipt file is empty."
            )

        # Validate maximum file size
        if len(file_bytes) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="Receipt size must not exceed 10 MB."
            )

        # Extract raw text using local OCR
        extracted_text = extract_receipt_text(
            file_bytes,
            file.content_type
        )

        receipt_data = process_hybrid_receipt(
            extracted_text,
            allow_ai=False
        )

        receipt_data["adjustments"] = (
            extract_multiline_adjustments(extracted_text)
        )

        receipt_data["ai_preview_text"] = (
            prepare_safe_product_text(extracted_text)
        )

        return {
            "status": "success",
            "message": "Receipt scanned successfully.",
            "receipt": receipt_data
        }

    except HTTPException:
        raise

    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        )

    except Exception as e:

        print("RECEIPT SCAN ERROR:", type(e).__name__)

        raise HTTPException(
            status_code=500,
            detail="Unable to scan receipt. Please try another file."
        )

    finally:
        file.file.close()

# ==========================================
# SECURE RECEIPT FILE DOWNLOAD
# ==========================================

@app.get("/receipts/{receipt_id}/download")
def download_receipt(

    receipt_id: int,

    db: Session = Depends(get_db),

    current_user: models.User = Depends(get_current_user)

):

    # Find receipt belonging to current user

    receipt = db.query(models.Receipt).filter(

        models.Receipt.id == receipt_id,

        models.Receipt.user_id == current_user.id

    ).first()


    # Check receipt ownership

    if receipt is None:

        raise HTTPException(
            status_code=404,
            detail="Receipt not found."
        )


    # Check original file availability

    if not receipt.file_data:

        raise HTTPException(
            status_code=404,
            detail="Original receipt file is not available."
        )


    # Prepare safe filename

    file_name = quote(
        receipt.file_name or "receipt",
        safe=""
    )


    # Return original file securely

    return Response(

        content=receipt.file_data,

        media_type="application/octet-stream",

        headers={

            "Content-Disposition":
                f"attachment; filename*=UTF-8''{file_name}",

            "Cache-Control": "private, no-store",

            "X-Content-Type-Options": "nosniff"

        }

    )
# ==========================================
# RECEIPT AI ASSISTANCE API
# ==========================================

@app.post("/receipts/ai-assist")
def receipt_ai_assistance(
    request: schemas.ReceiptAIRequest,
    current_user: models.User = Depends(get_current_user)
):

    # Check explicit user permission

    if not request.allow_ai:

        raise HTTPException(
            status_code=403,
            detail="AI assistance requires user permission."
        )

    # Apply privacy filtering again

    product_text = prepare_safe_product_text(
        request.product_text
    )

    if not product_text.strip():

        raise HTTPException(
            status_code=400,
            detail="No valid product text available."
        )

    # Do not send altered text without another review

    if product_text.strip() != request.product_text.strip():

        raise HTTPException(
            status_code=400,
            detail="Product text requires another privacy review."
        )

    # Call Gemini receipt service

    ai_items = extract_items_with_gemini(
        product_text,
        allow_ai=True
    )

    # Handle Gemini API failure

    if not ai_items:

        return {
            "status": "fallback",
            "message": (
                "AI assistance is unavailable. "
                "Please continue with local results."
            ),
            "items": [],
            "requires_review": True
        }

    # Return AI suggestions for user review

    # Validate AI extracted amounts

    validation = validate_ai_items(
        ai_items,
        request.expected_items_total
    )

    if not validation["valid"]:

        return {
            "status": "validation_failed",
            "message": validation["message"],
            "validation": validation,
            "items": [],
            "requires_review": True
        }

    # Return validated AI suggestions

    return {
        "status": "success",
        "message": "AI assistance completed successfully.",
        "processing_method": "hybrid",
        "items": ai_items,
        "item_count": len(ai_items),
        "validation": validation,
        "requires_review": True
    }
# ==========================================
# SAVE RECEIPT WITH CATEGORY-WISE TRANSACTIONS
# ==========================================

@app.post("/receipts/save", status_code=201)
def save_receipt_endpoint(

    request: schemas.ReceiptSaveRequest,

    db: Session = Depends(get_db),

    current_user: models.User = Depends(get_current_user)

):

    try:

        result = save_receipt(

            db=db,

            data=request,

            user_id=current_user.id

        )

        return result

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:

        db.rollback()

        print(
            "RECEIPT SAVE ERROR:",
            type(error).__name__
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to save receipt."
        )

# ==========================================
# SAVE RECEIPT WITH ORIGINAL FILE
# ==========================================

@app.post("/receipts/save-with-file", status_code=201)
def save_receipt_with_file(

    receipt_data: str = Form(...),

    file: UploadFile = File(...),

    db: Session = Depends(get_db),

    current_user: models.User = Depends(get_current_user)

):

    try:

        # Validate receipt JSON data

        if len(receipt_data) > 250000:

            raise HTTPException(
                status_code=413,
                detail="Receipt data is too large."
            )

        data = schemas.ReceiptSaveRequest.model_validate_json(
            receipt_data
        )

        # Read original receipt file

        file_bytes = file.file.read(MAX_FILE_SIZE + 1)

        # Validate maximum file size

        if len(file_bytes) > MAX_FILE_SIZE:

            raise HTTPException(
                status_code=413,
                detail="Receipt file must not exceed 10 MB."
            )

        # Save receipt, file and transactions

        result = save_receipt(

            db=db,

            data=data,

            user_id=current_user.id,

            file_name=file.filename,

            content_type=file.content_type,

            file_data=file_bytes

        )

        return result

    except HTTPException:

        raise

    except ValidationError:

        raise HTTPException(
            status_code=422,
            detail="Invalid receipt details."
        )

    except ValueError as error:

        db.rollback()

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:

        db.rollback()

        print(
            "RECEIPT FILE SAVE ERROR:",
            type(error).__name__
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to save receipt with file."
        )

    finally:

        file.file.close()
# ==========================================
# GET USER RECEIPT HISTORY
# ==========================================

@app.get("/receipts")
def get_receipt_history(

    db: Session = Depends(get_db),

    current_user: models.User = Depends(get_current_user)

):

    receipts = db.query(

        models.Receipt.id,

        models.Receipt.merchant_name,

        models.Receipt.receipt_date,

        models.Receipt.total_amount,

        models.Receipt.file_name,

        models.Receipt.created_at,

        models.Receipt.file_sha256

    ).filter(

        models.Receipt.user_id == current_user.id

    ).order_by(

        models.Receipt.created_at.desc(),

        models.Receipt.id.desc()

    ).limit(100).all()


    return [

        {

            "receipt_id": receipt.id,

            "merchant_name": receipt.merchant_name,

            "receipt_date": receipt.receipt_date,

            "total_amount": receipt.total_amount / 100,

            "file_name": receipt.file_name,

            "has_file": receipt.file_sha256 is not None,

            "created_at": receipt.created_at

        }

        for receipt in receipts

    ]

# ==========================================
# GET INDIVIDUAL RECEIPT DETAILS
# ==========================================

@app.get("/receipts/{receipt_id}")
def get_receipt_details(

    receipt_id: int,

    db: Session = Depends(get_db),

    current_user: models.User = Depends(get_current_user)

):

    # Verify receipt ownership

    receipt = db.query(models.Receipt).filter(

        models.Receipt.id == receipt_id,

        models.Receipt.user_id == current_user.id

    ).first()


    if receipt is None:

        raise HTTPException(
            status_code=404,
            detail="Receipt not found."
        )


    # Get receipt products

    items = db.query(models.ReceiptItem).filter(

        models.ReceiptItem.receipt_id == receipt.id

    ).order_by(models.ReceiptItem.id).all()


    # Get category-wise transactions

    transactions = db.query(models.Transaction).filter(

        models.Transaction.receipt_id == receipt.id,

        models.Transaction.user_id == current_user.id

    ).order_by(models.Transaction.id).all()


    # Return complete receipt details

    return {

        "receipt_id": receipt.id,

        "merchant_name": receipt.merchant_name,

        "receipt_date": receipt.receipt_date,

        "total_amount": receipt.total_amount / 100,

        "items_total": receipt.items_total / 100,

        "tax": receipt.tax_amount / 100,

        "discount": receipt.discount_amount / 100,

        "round_off": receipt.round_off / 100,

        "tax_included": receipt.tax_included,

        "discount_included": receipt.discount_included,

        "file_name": receipt.file_name,

        "has_file": receipt.file_sha256 is not None,

        "created_at": receipt.created_at,

        "items": [

            {

                "id": item.id,

                "name": item.product_name,

                "category": item.category,

                "quantity": item.quantity,

                "unit_price": (
                    item.unit_price / 100
                    if item.unit_price is not None
                    else None
                ),

                "original_amount":
                    item.original_amount / 100,

                "allocated_amount":
                    item.allocated_amount / 100,

                "adjustment_amount":
                    item.adjustment_amount / 100

            }

            for item in items

        ],

        "transactions": [

            {

                "id": transaction.id,

                "title": transaction.title,

                "category": transaction.category,

                "amount": transaction.amount / 100,

                "type": transaction.type,

                "date": transaction.date

            }

            for transaction in transactions

        ]
    }

# ==========================================
# MONTHLY BUDGET CALCULATION
# ==========================================

def calculate_monthly_budget(
    db: Session,
    user_id: int,
    month: int,
    year: int
):

    # Calculate selected month date range

    start_date = date(year, month, 1)

    if month == 12:
        end_date = date(year + 1, 1, 1)
    else:
        end_date = date(year, month + 1, 1)

    # Retrieve user's monthly budget

    budget = db.query(models.Budget).filter(

        models.Budget.user_id == user_id,

        models.Budget.month == month,

        models.Budget.year == year

    ).first()

    # Calculate monthly expenses in paise

    total_expenses = db.query(

        func.coalesce(
            func.sum(models.Transaction.amount),
            0
        )

    ).filter(

        models.Transaction.user_id == user_id,

        models.Transaction.type == "expense",

        models.Transaction.date >= start_date,

        models.Transaction.date < end_date

    ).scalar()

    budget_amount = budget.amount if budget else 0

    remaining_budget = budget_amount - total_expenses

    # Calculate budget utilization

    utilization = (
        (total_expenses / budget_amount) * 100
        if budget_amount > 0
        else 0
    )

    # Determine budget status

    if budget_amount == 0:

        status = "not_set"

    elif total_expenses > budget_amount:

        status = "exceeded"

    elif total_expenses == budget_amount:

        status = "limit_reached"

    elif total_expenses * 100 >= budget_amount * 80:

        status = "warning"

    else:

        status = "normal"

    # Convert paise into rupees

    return {

        "month": month,

        "year": year,

        "budget_amount":
            Decimal(budget_amount) / 100,

        "total_expenses":
            Decimal(total_expenses) / 100,

        "remaining_budget":
            Decimal(remaining_budget) / 100,

        "utilization_percentage":
            round(utilization, 2),

        "status": status

    }


# ==========================================
# GET MONTHLY BUDGET API
# ==========================================

@app.get(
    "/budget",
    response_model=schemas.BudgetResponse
)
def get_monthly_budget(

    month: int = Query(..., ge=1, le=12),

    year: int = Query(..., ge=1900, le=2100),

    db: Session = Depends(get_db),

    current_user: models.User = Depends(get_current_user)

):

    return calculate_monthly_budget(

        db,

        current_user.id,

        month,

        year

    )


# ==========================================
# CREATE OR UPDATE MONTHLY BUDGET API
# ==========================================

@app.put(
    "/budget",
    response_model=schemas.BudgetResponse
)
def save_monthly_budget(

    request: schemas.BudgetCreate,

    db: Session = Depends(get_db),

    current_user: models.User = Depends(get_current_user)

):

    # Convert rupees into paise

    amount_in_paise = int(request.amount * 100)

    # Create budget or update existing monthly budget

    statement = sqlite_insert(models.Budget).values(

        user_id=current_user.id,

        month=request.month,

        year=request.year,

        amount=amount_in_paise

    )

    statement = statement.on_conflict_do_update(

        index_elements=["user_id", "month", "year"],

        set_={"amount": amount_in_paise}

    )

    try:

        db.execute(statement)

        db.commit()

    except Exception as error:

        db.rollback()

        print("BUDGET SAVE ERROR:", type(error).__name__)

        raise HTTPException(

            status_code=500,

            detail="Unable to save monthly budget."

        )

    return calculate_monthly_budget(

        db,

        current_user.id,

        request.month,

        request.year

    )
