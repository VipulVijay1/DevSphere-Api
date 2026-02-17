import { connectRedis } from "./config/redis.js";
import dotenv from "dotenv";
import mongoose from "mongoose";
import app from "./app.js";

// Load .env variables
dotenv.config();

const PORT = process.env.PORT || 8000;
const MONGO_URI = process.env.MONGO_URI;
// ===============================
// DATABASE CONNECTION
// ===============================
mongoose
  .connect(MONGO_URI)
  .then(async() => {
    console.log("MongoDB connected");
    await connectRedis();
    // Start server ONLY after DB connects
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  });
