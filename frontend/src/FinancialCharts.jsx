
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

const COLORS = [
  "#4f46e5",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#06b6d4",
  "#8b5cf6",
];

function FinancialCharts({ transactions, summary }) {

  // Income vs Expenses
  const incomeExpenseData = [
    {
      name: "Income",
      amount: Number(summary.total_income),
    },
    {
      name: "Expenses",
      amount: Number(summary.total_expenses),
    },
  ];

  // Expenses by category
  const expenseCategories = new Map();

  transactions
    .filter((t) => t.type === "expense")
    .forEach((t) => {
      expenseCategories.set(
        t.category,
        (expenseCategories.get(t.category) || 0) +
          Number(t.amount)
      );
    });

  const categoryData = Array.from(
    expenseCategories,
    ([name, value]) => ({ name, value })
  );

  // Monthly financial trends
  const monthlyData = {};

  transactions.forEach((t) => {
    const month = t.date.slice(0, 7);

    if (!monthlyData[month]) {
      monthlyData[month] = {
        month,
        income: 0,
        expenses: 0,
      };
    }

    if (t.type === "income") {
      monthlyData[month].income += Number(t.amount);
    } else {
      monthlyData[month].expenses += Number(t.amount);
    }
  });

  const trendData = Object.values(monthlyData).sort(
    (a, b) => a.month.localeCompare(b.month)
  );

  // Format currency
  const formatCurrency = (value) =>
    `₹${Number(value).toLocaleString("en-IN")}`;

  return (
    <section className="financial-charts">

      <h2>Financial Analytics</h2>

      <div className="charts-grid">

        {/* Income vs Expenses */}
        <div className="chart-card">

          <h3>Income vs Expenses</h3>

          <ResponsiveContainer width="100%" height={280}>

            <BarChart data={incomeExpenseData}>

              <CartesianGrid strokeDasharray="3 3" />

              <XAxis dataKey="name" />

              <YAxis />

              <Tooltip formatter={formatCurrency} />

              <Bar dataKey="amount" radius={[8, 8, 0, 0]}>

                <Cell fill="#10b981" />

                <Cell fill="#ef4444" />

              </Bar>

            </BarChart>

          </ResponsiveContainer>

        </div>

        {/* Expense Category Chart */}
        <div className="chart-card">

          <h3>Spending by Category</h3>

          {categoryData.length === 0 ? (
            <p>No expenses available.</p>
          ) : (

            <ResponsiveContainer width="100%" height={280}>

              <PieChart>

                <Pie
                  data={categoryData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="45%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={3}
                >

                  {categoryData.map((entry, index) => (

                    <Cell
                      key={entry.name}
                      fill={COLORS[index % COLORS.length]}
                    />

                  ))}

                </Pie>

                <Tooltip formatter={formatCurrency} />

                <Legend />

              </PieChart>

            </ResponsiveContainer>

          )}

        </div>

        {/* Monthly Trends */}
        <div className="chart-card monthly-chart">

          <h3>Monthly Financial Trends</h3>

          <ResponsiveContainer width="100%" height={300}>

            <LineChart data={trendData}>

              <CartesianGrid strokeDasharray="3 3" />

              <XAxis dataKey="month" />

              <YAxis />

              <Tooltip formatter={formatCurrency} />

              <Legend />

              <Line
                type="monotone"
                dataKey="income"
                name="Income"
                stroke="#10b981"
                strokeWidth={3}
              />

              <Line
                type="monotone"
                dataKey="expenses"
                name="Expenses"
                stroke="#ef4444"
                strokeWidth={3}
              />

            </LineChart>

          </ResponsiveContainer>

        </div>

      </div>

    </section>
  );
}

export default FinancialCharts;
