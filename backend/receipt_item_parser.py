import re
from decimal import Decimal, InvalidOperation

from category_service import detect_product_category


# ==========================================
# ITEM EXTRACTION CONFIGURATION
# ==========================================

MONEY_PATTERN = r"\d[\d,]*\.\d{2}"

QUANTITY_PATTERN = r"\d+(?:\.\d+)?"

MAX_ITEMS = 200
TABLE_HEADERS = {
    "item",
    "item description",
    "description",
    "product",
    "product name",
    "particulars",
    "qty",
    "quantity",
    "rate",
    "price",
    "unit price",
    "amt",
    "amount",
    "rate amt",
    "rate amount",
    "sr no",
    "s no"
}

IGNORE_PATTERN = re.compile(
    r"\b(?:"
    r"sub\s*total|grand\s*total|net\s*total|"
    r"total|amount\s*payable|amount\s*paid|"
    r"cgst|sgst|igst|discount|round\s*off|"
    r"gstin|invoice|bill\s*no|date|"
    r"payment|cash|change|balance|"
    r"savings|thank\s*you|phone|"
    r"tax\s*amount|taxable\s*value"
    r")\b",
    re.IGNORECASE
)


# ==========================================
# CONVERT MONEY TO DECIMAL
# ==========================================

def parse_money(value):

    try:

        return Decimal(
            value.replace(",", "").strip()
        )

    except (InvalidOperation, ValueError):

        return None


# ==========================================
# VALIDATE PRODUCT NAME
# ==========================================

def is_product_name(name):

    if not name:
        return False

    if len(name) > 150:
        return False

    normalized_name = re.sub(
        r"[^a-z0-9\s]",
        " ",
        name.lower()
    )

    normalized_name = " ".join(
        normalized_name.split()
    )

    # Reject table column headings

    if normalized_name in TABLE_HEADERS:
        return False

    # Reject HSN and GST metadata

    if re.match(
        r"^(?:HSN|GST|CGST|SGST|IGST)\b",
        name,
        re.IGNORECASE
    ):
        return False

    if IGNORE_PATTERN.search(name):
        return False

    if sum(char.isalpha() for char in name) < 2:
        return False

    return True


# ==========================================
# CREATE INDIVIDUAL RECEIPT ITEM
# ==========================================

def create_item(name, quantity, rate, amount):

    name = name.strip()

    if not is_product_name(name):
        return None

    try:

        quantity = Decimal(str(quantity))

    except InvalidOperation:

        return None

    rate = parse_money(str(rate))
    amount = parse_money(str(amount))

    if rate is None or amount is None:
        return None

    if quantity <= 0 or rate < 0 or amount <= 0:
        return None

    if amount > Decimal("9999999999.99"):
        return None

    category = detect_product_category(name)

    expected_amount = quantity * rate

    amount_matches = (
        abs(expected_amount - amount)
        <= Decimal("0.02")
    )

    return {
        "name": name,
        "quantity": str(quantity),
        "unit_price": format(rate, ".2f"),
        "amount": format(amount, ".2f"),
        "category": category,
        "requires_review": (
            category == "Uncategorized"
            or not amount_matches
        )
    }


# ==========================================
# EXTRACT ITEMS FROM SAME-LINE FORMAT
# ==========================================

def extract_inline_item(line):

    pattern = (
        rf"^(.+?)\s+"
        rf"({QUANTITY_PATTERN})\s+"
        rf"({MONEY_PATTERN})\s+"
        rf"({MONEY_PATTERN})\s*$"
    )

    match = re.match(pattern, line)

    if not match:
        return None

    name, quantity, rate, amount = match.groups()

    return create_item(
        name,
        quantity,
        rate,
        amount
    )


# ==========================================
# EXTRACT ITEMS FROM MULTILINE FORMAT
# ==========================================

def extract_multiline_item(lines, index):

    name = lines[index].strip()

    if not is_product_name(name):
        return None, 1

    # HSN and GST cannot be product names
    if re.match(
        r"^(?:HSN|GST|CGST|SGST|IGST)\b",
        name,
        re.IGNORECASE
    ):
        return None, 1

    position = index + 1

    name_parts = [name]

    metadata_found = False

    # Support multiline product names
    while position < len(lines):

        current_line = lines[position].strip()

        # Skip HSN and GST metadata
        if re.match(
            r"^(?:HSN|GST)\b",
            current_line,
            re.IGNORECASE
        ):

            metadata_found = True
            position += 1
            continue

        # Stop when quantity is detected
        if re.fullmatch(
            QUANTITY_PATTERN,
            current_line
        ):
            break

        # Do not cross receipt summary rows
        if IGNORE_PATTERN.search(current_line):
            return None, 1

        # Do not consume another product
        # after metadata has been detected
        if metadata_found:
            return None, 1

        # Limit wrapped product name lines
        if len(name_parts) >= 4:
            return None, 1

        if re.search(MONEY_PATTERN, current_line):
            return None, 1

        name_parts.append(current_line)

        position += 1

    name = " ".join(name_parts)

    # Validate quantity, rate and amount
    if position + 2 >= len(lines):
        return None, 1

    quantity = lines[position].strip()

    rate = lines[position + 1].strip()

    amount = lines[position + 2].strip()

    if not re.fullmatch(
        QUANTITY_PATTERN, quantity
    ):
        return None, 1

    if not re.fullmatch(
        MONEY_PATTERN, rate
    ):
        return None, 1

    if not re.fullmatch(
        MONEY_PATTERN, amount
    ):
        return None, 1

    item = create_item(
        name,
        quantity,
        rate,
        amount
    )

    if item is None:
        return None, 1

    consumed_lines = position + 3 - index

    return item, consumed_lines

    name = lines[index].strip()

    if not is_product_name(name):
        return None, 1

    position = index + 1

    # Support wrapped product names
    # Example: Liquid Detergent / 2L

    if position < len(lines):

        if re.fullmatch(
            r"\d+(?:\.\d+)?\s*(?:kg|g|gm|ml|l|ltr)",
            lines[position],
            re.IGNORECASE
        ):

            name += " " + lines[position]
            position += 1

    # Skip HSN and GST metadata

    while position < len(lines):

        if re.match(
            r"^(?:HSN|GST)\b",
            lines[position],
            re.IGNORECASE
        ):

            position += 1

        else:

            break

    if position + 2 >= len(lines):
        return None, 1

    quantity = lines[position]
    rate = lines[position + 1]
    amount = lines[position + 2]

    if not re.fullmatch(
        QUANTITY_PATTERN,
        quantity
    ):
        return None, 1

    if not re.fullmatch(
        MONEY_PATTERN,
        rate
    ):
        return None, 1

    if not re.fullmatch(
        MONEY_PATTERN,
        amount
    ):
        return None, 1

    item = create_item(
        name,
        quantity,
        rate,
        amount
    )

    if item is None:
        return None, 1

    consumed_lines = position + 3 - index

    return item, consumed_lines


# ==========================================
# MAIN RECEIPT ITEM EXTRACTION
# ==========================================

def extract_receipt_items(text):

    lines = [
        line.strip()
        for line in text.splitlines()
        if line.strip()
    ]

    items = []

    index = 0

    while index < len(lines):

        if len(items) >= MAX_ITEMS:
            break

        line = lines[index]

        # Try same-line receipt format

        item = extract_inline_item(line)

        if item:

            items.append(item)

            index += 1

            continue

        # Try multiline receipt format

        item, consumed = extract_multiline_item(
            lines,
            index
        )

        if item:

            items.append(item)

            index += consumed

        else:

            index += 1

    return items