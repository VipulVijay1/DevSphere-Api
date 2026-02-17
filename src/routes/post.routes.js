import express from "express";
import validateCreatePost from "../middlewares/validatePost.js";
import {
  createPost,
  getPosts,
  updatePost,
  deletePost,
  toggleListPost
} from "../controllers/post.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import upload from "../middlewares/upload.middleware.js";

const router = express.Router();

router.get("/posts", getPosts);
router.post("/posts", authMiddleware, upload.single("image"), validateCreatePost, createPost);

router.patch("/posts/:id", authMiddleware, updatePost);
router.delete("/posts/:id", authMiddleware, deletePost);

router.post("/posts/:postId/like", authMiddleware, toggleListPost);

export default router;
