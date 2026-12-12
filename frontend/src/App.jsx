import MonthlyReport from "./MonthlyReport";
import MonthlyBudget from "./MonthlyBudget";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import ReceiptHistory from "./ReceiptHistory";
import {
  UserCircle,
  Plus,
  Landmark,
  Wallet,
  TrendingUp,
  TrendingDown,
  ReceiptText,
  ScanLine,
  Download
} from "lucide-react";

import "./App.css";

import Sidebar from "./Sidebar";
import FinancialCharts from "./FinancialCharts";
import Chatbot from "./Chatbot";
import Profile from "./Profile";
import TransactionTable from "./TransactionTable";
import ReceiptScanner from "./ReceiptScanner";

import {
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  getSummary,
  getCurrentUser,
  logoutUser,
} from "./api";


// ==========================================
// EMPTY TRANSACTION FORM
// ==========================================

function getEmptyForm() {
  const now = new Date();

  const localDate = new Date(
    now.getTime() - now.getTimezoneOffset() * 60000
  )
    .toISOString()
    .slice(0, 10);

  return {
    title: "",
    amount: "",
    type: "expense",
    category: "",
    date: localDate,
    description: "",
  };
}


// ==========================================
// MAIN APPLICATION
// ==========================================

function App() {

  const navigate = useNavigate();


  // ==========================================
  // SIDEBAR NAVIGATION
  // ==========================================

  const [activePage, setActivePage] = useState("dashboard");

  const pageDetails = {
    dashboard: {
      title: "Dashboard",
      description: "Here's your financial overview.",
    },

    transactions: {
      title: "Transactions",
      description: "Manage your income and expenses.",
    },

    analytics: {
      title: "Financial Analytics",
      description: "Understand your financial performance.",
    },

    assistant: {
      title: "AI Assistant",
      description: "Get intelligent insights about your finances.",
    },

     profile: {
      title: "My Profile",
      description: "View your personal account information.",
    },

    receipts: {
      title: "Receipt History",
      description: "View and manage your saved receipts.",
    },
  };

  const currentPage = pageDetails[activePage] || pageDetails.dashboard;


  // ==========================================
  // USER PROFILE
  // ==========================================

  const [user, setUser] = useState(null);
  const [profileError, setProfileError] = useState("");


  // ==========================================
  // TRANSACTION STATE
  // ==========================================

  const [transactions, setTransactions] = useState([]);

  const [summary, setSummary] = useState({
    total_income: 0,
    total_expenses: 0,
    balance: 0,
    transaction_count: 0,
  });


  // ==========================================
  // FORM AND RECEIPT SCANNER STATES
  // ==========================================

  const [showForm, setShowForm] = useState(false);

  const [showReceiptScanner, setShowReceiptScanner] =
    useState(false);

  const [editingId, setEditingId] = useState(null);

  const [formData, setFormData] = useState(getEmptyForm);


  // ==========================================
  // LOADING AND ERROR STATES
  // ==========================================

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");


  // ==========================================
  // SEARCH, FILTERS AND SORTING
  // ==========================================

  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortBy, setSortBy] = useState("latest");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");


  // ==========================================
  // LOAD LOGGED-IN USER
  // ==========================================

  useEffect(() => {

    let active = true;

    async function loadUser() {
      try {

        const userData = await getCurrentUser();

        if (active) {
          setUser(userData);
          setProfileError("");
        }

      } catch (err) {

        if (active) {
          setProfileError(
            "Unable to load profile: " + err.message
          );
        }

      }
    }

    loadUser();

    return () => {
      active = false;
    };

  }, []);


  // ==========================================
  // LOGOUT FUNCTIONALITY
  // ==========================================

  function handleLogout() {

    logoutUser();

    setUser(null);
    setTransactions([]);
    setShowForm(false);
    setShowReceiptScanner(false);
    setEditingId(null);
    setFormData(getEmptyForm());

    setSummary({
      total_income: 0,
      total_expenses: 0,
      balance: 0,
      transaction_count: 0,
    });

    navigate("/login", { replace: true });
  }


  // ==========================================
  // LOAD TRANSACTIONS AND SUMMARY
  // ==========================================

  async function loadData() {

    setLoading(true);
    setError("");

    try {

      const [transactionData, summaryData] =
        await Promise.all([
          getTransactions(),
          getSummary(),
        ]);

      setTransactions(transactionData);
      setSummary(summaryData);

    } catch (err) {

      setError("Unable to load data: " + err.message);

    } finally {

      setLoading(false);

    }
  }


  // Load data when application opens

  useEffect(() => {
    loadData();
  }, []);


  // ==========================================
  // UNIQUE TRANSACTION CATEGORIES
  // ==========================================

  const categories = [
    ...new Set(transactions.map((t) => t.category)),
  ].sort();


  // ==========================================
  // FILTER AND SORT TRANSACTIONS
  // ==========================================

  const filteredTransactions = transactions

    .filter((transaction) => {

      const search = searchTerm.trim().toLowerCase();

      const matchesSearch =
        transaction.title.toLowerCase().includes(search) ||
        transaction.category.toLowerCase().includes(search);

      const matchesType =
        typeFilter === "all" ||
        transaction.type === typeFilter;

      const matchesCategory =
        categoryFilter === "all" ||
        transaction.category === categoryFilter;

      const matchesStartDate =
        !startDate || transaction.date >= startDate;

      const matchesEndDate =
        !endDate || transaction.date <= endDate;

      return (
        matchesSearch &&
        matchesType &&
        matchesCategory &&
        matchesStartDate &&
        matchesEndDate
      );

    })

    .sort((a, b) => {

      if (sortBy === "highest") {
        return Number(b.amount) - Number(a.amount);
      }

      if (sortBy === "lowest") {
        return Number(a.amount) - Number(b.amount);
      }

      if (sortBy === "oldest") {
        return a.date.localeCompare(b.date) || a.id - b.id;
      }

      return b.date.localeCompare(a.date) || b.id - a.id;

    });


