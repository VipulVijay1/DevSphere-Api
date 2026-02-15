import Comment from "../models/comment.model.js";
import Post from "../models/post.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";

// ===============================
// ADD COMMENT TO POST
// ===============================
export const addComment = async (req, res, next) => {
  try {
    const { postId } = req.params;
    const { content } = req.body;

    // Validation
    if (!content) {
      throw new ApiError(400, "Comment content is required");
    }

    // Check if post exists
    const post = await Post.findById(postId);
    if (!post) {
      throw new ApiError(404, "Post not found");
    }

    // Create comment
    const comment = await Comment.create({
      content,
      author: req.user._id,   // backend decides
      post: postId,
    });

    return res.status(201).json(
      new ApiResponse(201, comment, "Comment added successfully")
    );

  } catch (error) {
    next(error);
  }
};

// ===============================
// GET COMMENTS OF A POST
// ===============================
export const getComments = async (req, res, next) => {
  try {
    const { postId } = req.params;

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 5;

    if (page < 1 || limit < 1) {
      throw new ApiError(400, "Invalid pagination values");
    }

    const skip = (page - 1) * limit;

    const comments = await Comment.find({ post: postId })
      .skip(skip)
      .limit(limit)
      .populate("author", "name")
      .sort({ createdAt: -1 });

    const totalComments = await Comment.countDocuments({ post: postId });

    return res.status(200).json(
      new ApiResponse(200, {
        comments,
        totalComments,
        currentPage: page,
        totalPages: Math.ceil(totalComments / limit),
      })
    );

  } catch (error) {
    next(error);
  }
};



// ===============================
// DELETE COMMENT (OWNER ONLY)
// ===============================
export const deleteComment = async (req, res, next) => {
  try {
    const { commentId } = req.params;

    const comment = await Comment.findById(commentId);

    if (!comment) {
      throw new ApiError(404, "Comment not found");
    }

    // Authorization check
    if (comment.author.toString() !== req.user._id.toString()) {
      throw new ApiError(403, "You cannot delete this comment");
    }

    await comment.deleteOne();

    return res.status(200).json(
      new ApiResponse(200, null, "Comment deleted successfully")
    );

  } catch (error) {
    next(error);
  }
};

