import dotenv from "dotenv";
dotenv.config({ path: ".env.test" });

import redisClient from "../config/redis.js";
import request from "supertest";
import mongoose from "mongoose";
import app from "../app.js";
import Post from "../models/post.model.js";
import { emailQueue } from "../queues/email.queue.js";

describe("Post API Tests", () => {
  beforeAll(async () => {
    await mongoose.connect(process.env.MONGO_TEST_URI);
  });

  afterAll(async () => {
    // Close all connections
    await mongoose.connection.close();
    await redisClient.quit();
    await emailQueue.close();
  });

  afterEach(async () => {
    await mongoose.connection.db.dropDatabase();
  });

  it("should block unauthenticated user from creating post", async () => {
    const res = await request(app)
      .post("/api/posts")
      .send({
        title: "Unauthorized",
        content: "This should fail",
      });

    expect(res.statusCode).toBe(401);
    
    // Verify no post was created
    const posts = await Post.find();
    expect(posts.length).toBe(0);
  });

  it("should get posts without authentication", async () => {
    const res = await request(app).get("/api/posts");
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.data.posts)).toBe(true);
  });
});