
# BankAI - AI-Powered Personal Finance Management

BankAI is a full-stack personal finance management application
that helps users track income, expenses, monthly budgets,
and financial transactions using an AI-powered assistant.

## Project Overview

BankAI simplifies personal financial management through
an interactive dashboard, automated receipt processing,
financial analytics, and intelligent financial assistance.

## Key Features

- User registration and login
- JWT-based authentication
- Personal financial dashboard
- Income and expense management
- Transaction search, sorting, and filtering
- Financial analytics and charts
- Gemini AI-powered financial assistant
- PDF and image receipt scanning
- OCR-based receipt text extraction
- Automatic product categorization
- GST, discount, and round-off handling
- Category-wise transaction generation
- Duplicate receipt prevention
- Original receipt storage and download
- Monthly budget management
- Budget utilization and expense warnings
- Filtered transaction CSV export
- Monthly financial PDF reports
- Responsive desktop and mobile interface
- Mobile hamburger navigation

## Technology Stack

### Frontend

- React.js
- Vite
- JavaScript
- CSS
- Lucide React
- jsPDF
- jsPDF AutoTable

### Backend

- Python
- FastAPI
- SQLAlchemy
- Pydantic
- JWT Authentication

### Database

- SQLite

### AI and Receipt Processing

- Google Gemini API
- Tesseract OCR
- PyMuPDF
- Pillow

## System Architecture

React Frontend
    |
    | REST API + JWT Authentication
    |
FastAPI Backend
    |
    |-- SQLite Database
    |-- Gemini AI Service
    |-- OCR and Receipt Processing

## Project Structure

BankAI/
├── backend/
│   ├── main.py
│   ├── models.py
│   ├── schemas.py
│   ├── crud.py
│   ├── database.py
│   ├── auth.py
│   ├── ai_service.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── package-lock.json
├── .gitignore
└── README.md

## Installation and Setup

### Prerequisites

- Python 3.13
- Node.js and npm
- Git
- Tesseract OCR
- Google Gemini API key

### 1. Backend Setup

Open a terminal in the backend directory:

```powershell
cd backend
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
```

### 2. Environment Configuration

Create a local environment file:

```powershell
Copy-Item .env.example .env
```

Generate a secure JWT secret:

```powershell
.\venv\Scripts\python.exe -c "import secrets; print(secrets.token_hex(32))"
```

Configure the following variables in `.env`:

```env
JWT_SECRET_KEY=your_generated_secret
ACCESS_TOKEN_EXPIRE_MINUTES=30
GEMINI_API_KEY=your_gemini_api_key
```

Never commit the actual `.env` file.

Install Tesseract OCR and configure its executable path
if required by the local system.

### 3. Start Backend

```powershell
.\venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

Backend API:

http://127.0.0.1:8000

Swagger API Documentation:

http://127.0.0.1:8000/docs

### 4. Frontend Setup

Open another terminal from the project root:

```powershell
cd frontend
npm install
npm run dev
```

Frontend Application:

http://localhost:5173

### 5. Production Build

```powershell
npm run build
```

## Main API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /register | Register user |
| POST | /login | User login |
| GET | /me | Current user profile |
| GET | /transactions | Retrieve transactions |
| POST | /transactions | Create transaction |
| PUT | /transactions/{id} | Update transaction |
| DELETE | /transactions/{id} | Delete transaction |
| GET | /summary | Financial summary |
| POST | /chat | AI financial assistant |
| POST | /receipts/scan | Scan receipt |
| POST | /receipts/ai-assist | AI receipt assistance |
| POST | /receipts/save-with-file | Save receipt |
| GET | /receipts | Receipt history |
| GET | /receipts/{id} | Receipt details |
| GET | /receipts/{id}/download | Download receipt |
| GET | /budget | Retrieve monthly budget |
| PUT | /budget | Create or update budget |

## Monthly Budget Management

Users can set a monthly spending budget and monitor
their expenses automatically.

Budget status:

- Below 80%: Within budget
- 80% to below 100%: Warning
- 100%: Budget limit reached
- Above 100%: Budget exceeded

## Receipt Processing Workflow

1. Upload a PDF or image receipt.
2. Extract receipt text using local OCR or PDF text extraction.
3. Identify products and expense categories.
4. Optionally use Gemini AI assistance with user permission.
5. Review products, amounts, taxes, and discounts.
6. Confirm receipt details.
7. Generate category-wise expense transactions.
8. Save the receipt and original file.
9. Update financial dashboard and budget calculations.

## Security and Privacy

- Password hashing
- JWT-based authentication
- Environment-based secret management
- User-specific data access
- Receipt ownership verification
- Duplicate receipt detection
- Receipt file validation
- Protection against individual modification of
  receipt-generated transactions
- CSV formula injection mitigation

Receipt AI assistance requires user permission.
The financial chatbot uses financial context with Gemini.

## Testing

The project includes backend receipt regression tests
and manual frontend testing.

Testing covers:

- Authentication
- Transaction management
- Receipt scanning and saving
- Duplicate receipt protection
- User data isolation
- Monthly budget calculations
- CSV export
- PDF report generation
- Desktop and mobile responsiveness

## Screenshots

Application screenshots and showcase designs
will be added to the repository.

## Limitations

- The application is designed for personal finance tracking,
  not real banking or payment processing.
- AI features require an internet connection and API access.
- OCR accuracy depends on receipt quality.
- The current configuration is intended for local demonstration.
- Additional security hardening is required for public deployment.

## Future Enhancements

- Recurring transactions
- Savings goals
- Category-specific budgets
- Dark mode
- Multi-currency support
- Cloud deployment

## Project Purpose

Developed as a full-stack internship assessment project
for demonstrating financial management, AI integration,
REST APIs, database management, and responsive UI development.
