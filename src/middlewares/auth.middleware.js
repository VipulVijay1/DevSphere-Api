import jwt from "jsonwebtoken";
import { ApiError } from "../utils/ApiError.js";
import { User } from "../models/user.model.js"; // ✅ IMPORTANT

export const authMiddleware = async (req, res, next) => {
  try {
    // 1️⃣ Extract token from cookies
    const token = req.cookies?.token;

    if (!token) {
      return next(new ApiError(401, "Not authenticated"));
    }

    // 2️⃣ Verify JWT
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 3️⃣ Fetch fresh user from DB
    const user = await User.findById(decoded.id);

    if (!user) {
      return next(new ApiError(401, "User not found"));
    }

    // 4️⃣ Attach user to request
    req.user = user;

    next();
  } catch (error) {
    // 🔍 Only treat JWT errors as auth errors
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return next(new ApiError(401, "Invalid or expired token"));
    }

    // 🧠 Any other unexpected error should surface properly
    next(error);
  }
};
