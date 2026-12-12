from receipt_reconciliation import to_money


# ==========================================
# DISTRIBUTE FINAL RECEIPT AMOUNT
# ==========================================

def allocate_receipt_amounts(items, reconciliation):

    if not items:

        raise ValueError("No receipt items available.")

    if not reconciliation.get("totals_match"):

        raise ValueError(
            "Receipt totals must match before allocation."
        )

    receipt_total = to_money(
        reconciliation.get("receipt_total")
    )

    if receipt_total is None or receipt_total <= 0:

        raise ValueError("Invalid receipt total.")

    # Convert monetary amounts into integer paise

    total_paise = int(receipt_total * 100)

    original_amounts = []

    for item in items:

        amount = to_money(item.get("amount"))

        if amount is None or amount <= 0:

            raise ValueError("Invalid item amount.")

        original_amounts.append(
            int(amount * 100)
        )

    subtotal_paise = sum(original_amounts)

    if subtotal_paise <= 0:

        raise ValueError("Invalid items subtotal.")

    # Calculate proportional allocation

    allocated_paise = []

    remainders = []

    for amount in original_amounts:

        numerator = amount * total_paise

        share, remainder = divmod(
            numerator,
            subtotal_paise
        )

        allocated_paise.append(share)

        remainders.append(remainder)

    # Distribute remaining paise accurately

    remaining = (
        total_paise - sum(allocated_paise)
    )

    sorted_indexes = sorted(

        range(len(items)),

        key=lambda index: remainders[index],

        reverse=True

    )

    for index in sorted_indexes[:remaining]:

        allocated_paise[index] += 1

    # Build final allocated items

    allocated_items = []

    for index, item in enumerate(items):

        original = original_amounts[index]

        final = allocated_paise[index]

        updated_item = dict(item)

        updated_item["original_amount"] = (
            format_paise(original)
        )

        updated_item["allocated_amount"] = (
            format_paise(final)
        )

        updated_item["adjustment_amount"] = (
            format_paise(final - original)
        )

        allocated_items.append(updated_item)

    # Final safety verification

    if sum(allocated_paise) != total_paise:

        raise ValueError(
            "Receipt allocation mismatch."
        )

    return {

        "items": allocated_items,

        "original_total": format_paise(
            subtotal_paise
        ),

        "allocated_total": format_paise(
            sum(allocated_paise)
        ),

        "receipt_total": format_paise(
            total_paise
        ),

        "difference": "0.00",

        "allocation_method": "proportional",

        "totals_match": True,

        "requires_review": True

    }


# ==========================================
# FORMAT INTEGER PAISE AS RUPEES
# ==========================================

def format_paise(value):

    sign = "-" if value < 0 else ""

    rupees, paise = divmod(abs(value), 100)

    return f"{sign}{rupees}.{paise:02d}"