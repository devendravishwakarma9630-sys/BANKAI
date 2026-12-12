import re
from datetime import datetime
from decimal import Decimal, InvalidOperation


# ==========================================
# EXTRACT TOTAL AMOUNT
# ==========================================

def extract_amount(text):

    lines = text.splitlines()

    total_patterns = [
        r"\bgrand\s*total\b",
        r"\bnet\s*(?:amount|payable|total)\b",
        r"\btotal\s*(?:amount|payable|due)\b",
        r"\bamount\s*(?:payable|paid|due)\b",
        r"^\s*total\b"
    ]

    amount_pattern = (
        r"(?<![\d.,])"
        r"(\d[\d,]*\.\d{2}|\d[\d,]*)"
        r"(?![\d.,%])"
    )

    for pattern in total_patterns:

        candidates = set()

        for index, line in enumerate(lines):

            match = re.search(
                pattern,
                line,
                re.IGNORECASE
            )

            if not match:
                continue

            # Avoid subtotal and tax-related totals
            if re.search(
                r"sub\s*total|total\s*(?:gst|tax|items|qty|quantity)",
                line,
                re.IGNORECASE
            ):
                continue

            remaining_text = line[match.end():]

            numbers = re.findall(
                amount_pattern,
                remaining_text
            )

            # Handle amount on the next line
            if not numbers and index + 1 < len(lines):

                next_line = lines[index + 1].strip()

                if re.fullmatch(
                    r"(?:₹|Rs\.?|INR)?\s*[\d,]+(?:\.\d{2})?",
                    next_line,
                    re.IGNORECASE
                ):
                    numbers = re.findall(
                        amount_pattern,
                        next_line
                    )

            for number in numbers:

                try:

                    amount = Decimal(
                        number.replace(",", "")
                    )

                    if 0 < amount <= Decimal("9999999999.99"):
                        candidates.add(amount)

                except InvalidOperation:
                    continue

        if len(candidates) == 1:

            return format(
                candidates.pop(),
                ".2f"
            )

        if len(candidates) > 1:
            return None

    return None


# ==========================================
# EXTRACT RECEIPT DATE
# ==========================================

def extract_date(text):

    date_patterns = [
        r"\b\d{1,2}[/-]\d{1,2}[/-]\d{4}\b",
        r"\b\d{4}[/-]\d{1,2}[/-]\d{1,2}\b",
        r"\b\d{1,2}[/-]\d{1,2}[/-]\d{2}\b",
        r"\b\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}\b"
    ]

    date_formats = [
        "%d/%m/%Y",
        "%d-%m-%Y",
        "%Y-%m-%d",
        "%Y/%m/%d",
        "%d/%m/%y",
        "%d-%m-%y",
        "%d %b %Y",
        "%d %B %Y"
    ]

    # Prefer lines containing a date label
    lines = text.splitlines()

    date_lines = [
        line for line in lines
        if re.search(r"\bdate\b", line, re.IGNORECASE)
    ]

    for source in ["\n".join(date_lines), text]:

        dates = set()

        for pattern in date_patterns:

            matches = re.findall(pattern, source)

            for value in matches:

                for date_format in date_formats:

                    try:

                        parsed_date = datetime.strptime(
                            value,
                            date_format
                        ).date()

                        dates.add(parsed_date.isoformat())
                        break

                    except ValueError:
                        continue

        if len(dates) == 1:
            return dates.pop()

        if len(dates) > 1:
            return None

    return None


# ==========================================
# EXTRACT MERCHANT NAME
# ==========================================

def extract_merchant(text):

    lines = [
        line.strip()
        for line in text.splitlines()
        if line.strip()
    ]

    ignored_words = [
        "tax invoice",
        "retail invoice",
        "cash memo",
        "receipt",
        "duplicate",
        "original",
        "bill no",
        "invoice no",
        "gstin",
        "date:",
        "phone:",
        "welcome"
    ]

    for line in lines[:10]:

        lower_line = line.lower()

        if any(
            word in lower_line
            for word in ignored_words
        ):
            continue

        if sum(char.isalpha() for char in line) < 3:
            continue

        if len(line) > 100:
            continue

        return line

    return None


# ==========================================
# EXTRACT BILL NUMBER
# ==========================================

def extract_bill_number(text):

    pattern = (
        r"(?:bill|invoice|receipt)"
        r"\s*(?:no\.?|number|#)"
        r"\s*[:#-]?\s*"
        r"([A-Za-z0-9/-]+)"
    )

    match = re.search(
        pattern,
        text,
        re.IGNORECASE
    )

    if match:
        return match.group(1)

    return None
# ==========================================
# AUTOMATIC CATEGORY DETECTION
# ==========================================

def detect_category(text):

    text = text.lower()

    category_keywords = {
        "Groceries": [
            "dmart", "d-mart", "d mart",
            "supermarket", "grocery", "groceries",
            "bigbasket", "reliance smart",
            "vegetables", "basmati rice"
        ],

        "Food & Dining": [
            "restaurant", "cafe", "pizza",
            "burger", "zomato", "swiggy",
            "dominos", "mcdonald", "food court"
        ],

        "Fuel": [
            "petrol", "diesel", "fuel",
            "indian oil", "bharat petroleum",
            "hindustan petroleum"
        ],

        "Healthcare": [
            "pharmacy", "hospital", "medical",
            "medicine", "clinic", "diagnostic"
        ],

        "Shopping": [
            "myntra", "flipkart", "amazon",
            "clothing", "fashion", "apparel"
        ],

        "Travel": [
            "irctc", "railway", "uber",
            "ola cab", "flight", "bus ticket",
            "airline", "boarding pass"
        ],

        "Utilities": [
            "electricity bill", "water bill",
            "gas bill", "broadband", "recharge",
            "internet bill"
        ],

        "Entertainment": [
            "cinema", "movie ticket", "netflix",
            "bookmyshow", "multiplex"
        ],

        "Education": [
            "school fees", "college fees",
            "tuition", "course fee", "university"
        ]
    }

    scores = {}

    for category, keywords in category_keywords.items():

        score = sum(
            1 for keyword in keywords
            if re.search(
                r"\b" + re.escape(keyword) + r"\b",
                text
            )
        )

        if score > 0:
            scores[category] = score

    if not scores:
        return ""

    highest_score = max(scores.values())

    best_categories = [
        category
        for category, score in scores.items()
        if score == highest_score
    ]

    if len(best_categories) != 1:
        return ""

    return best_categories[0]

# ==========================================
# MAIN RECEIPT PARSER
# ==========================================

def parse_receipt(text):

    merchant = extract_merchant(text)
    amount = extract_amount(text)
    receipt_date = extract_date(text)
    bill_number = extract_bill_number(text)
    category = detect_category(text)
    description = []

    if merchant:
        description.append(f"Merchant: {merchant}")

    if bill_number:
        description.append(f"Bill No: {bill_number}")

    missing_fields = []

    if not merchant:
        missing_fields.append("title")

    if not amount:
        missing_fields.append("amount")

    if not receipt_date:
        missing_fields.append("date")

    if not category:
        missing_fields.append("category")

    return {
        "title": merchant or "",
        "amount": amount or "",
        "type": "expense",
        "category": category,
        "date": receipt_date or "",
        "description": " | ".join(description)[:500],
        "missing_fields": missing_fields,
        "requires_review": True
    }