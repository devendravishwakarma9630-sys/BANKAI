
import { useEffect, useState } from "react";

import {
  Wallet,
  AlertTriangle,
  CheckCircle,
  LoaderCircle
} from "lucide-react";

import {
  getMonthlyBudget,
  saveMonthlyBudget
} from "./api";

import "./MonthlyBudget.css";

export default function MonthlyBudget({ transactions }) {

  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  const [budget, setBudget] = useState(null);
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // LOAD MONTHLY BUDGET

  useEffect(() => {

    let cancelled = false;

    async function loadBudget() {

      setLoading(true);
      setError("");

      try {

        const data = await getMonthlyBudget(month, year);

        if (!cancelled) {
          setBudget(data);

          setAmount(
            Number(data.budget_amount) > 0
              ? String(data.budget_amount)
              : ""
          );
        }

      } catch (err) {

        if (!cancelled) {
          setError(err.message || "Unable to load budget.");
        }

      } finally {

        if (!cancelled) {
          setLoading(false);
        }

      }
    }

    loadBudget();

    return () => {
      cancelled = true;
    };

  }, [month, year, transactions]);


  // SAVE MONTHLY BUDGET

  async function handleSaveBudget(event) {

    event.preventDefault();

    if (saving || loading) return;

    if (
      !Number.isFinite(Number(amount)) ||
      Number(amount) <= 0
    ) {
      setError("Please enter a valid budget amount.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {

      const data = await saveMonthlyBudget({
        month,
        year,
        amount
      });

      setBudget(data);
      setAmount(String(data.budget_amount));
      setMessage("Monthly budget saved successfully.");

    } catch (err) {

      setError(err.message || "Unable to save budget.");

    } finally {

      setSaving(false);

    }
  }


  // FORMAT CURRENCY

  function formatCurrency(value) {

    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR"
    }).format(Number(value || 0));

  }


  const percentage = Number(
    budget?.utilization_percentage || 0
  );

  const status = budget?.status || "not_set";

  const statusMessages = {

    not_set:
      "Set your monthly budget to start tracking.",

    normal:
      "You are within your monthly budget.",

    warning:
      "Warning! You have used at least 80% of your budget.",

    limit_reached:
      "You have reached your monthly budget limit.",

    exceeded:
      "You have exceeded your monthly budget."

  };


  return (

    <section className="monthly-budget-card">

      {/* HEADER */}

      <div className="budget-header">

        <div>

          <h2>Monthly Budget</h2>

          <p>
            {now.toLocaleDateString("en-IN", {
              month: "long",
              year: "numeric"
            })}
          </p>

        </div>

        <div className="budget-icon">
          <Wallet size={26} />
        </div>

      </div>


      {loading ? (

        <div className="budget-loading">

          <LoaderCircle size={24} />

          Loading budget...

        </div>

      ) : (

        <>

          {budget && (

            <>

              {/* TOTAL MONTHLY BUDGET */}

              <div className="budget-main-amount">

                <span>Total Monthly Budget</span>

                <h2>
                  {formatCurrency(budget.budget_amount)}
                </h2>

              </div>


              {/* MONTHLY EXPENSES */}

              <div className="budget-summary">

                <div>

                  <span>Monthly Expenses</span>

                  <strong className="budget-expense">
                    {formatCurrency(budget.total_expenses)}
                  </strong>

                </div>

                <div>

                  <span>Remaining Budget</span>

                  <strong
                    className={
                      Number(budget.remaining_budget) < 0
                        ? "budget-expense"
                        : "budget-remaining"
                    }
                  >

                    {status === "not_set"
                      ? "Not set"
                      : formatCurrency(budget.remaining_budget)}

                  </strong>

                </div>

              </div>


              {/* BUDGET UTILIZATION */}

              <div className="budget-progress-label">

                <span>Budget Utilization</span>

                <strong>

                  {status === "not_set"
                    ? "Not set"
                    : `${percentage.toFixed(1)}%`}

                </strong>

              </div>

              <div
                className="budget-progress-track"
                role="progressbar"
                aria-label="Budget utilization"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={
                  Math.min(100, Math.max(0, percentage))
                }
              >

                <div
                  className={`budget-progress-fill ${status}`}
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(0, percentage)
                    )}%`
                  }}
                />

              </div>


              {/* BUDGET STATUS */}

              <div
                className={`budget-status ${status}`}
                role="status"
              >

                {status === "normal"
                  ? <CheckCircle size={19} />
                  : status === "not_set"
                    ? <Wallet size={19} />
                    : <AlertTriangle size={19} />
                }

                <span>{statusMessages[status]}</span>

              </div>

            </>

          )}


          {/* BUDGET FORM */}

          <form
            className="budget-form"
            onSubmit={handleSaveBudget}
          >

            <label htmlFor="monthly-budget-amount">
              Set Monthly Budget (₹)
            </label>

            <div className="budget-form-row">

              <input
                id="monthly-budget-amount"
                type="number"
                min="0.01"
                max="9999999999.99"
                step="0.01"
                placeholder="Enter budget amount"
                value={amount}
                onChange={(event) => {
                  setAmount(event.target.value);
                  setMessage("");
                }}
                disabled={saving}
                required
              />

              <button
                type="submit"
                disabled={saving}
              >

                {saving ? "Saving..." : "Save Budget"}

              </button>

            </div>

          </form>

        </>

      )}


      {/* ERROR MESSAGE */}

      {error && (

        <p className="budget-error" role="alert">
          {error}
        </p>

      )}


      {/* SUCCESS MESSAGE */}

      {message && (

        <p className="budget-success" role="status">
          {message}
        </p>

      )}

    </section>

  );

}
