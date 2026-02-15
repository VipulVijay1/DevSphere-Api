import { uploadToMinio } from "../utils/uploadToCloud.js";
import redisClient from "../config/redis.js";
import Post from "../models/post.model.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import logger from "../config/logger.js";

// ===============================
// CREATE POST
// ===============================
export const createPost = async (req, res, next) => {
  try {
    const { title, content, contentType } = req.body;

    if (!title || !content) {
      logger.warn("Post creation failed: missing title or content", {
        userId: req.user?._id,
      });
      return next(new ApiError(400, "Title and content are required"));
    }

    const imageUrl = req.file ? await uploadToMinio(req.file) : null;

    const author = req.user._id;

    const post = new Post({
      title,
      content,
      contentType: contentType || "text",
      image: imageUrl,
      author,
    });

    await post.save();

    // 🔥 Invalidate posts cache
    await redisClient.del("posts");

    // ✅ Success log
    logger.info("Post created", {
      postId: post._id,
      authorId: author,
    });

    return res
      .status(201)
      .json(new ApiResponse(201, post, "Post created successfully"));
  } catch (error) {
    // 🔴 Unexpected system failure
    logger.error("Post creation failed", {
      error: error.message,
      userId: req.user?._id,
    });

    next(new ApiError(500, error.message || "Failed to create post"));
  }
};

// ===============================
// GET POSTS (WITH REDIS CACHE)
// ===============================
export const getPosts = async (req, res, next) => {
  try {
    const cacheKey = "posts";
    const lockKey = "posts:lock";

    // 1️⃣ Try cache
    const cached = await redisClient.get(cacheKey);
    if (cached) {
      return res.status(200).json(
        new ApiResponse(200, JSON.parse(cached), "Posts from cache")
      );
    }

    // 2️⃣ Try acquire lock (only one request succeeds)
    const gotLock = await redisClient.set(lockKey, "1", {
      NX: true,
      EX: 10, // lock auto-expires in 10s
    });

    // If another request is already rebuilding cache, wait briefly
    if (!gotLock) {
      await new Promise((r) => setTimeout(r, 200));
      const retryCache = await redisClient.get(cacheKey);
      if (retryCache) {
        return res.status(200).json(
          new ApiResponse(200, JSON.parse(retryCache), "Posts from cache")
        );
      }
    }

    // 3️⃣ Build from MongoDB (only first request usually reaches here)
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const posts = await Post.find({})
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    const totalPosts = await Post.countDocuments();

    const responseData = {
      posts,
      totalPosts,
      currentPage: page,
      totalPages: Math.ceil(totalPosts / limit),
    };

    // 4️⃣ Save cache with TTL
    await redisClient.setEx(cacheKey, 60, JSON.stringify(responseData));

    // 5️⃣ Release lock
    await redisClient.del(lockKey);

    return res.status(200).json(new ApiResponse(200, responseData));
  } catch (error) {
    next(error);
  }
};


// ===============================
// UPDATE POST
// ===============================
export const updatePost = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { title, content } = req.body;

    const post = await Post.findById(id);

    if (!post) {
      logger.warn("Post update failed: post not found", {
        postId: id,
        userId: req.user._id,
      });
      throw new ApiError(404, "Post not found");
    }

    if (post.author.toString() !== req.user._id.toString()) {
      logger.warn("Unauthorized post update attempt", {
        postId: post._id,
        userId: req.user._id,
      });
      throw new ApiError(403, "You are not allowed to update the post");
    }

    if (title) post.title = title;
    if (content) post.content = content;

    await post.save();

    // 🔥 Invalidate cache
    await redisClient.del("posts");

    logger.info("Post updated", {
      postId: post._id,
      authorId: req.user._id,
    });

    res
      .status(200)
      .json(new ApiResponse(200, post, "Post updated successfully"));
  } catch (error) {
    logger.error("Post update failed", {
      postId: req.params.id,
      userId: req.user?._id,
      error: error.message,
    });
    next(error);
  }
};


// ===============================
// DELETE POST
// ===============================
export const deletePost = async (req, res, next) => {
  try {
    const { id } = req.params;

    const post = await Post.findById(id);

    if (!post) {
      logger.warn("Post delete failed: post not found", {
        postId: id,
        userId: req.user._id,
      });
      throw new ApiError(404, "Post not found");
    }

    if (post.author.toString() !== req.user._id.toString()) {
      logger.warn("Unauthorized post delete attempt", {
        postId: post._id,
        userId: req.user._id,
      });
      throw new ApiError(403, "You are not allowed to delete the post");
    }

    await post.deleteOne();

    await redisClient.del("posts");

    logger.info("Post deleted", {
      postId: post._id,
      authorId: req.user._id,
    });

    res.status(200).json(new ApiResponse(200, null, "Post deleted successfully"));
  } catch (error) {
    logger.error("Post deletion failed", {
      postId: req.params.id,
      userId: req.user?._id,
      error: error.message,
    });
    next(error);
  }
};

// ===============================
// TOGGLE LIKE
// ===============================
export const toggleListPost = async (req, res, next) => {
  try {
    const { postId } = req.params;
    const userId = req.user._id;

    const post = await Post.findById(postId);
    if (!post) {
      logger.warn("Like toggle failed: post not found", {
        postId,
        userId,
      });
      throw new ApiError(404, "Post not found");
    }

    const isAlreadyLiked = post.likes.includes(userId);

    if (isAlreadyLiked) {
      await Post.updateOne({ _id: postId }, { $pull: { likes: userId } });
      await redisClient.zIncrBy("trending_posts", -1, postId);

      logger.info("Post unliked", {
        postId,
        userId,
      });
    } else {
      await Post.updateOne({ _id: postId }, { $addToSet: { likes: userId } });
      await redisClient.zIncrBy("trending_posts", 1, postId);

      logger.info("Post liked", {
        postId,
        userId,
      });
    }

    await redisClient.del("posts");

    return res.status(200).json(
      new ApiResponse(
        200,
        { isLiked: !isAlreadyLiked },
        "Post like status updated"
      )
    );
  } catch (error) {
    logger.error("Post like toggle failed", {
      postId: req.params.postId,
      userId: req.user?._id,
      error: error.message,
    });
    next(error);
  }
};



export const getTrendingPosts = async (req, res, next) => {
  try {
    // Get top 10 post IDs from Redis
    const ids = await redisClient.zRange("trending_posts", 0, 9, {
      REV: true,
    });

    if (!ids.length) {
      return res.status(200).json(new ApiResponse(200, [], "No trending posts"));
    }

    // Fetch full posts from MongoDB
    const posts = await Post.find({ _id: { $in: ids } });

    return res.status(200).json(new ApiResponse(200, posts));
  } catch (err) {
    next(err);
  }
};

