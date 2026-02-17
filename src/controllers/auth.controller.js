import {User} from "../models/user.model.js";
import {ApiError} from "../utils/ApiError.js";
import { emailQueue } from "../queues/email.queue.js";
import {ApiResponse} from "../utils/ApiResponse.js"
import generateToken from "../utils/generateToken.js";
import logger from "../config/logger.js";

export const signup = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      logger.warn("Signup attempt with existing email", { email });
      throw new ApiError(409, "User already exist");
    }

    const user = await User.create({
      name,
      email,
      password,
    });

    // 🔹 Business success log
    logger.info("User registered successfully", {
      userId: user._id,
      email: user.email,
    });

    // 🔹 Background job (non-blocking)
    try {
      await emailQueue.add(
        "welcomeEmail",
        { email: user.email },
        {
          attempts: 3,
          backoff: {
            type: "exponential",
            delay: 5000,
          },
        }
      );
    } catch (err) {
      // 🔴 Background failure log (does NOT fail signup)
      logger.error(
        { email: user.email, err: err.message },
        "Failed to enqueue welcome email job"
      );
    }

    return res
      .status(201)
      .json(new ApiResponse(201, null, "User registered Successfully"));
  } catch (error) {
    // 🔴 Unexpected error
    logger.error({ err: error.message }, "Signup failed");
    next(error);
  }
};




export const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });

    if (!user) {
      logger.warn("Login failed: user not found", { email });
      throw new ApiError(401, "Invalid credential");
    }

    const isPasswordCorrect = await user.isPasswordCorrect(password);

    if (!isPasswordCorrect) {
      logger.warn("Login failed: incorrect password", { email });
      throw new ApiError(401, "Invalid credential");
    }

    const token = generateToken(user._id);

    // ✅ Log success BEFORE sending response
    logger.info("User logged in successfully", {
      userId: user._id,
      email: user.email,
    });

    res
      .cookie("token", token, {
        httpOnly: true,
        secure : process.env.NODE_ENV === "production",
        sameSite: "strict",
      })
      .status(200)
      .json(new ApiResponse(200, null, "Login Successful"));

  } catch (error) {
    logger.error(
      { err: error.message, stack: error.stack },
      "Login process failed"
    );
    next(error);
  }
};

export const logoutUser = (req,res) => {
    res
        .clearCookie("token",{httpOnly:true,secure: true})
        .status(200)
        .json({
            success: true,
            message: "Logout successful"
        });
};