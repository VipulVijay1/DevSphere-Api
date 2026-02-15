import {ApiError} from "../utils/ApiError.js";

export const validateSignup = (req, res, next) => {
    try {
        const {name, email, password} = req.body;

        if(!name || !email || !password){
            throw new ApiError(400, "All fields are required");
        }

        if(password.length < 8){
            throw new ApiError(400, "Password must be at least 8 character");
        }

        next();
    } catch(error) {
        next(error);
    }
}