// ==========================================
// EXPORT TRANSACTIONS AS CSV
// ==========================================

function handleExportCSV() {

  if (filteredTransactions.length === 0) {
    return;
  }

  function escapeCSV(value) {

    let text = String(value ?? "");

    // Prevent spreadsheet formula injection
    if (/^[\s]*[=+\-@]|^[\t\r\n]/.test(text)) {
      text = "'" + text;
    }

    return `"${text.replace(/"/g, '""')}"`;

  }

  const headers = [
    "Date",
    "Title",
    "Type",
    "Category",
    "Amount (INR)",
    "Description"
  ];

  const rows = filteredTransactions.map(
    (transaction) => [

      escapeCSV(transaction.date),

      escapeCSV(transaction.title),

      escapeCSV(transaction.type),

      escapeCSV(transaction.category),

      Number(transaction.amount).toFixed(2),

      escapeCSV(transaction.description)

    ]
  );

  const csvContent = [
    headers.map(escapeCSV).join(","),
    ...rows.map((row) => row.join(","))
  ].join("\r\n");

  const blob = new Blob(
    ["\uFEFF", csvContent],
    { type: "text/csv;charset=utf-8;" }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;

  link.download =
    `BankAI_Transactions_${getEmptyForm().date}.csv`;

  document.body.appendChild(link);

  link.click();

  link.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);

}


  // ==========================================
  // RESET FILTERS
  // ==========================================

  function resetFilters() {

    setSearchTerm("");
    setTypeFilter("all");
    setCategoryFilter("all");
    setSortBy("latest");
    setStartDate("");
    setEndDate("");

  }


  // ==========================================
  // FORMAT INDIAN CURRENCY
  // ==========================================

  function formatAmount(amount) {

    return Number(amount).toLocaleString("en-IN", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });

  }


  // ==========================================
  // HANDLE FORM CHANGES
  // ==========================================

  function handleChange(e) {

    setFormData((previous) => ({
      ...previous,
      [e.target.name]: e.target.value,
    }));

  }


  // ==========================================
  // OPEN ADD TRANSACTION FORM
  // ==========================================

  function handleAdd() {

    setShowReceiptScanner(false);
    setEditingId(null);
    setFormData(getEmptyForm());
    setShowForm(true);
    setError("");

  }


  // ==========================================
  // OPEN RECEIPT SCANNER
  // ==========================================

  function handleOpenReceiptScanner() {

    setShowForm(false);
    setError("");
    setShowReceiptScanner(true);

  }


  // ==========================================
  // CLOSE RECEIPT SCANNER
  // ==========================================
  // ==========================================
