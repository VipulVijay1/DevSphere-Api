import mongoose from "mongoose";

const postSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
        },
        content: {
            type: String,
            required: true,
        },
        contentType: {
            type: String,
            enum: ["text","markdown","html","image"],
            default: "text"
        },
        author: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required:true
        },
        likes: {
            type: Number,
            default: 0
        },
        comments: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Comment"
            }
        ]
    },
    {
        timestamps: true
    }
);

const Post = mongoose.model("Post",postSchema);
export default Post;