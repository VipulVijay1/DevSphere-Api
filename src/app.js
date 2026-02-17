import express from "express";
import cookieParser from "cookie-parser";
import { apiLimiter, authLimiter } from "./middlewares/rateLimit.js";
import helmet from "helmet";
import cors from "cors";

import postRoutes from "./routes/post.routes.js";
import commentRoutes from "./routes/comment.routes.js";
import authRoutes from "./routes/auth.routes.js";
import { ApiError } from "./utils/ApiError.js";


const app = express();

// ===============================
// GLOBAL SECURITY MIDDLEWARE
// ===============================


// Adds security headers (XSS, clickjacking, MIME sniffing, etc.)
app.use(helmet());

// Allow frontend to talk to backend (adjust origin later for prod)
app.use(cors({
  origin: true,
  credentials: true,
}));

// Limit request body size (DoS protection)
app.use(express.json({ limit: "10kb" }));

app.use(cookieParser());

// Rate Limiter - Apply to all routes
if (process.env.NODE_ENV !== "test") {
  app.use(apiLimiter);
}

// ===============================
// ROUTES
// ===============================

// Auth routes with stricter rate limiting
app.use("/api/auth",
  process.env.NODE_ENV !== "test" ? authLimiter : (req,res,next)=>next(),
  authRoutes
);

// Post routes - mounted at /api/posts, /api/posts/:id, etc.
app.use("/api", postRoutes);      // If postRoutes defines routes as "/posts"

// Alternative: Mount directly at /api/posts
// app.use("/api/posts", postRoutes);  // If postRoutes defines routes as "/"

// Comment routes
app.use("/api", commentRoutes);   // If commentRoutes defines routes as "/comments"

// ===============================
// 404 HANDLER (unknown routes)
// ===============================
app.use((req, res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
});

// ===============================
// CENTRAL ERROR HANDLER
// ===============================
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const message = err.message || "Internal Server Error";

  return res.status(statusCode).json({
    success: false,
    statusCode,
    message,
  });
});

export default app;