import hashlib
import io
from pathlib import PurePosixPath

import fitz
from PIL import Image

MAX_FILE_SIZE = 10 * 1024 * 1024

MAX_IMAGE_PIXELS = 20_000_000

MAX_PDF_PAGES = 5

ALLOWED_FILE_TYPES = {
    "application/pdf",
    "image/jpeg",
    "image/png"
}

def validate_receipt_file(
    file_name,
    content_type,
    file_data
):

    # Check empty file

    if not file_data:

        raise ValueError("Receipt file is empty.")

    # Check maximum file size

    if len(file_data) > MAX_FILE_SIZE:

        raise ValueError(
            "Receipt file must not exceed 10 MB."
        )

    # Check supported file types

    if content_type not in ALLOWED_FILE_TYPES:

        raise ValueError(
            "Only PDF, JPEG and PNG files are allowed."
        )

    # Validate PDF content

    if content_type == "application/pdf":

        try:

            if not file_data.startswith(b"%PDF-"):

                raise ValueError("Invalid PDF signature.")

            with fitz.open(
                stream=file_data,
                filetype="pdf"
            ) as document:

                if document.needs_pass:

                    raise ValueError(
                        "Password-protected PDF is not allowed."
                    )

                if not 1 <= document.page_count <= MAX_PDF_PAGES:

                    raise ValueError(
                        "PDF must contain between 1 and 5 pages."
                    )

        except ValueError:

            raise

        except Exception as error:

            raise ValueError(
                "Invalid or corrupted PDF file."
            ) from error

    # Validate image content

    else:

        expected_format = (
            "JPEG"
            if content_type == "image/jpeg"
            else "PNG"
        )

        try:

            with Image.open(
                io.BytesIO(file_data)
            ) as image:

                if image.format != expected_format:

                    raise ValueError(
                        "Image content does not match file type."
                    )

                if image.width * image.height > MAX_IMAGE_PIXELS:

                    raise ValueError(
                        "Receipt image resolution is too large."
                    )

                image.verify()

        except ValueError:

            raise

        except Exception as error:

            raise ValueError(
                "Invalid or corrupted image file."
            ) from error

    # Sanitize original filename

    safe_file_name = PurePosixPath(
        (file_name or "receipt").replace("\\", "/")
    ).name

    safe_file_name = "".join(
        char for char in safe_file_name
        if char.isprintable()
    ).strip()[:255]

    if not safe_file_name or safe_file_name in {".", ".."}:

        safe_file_name = "receipt"

    # Generate SHA-256 file fingerprint

    file_hash = hashlib.sha256(
        file_data
    ).hexdigest()

    # Return validated file information

    return {
        "file_name": safe_file_name,
        "file_content_type": content_type,
        "file_sha256": file_hash,
        "file_data": file_data
    }