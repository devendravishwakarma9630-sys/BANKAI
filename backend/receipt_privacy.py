from receipt_item_parser import extract_receipt_items
import re


# ==========================================
# SENSITIVE INFORMATION PATTERNS
# ==========================================

SENSITIVE_PATTERN = re.compile(
    r"\b(?:"
    r"customer|mobile|phone|email|address|"
    r"cashier|gstin|pan|aadhaar|aadhar|"
    r"card|visa|mastercard|upi|payment|"
    r"account|transaction|reference|"
    r"invoice|bill\s*no|loyalty|membership|"
    r"password|otp|contact|pincode"
    r")\b",
    re.IGNORECASE
)

EMAIL_PATTERN = re.compile(
    r"[\w.+-]+@[\w.-]+"
)

LONG_NUMBER_PATTERN = re.compile(
    r"\d(?:[\s-]?\d){9,}"
)

AMOUNT_PATTERN = re.compile(
    r"\d[\d,]*\.\d{2}\s*$"
)

SUMMARY_PATTERN = re.compile(
    r"\b(?:"
    r"subtotal|sub\s*total|grand\s*total|"
    r"net\s*total|total|cgst|sgst|igst|gst|"
    r"discount|round\s*off|balance|"
    r"amount\s*paid|amount\s*payable|"
    r"cash|change|thank\s*you"
    r")\b",
    re.IGNORECASE
)

MAX_SAFE_TEXT_LENGTH = 12000


# ==========================================
# PREPARE FILTERED PRODUCT TEXT
# ==========================================

def prepare_safe_product_text(receipt_text):

    if not receipt_text:
        return ""

    safe_lines = []

    # Extract structured product information

    items = extract_receipt_items(receipt_text)

    for item in items:

        name = str(item.get("name") or "").strip()

        quantity = str(item.get("quantity") or "")

        rate = str(item.get("unit_price") or "")

        amount = str(item.get("amount") or "")

        line = f"{name} {quantity} {rate} {amount}"

        if not name:
            continue

        if SENSITIVE_PATTERN.search(line):
            continue

        if EMAIL_PATTERN.search(line):
            continue

        if LONG_NUMBER_PATTERN.search(line):
            continue

        if SUMMARY_PATTERN.search(line):
            continue

        if not AMOUNT_PATTERN.search(line):
            continue

        if len(line) > 200:
            continue

        safe_lines.append(line)

    # Also support raw single-line product rows
    # when local structured extraction is incomplete

    for raw_line in receipt_text.splitlines():

        line = raw_line.strip()

        if not line:
            continue

        if SENSITIVE_PATTERN.search(line):
            continue

        if EMAIL_PATTERN.search(line):
            continue

        if LONG_NUMBER_PATTERN.search(line):
            continue

        if SUMMARY_PATTERN.search(line):
            continue

        if not AMOUNT_PATTERN.search(line):
            continue

        if sum(char.isalpha() for char in line) < 2:
            continue

        if len(line) > 200:
            continue

        if line not in safe_lines:
            safe_lines.append(line)

    safe_text = "\n".join(safe_lines)

    if len(safe_text) > MAX_SAFE_TEXT_LENGTH:
        return ""

    return safe_text