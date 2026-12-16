# TaskBoard – Kanban Task Management System

A full-stack Kanban Task Management System built using React.js, Node.js, Express.js, and MongoDB.

## Features

- User Registration and Login
- JWT Authentication
- Create and Manage Boards
- Task Management
- Multiple Kanban Columns
- Task Priority and Due Dates
- Dashboard
- Responsive User Interface

## Tech Stack

**Frontend**
- React.js
- JavaScript
- HTML5
- CSS3
- Axios

**Backend**
- Node.js
- Express.js
- MongoDB
- Mongoose
- JWT
- bcrypt

## Project Structure

```text
TaskBoard/
├── backend/
│   ├── config/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   └── server.js
│
└── frontend/
    ├── public/
    └── src/
        ├── pages/
        ├── services/
        ├── App.js
        └── App.css
```

## Installation

### 1. Clone Repository

```bash
git clone https://github.com/vishalrajput5250-collab/TaskBoard.git
cd TaskBoard
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file and configure:

```env
PORT=8000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secret_key
```

Start backend:

```bash
npm start
```

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
npm start
```

Frontend runs at `http://localhost:3000`.

## Author

Developed as a Full Stack Development Project.

## License

This project is for educational purposes.
