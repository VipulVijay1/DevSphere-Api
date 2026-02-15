import {Router} from "express";
import {signup, loginUser} from "../controllers/auth.controller.js";
import {validateSignup} from "../middlewares/validate.middleware.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();

router.post("/signup", validateSignup, asyncHandler(signup));
router.post("/login", asyncHandler(loginUser));

export default router;