// routes/employees.js
const express = require("express");
const router = express.Router();
const { getCollection } = require("../db");

/**
 * GET /api/employees
 * List all employees
 */
router.get("/", async (req, res) => {
  try {
    const employeesCol = await getCollection("employees");
    const employees = await employeesCol.find({}).sort({ id: 1 }).toArray();
    res.json(employees);
  } catch (err) {
    console.error("Error fetching employees:", err);
    res.status(500).json({ error: "Failed to fetch employees" });
  }
});

/**
 * POST /api/employees
 * Add new employee
 * Body: { id, name, phone }
 */
router.post("/", async (req, res) => {
  const { id, name, phone } = req.body;

  if (!id || !name) {
    return res.status(400).json({ error: "id and name are required" });
  }

  try {
    const employeesCol = await getCollection("employees");

    const existing = await employeesCol.findOne({ id });
    if (existing) {
      return res.status(409).json({ error: "Employee with this ID already exists" });
    }

    const newEmp = {
      id,
      name,
      phone: phone || null
    };

    await employeesCol.insertOne(newEmp);
    res.status(201).json(newEmp);
  } catch (err) {
    console.error("Error adding employee:", err);
    res.status(500).json({ error: "Failed to add employee" });
  }
});

/**
 * DELETE /api/employees/:id
 * Remove employee by ID
 */
router.delete("/:id", async (req, res) => {
  const id = req.params.id;

  try {
    const employeesCol = await getCollection("employees");
    const result = await employeesCol.deleteOne({ id });

    if (result.deletedCount === 0) {
      return res.status(404).json({ error: "Employee not found" });
    }

    res.json({ message: "Employee removed" });
  } catch (err) {
    console.error("Error deleting employee:", err);
    res.status(500).json({ error: "Failed to delete employee" });
  }
});

module.exports = router;
