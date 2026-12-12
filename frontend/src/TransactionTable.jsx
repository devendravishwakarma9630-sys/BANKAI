import {
  ArrowDownLeft,
  ArrowUpRight,
  Pencil,
  Trash2,
  ReceiptText
} from "lucide-react";

import "./TransactionTable.css";

export default function TransactionTable({
  transactions,
  onEdit,
  onDelete,
  loading,
  saving
}) {

  function formatAmount(amount) {
    return Number(amount).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function formatDate(date) {
    const [year, month, day] = date.split("-");
    return `${day}/${month}/${year}`;
  }

  if (loading) {
    return (
      <div className="table-empty">
        Loading transactions...
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="table-empty">
        <ReceiptText size={42} />
        <h3>No transactions found</h3>
        <p>Add a transaction or change your filters.</p>
      </div>
    );
  }

  return (
    <div className="transaction-table-wrapper">

      <table className="transaction-table">

        <thead>
          <tr>
            <th>Transaction</th>
            <th>Category</th>
            <th>Date</th>
            <th>Type</th>
            <th>Amount</th>
            <th>Actions</th>
          </tr>
        </thead>

        <tbody>

          {transactions.map((transaction) => {

            const isIncome =
              transaction.type === "income";

            return (
              <tr key={transaction.id}>

                {/* Transaction Name */}
                <td>
                  <div className="table-transaction-name">

                    <div
                      className={`transaction-icon ${
                        isIncome ? "income" : "expense"
                      }`}
                    >
                      {isIncome ? (
                        <ArrowDownLeft size={22} />
                      ) : (
                        <ArrowUpRight size={22} />
                      )}
                    </div>

                    <div>
                      <strong>
                        {transaction.title}
                      </strong>

                      <small>
                        TXN-{String(transaction.id)
                          .padStart(5, "0")}
                      </small>
                    </div>

                  </div>
                </td>

                {/* Category */}
                <td>
                  {transaction.category}
                </td>

                {/* Date */}
                <td>
                  {formatDate(transaction.date)}
                </td>

                {/* Transaction Type */}
                <td>
                  <span
                    className={`transaction-type ${
                      isIncome ? "income" : "expense"
                    }`}
                  >
                    {isIncome ? "Income" : "Expense"}
                  </span>
                </td>

                {/* Amount */}
                <td>
                  <span
                    className={
                      isIncome
                        ? "income-amount"
                        : "expense-amount"
                    }
                  >
                    {isIncome ? "+" : "-"}
                    ₹{formatAmount(transaction.amount)}
                  </span>
                </td>

                {/* Actions */}
                <td>
                  <div className="table-actions">

                    <button
                      type="button"
                      className="table-edit-button"
                      onClick={() => onEdit(transaction)}
                      disabled={saving || transaction.receipt_id != null}
                      title="Edit transaction"
                      aria-label="Edit transaction"
                    >
                      <Pencil size={17} />
                    </button>

                    <button
                      type="button"
                      className="table-delete-button"
                      onClick={() => onDelete(transaction.id)}
                      disabled={saving || transaction.receipt_id != null}
                      title="Delete transaction"
                      aria-label="Delete transaction"
                    >
                      <Trash2 size={17} />
                    </button>

                  </div>
                </td>

              </tr>
            );
          })}

        </tbody>

      </table>

    </div>
  );
}