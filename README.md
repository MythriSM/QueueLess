# QueueLess — Smart Queue Management System

QueueLess is a full-stack Smart Queue Management System built with **React + Vite**, **Python + Flask**, and **MySQL + SQLAlchemy** to replace physical waiting lines with digital FIFO queue tokens, real-time position tracking, and administrative counter controls.

---

## Project Structure

```text
queueless/
├── backend/
│   ├── app.py                   # Flask application factory & error/JWT handlers
│   ├── config.py                # Environment-driven configuration (MySQL, JWT, CORS)
│   ├── extensions.py            # SQLAlchemy, JWTManager, CORS instances
│   ├── requirements.txt
│   ├── .env.example
│   ├── models/                  # SQLAlchemy ORM models (users, services, queues, queue_tokens, admin_activity_logs)
│   ├── services/                # Business logic (auth, FIFO queue processing, wait-time calculation, analytics)
│   ├── routes/                  # REST blueprints (public, auth, customer, admin)
│   ├── utils/                   # Role decorators, input validators, ApiError
│   ├── database/
│   │   ├── schema.sql           # MySQL 8.0+ relational schema DDL
│   │   ├── init_db.py           # Creates MySQL database & tables
│   │   └── seed.py              # Seeds starter services, admin, and demo customers/tokens
│   └── tests/
│       └── test_queueless.py    # Automated API & queue logic test suite
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js           # Dev proxy (/api -> http://127.0.0.1:5000)
    ├── .env.example
    └── src/
        ├── styles/              # Design tokens, global layout, and component CSS
        ├── services/            # Centralized Axios client, API modules, polling hook
        ├── context/             # AuthContext (JWT session) & ToastContext
        ├── components/          # AppShell, PublicNavbar, ProtectedRoute, charts, dialogs
        └── pages/               # Public, Customer (10 routes), and Admin (7 routes) pages
```

---

## Prerequisites

- **Python** 3.11+
- **Node.js** 20+ and **npm**
- **MySQL** 8.0+ running locally

---

## 1. Backend & MySQL Setup

1. Navigate to the backend directory and create a virtual environment:

   ```powershell
   cd backend
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```

2. Create your `.env` file from `.env.example` and configure your MySQL credentials and strong secret keys:

   ```powershell
   Copy-Item .env.example .env
   ```

   Edit `backend\.env`:
   - Set `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`
   - Set unique random values for `SECRET_KEY` and `JWT_SECRET_KEY`
   - Set `SEED_ADMIN_PASSWORD` and `SEED_CUSTOMER_PASSWORD` if running the seed script

3. Initialize the MySQL schema (and optionally seed starter services & accounts):

   ```powershell
   python database/init_db.py
   python database/seed.py
   ```

   *(Alternatively, you can run `backend/database/schema.sql` directly in MySQL Workbench or the MySQL CLI.)*

4. Start the Flask API server:

   ```powershell
   python app.py
   ```

   The backend runs at `http://localhost:5000`.

---

## 2. Frontend Setup

1. Open a second terminal in `frontend/`:

   ```powershell
   cd frontend
   npm install
   ```

2. (Optional) Create `frontend/.env` from `.env.example` if your backend is hosted on a non-default URL. By default, Vite proxies `/api` requests to `http://127.0.0.1:5000`.

3. Start the Vite development server:

   ```powershell
   npm run dev
   ```

   Open `http://localhost:5173` in your browser.

---

## 3. Running Automated Tests

From `backend/` (with your virtual environment activated):

```powershell
pytest -v
```

---

## 4. Key REST API Endpoints

- **Public**: `GET /api/health`, `GET /api/services`, `GET /api/queues/live`, `GET /api/queues/<id>/live`
- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/admin/login`, `GET /api/auth/me`, `PUT /api/auth/profile`, `POST /api/auth/logout`
- **Customer**: `GET /api/customer/dashboard`, `GET /api/customer/services`, `POST /api/customer/queues/join`, `GET /api/customer/tokens`, `GET /api/customer/tokens/<id>`, `POST /api/customer/tokens/<id>/cancel`, `GET /api/customer/queues/<id>/live`
- **Admin**: `GET /api/admin/dashboard`, `GET /api/admin/analytics`, `GET/POST /api/admin/services`, `PUT/DELETE /api/admin/services/<id>`, `GET /api/admin/queues`, `PATCH /api/admin/queues/<id>/status`, `POST /api/admin/queues/<id>/call-next`, `POST /api/admin/tokens/<id>/{serve|complete|skip|cancel}`, `GET /api/admin/customers`, `GET /api/admin/customers/<id>`, `PATCH /api/admin/customers/<id>/status`
