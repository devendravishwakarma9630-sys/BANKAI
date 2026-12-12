import os
import io
import time
from pathlib import Path

import pytesseract
from PIL import Image, ImageOps, ImageFilter
import pymupdf

from dotenv import load_dotenv


# ==========================================
# ENVIRONMENT CONFIGURATION
# ==========================================

load_dotenv(Path(__file__).with_name(".env"))

TESSERACT_CMD = os.getenv(
    "TESSERACT_CMD",
    "tesseract"
)

pytesseract.pytesseract.tesseract_cmd = TESSERACT_CMD


# ==========================================
# OCR CONFIGURATION
# ==========================================

MAX_FILE_SIZE = 10 * 1024 * 1024

ALLOWED_FILE_TYPES = {
    "image/jpeg",
    "image/png",
    "application/pdf"
}

OCR_LANGUAGE = "eng"

OCR_TIMEOUT = 30

MAX_PDF_PAGES = 5

MAX_IMAGE_PIXELS = 20_000_000

Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS


# ==========================================
# VALIDATE RECEIPT
# ==========================================

def validate_receipt(file_bytes, content_type):

    if not file_bytes:
        raise ValueError("Receipt file is empty.")

    if len(file_bytes) > MAX_FILE_SIZE:
        raise ValueError("Receipt must not exceed 10 MB.")

    if content_type not in ALLOWED_FILE_TYPES:
        raise ValueError(
            "Only JPG, PNG and PDF files are supported."
        )


# ==========================================
# PREPROCESS IMAGE
# ==========================================

def preprocess_image(image):

    if image.width * image.height > MAX_IMAGE_PIXELS:
        raise ValueError("Receipt image resolution is too large.")

    # Correct image orientation
    image = ImageOps.exif_transpose(image)

    # Convert image to grayscale
    image = ImageOps.grayscale(image)

    # Improve contrast
    image = ImageOps.autocontrast(image)

    # Improve text sharpness
    image = image.filter(ImageFilter.SHARPEN)

    return image


# ==========================================
# EXTRACT TEXT USING TESSERACT
# ==========================================

def extract_text_from_image(image, timeout=OCR_TIMEOUT):

    processed_image = preprocess_image(image)

    text = pytesseract.image_to_string(
        processed_image,
        lang=OCR_LANGUAGE,
        config="--oem 3 --psm 6",
        timeout=timeout
    )

    return text.strip()


# ==========================================
# PROCESS JPG / PNG RECEIPT
# ==========================================

def process_image_receipt(file_bytes, content_type):

    with Image.open(io.BytesIO(file_bytes)) as image:

        expected_format = {
            "image/jpeg": "JPEG",
            "image/png": "PNG"
        }[content_type]

        if image.format != expected_format:
            raise ValueError("Invalid receipt image format.")

        return extract_text_from_image(image)


# ==========================================
# PROCESS PDF RECEIPT
# ==========================================

def process_pdf_receipt(file_bytes):

    extracted_pages = []

    deadline = time.monotonic() + OCR_TIMEOUT

    with pymupdf.open(
        stream=file_bytes,
        filetype="pdf"
    ) as document:

        if not document.is_pdf:
            raise ValueError("Invalid PDF file.")

        if document.needs_pass:
            raise ValueError(
                "Password-protected PDFs are not supported."
            )

        if len(document) > MAX_PDF_PAGES:
            raise ValueError(
                "PDF receipt must not exceed 5 pages."
            )

        for page in document:

            if time.monotonic() >= deadline:
                raise ValueError("Receipt processing timed out.")

            # First try direct PDF text extraction
            page_text = page.get_text("text").strip()

            # Use OCR when readable text is unavailable
            if len(page_text) < 30:

                scale = min(
                    2.5,
                    (MAX_IMAGE_PIXELS /
                     max(page.rect.width * page.rect.height, 1)) ** 0.5
                )

                pixmap = page.get_pixmap(
                    matrix=pymupdf.Matrix(scale, scale),
                    colorspace=pymupdf.csRGB,
                    alpha=False
                )

                image = Image.frombytes(
                    "RGB",
                    (pixmap.width, pixmap.height),
                    pixmap.samples
                )

                remaining = deadline - time.monotonic()

                if remaining <= 0:
                    raise ValueError("Receipt processing timed out.")

                page_text = extract_text_from_image(
                    image,
                    timeout=remaining
                )

            extracted_pages.append(page_text)

    return "\n\n".join(extracted_pages).strip()


# ==========================================
# MAIN RECEIPT TEXT EXTRACTION
# ==========================================

def extract_receipt_text(file_bytes, content_type):

    validate_receipt(file_bytes, content_type)

    if content_type == "application/pdf":

        text = process_pdf_receipt(file_bytes)

    else:

        text = process_image_receipt(
            file_bytes,
            content_type
        )

    if not text.strip():
        raise ValueError(
            "No readable text found in the receipt."
        )

    return text
    
