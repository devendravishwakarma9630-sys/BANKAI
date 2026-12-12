import io
import hashlib

import fitz
from PIL import Image

from receipt_file_service import (
    validate_receipt_file,
    MAX_FILE_SIZE
)


# Create sample PDF

with fitz.open() as document:

    page = document.new_page()

    page.insert_text(
        (50, 50),
        "BankAI Test Receipt - Rs. 500"
    )

    pdf_data = document.tobytes()


# Create sample PNG image

image_buffer = io.BytesIO()

Image.new(
    "RGB",
    (500, 500),
    "white"
).save(image_buffer, format="PNG")

png_data = image_buffer.getvalue()


print("\n========== FILE VALIDATION TEST ==========\n")


# TEST 1: Valid PDF

result = validate_receipt_file(
    "receipt.pdf",
    "application/pdf",
    pdf_data
)

assert result["file_data"] == pdf_data

assert len(result["file_sha256"]) == 64

print("Test 1: Valid PDF accepted.")


# TEST 2: Valid PNG

result = validate_receipt_file(
    "receipt.png",
    "image/png",
    png_data
)

assert result["file_content_type"] == "image/png"

print("Test 2: Valid PNG accepted.")


# TEST 3: Same file with different names

first = validate_receipt_file(
    "receipt1.pdf",
    "application/pdf",
    pdf_data
)

second = validate_receipt_file(
    "receipt2.pdf",
    "application/pdf",
    pdf_data
)

assert first["file_sha256"] == second["file_sha256"]

print("Test 3: Same file generates same hash.")


# TEST 4: Different files generate different hashes

assert first["file_sha256"] != result["file_sha256"]

print("Test 4: Different files generate different hashes.")


# TEST 5: Verify SHA-256 accuracy

expected_hash = hashlib.sha256(pdf_data).hexdigest()

assert first["file_sha256"] == expected_hash

print("Test 5: SHA-256 hash verified.")


# TEST 6: Unsafe filename

result = validate_receipt_file(
    "../../receipt.pdf",
    "application/pdf",
    pdf_data
)

assert result["file_name"] == "receipt.pdf"

print("Test 6: Unsafe filename sanitized.")


# Helper function for invalid files

def expect_rejection(
    test_name,
    file_name,
    content_type,
    file_data
):

    try:

        validate_receipt_file(
            file_name,
            content_type,
            file_data
        )

    except ValueError as error:

        print(f"{test_name}: Rejected successfully.")

        print(f"Reason: {error}")

    else:

        raise AssertionError(
            f"{test_name}: Invalid file was accepted."
        )


# TEST 7: Empty file

expect_rejection(
    "Test 7",
    "empty.pdf",
    "application/pdf",
    b""
)


# TEST 8: Unsupported file type

expect_rejection(
    "Test 8",
    "receipt.txt",
    "text/plain",
    b"Invalid receipt file"
)


# TEST 9: Fake PDF

expect_rejection(
    "Test 9",
    "fake.pdf",
    "application/pdf",
    b"This is not a PDF"
)


# TEST 10: Incorrect content type

expect_rejection(
    "Test 10",
    "fake.png",
    "image/png",
    pdf_data
)


# TEST 11: Oversized file

expect_rejection(
    "Test 11",
    "large.pdf",
    "application/pdf",
    b"x" * (MAX_FILE_SIZE + 1)
)


print("\n========================================")

print("All 11 file validation tests passed!")

print("========================================")