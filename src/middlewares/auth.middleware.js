import jwt from "jsonwebtoken";
import { ApiError } from "../utils/ApiError.js";

export const authMiddleware = (req,res,next) => {
    try {
        const token = req.cookies?.token;

        if(!token){
            throw new ApiError(401,"Not authenticated");
        }
        const decoded = jwt.verify(token,process.env.JWT_SECRET);

        req.user = decoded;
        next();
    } catch (error) {
        next(new ApiError(401, "Invalid or expired token"));
    }
};