// AUTO-FILL TRANSACTION FROM RECEIPT
// ==========================================

async function handleReceiptSaved() {

  try {

    await loadData();

  } catch (err) {

    console.error(
      "Dashboard refresh failed:",
      err
    );

  }

}

function handleUseReceipt(receipt) {

  if (!receipt) return;

  setEditingId(null);

  setFormData({
    title: receipt.title || "",
    amount: receipt.amount || "",
    type: "expense",
    category: receipt.category || "",
    date: receipt.date || "",
    description: receipt.description || ""
  });

  setError("");

  setShowReceiptScanner(false);

  setShowForm(true);

}
  function handleCloseReceiptScanner() {

    setShowReceiptScanner(false);

  }


  // ==========================================
  // OPEN EDIT TRANSACTION FORM
  // ==========================================

  function handleEdit(transaction) {

    setShowReceiptScanner(false);

    setEditingId(transaction.id);

    setFormData({
      title: transaction.title,
      amount: transaction.amount,
      type: transaction.type,
      category: transaction.category,
      date: transaction.date,
      description: transaction.description || "",
    });

    setShowForm(true);
    setError("");

  }


  // ==========================================
  // CREATE OR UPDATE TRANSACTION
  // ==========================================

  async function handleSubmit(e) {

    e.preventDefault();

    if (saving) return;

    setSaving(true);
    setError("");

    try {

      if (editingId !== null) {

        await updateTransaction(editingId, formData);

      } else {

        await createTransaction(formData);

      }

      setShowForm(false);
      setEditingId(null);
      setFormData(getEmptyForm());

      await loadData();

    } catch (err) {

      setError(
        "Unable to save transaction: " + err.message
      );

    } finally {

      setSaving(false);

    }

  }


  // ==========================================
  // DELETE TRANSACTION
  // ==========================================

  async function handleDelete(id) {

    if (saving) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this transaction?"
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");

    try {

      await deleteTransaction(id);

      await loadData();

    } catch (err) {

      setError(
        "Unable to delete transaction: " + err.message
      );

    } finally {

      setSaving(false);

    }

  }


  // ==========================================
  // APPLICATION USER INTERFACE
  // ==========================================

  return (

    <div className="app-layout">


      {/* ======================================
          SIDEBAR NAVIGATION
      ====================================== */}

      <Sidebar
        activePage={activePage}
        setActivePage={setActivePage}
        user={user}
        onLogout={handleLogout}
      />


      {/* ======================================
          MAIN CONTENT
      ====================================== */}

      <main className="main-content">

        <div className="app">


          {/* ======================================
              USER PROFILE HEADER
          ====================================== */}

          <div className="header">

            <div className="dashboard-brand">

              <div className="dashboard-logo">
                <Landmark size={28} />
              </div>

              <div>

                <h1>{currentPage?.title || "Receipt History"}</h1>

                <p>Personal Finance Management</p>

              </div>

            </div>


            <div className="header-actions">

              <div className="user-profile">

                <div className="profile-avatar">
                  <UserCircle size={28} />
                </div>

                <div className="profile-details">

                  <strong>
                    {user?.full_name || "Account"}
                  </strong>

                  <span>
                    {user?.email || "BankAI User"}
                  </span>

                </div>

              </div>

            </div>

          </div>


          {/* ======================================
              WELCOME SECTION
          ====================================== */}

          <div className="welcome-section">

            <div>

              <h2>
                {activePage === "dashboard"
                  ? `Welcome back, ${user?.full_name || "User"}!`
                  : currentPage.title}
              </h2>

              <p>{currentPage.description}</p>

            </div>


            {(activePage === "dashboard" ||
              activePage === "transactions") && (

              <div className="transaction-header-actions">
              {activePage === "transactions" && (
              <button
               type="button"
               className="export-csv-button"
               onClick={handleExportCSV}
               disabled={
               loading ||
               saving ||
              Boolean(error) ||
      filteredTransactions.length === 0
    }
  >
               <Download size={18} />
               Export CSV
              </button>
)}

                {/* Scan Receipt Button */}

                <button
                  type="button"
                  className="scan-receipt-button"
                  onClick={handleOpenReceiptScanner}
                  disabled={saving}
                >

                  <ScanLine size={19} />

                  Scan Receipt

                </button>


                {/* Add Transaction Button */}

                <button
                  type="button"
                  className="add-button"
                  onClick={handleAdd}
                  disabled={saving}
                >

                  <Plus size={19} />

                  Add Transaction

                </button>

              </div>

            )}

          </div>


          {/* ======================================
              ERROR MESSAGES
          ====================================== */}

          {profileError && (

            <p className="profile-error" role="alert">
              {profileError}
            </p>

          )}


          {error && !showForm && (

            <p
              role="alert"
              style={{
                color: "red",
                marginBottom: "20px"
              }}
            >
              {error}
            </p>

          )}


          {/* ======================================
              DASHBOARD CARDS
          ====================================== */}

          {activePage === "dashboard" && (

            <div className="dashboard modern-dashboard">


              {/* Total Balance */}

              <div className="card balance-card">

                <div className="summary-card-top">

                  <h3>Total Balance</h3>

                  <div className="summary-icon">
                    <Wallet size={24} />
                  </div>

                </div>

                <h2>₹{formatAmount(summary.balance)}</h2>

                <p>Available balance</p>

              </div>


              {/* Total Income */}

              <div className="card income-card">

                <div className="summary-card-top">

                  <h3>Total Income</h3>

                  <div className="summary-icon">
                    <TrendingUp size={24} />
                  </div>

                </div>

                <h2>
                  ₹{formatAmount(summary.total_income)}
                </h2>

                <p>All recorded income</p>

              </div>


              {/* Total Expenses */}

              <div className="card expense-card">

                <div className="summary-card-top">

                  <h3>Total Expenses</h3>

                  <div className="summary-icon">
                    <TrendingDown size={24} />
                  </div>

                </div>

                <h2>
                  ₹{formatAmount(summary.total_expenses)}
                </h2>

                <p>All recorded expenses</p>

              </div>


              {/* Total Transactions */}

              <div className="card count-card">

                <div className="summary-card-top">

                  <h3>Total Transactions</h3>

                  <div className="summary-icon">
                    <ReceiptText size={24} />
                  </div>

                </div>

                <h2>{summary.transaction_count}</h2>

                <p>Recorded transactions</p>

              </div>

            </div>

          )}


          {/* ======================================
              FINANCIAL CHARTS
          ====================================== */}

          {(activePage === "dashboard" ||
            activePage === "analytics") && (

            <FinancialCharts
              transactions={transactions}
              summary={summary}
            />

          )}
{activePage === "dashboard" && (
  <MonthlyBudget transactions={transactions} />
)}
{activePage === "analytics" && !loading && !error && (
  <MonthlyReport
    transactions={transactions}
    user={user}
  />
)}

{activePage === "receipts" && (
  <ReceiptHistory />
)}


          {/* ======================================
              TRANSACTION PAGE
          ====================================== */}

          {activePage === "transactions" && (

            <div className="transactions">

              <h2>Recent Transactions</h2>


              {/* Search and Filters */}

              <div className="filter-container">


                {/* Search */}

                <input
                  type="text"
                  placeholder="Search transactions..."
                  value={searchTerm}
                  onChange={(e) =>
                    setSearchTerm(e.target.value)
                  }
                />


                {/* Type Filter */}

                <select
                  value={typeFilter}
                  onChange={(e) =>
                    setTypeFilter(e.target.value)
                  }
                >

                  <option value="all">
                    All Transactions
                  </option>

                  <option value="income">
                    Income
                  </option>

                  <option value="expense">
                    Expense
                  </option>

                </select>


                {/* Category Filter */}

                <select
                  value={categoryFilter}
                  onChange={(e) =>
                    setCategoryFilter(e.target.value)
                  }
                >

                  <option value="all">
                    All Categories
                  </option>

                  {categories.map((category) => (

                    <option
                      key={category}
                      value={category}
                    >
                      {category}
                    </option>

                  ))}

                </select>


                {/* Sort Filter */}

                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value)
                  }
                >

                  <option value="latest">
                    Latest First
                  </option>

                  <option value="oldest">
                    Oldest First
                  </option>

                  <option value="highest">
                    Highest Amount
                  </option>

                  <option value="lowest">
                    Lowest Amount
                  </option>

                </select>


                {/* Start Date */}

                <div>

                  <label>From Date</label>

                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) =>
                      setStartDate(e.target.value)
                    }
                  />

                </div>


                {/* End Date */}

                <div>

                  <label>To Date</label>

                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) =>
                      setEndDate(e.target.value)
                    }
                  />

                </div>


                {/* Reset Filters */}

                <button
                  type="button"
                  className="reset-button"
                  onClick={resetFilters}
                >

                  Reset Filters

                </button>

              </div>


              {/* Transaction Count */}

              <p>

                Showing {filteredTransactions.length} of{" "}
                {transactions.length} transactions

              </p>


              {/* Professional Transaction Table */}

              <TransactionTable
                transactions={filteredTransactions}
                onEdit={handleEdit}
                onDelete={handleDelete}
                loading={loading}
                saving={saving}
              />

            </div>

          )}


          {/* ======================================
              AI CHATBOT
          ====================================== */}

          {activePage === "assistant" && (

            <Chatbot />

          )}


          {/* ======================================
              MY PROFILE PAGE
          ====================================== */}

          {activePage === "profile" && (

            <Profile
              user={user}
              onLogout={handleLogout}
            />

          )}


          {/* ======================================
              RECEIPT SCANNER MODAL
          ====================================== */}

          {showReceiptScanner && (
        <ReceiptScanner
  onClose={handleCloseReceiptScanner}
  onReceiptSaved={handleReceiptSaved}
/>

          )}


          {/* ======================================
              ADD OR EDIT TRANSACTION MODAL
          ====================================== */}

          {showForm && (

            <div className="modal">

              <div className="modal-content">


                {/* Form Heading */}

                <h2>

                  {editingId !== null
                    ? "Edit Transaction"
                    : "Add Transaction"}

                </h2>


                {/* Form Error */}

                {error && (

                  <p
                    role="alert"
                    style={{ color: "red" }}
                  >
                    {error}
                  </p>

                )}


                {/* Transaction Form */}

                <form onSubmit={handleSubmit}>


                  {/* Transaction Title */}

                  <label>Transaction Title</label>

                  <input
                    type="text"
                    name="title"
                    placeholder="Enter transaction title"
                    value={formData.title}
                    onChange={handleChange}
                    maxLength="100"
                    required
                  />


                  {/* Transaction Type */}

                  <label>Transaction Type</label>

                  <select
                    name="type"
                    value={formData.type}
                    onChange={handleChange}
                  >

                    <option value="expense">
                      Expense
                    </option>

                    <option value="income">
                      Income
                    </option>

                  </select>


                  {/* Category */}

                  <label>Category</label>

                  <input
                    type="text"
                    name="category"
                    placeholder="Food, Salary, Shopping"
                    value={formData.category}
                    onChange={handleChange}
                    maxLength="50"
                    required
                  />


                  {/* Amount */}

                  <label>Amount (₹)</label>

                  <input
                    type="number"
                    name="amount"
                    placeholder="Enter amount"
                    value={formData.amount}
                    onChange={handleChange}
                    min="0.01"
                    max="9999999999.99"
                    step="0.01"
                    required
                  />


                  {/* Date */}

                  <label>Date</label>

                  <input
                    type="date"
                    name="date"
                    value={formData.date}
                    onChange={handleChange}
                    required
                  />


                  {/* Description */}

                  <label>Description</label>

                  <input
                    type="text"
                    name="description"
                    placeholder="Optional description"
                    value={formData.description}
                    onChange={handleChange}
                    maxLength="500"
                  />


                  {/* Save Button */}

                  <button
                    type="submit"
                    className="add-button"
                    disabled={saving}
                  >

                    {saving
                      ? "Saving..."
                      : "Save Transaction"}

                  </button>


                  {/* Cancel Button */}

                  <button
                    type="button"
                    className="cancel-button"
                    onClick={() => setShowForm(false)}
                    disabled={saving}
                  >

                    Cancel

                  </button>

                </form>

              </div>

            </div>

          )}

        </div>

      </main>

    </div>

  );

}

export default App;