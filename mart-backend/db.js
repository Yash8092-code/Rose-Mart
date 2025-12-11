// db.js
const { MongoClient } = require("mongodb");
require("dotenv").config();

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB_NAME || "martAttendance";

if (!uri) {
  console.error("❌ MONGODB_URI not found in .env");
  process.exit(1);
}

let client;
let db;

/**
 * Connects to MongoDB Atlas (singleton)
 */
async function connectToDb() {
  if (db) return db;

  client = new MongoClient(uri);
  await client.connect();
  console.log("✅ Connected to MongoDB Atlas");

  db = client.db(dbName);
  return db;
}

/**
 * Returns a specific collection from the DB
 */
async function getCollection(name) {
  const database = await connectToDb();
  return database.collection(name);
}

module.exports = {
  connectToDb,
  getCollection
};
