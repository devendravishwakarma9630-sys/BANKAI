
import { useState } from "react";
import { FileDown, FileText } from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

import { getMonthlyBudget } from "./api";
import "./MonthlyReport.css";

export default function MonthlyReport({
  transactions = [],
  user
}) {

  const now = new Date();

  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const months = [
    "January", "February", "March",
    "April", "May", "June",
    "July", "August", "September",
    "October", "November", "December"
  ];

  const selectedPeriod =
    `${year}-${String(month).padStart(2, "0")}`;

  const monthlyTransactions = transactions.filter(
    (transaction) =>
      String(transaction.date).startsWith(selectedPeriod)
  );

  // Calculate amounts in paise

  const incomePaise = monthlyTransactions
    .filter((item) => item.type === "income")
    .reduce(
      (total, item) =>
        total + Math.round(Number(item.amount) * 100),
      0
    );

  const expensePaise = monthlyTransactions
    .filter((item) => item.type === "expense")
    .reduce(
      (total, item) =>
        total + Math.round(Number(item.amount) * 100),
      0
    );

  const income = incomePaise / 100;
  const expenses = expensePaise / 100;
  const savings = (incomePaise - expensePaise) / 100;

  function formatCurrency(value) {

    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR"
    }).format(Number(value || 0));

  }

  // Use INR in PDF because default PDF fonts
  // may not support the rupee symbol.

  function pdfCurrency(value) {

    return "INR " + Number(value || 0).toLocaleString(
      "en-IN",
      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }
    );

  }

  // GENERATE MONTHLY PDF REPORT

  async function handleDownloadReport() {

    if (generating) return;

    setGenerating(true);
    setError("");
    setMessage("");

    try {

      const budget = await getMonthlyBudget(month, year);

      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4"
      });

      const pageWidth = doc.internal.pageSize.getWidth();

      // REPORT HEADER

      doc.setFillColor(17, 28, 54);
      doc.rect(0, 0, pageWidth, 44, "F");

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(25);
      doc.setFont("helvetica", "bold");
      doc.text("BankAI", 14, 17);

      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text("Smart Finance Management", 14, 25);

      doc.setFontSize(14);
      doc.text("Monthly Financial Report", 14, 35);

      // REPORT INFORMATION

      doc.setTextColor(30, 41, 59);
      doc.setFontSize(11);

      const period = `${months[month - 1]} ${year}`;

      doc.text(`Reporting Period: ${period}`, 14, 54);

      const userName = doc.splitTextToSize(
        `Account Holder: ${user?.full_name || "BankAI User"}`,
        182
      );

      doc.text(userName, 14, 61);

      const generatedY = 61 + userName.length * 5;

      doc.text(
        `Generated: ${new Date().toLocaleDateString("en-IN")}`,
        14,
        generatedY
      );

      // FINANCIAL SUMMARY

      autoTable(doc, {
        startY: generatedY + 8,

        head: [["Financial Summary", "Amount"]],

        body: [
          ["Total Income", pdfCurrency(income)],
          ["Total Expenses", pdfCurrency(expenses)],
          ["Net Savings", pdfCurrency(savings)],
          ["Total Transactions", monthlyTransactions.length]
        ],

        theme: "grid",

        headStyles: {
          fillColor: [79, 70, 229],
          textColor: 255
        },

        styles: {
          fontSize: 10,
          cellPadding: 4
        },

        columnStyles: {
          1: { halign: "right" }
        }
      });

      // MONTHLY BUDGET SUMMARY

      const budgetStatus = {
        not_set: "Not Set",
        normal: "Within Budget",
        warning: "Approaching Budget Limit",
        limit_reached: "Budget Limit Reached",
        exceeded: "Budget Exceeded"
      };

      const hasBudget = Number(budget.budget_amount) > 0;

      autoTable(doc, {

        startY: doc.lastAutoTable.finalY + 8,

        head: [["Monthly Budget Overview", "Value"]],

        body: [
          [
            "Budget Amount",
            hasBudget
              ? pdfCurrency(budget.budget_amount)
              : "Not Set"
          ],
          [
            "Monthly Expenses",
            pdfCurrency(budget.total_expenses)
          ],
          [
            "Remaining Budget",
            hasBudget
              ? pdfCurrency(budget.remaining_budget)
              : "Not Applicable"
          ],
          [
            "Budget Utilization",
            hasBudget
              ? `${budget.utilization_percentage}%`
              : "Not Applicable"
          ],
          [
            "Budget Status",
            budgetStatus[budget.status] || "Unknown"
          ]
        ],

        theme: "striped",

        headStyles: {
          fillColor: [17, 28, 54]
        },

        styles: {
          fontSize: 10,
          cellPadding: 4
        }
      });

      // CATEGORY-WISE EXPENSES

      const categories = new Map();

      monthlyTransactions
        .filter((item) => item.type === "expense")
        .forEach((item) => {

          const category = item.category || "Uncategorized";

          const amount = Math.round(
            Number(item.amount) * 100
          );

          categories.set(
            category,
            (categories.get(category) || 0) + amount
          );

        });

      const categoryRows = Array.from(categories.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([category, amount]) => [
          category,
          pdfCurrency(amount / 100),
          expensePaise > 0
            ? `${((amount / expensePaise) * 100).toFixed(1)}%`
            : "0%"
        ]);

      autoTable(doc, {

        startY: doc.lastAutoTable.finalY + 8,

        head: [["Expense Category", "Amount", "Share"]],

        body: categoryRows.length > 0
          ? categoryRows
          : [["No expenses", "INR 0.00", "0%"]],

        theme: "grid",

        headStyles: {
          fillColor: [79, 70, 229]
        },

        styles: {
          fontSize: 10,
          cellPadding: 3
        }
      });

      // DETAILED TRANSACTIONS

      const transactionRows = [...monthlyTransactions]
        .sort((a, b) =>
          String(b.date).localeCompare(String(a.date))
        )
        .map((item) => [
          item.date,
          item.title,
          item.type,
          item.category,
          pdfCurrency(item.amount)
        ]);

      autoTable(doc, {

        startY: doc.lastAutoTable.finalY + 10,

        head: [[
          "Date",
          "Transaction",
          "Type",
          "Category",
          "Amount"
        ]],

        body: transactionRows.length > 0
          ? transactionRows
          : [["-", "No transactions", "-", "-", "-"]],

        theme: "striped",

        headStyles: {
          fillColor: [17, 28, 54]
        },

        styles: {
          fontSize: 9,
          cellPadding: 3,
          overflow: "linebreak"
        },

        columnStyles: {
          4: { halign: "right" }
        },

        margin: {
          top: 15,
          bottom: 20
        },

        rowPageBreak: "avoid"
      });

      // PAGE FOOTER

      const totalPages = doc.getNumberOfPages();

      for (let page = 1; page <= totalPages; page++) {

        doc.setPage(page);

        const pageHeight =
          doc.internal.pageSize.getHeight();

        doc.setDrawColor(226, 232, 240);

        doc.line(
          14,
          pageHeight - 15,
          pageWidth - 14,
          pageHeight - 15
        );

        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);

        doc.text(
          "BankAI | Personal Financial Report",
          14,
          pageHeight - 8
        );

        doc.text(
          `Page ${page} of ${totalPages}`,
          pageWidth - 14,
          pageHeight - 8,
          { align: "right" }
        );

      }

      // DOWNLOAD PDF

      doc.save(`BankAI_Report_${selectedPeriod}.pdf`);

      setMessage("Monthly PDF report generated successfully.");

    } catch (err) {

      setError(
        err.message || "Unable to generate report."
      );

    } finally {

      setGenerating(false);

    }

  }

  // REPORT USER INTERFACE

  return (

    <section className="monthly-report-card">

      <div className="report-header">

        <div>
          <h2>Monthly Financial Report</h2>
          <p>Download your complete financial summary.</p>
        </div>

        <div className="report-icon">
          <FileText size={26} />
        </div>

      </div>

      <div className="report-filters">

        <div>

          <label htmlFor="report-month">Month</label>

          <select
            id="report-month"
            value={month}
            disabled={generating}
            onChange={(event) => {
              setMonth(Number(event.target.value));
              setMessage("");
              setError("");
            }}
          >

            {months.map((name, index) => (
              <option
                key={name}
                value={index + 1}
              >
                {name}
              </option>
            ))}

          </select>

        </div>

        <div>

          <label htmlFor="report-year">Year</label>

          <input
            id="report-year"
            type="number"
            min="1900"
            max="2100"
            value={year}
            disabled={generating}
            onChange={(event) => {
              setYear(Number(event.target.value));
              setMessage("");
              setError("");
            }}
          />

        </div>

      </div>

      <div className="report-summary">

        <div>
          <span>Total Income</span>
          <strong className="report-income">
            {formatCurrency(income)}
          </strong>
        </div>

        <div>
          <span>Total Expenses</span>
          <strong className="report-expenses">
            {formatCurrency(expenses)}
          </strong>
        </div>

        <div>
          <span>Net Savings</span>
          <strong className={
            savings < 0
              ? "report-expenses"
              : "report-income"
          }>
            {formatCurrency(savings)}
          </strong>
        </div>

      </div>

      <p className="report-transaction-count">
        {monthlyTransactions.length} transactions
        in selected month
      </p>

      <button
        type="button"
        className="report-download-button"
        onClick={handleDownloadReport}
        disabled={
          generating ||
          !Number.isInteger(year) ||
          year < 1900 ||
          year > 2100
        }
      >

        <FileDown size={19} />

        {generating
          ? "Generating Report..."
          : "Download PDF Report"}

      </button>

      {error && (
        <p className="report-error" role="alert">
          {error}
        </p>
      )}

      {message && (
        <p className="report-success" role="status">
          {message}
        </p>
      )}

    </section>

  );

}
