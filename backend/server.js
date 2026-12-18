
const dns = require("dns");

// DNS configuration
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");

// Load environment variables before importing routes
dotenv.config();

const connectDB = require("./config/db");

const columnRoutes = require("./routes/columnRoutes");
const taskRoutes = require("./routes/taskRoutes");
const authRoutes = require("./routes/authRoutes");
const boardRoutes = require("./routes/boardRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");

const authMiddleware = require("./middleware/authMiddleware");

const app = express();

// Basic app configuration
app.disable("x-powered-by");

app.use(cors());
app.use(express.json());

// API Routes
app.use("/api/columns", columnRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/boards", boardRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/dashboard", dashboardRoutes);

// Basic Test API
app.get("/api/test", (req, res) => {
    res.status(200).json({
        status: 1,
        message: "TaskBoard Server Working Successfully"
    });
});

// Protected Test API
app.get("/api/protected", authMiddleware, (req, res) => {
    res.status(200).json({
        status: 1,
        message: "Authentication successful",
        userId: req.user.userId
    });
});

// Health Check API
app.get("/health", (req, res) => {
    res.status(200).json({
        status: "OK",
        message: "TaskBoard Backend is running",
        timestamp: new Date().toISOString()
    });
});

// Start Server
const startServer = async () => {
    try {
        await connectDB();

        const PORT = process.env.PORT || 8000;

        const server = app.listen(PORT, "0.0.0.0", () => {
            console.log(`TaskBoard server running on port ${PORT}`);
        });

        // Connection timeout settings
        server.keepAliveTimeout = 65000;
        server.headersTimeout = 66000;

        server.on("error", (error) => {
            console.error("Server error:", error);
        });

    } catch (error) {
        console.error("Server startup failed:", error);
        process.exit(1);
    }
};

startServer();
