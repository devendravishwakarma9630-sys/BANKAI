from schemas import ReceiptSaveRequest

from receipt_save_service import prepare_category_transactions


data = ReceiptSaveRequest(

    merchant_name="Test Supermarket",

    receipt_date="2026-12-09",

    receipt_total="1100.00",

    tax="180.00",

    discount="80.00",

    round_off="0.00",

    tax_included=False,

    discount_included=False,

    user_confirmed=True,

    items=[

        {
            "name": "Rice",
            "category": "Groceries",
            "quantity": "1",
            "unit_price": "600.00",
            "amount": "600.00"
        },

        {
            "name": "LED Bulb",
            "category": "Electrical",
            "quantity": "1",
            "unit_price": "400.00",
            "amount": "400.00"
        }

    ]

)


result = prepare_category_transactions(data)

print("\n========== ADJUSTMENT TEST ==========")

for transaction in result["transactions"]:

    print(
        transaction["category"],
        "- Rs.",
        f"{transaction['amount'] / 100:.2f}"
    )

print(
    "\nTotal Expense: Rs.",
    f"{result['total_amount'] / 100:.2f}"
)

actual_categories = {
    transaction["category"]: transaction["amount"]
    for transaction in result["transactions"]
}

assert actual_categories == {
    "Groceries": 66000,
    "Electrical": 44000
}

assert result["total_amount"] == 110000

print("\nGST and discount allocation test passed!")


# Test incorrect receipt total

invalid_data = data.model_copy(
    update={"receipt_total": data.receipt_total + 100}
)

try:

    prepare_category_transactions(invalid_data)

except ValueError as error:

    print("\nIncorrect receipt rejected:", error)

else:

    raise AssertionError(
        "Invalid receipt should have been rejected."
    )

print("\nAll adjustment tests passed!")