import { body, validationResult } from "express-validator";
import { ApiError } from "../utils/ApiError.js";

const validateCreatePost = [

  // Title validations + sanitization
  body("title")
    .trim() // remove extra spaces
    .notEmpty().withMessage("Title is required")
    .isString().withMessage("Title must be a string")
    .isLength({ max: 100 }).withMessage("Title must be under 100 characters"),

  // Content validations + sanitization
  body("content")
    .trim()
    .notEmpty().withMessage("Content is required")
    .isString().withMessage("Content must be a string"),

  // Final middleware to collect errors
  (req, res, next) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      // Send first error only (clean UX)
      return next(new ApiError(400, errors.array()[0].msg));
    }

    next();
  },
];

export default validateCreatePost;
