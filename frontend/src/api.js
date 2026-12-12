const API_URL = "http://127.0.0.1:8000";

// API timeout configuration
const DEFAULT_TIMEOUT = 15000;
const AI_TIMEOUT = 60000;


// ==========================================
// TOKEN MANAGEMENT
// ==========================================

export function saveToken(token) {
  sessionStorage.setItem("access_token", token);
}

export function getToken() {
  return sessionStorage.getItem("access_token");
}

export function logoutUser() {
  sessionStorage.removeItem("access_token");
}

export function isAuthenticated() {
  return Boolean(getToken());
}


// ==========================================
// COMMON API REQUEST HANDLER
// ==========================================

async function request(endpoint, options = {}) {

  const token = getToken();

  const isFormData = options.body instanceof FormData;

const headers = {
  ...(isFormData ? {} : {
    "Content-Type": "application/json"
  }),
  ...options.headers
};

  const isPublicEndpoint =
    endpoint === "/login" ||
    endpoint === "/register";

  // Attach JWT token
  if (token && !isPublicEndpoint) {
    headers.Authorization = `Bearer ${token}`;
  }

  // Select timeout duration
const timeout =
  endpoint === "/chat" ||
  endpoint === "/receipts/scan" ||
  endpoint === "/receipts/ai-assist"
    ? AI_TIMEOUT
    : DEFAULT_TIMEOUT;

  // Create request controller
  const controller = new AbortController();

  // Start timeout timer
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeout);

  const isWriteRequest =
    ["POST", "PUT", "DELETE"].includes(
      (options.method || "GET").toUpperCase()
    ) && endpoint.startsWith("/transactions");

  try {

    const response = await fetch(
      `${API_URL}${endpoint}`,
      {
        ...options,
        headers,
        signal: controller.signal,
      }
    );

    // Handle API errors
    if (!response.ok) {

      const errorData = await response.json().catch(() => {
        if (controller.signal.aborted) {
          throw new Error("Request timed out");
        }

        return {};
      });

      // Handle expired authentication
      if (
        response.status === 401 &&
        !isPublicEndpoint &&
        getToken() === token
      ) {
        logoutUser();
        window.location.replace("/login");
      }

      const message =
        typeof errorData.detail === "string"
          ? errorData.detail
          : Array.isArray(errorData.detail)
            ? errorData.detail
                .map((error) => error.msg)
                .join(", ")
            : `API Error: ${response.status}`;

      throw new Error(message);
    }

    return await response.json();

  } catch (error) {

    // Handle request timeout
    if (controller.signal.aborted) {

      if (endpoint === "/chat") {
        throw new Error(
          "AI Assistant is taking too long to respond. Please try again."
        );
      }

      if (isWriteRequest) {
        throw new Error(
          "Request timed out. Check your transactions before trying again."
        );
      }

      throw new Error(
        "Request timed out. Please try again."
      );
    }

    // Handle network or backend connection failure
    if (error instanceof TypeError) {

      if (isWriteRequest) {
        throw new Error(
          "Connection interrupted. Check your transactions before trying again."
        );
      }

      throw new Error(
        "Unable to connect to the server. Please check the backend connection."
      );
    }

    // Preserve other API errors
    throw error;

  } finally {

    // Clear timer after request completes
    clearTimeout(timeoutId);

  }
}


// ==========================================
// AUTHENTICATION APIs
// ==========================================

export function registerUser(user) {

  return request("/register", {
    method: "POST",
    body: JSON.stringify(user),
  });
}


export async function loginUser(credentials) {

  const response = await request("/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });

  saveToken(response.access_token);

  return response;
}


export function getCurrentUser() {

  return request("/me");
}


// ==========================================
// TRANSACTION APIs
// ==========================================

export function getTransactions() {

  return request("/transactions");
}


export function createTransaction(transaction) {

  return request("/transactions", {
    method: "POST",
    body: JSON.stringify(transaction),
  });
}


export function updateTransaction(id, transaction) {

  return request(`/transactions/${id}`, {
    method: "PUT",
    body: JSON.stringify(transaction),
  });
}


export function deleteTransaction(id) {

  return request(`/transactions/${id}`, {
    method: "DELETE",
  });
}


// ==========================================
// FINANCIAL SUMMARY API
// ==========================================

export function getSummary() {

  return request("/summary");
}


// ==========================================
// AI CHATBOT API
// ==========================================

export function sendChatMessage(message) {

  return request("/chat", {
    method: "POST",
    body: JSON.stringify({ message }),
  });
}
// ==========================================
// RECEIPT SCANNING API
// ==========================================

export function scanReceipt(file) {

  const formData = new FormData();

  formData.append("file", file);

  return request("/receipts/scan", {
    method: "POST",
    body: formData
  });

}
// GEMINI RECEIPT AI ASSISTANCE

export function assistReceiptWithAI(
  productText,
  expectedItemsTotal,
  allowAI = false
) {
  return request("/receipts/ai-assist", {
    method: "POST",
    body: JSON.stringify({
      product_text: productText,
      expected_items_total: expectedItemsTotal,
      allow_ai: allowAI
    })
  });
}
// ==========================================
// SAVE RECEIPT WITH CATEGORY-WISE TRANSACTIONS
// ==========================================
export function saveReceipt(receiptData, file) {

  const formData = new FormData();

  formData.append(
    "receipt_data",
    JSON.stringify(receiptData)
  );

  formData.append("file", file);

  return request("/receipts/save-with-file", {

    method: "POST",

    body: formData

  });


}
// ==========================================
// GET RECEIPT HISTORY
// ==========================================

export function getReceiptHistory() {

  return request("/receipts", {

    method: "GET"

  });

}


// ==========================================
// GET INDIVIDUAL RECEIPT DETAILS
// ==========================================

export function getReceiptDetails(receiptId) {

  return request(`/receipts/${receiptId}`, {

    method: "GET"

  });

}
// ==========================================
// DOWNLOAD ORIGINAL RECEIPT
// ==========================================

export async function downloadReceipt(receiptId) {

  const token = getToken();

  if (!token) {
    throw new Error("Please login again.");
  }

  const response = await fetch(
    `${API_URL}/receipts/${receiptId}/download`,
    {
      method: "GET",

      headers: {
        Authorization: `Bearer ${token}`
      },

      cache: "no-store",

      signal: AbortSignal.timeout(30000)
    }
  );

  if (!response.ok) {

    const errorData = await response.json().catch(
      () => ({})
    );

    throw new Error(
      errorData.detail ||
      "Unable to download receipt."
    );

  }

  return await response.blob();

}
// ==========================================
// MONTHLY BUDGET APIs
// ==========================================

export function getMonthlyBudget(month, year) {

  return request(`/budget?month=${month}&year=${year}`, {
    method: "GET"
  });

}


export function saveMonthlyBudget(budgetData) {

  return request("/budget", {
    method: "PUT",
    body: JSON.stringify(budgetData)
  });

}