from decimal import Decimal, InvalidOperation

from receipt_parser import parse_receipt

from receipt_item_parser import extract_receipt_items

from receipt_ai_service import extract_items_with_gemini


# ==========================================
# SAFE DECIMAL CONVERSION
# ==========================================

def safe_decimal(value):

    try:

        number = Decimal(
            str(value).replace(",", "")
        )

        if not number.is_finite():
            return None

        return number

    except (InvalidOperation, ValueError, TypeError):

        return None


# ==========================================
# CALCULATE EXTRACTED ITEMS TOTAL
# ==========================================

def calculate_items_total(items):

    total = Decimal("0.00")

    for item in items:

        amount = safe_decimal(
            item.get("amount")
        )

        if amount is None or amount <= 0:

            return None

        total += amount

    return total


# ==========================================
# CHECK IF GEMINI ASSISTANCE IS NEEDED
# ==========================================

def needs_ai_assistance(items, receipt_total):

    if not items:

        return True

    for item in items:

        if item.get("category") == "Uncategorized":

            return True

        if item.get("requires_review"):

            return True

    items_total = calculate_items_total(items)

    if items_total is None or receipt_total is None:

        return True

    if items_total != receipt_total:

        return True

    return False


# ==========================================
# HYBRID RECEIPT PROCESSING
# ==========================================

def process_hybrid_receipt(
    receipt_text,
    allow_ai=False,
    ai_product_text=None
):

    # Extract basic receipt information

    receipt = parse_receipt(receipt_text)

    receipt_total = safe_decimal(
        receipt.get("amount")
    )

    # First try local item extraction

    local_items = extract_receipt_items(
        receipt_text
    )

    items = local_items

    processing_method = "local"

    ai_status = "not_required"

    # Check whether AI assistance is needed

    ai_needed = needs_ai_assistance(
        local_items,
        receipt_total
    )

    if ai_needed:

        if allow_ai and ai_product_text:

            ai_items = extract_items_with_gemini(
                ai_product_text,
                allow_ai=True
            )

            if ai_items:

                ai_total = calculate_items_total(
                    ai_items
                )

                # Accept AI suggestions only when
                # amounts reconcile with receipt total

                if (
                    ai_total is not None
                    and receipt_total is not None
                    and ai_total == receipt_total
                ):

                    items = ai_items

                    processing_method = "hybrid"

                    ai_status = "success"

                else:

                    ai_status = "validation_failed"

            else:

                ai_status = "fallback"

        elif not allow_ai:

            ai_status = "disabled"

        else:

            ai_status = "safe_product_text_required"

    # Calculate final extracted item total

    items_total = calculate_items_total(items)

    totals_match = (
        bool(items)
        and items_total is not None
        and receipt_total is not None
        and items_total == receipt_total
    )

    difference = None

    if (
        receipt_total is not None
        and items_total is not None
    ):

        difference = format(
            receipt_total - items_total,
            ".2f"
        )

    # Return final receipt data

    receipt.update({

        "items": items,

        "item_count": len(items),

        "items_total": (
            format(items_total, ".2f")
            if items_total is not None
            else None
        ),

        "receipt_total": (
            format(receipt_total, ".2f")
            if receipt_total is not None
            else None
        ),

        "difference": difference,

        "totals_match": totals_match,

        "processing_method": processing_method,

        "ai_status": ai_status,

        "requires_review": True

    })

    return receipt