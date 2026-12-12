from schemas import ReceiptSaveRequest

from receipt_save_service import prepare_category_transactions


data = ReceiptSaveRequest(

    merchant_name="DMart",

    receipt_date="2026-12-09",

    receipt_total="1500.00",

    tax="0.00",

    discount="0.00",

    round_off="0.00",

    tax_included=True,

    discount_included=True,

    user_confirmed=True,

    items=[

        {
            "name": "Rice",
            "category": "Groceries",
            "quantity": "1",
            "unit_price": "450.00",
            "amount": "450.00"
        },

        {
            "name": "Sugar",
            "category": "Groceries",
            "quantity": "1",
            "unit_price": "50.00",
            "amount": "50.00"
        },

        {
            "name": "LED Bulb",
            "category": "Electrical",
            "quantity": "1",
            "unit_price": "120.00",
            "amount": "120.00"
        },

        {
            "name": "USB Cable",
            "category": "Electronics",
            "quantity": "1",
            "unit_price": "250.00",
            "amount": "250.00"
        },

        {
            "name": "T-Shirt",
            "category": "Clothing",
            "quantity": "1",
            "unit_price": "500.00",
            "amount": "500.00"
        },

        {
            "name": "Cleaning Cloth",
            "category": "Home Essentials",
            "quantity": "1",
            "unit_price": "130.00",
            "amount": "130.00"
        }

    ]

)


result = prepare_category_transactions(data)


print("\n========== RECEIPT TEST ==========")

print("Merchant:", result["merchant_name"])

print("Total Products:", len(result["allocated_items"]))

print("\nCategory-wise Transactions:")


for transaction in result["transactions"]:

    print(
        transaction["category"],
        "- Rs.",
        f"{transaction['amount'] / 100:.2f}"
    )


print("\nTotal Transactions:", len(result["transactions"]))

print(
    "Total Expense: Rs.",
    f"{result['total_amount'] / 100:.2f}"
)


# Verify expected results

actual_categories = {
    transaction["category"]: transaction["amount"]
    for transaction in result["transactions"]
}

assert actual_categories == {
    "Groceries": 50000,
    "Electrical": 12000,
    "Electronics": 25000,
    "Clothing": 50000,
    "Home Essentials": 13000
}

assert len(result["allocated_items"]) == 6

assert len(result["transactions"]) == 5

assert result["total_amount"] == 150000


print("\nAll receipt allocation tests passed!")