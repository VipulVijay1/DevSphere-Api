import express from "express";
import { addComment, getComments, deleteComment } from "../controllers/comment.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";

const router = express.Router();

router.post("/posts/:postId/comments", authMiddleware, addComment);

router.get("/posts/:postId/comments", getComments);

router.delete("/comments/:commentId", authMiddleware, deleteComment);

export default router;
