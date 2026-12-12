import { useEffect, useState } from "react";

import {
  ReceiptText,
  Search,
  RefreshCw,
  AlertCircle,
  LoaderCircle,
  FileCheck,
  Eye,
  X,
  Download
} from "lucide-react";

import {
  getReceiptHistory,
  getReceiptDetails,
  downloadReceipt
} from "./api";

import "./ReceiptHistory.css";

export default function ReceiptHistory() {

  // ==========================================
  // STATE VARIABLES
  // ==========================================

  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  // Receipt details states

  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");


  // ==========================================
  // LOAD RECEIPTS
  // ==========================================

  async function loadReceipts() {

    setLoading(true);
    setError("");

    try {

      const data = await getReceiptHistory();

      setReceipts(data);

    } catch (err) {

      setError(
        err.message || "Unable to load receipts."
      );

    } finally {

      setLoading(false);

    }

  }


  useEffect(() => {

    loadReceipts();

  }, []);


  // ==========================================
  // VIEW RECEIPT DETAILS
  // ==========================================

  async function handleViewDetails(receiptId) {

    if (detailsLoading || showDetails) {
      return;
    }

    setSelectedReceipt(null);
    setDetailsError("");
    setShowDetails(true);
    setDetailsLoading(true);

    try {

      const data = await getReceiptDetails(receiptId);

      setSelectedReceipt(data);

    } catch (err) {

      setDetailsError(
        err.message || "Unable to load receipt details."
      );

    } finally {

      setDetailsLoading(false);

    }

  }


  // ==========================================
  // CLOSE RECEIPT DETAILS
  // ==========================================
  // ==========================================
// DOWNLOAD ORIGINAL RECEIPT
// ==========================================

async function handleDownloadReceipt(receipt) {

  if (downloading || !receipt?.has_file) {
    return;
  }

  setDownloading(true);
  setDownloadError("");

  let downloadUrl = null;

  try {

    const blob = await downloadReceipt(
      receipt.receipt_id
    );

    downloadUrl = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = downloadUrl;

    link.download = receipt.file_name ||
      `receipt_${receipt.receipt_id}`;

    document.body.appendChild(link);

    link.click();

    link.remove();

  } catch (err) {

    setDownloadError(
      err.message || "Unable to download receipt."
    );

  } finally {

    if (downloadUrl) {

      setTimeout(() => {
        URL.revokeObjectURL(downloadUrl);
      }, 1000);

    }

    setDownloading(false);

  }

}
  function handleCloseDetails() {

  if (detailsLoading || downloading) {
    return;
  }

  setShowDetails(false);
  setSelectedReceipt(null);
  setDetailsError("");
  setDownloadError("");

}


  // ==========================================
  // SEARCH FILTER
  // ==========================================

  const filteredReceipts = receipts.filter((receipt) => {

    const query = search.trim().toLowerCase();

    return (

      String(receipt.merchant_name || "")
        .toLowerCase()
        .includes(query) ||

      String(receipt.receipt_id)
        .includes(query) ||

      String(receipt.file_name || "")
        .toLowerCase()
        .includes(query)

    );

  });


  // ==========================================
  // TOTAL RECEIPT EXPENSES
  // ==========================================

  const totalExpenses = receipts.reduce(

    (total, receipt) =>
      total + Math.round(
        Number(receipt.total_amount) * 100
      ),

    0

  ) / 100;


  // ==========================================
  // FORMAT CURRENCY
  // ==========================================

  function formatCurrency(amount) {

    return new Intl.NumberFormat("en-IN", {

      style: "currency",
      currency: "INR"

    }).format(amount);

  }


  // ==========================================
  // FORMAT DATE
  // ==========================================

  function formatDate(value) {

    if (!value) return "Unknown date";

    return new Date(
      `${value}T00:00:00`
    ).toLocaleDateString("en-IN", {

      day: "2-digit",
      month: "short",
      year: "numeric"

    });

  }


  // ==========================================
  // RECEIPT HISTORY UI
  // ==========================================

  return (

    <div className="receipt-history-page">

      {/* PAGE HEADER */}

      <div className="receipt-history-header">

        

        <button
          type="button"
          className="history-refresh-button"
          onClick={loadReceipts}
          disabled={loading || showDetails}
        >

          <RefreshCw size={18} />

          Refresh

        </button>

      </div>


      {/* SUMMARY CARDS */}

      <div className="history-summary-grid">

        <div className="history-summary-card">

          <ReceiptText size={24} />

          <span>Recent Receipts</span>

          <h2>{receipts.length}</h2>

        </div>

        <div className="history-summary-card">

          <FileCheck size={24} />

          <span>Recent Receipt Expenses</span>

          <h2>
            {formatCurrency(totalExpenses)}
          </h2>

        </div>

      </div>


      {/* SEARCH BAR */}

      <div className="history-search">

        <Search size={20} />

        <input
          type="text"
          placeholder="Search by merchant or receipt ID..."
          aria-label="Search receipts"
          value={search}
          disabled={showDetails}
          onChange={(event) =>
            setSearch(event.target.value)
          }
        />

      </div>


      {/* LOADING STATE */}

      {loading && (

        <div className="history-empty-state">

          <LoaderCircle
            size={32}
            className="receipt-spinner"
          />

          <p>Loading your receipts...</p>

        </div>

      )}


      {/* ERROR STATE */}

      {error && (

        <div className="history-error" role="alert">

          <AlertCircle size={20} />

          {error}

        </div>

      )}


      {/* EMPTY STATE */}

      {!loading &&
        !error &&
        filteredReceipts.length === 0 && (

          <div className="history-empty-state">

            <ReceiptText size={48} />

            <h3>No receipts found</h3>

            <p>
              {search
                ? "Try a different search."
                : "Your saved receipts will appear here."}
            </p>

          </div>

        )}


      {/* RECEIPT LIST */}

      {!loading && !error && (

        <div className="history-receipt-list">

          {filteredReceipts.map((receipt) => (

            <div
              className="history-receipt-card"
              key={receipt.receipt_id}
            >

              <div className="history-receipt-main">

                <div className="history-receipt-icon">

                  <ReceiptText size={26} />

                </div>

                <div className="history-receipt-info">

                  <h3>
                    {receipt.merchant_name}
                  </h3>

                  <p>
                    Receipt #{receipt.receipt_id}
                    {" · "}
                    {formatDate(receipt.receipt_date)}
                  </p>

                  <span
                    className={
                      receipt.has_file
                        ? "history-file-available"
                        : "history-file-unavailable"
                    }
                  >

                    {receipt.has_file
                      ? "Original file available"
                      : "Original file unavailable"}

                  </span>

                </div>

                <strong className="history-receipt-amount">

                  {formatCurrency(
                    receipt.total_amount
                  )}

                </strong>

              </div>


              {/* RECEIPT ACTIONS */}

              <div className="history-receipt-actions">

                <button
                  type="button"
                  onClick={() =>
                    handleViewDetails(receipt.receipt_id)
                  }
                  disabled={detailsLoading || showDetails}
                >

                  <Eye size={17} />

                  View Details

                </button>

              </div>

            </div>

          ))}

        </div>

      )}


      {/* ==========================================
          RECEIPT DETAILS MODAL
      ========================================== */}

      {showDetails && (

        <div className="history-modal-overlay">

          <div
            className="history-details-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="receipt-details-heading"
          >

            {/* MODAL HEADER */}

            <div className="history-modal-header">

              <div>

                <h2 id="receipt-details-heading">
                  Receipt Details
                </h2>

                <p>Complete purchase information</p>

              </div>

              <button
  type="button"
  className="history-modal-close"
  onClick={handleCloseDetails}
  disabled={detailsLoading || downloading}
  aria-label="Close receipt details"
>
  <X size={23} />
</button>

            </div>


            {/* MODAL LOADING STATE */}

            {detailsLoading && (

              <div className="history-empty-state">

                <LoaderCircle
                  size={32}
                  className="receipt-spinner"
                />

                <p>Loading receipt details...</p>

              </div>

            )}


            {/* MODAL ERROR STATE */}

            {detailsError && (

              <div className="history-error" role="alert">

                <AlertCircle size={20} />

                {detailsError}

              </div>

            )}


            {/* RECEIPT INFORMATION */}

            {selectedReceipt && !detailsLoading && (

              <div className="history-modal-body">
                {/* ORIGINAL RECEIPT DOWNLOAD */}

{selectedReceipt.has_file && (

  <div className="history-download-section">

    <div className="history-download-info">

      <FileCheck size={26} />

      <div>
        <strong>Original Receipt</strong>

        <p>{selectedReceipt.file_name}</p>
      </div>

    </div>

    <button
      type="button"
      className="history-download-button"
      onClick={() =>
        handleDownloadReceipt(selectedReceipt)
      }
      disabled={downloading}
    >

      {downloading ? (

        <LoaderCircle
          size={18}
          className="receipt-spinner"
        />

      ) : (

        <Download size={18} />

      )}

      {downloading
        ? "Downloading..."
        : "Download Receipt"}

    </button>

  </div>

)}

{downloadError && (

  <div className="history-error" role="alert">

    <AlertCircle size={18} />

    {downloadError}

  </div>

)}
                {/* MERCHANT DETAILS */}

                <div className="history-detail-merchant">

                  <ReceiptText size={30} />

                  <div>

                    <h3>
                      {selectedReceipt.merchant_name}
                    </h3>

                    <p>
                      Receipt #{selectedReceipt.receipt_id}
                      {" · "}
                      {formatDate(
                        selectedReceipt.receipt_date
                      )}
                    </p>

                    <span
                      className={
                        selectedReceipt.has_file
                          ? "history-file-available"
                          : "history-file-unavailable"
                      }
                    >

                      {selectedReceipt.has_file
                        ? "Original file available"
                        : "Original file unavailable"}

                    </span>

                  </div>

                </div>


                {/* PURCHASED PRODUCTS */}

                <h3 className="history-detail-title">

                  Purchased Products

                </h3>

                <div className="history-detail-products">

                  {selectedReceipt.items.map((item) => (

                    <div
                      className="history-detail-product"
                      key={item.id}
                    >

                      <div>

                        <h4>{item.name}</h4>

                        <p>{item.category}</p>

                        <span>
                          Quantity: {item.quantity ?? "N/A"}
                        </span>

                        {item.unit_price != null && (

                          <span>
                            {" · Unit Price: "}
                            {formatCurrency(item.unit_price)}
                          </span>

                        )}

                      </div>

                      <strong>

                        {formatCurrency(
                          item.original_amount
                        )}

                      </strong>

                    </div>

                  ))}

                </div>


                {/* PAYMENT SUMMARY */}

                <h3 className="history-detail-title">

                  Payment Summary

                </h3>

                <div className="history-payment-summary">

                  <div>

                    <span>Items Total</span>

                    <strong>
                      {formatCurrency(
                        selectedReceipt.items_total
                      )}
                    </strong>

                  </div>


                  <div>

                    <span>

                      GST / Tax

                      {selectedReceipt.tax_included
                        ? " (Included)"
                        : " (Additional)"}

                    </span>

                    <strong>
                      {formatCurrency(
                        selectedReceipt.tax
                      )}
                    </strong>

                  </div>


                  <div>

                    <span>

                      Discount

                      {selectedReceipt.discount_included
                        ? " (Included)"
                        : " (Additional)"}

                    </span>

                    <strong>
                      {formatCurrency(
                        selectedReceipt.discount
                      )}
                    </strong>

                  </div>


                  <div>

                    <span>Round Off</span>

                    <strong>
                      {formatCurrency(
                        selectedReceipt.round_off
                      )}
                    </strong>

                  </div>


                  <div className="history-detail-total">

                    <span>Total Expense</span>

                    <strong>
                      {formatCurrency(
                        selectedReceipt.total_amount
                      )}
                    </strong>

                  </div>

                </div>


                {/* CATEGORY-WISE TRANSACTIONS */}

                <h3 className="history-detail-title">

                  Category-wise Expenses

                </h3>

                <div className="history-category-list">

                  {selectedReceipt.transactions.map(
                    (transaction) => (

                      <div
                        className="history-category-row"
                        key={transaction.id}
                      >

                        <div>

                          <strong>
                            {transaction.category}
                          </strong>

                          <p>
                            Transaction #{transaction.id}
                          </p>

                        </div>

                        <strong>

                          {formatCurrency(
                            transaction.amount
                          )}

                        </strong>

                      </div>

                    )
                  )}

                </div>

              </div>

            )}

          </div>

        </div>

      )}

    </div>

  );

}