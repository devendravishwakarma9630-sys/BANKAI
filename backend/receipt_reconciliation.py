import re
from decimal import Decimal, InvalidOperation


# ==========================================
# SAFE MONEY CONVERSION
# ==========================================

def to_money(value):

    try:

        number = Decimal(
            str(value).replace(",", "").strip()
        )

        if not number.is_finite():
            return None

        if abs(number) > Decimal("9999999999.99"):
            return None

        rounded = number.quantize(
            Decimal("0.01")
        )

        if number != rounded:
            return None

        return rounded

    except (InvalidOperation, ValueError, TypeError):

        return None


# ==========================================
# RECEIPT TOTAL RECONCILIATION
# ==========================================

def reconcile_receipt(
    items,
    receipt_total,
    tax=0,
    discount=0,
    round_off=0,
    tax_included=True,
    discount_included=True
):

    receipt_total = to_money(receipt_total)
    tax = to_money(tax)
    discount = to_money(discount)
    round_off = to_money(round_off)

    values = [
        receipt_total,
        tax,
        discount,
        round_off
    ]

    if any(value is None for value in values):

        return {
            "status": "invalid",
            "message": "Invalid monetary values.",
            "requires_review": True
        }

    if receipt_total <= 0 or tax < 0 or discount < 0:

        return {
            "status": "invalid",
            "message": "Invalid receipt amounts.",
            "requires_review": True
        }

    if not items:

        return {
            "status": "invalid",
            "message": "No receipt items detected.",
            "requires_review": True
        }

    # Calculate individual product amounts

    items_total = Decimal("0.00")

    for item in items:

        amount = to_money(
            item.get("amount")
        )

        if amount is None or amount <= 0:

            return {
                "status": "invalid",
                "message": "Invalid product amount.",
                "requires_review": True
            }

        items_total += amount

    # Avoid double counting GST

    additional_tax = (
        Decimal("0.00")
        if tax_included
        else tax
    )

    # Avoid double counting discount

    additional_discount = (
        Decimal("0.00")
        if discount_included
        else discount
    )

    # Calculate actual payable amount

    calculated_total = (
        items_total
        + additional_tax
        - additional_discount
        + round_off
    )

    difference = (
        receipt_total - calculated_total
    )

    totals_match = (
        difference == Decimal("0.00")
    )

    return {

        "status": (
            "matched"
            if totals_match
            else "mismatch"
        ),

        "items_total": format(items_total, ".2f"),

        "tax": format(tax, ".2f"),

        "additional_tax": format(
            additional_tax, ".2f"
        ),

        "discount": format(discount, ".2f"),

        "additional_discount": format(
            additional_discount, ".2f"
        ),

        "round_off": format(round_off, ".2f"),

        "tax_included": tax_included,

        "discount_included": discount_included,

        "calculated_total": format(
            calculated_total, ".2f"
        ),

        "receipt_total": format(
            receipt_total, ".2f"
        ),

        "difference": format(difference, ".2f"),

        "totals_match": totals_match,

        "requires_review": True,

        "message": (
            "Receipt amounts match."
            if totals_match
            else "Receipt amount mismatch. Please review."
        )

    }
# ==========================================
# EXTRACT RECEIPT ADJUSTMENTS
# ==========================================

def extract_receipt_adjustments(text):

    patterns = {

        "total_tax": r"(?:total\s+gst|total\s+tax)",

        "cgst": r"cgst",

        "sgst": r"sgst",

        "igst": r"igst",

        "discount": r"(?:total\s+discount|discount)",

        "round_off": r"round[\s-]*off"

    }

    results = {}

    warnings = []

    for key, label in patterns.items():

        pattern = (
            rf"^\s*{label}\s*"
            rf"[:=]?\s*(?:₹|Rs\.?)?\s*"
            rf"([+-]?\d[\d,]*\.\d{{2}})\s*$"
        )

        matches = re.findall(
            pattern,
            text,
            re.IGNORECASE | re.MULTILINE
        )

        values = set()

        for match in matches:

            amount = to_money(match)

            if amount is not None:

                values.add(amount)

        if len(values) == 1:

            results[key] = values.pop()

        else:

            results[key] = None

            if len(values) > 1:

                warnings.append(
                    f"Multiple {key} values found."
                )

    # Prefer explicit total GST to avoid
    # counting GST components twice

    tax = results["total_tax"]

    if tax is None:

        components = [
            results["cgst"],
            results["sgst"],
            results["igst"]
        ]

        detected = [
            value for value in components
            if value is not None
        ]

        if detected:

            tax = sum(
                detected,
                Decimal("0.00")
            )

    discount = results["discount"]

    if discount is not None:

        discount = abs(discount)

    if tax is not None and tax < 0:

        warnings.append("Invalid negative tax.")
        tax = None

    return {

        "tax": (
            format(tax, ".2f")
            if tax is not None
            else None
        ),

        "discount": (
            format(discount, ".2f")
            if discount is not None
            else None
        ),

        "round_off": (
            format(results["round_off"], ".2f")
            if results["round_off"] is not None
            else None
        ),

        "tax_included": None,

        "discount_included": None,

        "warnings": warnings,

        "requires_review": True

    }
# ==========================================
# EXTRACT MULTILINE RECEIPT ADJUSTMENTS
# ==========================================

def extract_multiline_adjustments(text):

    result = extract_receipt_adjustments(text)

    patterns = {

        "tax": (
            r"CGST\s*\+\s*SGST"
            r"\s*\(Incl\.?\)"
        ),

        "discount": (
            r"(?:Discount\s+Applied|Total\s+Discount)"
        ),

        "round_off": r"Round[\s-]*Off",

        "taxable_value": r"Taxable\s+Value"

    }

    for key, label in patterns.items():

        pattern = (
            rf"^[ \t]*{label}[ \t]*:?[ \t]*"
            rf"(?:\r?\n[ \t]*)?"
            rf"([+-]?\d[\d,]*\.\d{{2}})[ \t]*$"
        )

        matches = re.findall(
            pattern,
            text,
            re.IGNORECASE | re.MULTILINE
        )

        values = set()

        for match in matches:

            amount = to_money(match)

            if amount is not None:
                values.add(amount)

        if len(values) > 1:

            result["warnings"].append(
                f"Multiple {key} values detected."
            )

            result[key] = None

        elif len(values) == 1:

            amount = values.pop()

            if key == "discount":
                amount = abs(amount)

            if key in ("tax", "taxable_value") and amount < 0:

                result["warnings"].append(
                    f"Invalid negative {key}."
                )

                continue

            existing = result.get(key)

            if existing is not None and to_money(existing) != amount:

                result["warnings"].append(
                    f"Conflicting {key} values."
                )

                result[key] = None

                continue

            result[key] = format(amount, ".2f")

    # Detect explicitly included GST

    if re.search(
        r"CGST\s*\+\s*SGST\s*\(Incl\.?\)",
        text,
        re.IGNORECASE
    ):

        result["tax_included"] = True

    result["requires_review"] = True

    return result