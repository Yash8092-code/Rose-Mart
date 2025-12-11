// server.js
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { connectToDb } = require("./db");
const employeeRoutes = require("./routes/employees");
const attendanceRoutes = require("./routes/attendance");

const app = express();
const PORT = process.env.PORT || 4000;

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use("/api/employees", employeeRoutes);
app.use("/api/attendance", attendanceRoutes);

// Health check
app.get("/", (req, res) => {
  res.send("Mart Attendance API is running ✅");
});

// Start server only after DB connection
connectToDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("❌ Failed to connect to DB:", err);
    process.exit(1);
  });
