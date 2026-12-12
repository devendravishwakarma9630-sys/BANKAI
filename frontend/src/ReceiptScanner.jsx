import { useState, useRef, useEffect } from "react";

import {
  UploadCloud,
  ScanLine,
  FileText,
  Image,
  FolderOpen,
  X,
  AlertCircle,
  ShieldCheck,
  LoaderCircle
} from "lucide-react";

import "./ReceiptScanner.css";

import {
  scanReceipt,
  assistReceiptWithAI,
  saveReceipt
} from "./api";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "application/pdf"
];

const RECEIPT_CATEGORIES = [
  "Groceries",
  "Electrical",
  "Electronics",
  "Clothing",
  "Sports",
  "Home Essentials",
  "Kitchen Essentials",
  "Personal Care",
  "Healthcare",
  "Stationery",
  "Footwear",
  "Baby Care",
  "Toys & Games",
  "Uncategorized"
];
export default function ReceiptScanner({ onClose, onReceiptSaved }) {

  // ==========================================
  // STATE VARIABLES
  // ==========================================

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [error, setError] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  const [isScanning, setIsScanning] = useState(false);
  // Receipt saving states

  const [isSaving, setIsSaving] = useState(false);

  const [userConfirmed, setUserConfirmed] = useState(false);

  const [saveMessage, setSaveMessage] = useState("");

  const [savedReceipt, setSavedReceipt] = useState(null);
  const [scannedData, setScannedData] = useState(null);

  // Individual receipt products
  const [receiptItems, setReceiptItems] = useState([]);

  // Gemini AI permission
  const [allowAI, setAllowAI] = useState(false);

  // Reviewed product text
  const [aiProductText, setAiProductText] = useState("");

  // AI processing status
  const [isAIProcessing, setIsAIProcessing] = useState(false);

  // AI response message
  const [aiMessage, setAiMessage] = useState("");

  // AI suggested products
  const [aiSuggestedItems, setAiSuggestedItems] = useState([]);

  // Expected product total
  const [expectedItemsTotal, setExpectedItemsTotal] = useState("");
  // ==========================================
// RECEIPT TAX AND DISCOUNT STATES
// ==========================================

const [receiptTax, setReceiptTax] = useState("");

const [receiptDiscount, setReceiptDiscount] = useState("");

const [receiptRoundOff, setReceiptRoundOff] = useState("");

const [taxIncluded, setTaxIncluded] = useState(null);

const [discountIncluded, setDiscountIncluded] = useState(null);
const fileInputRef = useRef(null);
// ==========================================
// RESET CONFIRMATION WHEN RECEIPT CHANGES
// ==========================================

useEffect(() => {

  setUserConfirmed(false);
  setSaveMessage("");

}, [
  scannedData,
  receiptItems,
  receiptTax,
  receiptDiscount,
  receiptRoundOff,
  taxIncluded,
  discountIncluded
]);
    // ==========================================
  // DYNAMIC RECEIPT AMOUNT CALCULATION
  // ==========================================

  function toPaise(value) {

    const text = String(value ?? "").trim();

    if (!/^\d{1,10}(\.\d{1,2})?$/.test(text)) {
      return null;
    }

    const [rupees, paise = ""] = text.split(".");

    return (
      Number(rupees) * 100 +
      Number(paise.padEnd(2, "0"))
    );

  }

  const allItemAmountsValid =
    receiptItems.length > 0 &&
    receiptItems.every((item) => {

      const amount = toPaise(item.amount);

      return amount !== null && amount > 0;

    });

  const itemsTotalPaise = receiptItems.reduce(
    (total, item) =>
      total + (toPaise(item.amount) ?? 0),
    0
  );

  const receiptTotalPaise = toPaise(
    scannedData?.receipt_total ??
    scannedData?.amount
  );

  const currentItemsTotal =
    (itemsTotalPaise / 100).toFixed(2);

  const amountDifference =
    receiptTotalPaise !== null
      ? (
          (receiptTotalPaise - itemsTotalPaise) / 100
        ).toFixed(2)
      : null;
  // ==========================================
// TAX, DISCOUNT AND ROUND-OFF CALCULATION
// ==========================================

const taxPaise = toPaise(receiptTax);

const discountPaise = toPaise(receiptDiscount);

const roundOffText = String(receiptRoundOff).trim();

const roundOffAbsolutePaise = toPaise(
  roundOffText.replace(/^[+-]/, "")
);

const roundOffPaise =
  roundOffAbsolutePaise === null
    ? null
    : roundOffText.startsWith("-")
      ? -roundOffAbsolutePaise
      : roundOffAbsolutePaise;


// Validate adjustment information

const adjustmentsValid =
  taxPaise !== null &&
  discountPaise !== null &&
  roundOffPaise !== null &&
  (
    taxPaise === 0 ||
    typeof taxIncluded === "boolean"
  ) &&
  (
    discountPaise === 0 ||
    typeof discountIncluded === "boolean"
  );


// Calculate additional GST

const additionalTaxPaise =
  taxIncluded === false
    ? (taxPaise ?? 0)
    : 0;


// Calculate additional discount

const additionalDiscountPaise =
  discountIncluded === false
    ? (discountPaise ?? 0)
    : 0;


// Calculate final payable amount

const finalTotalPaise =
  itemsTotalPaise +
  additionalTaxPaise -
  additionalDiscountPaise +
  (roundOffPaise ?? 0);


const finalCalculatedTotal =
  adjustmentsValid
    ? (finalTotalPaise / 100).toFixed(2)
    : null;


// Calculate final difference

const finalAmountDifference =
  receiptTotalPaise !== null &&
  adjustmentsValid
    ? (
        (receiptTotalPaise - finalTotalPaise) / 100
      ).toFixed(2)
    : null;


// Verify final receipt total

const totalsMatch =
  allItemAmountsValid &&
  adjustmentsValid &&
  receiptTotalPaise !== null &&
  receiptTotalPaise > 0 &&
  finalTotalPaise === receiptTotalPaise;


  // ==========================================
  // VALIDATE RECEIPT FILE
  // ==========================================

  function handleFile(file) {

    if (!file || isScanning || isAIProcessing) {
      return;
    }

    setError("");

    if (!ALLOWED_TYPES.includes(file.type)) {

      setError(
        "Please upload a JPG, JPEG, PNG or PDF file."
      );

      return;
    }

    if (file.size === 0) {

      setError("The selected file is empty.");

      return;
    }

    if (file.size > MAX_FILE_SIZE) {

      setError(
        "Receipt size must not exceed 10 MB."
      );

      return;
    }

    // Reset previous receipt information

    setScannedData(null);
    setReceiptItems([]);
    setAllowAI(false);
    setAiProductText("");
    setAiMessage("");
    setExpectedItemsTotal("");
    setUserConfirmed(false);
    setSaveMessage("");
    setSavedReceipt(null);
    setExpectedItemsTotal("");
    setReceiptTax("");
    setReceiptDiscount("");
    setReceiptRoundOff("");
    setTaxIncluded(null);
    setDiscountIncluded(null);

    setSelectedFile(file);

  }


  // ==========================================
  // GENERATE RECEIPT PREVIEW
  // ==========================================

  useEffect(() => {

    if (!selectedFile) {

      setPreviewUrl("");

      return;
    }

    const url = URL.createObjectURL(selectedFile);

    setPreviewUrl(url);

    return () => URL.revokeObjectURL(url);

  }, [selectedFile]);


  // ==========================================
  // HANDLE FILE SELECTION
  // ==========================================

  function handleFileChange(event) {

    const file = event.target.files?.[0];

    handleFile(file);

    event.target.value = "";

  }


  // ==========================================
  // HANDLE DRAG AND DROP
  // ==========================================

  function handleDrop(event) {

    event.preventDefault();

    setIsDragging(false);

    handleFile(event.dataTransfer.files?.[0]);

  }


  // ==========================================
  // SCAN RECEIPT USING OCR BACKEND
  // ==========================================

  async function handleScanReceipt() {

    if (!selectedFile || isScanning || isAIProcessing) {
      return;
    }

    setIsScanning(true);

    setError("");
    setScannedData(null);

    // Reset previous receipt information

    setReceiptItems([]);
    setAllowAI(false);
    setAiProductText("");
    setAiMessage("");
    setExpectedItemsTotal("");
    setExpectedItemsTotal("");
    setUserConfirmed(false);
    setSaveMessage("");
    setSavedReceipt(null);
    setReceiptTax("");
    setReceiptDiscount("");
    setReceiptRoundOff("");
    setTaxIncluded(null);
    setDiscountIncluded(null);

    try {

      const response = await scanReceipt(selectedFile);

      if (
        response.status !== "success" ||
        !response.receipt
      ) {

        throw new Error("Receipt scanning failed.");

      }

      const receipt = response.receipt;

      // Store basic receipt information

      setScannedData(receipt);
      // Store GST and discount information

const adjustments = receipt.adjustments || {};

setReceiptTax(
  adjustments.tax != null
    ? String(adjustments.tax)
    : ""
);

setReceiptDiscount(
  adjustments.discount != null
    ? String(adjustments.discount)
    : ""
);

setReceiptRoundOff(
  adjustments.round_off != null
    ? String(adjustments.round_off)
    : ""
);

setTaxIncluded(
  adjustments.tax_included ?? null
);

setDiscountIncluded(
  adjustments.discount_included ?? null
);

      // Store individual products

      setReceiptItems(
        Array.isArray(receipt.items)
          ? receipt.items
          : []
      );

      // Store filtered product text

      setAiProductText(
        receipt.ai_preview_text || ""
      );

      // Store expected items total

      setExpectedItemsTotal(
        receipt.items_total || ""
      );

    } catch (err) {

      setError(
        err.message || "Unable to scan receipt."
      );

    } finally {

      setIsScanning(false);

    }

  }


  // ==========================================
  // UPDATE INDIVIDUAL RECEIPT ITEM
  // ==========================================

  function handleItemChange(index, field, value) {

    if (isScanning || isAIProcessing) {
      return;
    }

    setReceiptItems((previousItems) =>
      previousItems.map((item, itemIndex) =>

        itemIndex === index

          ? {
              ...item,
              [field]: value,
              requires_review: true
            }

          : item
      )
    );

    setAiMessage("");

  }


  // ==========================================
  // ADD NEW RECEIPT ITEM
  // ==========================================

  function handleAddItem() {

    if (isScanning || isAIProcessing) {
      return;
    }

    setReceiptItems((previousItems) => [

      ...previousItems,

      {
        name: "",
        quantity: "1",
        unit_price: "",
        amount: "",
        category: "Uncategorized",
        requires_review: true
      }

    ]);

    setAiMessage("");

  }


  // ==========================================
  // REMOVE INDIVIDUAL RECEIPT ITEM
  // ==========================================
  
  function handleRemoveItem(index) {

    if (isScanning || isAIProcessing) {
      return;
    }

    setReceiptItems((previousItems) =>
      previousItems.filter(
        (_, itemIndex) => itemIndex !== index
      )
    );

    setAiMessage("");

  }


  // ==========================================
  // REMOVE SELECTED RECEIPT
  // ==========================================
// ==========================================
// GEMINI AI RECEIPT ASSISTANCE
// ==========================================

async function handleAIAssistance() {

  if (isScanning || isAIProcessing || !scannedData) {
    return;
  }

  setAiMessage("");

  // Check user permission

  if (!allowAI) {

    setAiMessage(
      "Please allow AI assistance before continuing."
    );

    return;
  }

  // Validate reviewed product text

  if (!aiProductText.trim()) {

    setAiMessage(
      "No product information available for AI analysis."
    );

    return;
  }

  // Validate expected product total

  const expectedTotal = Number(expectedItemsTotal);

  if (
    !Number.isFinite(expectedTotal) ||
    expectedTotal <= 0
  ) {

    setAiMessage(
      "Please enter a valid expected product total."
    );

    return;
  }

  setIsAIProcessing(true);

  // Require fresh permission for another request

  setAllowAI(false);

  try {

    const response = await assistReceiptWithAI(
      aiProductText.trim(),
      expectedItemsTotal,
      true
    );

    // Handle successful AI response

    if (
      response.status === "success" &&
      response.validation?.valid === true &&
      Array.isArray(response.items) &&
      response.items.length > 0
    ) {

      setAiSuggestedItems(
      response.items.map((item) => ({
        ...item,
      requires_review: true
  }))
);

      setAiMessage(
        "AI analysis completed. Please review all product details."
      );

      return;
    }

    // Handle incorrect AI amounts

    if (response.status === "validation_failed") {

      setAiMessage(
        "AI amount verification failed. Existing products have been preserved."
      );

      return;
    }

    // Handle API failure

    if (response.status === "fallback") {

      setAiMessage(
        "AI is temporarily unavailable. Continue with local results."
      );

      return;
    }

    setAiMessage(
      "AI could not improve the receipt details."
    );

  } catch (err) {

    setAiMessage(
      err.message || "Unable to process AI assistance."
    );

  } finally {

    setIsAIProcessing(false);

  }

}
  // ==========================================
// ACCEPT AI SUGGESTIONS
// ==========================================

function handleAcceptAISuggestions() {

  if (
    isScanning ||
    isAIProcessing ||
    aiSuggestedItems.length === 0
  ) {
    return;
  }

  const confirmed = window.confirm(
    "Replace your current product list with AI suggestions? Your manual product edits will be replaced."
  );

  if (!confirmed) {
    return;
  }

  setReceiptItems(
    aiSuggestedItems.map((item) => ({
      ...item,
      requires_review: true
    }))
  );

  setAiSuggestedItems([]);
  setAllowAI(false);

  setAiMessage(
    "AI suggestions applied. Please verify all products and amounts before saving."
  );

}


// ==========================================
// REJECT AI SUGGESTIONS
// ==========================================

function handleRejectAISuggestions() {

  if (isScanning || isAIProcessing) {
    return;
  }

  setAiSuggestedItems([]);
  setAllowAI(false);

  setAiMessage(
    "AI suggestions discarded. Your existing products have been preserved."
  );

}

// ==========================================
// SAVE RECEIPT AND CATEGORY TRANSACTIONS
// ==========================================

async function handleSaveReceipt() {

  if (
    isScanning ||
    isAIProcessing ||
    isSaving ||
    savedReceipt ||
    !scannedData
  ) {
    return;
  }

  setSaveMessage("");
  if (!selectedFile) {

  setSaveMessage(
    "Original receipt file is required."
  );

  return;

}

  // Verify user confirmation

  if (!userConfirmed) {
    setSaveMessage(
      "Please confirm all receipt details before saving."
    );
    return;
  }

  // Verify final receipt amount

  if (!totalsMatch) {
    setSaveMessage(
      "Please resolve the receipt amount mismatch."
    );
    return;
  }

  // Verify merchant name and date

  if (!scannedData.title?.trim() || !scannedData.date) {
    setSaveMessage(
      "Merchant name and receipt date are required."
    );
    return;
  }

  // Validate individual products

  const invalidItem = receiptItems.some((item) =>

    !item.name?.trim() ||

    item.name.trim().length > 150 ||

    !RECEIPT_CATEGORIES.includes(item.category) ||

    item.category === "Uncategorized" ||

    toPaise(item.amount) === null ||

    toPaise(item.amount) <= 0

  );

  if (invalidItem) {
    setSaveMessage(
      "Please verify all product names, categories and amounts."
    );
    return;
  }

  // Prepare request for backend

  const receiptData = {

    merchant_name: scannedData.title.trim(),

    receipt_date: scannedData.date,

    receipt_total: (
      receiptTotalPaise / 100
    ).toFixed(2),

    tax: (taxPaise / 100).toFixed(2),

    discount: (discountPaise / 100).toFixed(2),

    round_off: (roundOffPaise / 100).toFixed(2),

    tax_included: taxIncluded ?? true,

    discount_included: discountIncluded ?? true,

    user_confirmed: true,

    items: receiptItems.map((item) => ({

      name: item.name.trim(),

      category: item.category,

      quantity:
        item.quantity != null &&
        String(item.quantity).trim() !== ""
          ? String(item.quantity)
          : null,

      unit_price:
        item.unit_price != null &&
        String(item.unit_price).trim() !== ""
          ? String(item.unit_price)
          : null,

      amount: String(item.amount)

    }))

  };


  // Execute save request

  setIsSaving(true);

  setUserConfirmed(false);

  try {

    const response = await saveReceipt(
  receiptData,
  selectedFile
);

    if (response.status !== "success") {

      throw new Error("Receipt saving failed.");

    }

    setSavedReceipt(response);
    if (onReceiptSaved) {
  onReceiptSaved(response);
}

    setSaveMessage(
      `Receipt saved successfully. ${response.total_transactions} category-wise transactions created.`
    );

  } catch (err) {

    setSaveMessage(
      err.message || "Unable to save receipt."
    );

  } finally {

    setIsSaving(false);

  }

}
  function handleRemove() {

    if (isScanning || isAIProcessing) {
      return;
    }

    setSelectedFile(null);
    setScannedData(null);
    setReceiptItems([]);
    setAllowAI(false);
    setAiProductText("");
    setAiMessage("");
    setExpectedItemsTotal("");
    setExpectedItemsTotal("");
    setUserConfirmed(false);
    setSaveMessage("");
    setSavedReceipt(null);
    setReceiptTax("");
    setReceiptDiscount("");
    setReceiptRoundOff("");
    setTaxIncluded(null);
    setDiscountIncluded(null);
    setError("");
    setIsDragging(false);

  }


  // ==========================================
  // RECEIPT SCdisabled={isScanning || isAIProcessing || isSaving}NNER INTERFACE
  // ==========================================

  return (

    <div className="receipt-overlay">

      <div
        className="receipt-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-title"
      >

        {/* Scanner Header */}

        <div className="receipt-header">

          <div className="receipt-heading">

            <div className="receipt-heading-icon">

              <ScanLine size={28} />

            </div>

            <div>

              <h2 id="receipt-title">
                Upload Receipt
              </h2>

              <p>
                Automatically extract your transaction details.
              </p>

            </div>

          </div>

          <button
            type="button"
            className="receipt-close"
            onClick={onClose}
            disabled={isScanning || isAIProcessing}
            aria-label="Close receipt scanner"
          >

            <X size={24} />

          </button>

        </div>


        {/* Hidden File Input */}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,application/pdf"
          onChange={handleFileChange}
          disabled={isScanning || isAIProcessing}
          hidden
        />


        {/* Validation Error */}

        {error && (

          <div
            className="receipt-error"
            role="alert"
          >

            <AlertCircle size={18} />

            {error}

          </div>

        )}


        {/* Receipt Upload Section */}

        {!selectedFile && (

          <>

            <div
              className={`receipt-dropzone ${
                isDragging ? "dragging" : ""
              }`}
              onDragOver={(event) => {

                event.preventDefault();

                setIsDragging(true);

              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
            >

              <UploadCloud size={52} />

              <h3>
                Drag & drop your receipt here
              </h3>

              <p>
                Or select a receipt from your device
              </p>

              <button
                type="button"
                className="receipt-choose-button"
                onClick={() => fileInputRef.current?.click()}
              >

                <FolderOpen size={19} />

                Choose Receipt

              </button>

              <small>
                JPG, JPEG, PNG, PDF · Maximum 10 MB
              </small>

            </div>


            {/* Supported File Formats */}

            <div className="receipt-formats">

              <div className="receipt-format">

                <Image size={24} />

                <span>JPG / JPEG</span>

              </div>

              <div className="receipt-format">

                <Image size={24} />

                <span>PNG</span>

              </div>

              <div className="receipt-format">

                <FileText size={24} />

                <span>PDF</span>

              </div>

            </div>


            {/* Upload Instructions */}

            <div className="receipt-instructions">

              <ShieldCheck size={20} />

              <p>
                Upload a clear and readable receipt
                for better extraction accuracy.
              </p>

            </div>

          </>

        )}


        {/* Receipt Preview */}

        {selectedFile && (

          <div className="receipt-preview">

            <div className="receipt-file-info">

              <FileText size={24} />

              <div>

                <strong>
                  {selectedFile.name}
                </strong>

                <p>
                  {(selectedFile.size / 1024).toFixed(2)} KB
                </p>

              </div>

              <button
                type="button"
                onClick={handleRemove}
                disabled={isScanning || isAIProcessing}
                aria-label="Remove receipt"
              >

                <X size={20} />

              </button>

            </div>


            {/* PDF or Image Preview */}

            {previewUrl && (

              selectedFile.type === "application/pdf" ? (

                <iframe
                  src={previewUrl}
                  title="Receipt PDF Preview"
                  className="receipt-pdf-preview"
                />

              ) : (

                <img
                  src={previewUrl}
                  alt="Selected receipt preview"
                  className="receipt-image-preview"
                />

              )

            )}


            {/* Preview Actions */}

            <div className="receipt-preview-actions">

              <button
                type="button"
                className="receipt-retake"
                onClick={handleRemove}
                disabled={isScanning || isAIProcessing}
              >

                Choose Another Receipt

              </button>

              <button
                type="button"
                className="receipt-process"
                onClick={handleScanReceipt}
                disabled={
                  isScanning ||
                  isAIProcessing ||
                  !selectedFile
                }
              >

                {isScanning ? (

                  <LoaderCircle
                    size={18}
                    className="receipt-spinner"
                  />

                ) : (

                  <ScanLine size={18} />

                )}

                {isScanning
                  ? "Scanning Receipt..."
                  : "Scan Receipt"}

              </button>

            </div>

          </div>

        )}


        {/* Scanned Receipt Details */}

        {scannedData && (

          <div className="receipt-result">

            <div className="receipt-result-header">

              <ShieldCheck size={26} />

              <div>

                <h3>
                  Receipt Scanned Successfully
                </h3>

                <p>
                  Please verify the extracted details.
                </p>

              </div>

            </div>


            <div className="receipt-result-grid">

              <div className="receipt-result-field">

                <label>Merchant / Title</label>

                <strong>
                  {scannedData.title || "Not detected"}
                </strong>

              </div>


              <div className="receipt-result-field">

                <label>Total Amount</label>

                <strong>
                  {scannedData.amount
                    ? `₹${scannedData.amount}`
                    : "Not detected"}
                </strong>

              </div>


              <div className="receipt-result-field">

                <label>Transaction Date</label>

                <strong>
                  {scannedData.date || "Not detected"}
                </strong>

              </div>


              <div className="receipt-result-field">

                <label>Detected Products</label>

                <strong>
                  {receiptItems.length} Items
                </strong>

              </div>


              <div className="receipt-result-field">

                <label>Transaction Type</label>

                <strong>Expense</strong>

              </div>


              <div className="receipt-result-field">

                <label>Description</label>

                <strong>
                  {scannedData.description || "Not available"}
                </strong>

              </div>

            </div>


            {scannedData.missing_fields?.length > 0 && (

              <div className="receipt-error">

                <AlertCircle size={18} />

                Some details could not be detected.
                Please fill them manually.

              </div>

            )}

            {/* Individual Receipt Products */}

<div className="receipt-items-section">

  <div className="receipt-items-header">
    <h3>Review Receipt Products</h3>
    <p>Edit product details and verify their categories.</p>
  </div>

  {receiptItems.length === 0 && (
    <p>No products detected. Add products manually.</p>
  )}

  {receiptItems.map((item, index) => (

    <div className="receipt-item-card" key={index}>

      <div className="receipt-item-header">

        <h4>Product {index + 1}</h4>

        <button
          type="button"
          className="receipt-item-remove"
          onClick={() => handleRemoveItem(index)}
          disabled={
  isScanning ||
  isAIProcessing ||
  isSaving ||
  Boolean(savedReceipt)
}
          aria-label={`Remove product ${index + 1}`}
        >
          <X size={18} />
        </button>

      </div>

      <div className="receipt-item-fields">

        <div className="receipt-item-field">

          <label>Product Name</label>

          <input
            type="text"
            value={item.name || ""}
            onChange={(event) =>
              handleItemChange(
                index,
                "name",
                event.target.value
              )
            }
            disabled={
  isScanning ||
  isAIProcessing ||
  isSaving ||
  Boolean(savedReceipt)
}
            placeholder="Enter product name"
          />

        </div>

        <div className="receipt-item-field">

          <label>Category</label>

          <select
            value={item.category || "Uncategorized"}
            onChange={(event) =>
              handleItemChange(
                index,
                "category",
                event.target.value
              )
            }
            disabled={
  isScanning ||
  isAIProcessing ||
  isSaving ||
  Boolean(savedReceipt)
}
          >

            {RECEIPT_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}

          </select>

        </div>

        <div className="receipt-item-field">

          <label>Quantity</label>

          <input
            type="number"
            min="0.001"
            step="any"
            value={item.quantity ?? ""}
            onChange={(event) =>
              handleItemChange(
                index,
                "quantity",
                event.target.value
              )
            }
            disabled={
  isScanning ||
  isAIProcessing ||
  isSaving ||
  Boolean(savedReceipt)
}
          />

        </div>

        <div className="receipt-item-field">

          <label>Unit Price (₹)</label>

          <input
            type="number"
            min="0"
            step="0.01"
            value={item.unit_price ?? ""}
            onChange={(event) =>
              handleItemChange(
                index,
                "unit_price",
                event.target.value
              )
            }
            disabled={
  isScanning ||
  isAIProcessing ||
  isSaving ||
  Boolean(savedReceipt)
}
          />

        </div>

        <div className="receipt-item-field">

          <label>Total Amount (₹)</label>

          <input
            type="number"
            min="0.01"
            step="0.01"
            value={item.amount ?? ""}
            onChange={(event) =>
              handleItemChange(
                index,
                "amount",
                event.target.value
              )
            }
            disabled={isScanning || isAIProcessing}
          />

        </div>
      </div>

    </div>

  ))}

  <button
    type="button"
    className="receipt-add-item"
    onClick={handleAddItem}
    disabled={
      isScanning ||
      isAIProcessing ||
      receiptItems.length >= 200
    }
  >
    + Add Product
  </button>
  {/* Gemini AI Assistance Section */}

<div className="receipt-ai-section">

  <div className="receipt-ai-header">

    <ShieldCheck size={24} />

    <div>
      <h3>Smart AI Assistance</h3>
      <p>Powered by Google Gemini</p>
    </div>

  </div>

  <p className="receipt-ai-description">
    AI can help identify unclear product names
    and improve product categorization.
  </p>

  <div className="receipt-item-field">

    <label>Review Product Text Before Sharing</label>

    <textarea
      className="receipt-ai-textarea"
      rows={6}
      value={aiProductText}
      onChange={(event) => {

        setAiProductText(event.target.value);
        setAllowAI(false);
        setAiSuggestedItems([]);
        setAiMessage("");

      }}
      disabled={
  isScanning ||
  isAIProcessing ||
  isSaving ||
  Boolean(savedReceipt)
}
      maxLength={12000}
      placeholder="No product text available."
    />

  </div>

  <div className="receipt-item-field">

    <label>Expected Products Subtotal (₹)</label>

    <input
      type="number"
      min="0.01"
      step="0.01"
      value={expectedItemsTotal}
      onChange={(event) => {

        setExpectedItemsTotal(event.target.value);
        setAllowAI(false);
        setAiSuggestedItems([]);
        setAiMessage("");

      }}
      disabled={isScanning || isAIProcessing}
    />

    <small>
      Enter the verified product subtotal,
      before additional tax or discount adjustments.
    </small>

  </div>

  <div className="receipt-ai-privacy">

    <ShieldCheck size={20} />

    <p>
      Only the reviewed product text and expected
      subtotal are submitted to the AI assistance service.
      Do not include personal or payment information.
    </p>

  </div>

  <label className="receipt-ai-consent">

    <input
      type="checkbox"
      checked={allowAI}
      onChange={(event) =>
        setAllowAI(event.target.checked)
      }
      disabled={
        isScanning ||
        isAIProcessing ||
        !aiProductText.trim()
      }
    />

    <span>
      I have reviewed the product text and allow
      Google Gemini to process this information.
    </span>

  </label>

  <button
    type="button"
    className="receipt-ai-button"
    onClick={handleAIAssistance}
    disabled={
      !allowAI ||
      isScanning ||
      isAIProcessing ||
      !aiProductText.trim() ||
      toPaise(expectedItemsTotal) === null ||
      toPaise(expectedItemsTotal) <= 0
    }
  >

    {isAIProcessing ? (

      <LoaderCircle
        size={18}
        className="receipt-spinner"
      />

    ) : (

      <ScanLine size={18} />

    )}

    {isAIProcessing
      ? "Analyzing Products..."
      : "Analyze Products with AI"}

  </button>

  {aiMessage && (

    <div
      className="receipt-ai-message"
      role="status"
    >

      {aiMessage}

    </div>

  )}
{/* Gemini AI Suggested Products */}

{aiSuggestedItems.length > 0 && (

  <div className="receipt-ai-suggestions">

    <h3>AI Suggested Products</h3>

    <p>
      Review the AI-generated suggestions before
      replacing your existing products.
    </p>

    {aiSuggestedItems.map((item, index) => (

      <div
        className="receipt-ai-suggestion-card"
        key={index}
      >

        <div className="receipt-ai-suggestion-heading">

          <ShieldCheck size={18} />

          <strong>Suggested Product {index + 1}</strong>

        </div>

        <div className="receipt-summary-row">
          <span>Original Name</span>

          <strong>
            {item.original_name || "Not available"}
          </strong>
        </div>

        <div className="receipt-summary-row">
          <span>Suggested Name</span>

          <strong>
            {item.name || "Not available"}
          </strong>
        </div>

        <div className="receipt-summary-row">
          <span>Suggested Category</span>

          <strong>
            {item.category || "Uncategorized"}
          </strong>
        </div>

        <div className="receipt-summary-row">
          <span>Quantity</span>

          <strong>
            {item.quantity ?? "Not available"}
          </strong>
        </div>

        <div className="receipt-summary-row">
          <span>Unit Price</span>

          <strong>
            {item.unit_price != null
              ? `₹${item.unit_price}`
              : "Not available"}
          </strong>
        </div>

        <div className="receipt-summary-row">
          <span>Product Amount</span>

          <strong>₹{item.amount}</strong>
        </div>

      </div>

    ))}

    <div className="receipt-match-status mismatch">

      <AlertCircle size={20} />

      <span>
        AI suggestions may contain errors.
        Verify all product details before applying them.
      </span>

    </div>
    {/* AI Suggestion Actions */}

<div className="receipt-ai-actions">

  <button
    type="button"
    className="receipt-ai-reject"
    onClick={handleRejectAISuggestions}
    disabled={
  isScanning ||
  isAIProcessing ||
  isSaving ||
  Boolean(savedReceipt)
}
  >
    Keep Original
  </button>

  <button
    type="button"
    className="receipt-ai-accept"
    onClick={handleAcceptAISuggestions}
    disabled={
  isScanning ||
  isAIProcessing ||
  isSaving ||
  Boolean(savedReceipt)
}
  >
    <ShieldCheck size={18} />
    Apply Suggestions
  </button>

</div>
  </div>

)}
</div>

  {/* Receipt Tax and Discount Review */}

<div className="receipt-adjustments">

  <h3>Tax & Discount Details</h3>

  <p>
    Verify GST, discount and rounding adjustments.
    Enter 0 if an adjustment does not apply.
  </p>

  <div className="receipt-adjustment-fields">

    {/* GST Amount */}

    <div className="receipt-item-field">

      <label>GST Amount (₹)</label>

      <input
        type="number"
        min="0"
        step="0.01"
        value={receiptTax}
        onChange={(event) =>
          setReceiptTax(event.target.value)
        }
        disabled={
  isScanning ||
  isAIProcessing ||
  isSaving ||
  Boolean(savedReceipt)
}
        placeholder="Confirm GST amount"
      />

    </div>

    {/* GST Inclusion */}

    <div className="receipt-item-field">

      <label>GST Included in Product Prices?</label>

      <select
        value={
          taxIncluded === null
            ? ""
            : String(taxIncluded)
        }
        onChange={(event) =>
          setTaxIncluded(
            event.target.value === ""
              ? null
              : event.target.value === "true"
          )
        }
        disabled={
  isScanning ||
  isAIProcessing ||
  isSaving ||
  Boolean(savedReceipt)
}
      >

        <option value="">Please confirm</option>
        <option value="true">Yes - Already included</option>
        <option value="false">No - Add GST</option>

      </select>

    </div>

    {/* Discount Amount */}

    <div className="receipt-item-field">

      <label>Discount Amount (₹)</label>

      <input
        type="number"
        min="0"
        step="0.01"
        value={receiptDiscount}
        onChange={(event) =>
          setReceiptDiscount(event.target.value)
        }
        disabled={
  isScanning ||
  isAIProcessing ||
  isSaving ||
  Boolean(savedReceipt)
}
        placeholder="Confirm discount amount"
      />

    </div>

    {/* Discount Inclusion */}

    <div className="receipt-item-field">

      <label>Discount Already Applied?</label>

      <select
        value={
          discountIncluded === null
            ? ""
            : String(discountIncluded)
        }
        onChange={(event) =>
          setDiscountIncluded(
            event.target.value === ""
              ? null
              : event.target.value === "true"
          )
        }
        disabled={isScanning || isAIProcessing}
      >

        <option value="">Please confirm</option>
        <option value="true">Yes - Already applied</option>
        <option value="false">No - Subtract discount</option>

      </select>

    </div>

    {/* Round-Off Amount */}

    <div className="receipt-item-field">

      <label>Round-Off Adjustment (₹)</label>

      <input
        type="number"
        step="0.01"
        value={receiptRoundOff}
        onChange={(event) =>
          setReceiptRoundOff(event.target.value)
        }
        disabled={
  isScanning ||
  isAIProcessing ||
  isSaving ||
  Boolean(savedReceipt)
}
        placeholder="Confirm round-off amount"
      />

    </div>

  </div>

  {!adjustmentsValid && (

    <div className="receipt-match-status mismatch">

      <AlertCircle size={20} />

      <span>
        Please verify all applicable tax,
        discount and round-off information.
      </span>

    </div>

  )}

</div>
  {/* Dynamic Receipt Amount Summary */}

<div className="receipt-amount-summary">

  <h3>Amount Summary</h3>

  <div className="receipt-summary-row">
    <span>Total Products</span>
    <strong>{receiptItems.length}</strong>
  </div>

  <div className="receipt-summary-row">
    <span>Original Receipt Total</span>

    <strong>
      {receiptTotalPaise !== null
        ? `₹${(receiptTotalPaise / 100).toFixed(2)}`
        : "Not detected"}
    </strong>
  </div>

  <div className="receipt-summary-row">
    <span>Products Subtotal</span>
    <strong>₹{currentItemsTotal}</strong>
  </div>

  <div className="receipt-summary-row">
    <span>Additional GST</span>

    <strong>
      {adjustmentsValid
        ? `+ ₹${(additionalTaxPaise / 100).toFixed(2)}`
        : "Pending"}
    </strong>
  </div>

  <div className="receipt-summary-row">
    <span>Additional Discount</span>

    <strong>
      {adjustmentsValid
        ? `- ₹${(additionalDiscountPaise / 100).toFixed(2)}`
        : "Pending"}
    </strong>
  </div>

  <div className="receipt-summary-row">
    <span>Round-Off Adjustment</span>

    <strong>
      {roundOffPaise !== null
        ? `₹${(roundOffPaise / 100).toFixed(2)}`
        : "Pending"}
    </strong>
  </div>

  <div className="receipt-summary-row receipt-final-total">

    <span>Final Calculated Total</span>

    <strong>
      {finalCalculatedTotal !== null &&
      allItemAmountsValid
        ? `₹${finalCalculatedTotal}`
        : "Pending"}
    </strong>

  </div>

  <div className="receipt-summary-row">

    <span>Amount Difference</span>

    <strong
      className={
        totalsMatch
          ? "receipt-amount-success"
          : "receipt-amount-warning"
      }
    >
      {finalAmountDifference !== null &&
      allItemAmountsValid
        ? `₹${finalAmountDifference}`
        : "Pending"}
    </strong>

  </div>

  <div
    className={`receipt-match-status ${
      totalsMatch ? "matched" : "mismatch"
    }`}
  >

    {totalsMatch ? (
      <ShieldCheck size={20} />
    ) : (
      <AlertCircle size={20} />
    )}

    <span>

      {!allItemAmountsValid
        ? "Please enter valid product amounts."
        : !adjustmentsValid
        ? "Please confirm GST, discount and round-off."
        : receiptTotalPaise === null
        ? "Receipt total could not be detected."
        : totalsMatch
        ? "Final calculated amount matches the receipt total."
        : "Amount mismatch. Please review the receipt."}

    </span>

  </div>

</div>

</div>
            <p className="receipt-review-note">

              Verify all extracted information before saving
              your transaction.

            </p>
{/* Final Receipt Confirmation */}

<div className="receipt-save-section">

  {!savedReceipt && (

    <>

      <label className="receipt-ai-consent">

        <input
          type="checkbox"
          checked={userConfirmed}
          onChange={(event) =>
            setUserConfirmed(event.target.checked)
          }
          disabled={
            !totalsMatch ||
            isScanning ||
            isAIProcessing ||
            isSaving
          }
        />

        <span>
          I have verified all product details,
          categories, tax, discounts and receipt amounts.
        </span>

      </label>

      <button
        type="button"
        className="receipt-use-button"
        onClick={handleSaveReceipt}
        disabled={
          !userConfirmed ||
          !totalsMatch ||
          isScanning ||
          isAIProcessing ||
          isSaving
        }
      >

        {isSaving ? (

          <LoaderCircle
            size={19}
            className="receipt-spinner"
          />

        ) : (

          <ShieldCheck size={19} />

        )}

        {isSaving
          ? "Saving Receipt..."
          : "Save Receipt & Transactions"}

      </button>

    </>

  )}

  {saveMessage && !savedReceipt && (

    <div
      className="receipt-error"
      role="alert"
    >

      <AlertCircle size={18} />

      {saveMessage}

    </div>

  )}

  {savedReceipt && (

    <div className="receipt-save-success">

      <ShieldCheck size={32} />

      <h3>Receipt Saved Successfully!</h3>

      <p>
        Your category-wise expenses have been recorded.
      </p>

      <div className="receipt-summary-row">
        <span>Receipt ID</span>
        <strong>{savedReceipt.receipt_id}</strong>
      </div>

      <div className="receipt-summary-row">
        <span>Products Saved</span>
        <strong>{savedReceipt.total_products}</strong>
      </div>

      <div className="receipt-summary-row">
        <span>Transactions Created</span>
        <strong>{savedReceipt.total_transactions}</strong>
      </div>

      <div className="receipt-summary-row">
        <span>Total Expense</span>
        <strong>₹{savedReceipt.total_amount}</strong>
      </div>

    </div>

  )}

</div>         

          </div>

        )}


        {/* Footer */}

        <div className="receipt-footer">

          <ScanLine size={17} />

          <span>
            OCR + AI Receipt Scanner
          </span>

        </div>

      </div>

    </div>

  );

}