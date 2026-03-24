# RehabTracer 🏥

RehabTracer is a full‑stack rehabilitation and recovery tracker that connects patients and doctors around a shared, day‑to‑day rehab plan. The focus is simple: make adherence measurable, make progress visible, and keep doctor–patient communication in the same place as the program.

## Project Description (Submission)

Rehabilitation often fails in the “in‑between” moments: patients forget exercises, progress becomes subjective, and doctors only see outcomes at the next appointment. RehabTracer addresses that gap with a production‑style web app where doctors can build a structured recovery plan and patients can execute it daily, log symptoms, and communicate in real time.

From an engineering perspective, the project is implemented as a clean split between a React (Vite) single‑page frontend and an Express/MongoDB backend API. Core workflows are backed by persistent data models (connections, tasks, scheduled instances, updates, messages, notifications) and a scheduler that generates daily task instances and marks missed items automatically.

### What Was Delivered

- **Role‑based authentication** using JWT (patient and doctor) with profile/settings endpoints, password change, and OTP‑based password reset over email.
- **Doctor workflow**: search by domain, manage connection requests (accept/decline/archive), view an active patient workspace, assign video‑based exercise tasks and manual tasks, and reset the current day’s progress when required.
- **Patient workflow**: view today’s scheduled tasks, complete items, submit pain level + notes, and upload supporting files (JPG/PNG/PDF) as part of progress updates.
- **Progress & analytics**: progress summary that combines task completion, consistency, and pain trend into a practical recovery score.
- **Real‑time chat** (Socket.IO) scoped to an accepted doctor–patient connection, with server‑side room authorization, message persistence, and read tracking.
- **Notifications** stored in MongoDB with mark‑as‑read support for user‑visible events (request outcomes, patient updates, etc.).

### Tech Stack

- **Frontend**: React + Vite, TailwindCSS, React Router, Recharts, Framer Motion, Socket.IO client
- **Backend**: Node.js, Express, MongoDB (Mongoose), Socket.IO, node-cron scheduler, Multer uploads, Nodemailer

### Repository Structure

- `backend/` — Express API, MongoDB models, auth middleware, scheduler/cron jobs, Socket.IO server
- `frontend/` — React SPA (patient + doctor dashboards, chat UI, landing + auth flows)

---

## 🚀 Getting Started

Follow these instructions to get the project up and running on your local machine.

### Prerequisites

Ensure you have the following installed:

1.  **Node.js** (v18 or higher) - [Download Here](https://nodejs.org/)
2.  **MongoDB** - You need a running MongoDB instance.
    - **Option A**: [Install MongoDB Community Server](https://www.mongodb.com/try/download/community) locally.
    - **Option B**: Create a free cloud database on [MongoDB Atlas](https://www.mongodb.com/atlas).

---

### 1️⃣ Clone the Repository

```bash
git clone <your-repo-url>
cd rehabilitation-recovery-tracker
```

### 2️⃣ Backend Setup

Navigate to the backend folder and install dependencies:

```bash
cd backend
npm install
```

#### Environment Variables (.env)

You **MUST** create a `.env` file in the `backend` directory to run the server.

1.  Create a file named `.env` inside the `backend/` folder.
2.  Copy and paste the following content into it:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/rehabtracer
JWT_SECRET=your_super_secret_jwt_key_here

# 📧 Email Configuration (Required for Contact Form)
# If using Gmail, you MUST use an App Password, not your normal password.
# 1. Turn on 2-Step Verification in Google Account -> Security.
# 2. Search for "App passwords" and create one.
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_16_char_app_password
```

- **Note**: If you are using MongoDB Atlas, replace the `MONGO_URI` value with your connection string.

#### Start the Backend Server

```bash
npm start
```

You should see:

> Server running on port 5000
> MongoDB Connected Successfully

---

### 3️⃣ Frontend Setup

Open a new terminal window, navigate to the frontend folder, and install dependencies:

```bash
cd frontend
npm install
```

#### Start the Frontend Development Server

```bash
npm run dev
```

You should see:

> VITE vX.X.X ready in X ms
> Local: http://localhost:5173/

---

### ✅ Deployment Checklist

Before pushing to GitHub or deploying:

1.  **Do NOT push `.env` files.** The `.gitignore` is already set up to exclude them.
2.  **Do NOT push `node_modules`.**
3.  Ensure your `MONGO_URI` in production points to a secure database (like Atlas), not localhost.

### 🛠️ Built With

- **Frontend**: React, Vite, TailwindCSS, Framer Motion
- **Backend**: Node.js, Express, MongoDB, Mongoose, Socket.io, Nodemailer

---

### 🤝 Contributing

1.  Fork the repository.
2.  Create a new branch (`git checkout -b feature/AmazingFeature`).
3.  Commit your changes (`git commit -m 'Add some AmazingFeature'`).
4.  Push to the branch (`git push origin feature/AmazingFeature`).
5.  Open a Pull Request.
