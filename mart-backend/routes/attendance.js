// routes/attendance.js
const express = require("express");
const router = express.Router();
const { getCollection } = require("../db");

/**
 * Helper: get today as YYYY-MM-DD
 */
function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * GET /api/attendance
 * Optional query: ?date=YYYY-MM-DD&userId=EMP001
 */
router.get("/", async (req, res) => {
  const { date, userId } = req.query;

  const filter = {};
  if (date) filter.date = date;
  if (userId) filter.userId = userId;

  try {
    const attCol = await getCollection("attendance");
    const records = await attCol.find(filter).sort({ date: -1 }).toArray();
    res.json(records);
  } catch (err) {
    console.error("Error fetching attendance:", err);
    res.status(500).json({ error: "Failed to fetch attendance" });
  }
});

/**
 * GET /api/attendance/today
 * All attendance for current date
 */
router.get("/today", async (req, res) => {
  const date = todayISO();
  try {
    const attCol = await getCollection("attendance");
    const records = await attCol.find({ date }).toArray();
    res.json(records);
  } catch (err) {
    console.error("Error fetching today's attendance:", err);
    res.status(500).json({ error: "Failed to fetch today's attendance" });
  }
});

/**
 * GET /api/attendance/bydate/:date
 * All attendance for a specific YYYY-MM-DD
 */
router.get("/bydate/:date", async (req, res) => {
  const date = req.params.date;
  try {
    const attCol = await getCollection("attendance");
    const records = await attCol.find({ date }).toArray();
    res.json(records);
  } catch (err) {
    console.error("Error fetching attendance by date:", err);
    res.status(500).json({ error: "Failed to fetch attendance by date" });
  }
});

/**
 * POST /api/attendance/checkin
 * Body: { userId, location }
 */
router.post("/checkin", async (req, res) => {
  const { userId, location } = req.body;

  if (!userId) {
    return res.status(400).json({ error: "userId is required" });
  }

  const date = todayISO();
  const timeStr = new Date().toLocaleTimeString();

  try {
    const employeesCol = await getCollection("employees");
    const attCol = await getCollection("attendance");

    const emp = await employeesCol.findOne({ id: userId });
    if (!emp) {
      return res.status(404).json({ error: "Employee not found" });
    }

    const existing = await attCol.findOne({ userId, date });

    if (existing && existing.checkIn) {
      return res.status(409).json({ error: "Already checked in today" });
    }

    if (existing) {
      // Update checkIn on existing record
      await attCol.updateOne(
        { _id: existing._id },
        {
          $set: {
            checkIn: timeStr,
            location: location || existing.location || null
          }
        }
      );
      const updated = await attCol.findOne({ _id: existing._id });
      return res.json(updated);
    } else {
      // Create new record
      const newRec = {
        date,
        userId,
        name: emp.name,
        checkIn: timeStr,
        checkOut: "",
        location: location || null
      };
      const result = await attCol.insertOne(newRec);
      newRec._id = result.insertedId;
      return res.status(201).json(newRec);
    }
  } catch (err) {
    console.error("Error during check-in:", err);
    res.status(500).json({ error: "Failed to check in" });
  }
});

/**
 * POST /api/attendance/checkout
 * Body: { userId, location }
 */
router.post("/checkout", async (req, res) => {
  const { userId, location } = req.body;

  if (!userId) {
    return res.status(400).json({ error: "userId is required" });
  }

  const date = todayISO();
  const timeStr = new Date().toLocaleTimeString();

  try {
    const attCol = await getCollection("attendance");
    const record = await attCol.findOne({ userId, date });

    if (!record) {
      return res.status(400).json({ error: "No check-in found for today" });
    }
    if (record.checkOut) {
      return res.status(409).json({ error: "Already checked out today" });
    }

    await attCol.updateOne(
      { _id: record._id },
      {
        $set: {
          checkOut: timeStr,
          location: location || record.location || null
        }
      }
    );

    const updated = await attCol.findOne({ _id: record._id });
    res.json(updated);
  } catch (err) {
    console.error("Error during check-out:", err);
    res.status(500).json({ error: "Failed to check out" });
  }
});

/**
 * DELETE /api/attendance
 * Clear all attendance records (ADMIN USE)
 */
router.delete("/", async (req, res) => {
  try {
    const attCol = await getCollection("attendance");
    const result = await attCol.deleteMany({});
    res.json({
      message: "All attendance records cleared",
      deleted: result.deletedCount
    });
  } catch (err) {
    console.error("Error clearing attendance:", err);
    res.status(500).json({ error: "Failed to clear attendance" });
  }
});

module.exports = router;
