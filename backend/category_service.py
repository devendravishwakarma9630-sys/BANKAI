import re
import unicodedata


# ==========================================
# PRODUCT CATEGORY KEYWORDS
# ==========================================

CATEGORY_KEYWORDS = {

    "Groceries": [
        "rice", "basmati", "atta", "wheat",
        "flour", "dal", "pulses", "lentils",
        "sugar", "salt", "spices", "masala",
        "cooking oil", "sunflower oil",
        "mustard oil", "ghee", "milk",
        "butter", "bread", "biscuits",
        "vegetables", "fruits", "tea",
        "coffee", "poha", "suji", "oats",
        "paneer", "noodles", "pasta"
    ],

    "Electrical": [
        "led bulb", "bulb", "tube light",
        "switch", "socket", "extension board",
        "electric wire", "ceiling fan",
        "table fan", "plug", "adapter",
        "torch", "night lamp"
    ],

    "Electronics": [
        "usb cable", "usb c cable",
        "usb type c", "type c cable",
        "braided cable", "charging cable",
        "data cable", "micro usb",
        "lightning cable", "charger",
        "earphones", "headphones",
        "power bank", "speaker",
        "keyboard", "mouse",
        "mobile phone", "smartphone",
        "laptop", "tablet",
        "television", "remote control",
        "hdmi cable", "usb hub",
        "pendrive", "memory card"
    ],

    "Clothing": [
        "t shirt", "tshirt", "shirt",
        "jeans", "trousers", "pants",
        "shorts", "kurta", "saree",
        "dress", "jacket", "sweater",
        "socks", "underwear", "leggings"
    ],

    "Sports": [
        "cricket bat", "cricket ball",
        "football", "basketball", "volleyball",
        "badminton", "racket", "shuttlecock",
        "dumbbell", "yoga mat",
        "skipping rope", "tennis ball"
    ],

    "Home Essentials": [
        "floor cleaner", "detergent",
        "washing powder", "dishwash",
        "dishwashing liquid", "broom",
        "mop", "bucket", "dustbin",
        "toilet cleaner", "glass cleaner",
        "liquid detergent", "scrubber",
        "garbage bag", "bedsheet",
        "pillow", "towel", "curtain",
        "microfiber", "microfibre",
        "cleaning cloth", "dusting cloth",
        "cleaning sponge", "cleaning brush",
        "microfiber cloth", "cleaning wipes",
        "duster", "doormat"
    ],

    "Kitchen Essentials": [
        "pressure cooker", "frying pan",
        "saucepan", "utensils", "spoon",
        "plate", "bowl", "knife",
        "water bottle", "lunch box",
        "container", "chopping board",
        "kettle", "mixer grinder"
    ],

    "Personal Care": [
        "shampoo", "conditioner",
        "toothpaste", "toothbrush",
        "body wash", "face wash",
        "soap", "hair oil", "perfume",
        "deodorant", "moisturizer",
        "sunscreen", "razor",
        "shaving cream", "hand wash"
    ],

    "Healthcare": [
        "medicine", "paracetamol",
        "antiseptic", "bandage",
        "thermometer", "vitamin",
        "sanitizer", "pain relief"
    ],

    "Stationery": [
        "notebook", "pen", "pencil",
        "eraser", "sharpener", "marker",
        "drawing book", "calculator",
        "stapler", "file folder",
        "highlighter", "crayon"
    ],

    "Footwear": [
        "shoes", "slippers", "sandals",
        "sneakers", "flip flops",
        "sports shoes", "formal shoes"
    ],

    "Baby Care": [
        "diaper", "diapers", "baby wipes",
        "baby lotion", "baby powder",
        "baby shampoo", "baby food",
        "feeding bottle"
    ],

    "Toys & Games": [
        "toy car", "doll", "puzzle",
        "board game", "teddy bear",
        "building blocks", "toy",
        "remote control car"
    ]
}


# ==========================================
# NORMALIZE PRODUCT NAME
# ==========================================

def normalize_product_name(product_name):

    text = unicodedata.normalize(
        "NFKC",
        str(product_name or "")
    )

    text = text.lower()

    text = re.sub(r"[^a-z0-9\s]", " ", text)

    text = re.sub(r"\s+", " ", text)

    return text.strip()


# ==========================================
# DETECT INDIVIDUAL PRODUCT CATEGORY
# ==========================================

def detect_product_category(product_name):

    text = normalize_product_name(product_name)

    if not text:
        return "Uncategorized"

    scores = {}

    for category, keywords in CATEGORY_KEYWORDS.items():

        matched_scores = []

        for keyword in keywords:

            pattern = (
                r"\b"
                + re.escape(keyword)
                + r"\b"
            )

            if re.search(pattern, text):

                # Give priority to specific phrases
                matched_scores.append(
                    len(keyword.split())
                )

        if matched_scores:

            scores[category] = max(matched_scores)

    if not scores:
        return "Uncategorized"

    highest_score = max(scores.values())

    best_categories = [
        category
        for category, score in scores.items()
        if score == highest_score
    ]

    # Avoid guessing when categories conflict
    if len(best_categories) != 1:
        return "Uncategorized"

    return best_categories[0]
    