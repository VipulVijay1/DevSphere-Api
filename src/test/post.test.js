process.env.NODE_ENV = "test";
import dotenv from "dotenv";
dotenv.config({ path: ".env.test" });
import { getRedis } from "../config/redis.js";
import request from "supertest";
import mongoose from "mongoose";
import app from "../app.js";
import Post from "../models/post.model.js";
import { connectRedis, closeRedis } from "../config/redis.js";
import { emailQueue } from "../queues/email.queue.js";

describe("Post API Integration Tests", () => {

  beforeAll(async () => {
    await mongoose.connect(process.env.MONGO_TEST_URI);
    await connectRedis();
  });

  afterEach(async () => {
    await mongoose.connection.db.dropDatabase();
  });

  afterAll(async () => {
    await mongoose.connection.close();
    await closeRedis();
    if (emailQueue) await emailQueue.close();
  });

  it("should block unauthenticated user from creating post", async () => {
    const res = await request(app)
      .post("/api/posts")
      .send({
        title: "Unauthorized",
        content: "Should fail",
      });

    expect(res.statusCode).toBe(401);
  });

  it("should allow authenticated user to create post", async () => {

    const agent = request.agent(app);

    // Signup
    await agent.post("/api/auth/signup").send({
      name: "Post User",
      email: "postuser@example.com",
      password: "password123"
    });

    // Login
    await agent.post("/api/auth/login").send({
      email: "postuser@example.com",
      password: "password123"
    });

    // Create Post
    const res = await agent.post("/api/posts").send({
      title: "My First Post",
      content: "This is content"
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.title).toBe("My First Post");

    // Verify DB
    const postsInDb = await Post.find();
    expect(postsInDb.length).toBe(1);
    expect(postsInDb[0].title).toBe("My First Post");
  });

  it("should fail when title is missing", async () => {

    const agent = request.agent(app);

    await agent.post("/api/auth/signup").send({
      name: "Test User 2",
      email: "test2@example.com",
      password: "password123"
    });

    await agent.post("/api/auth/login").send({
      email: "test2@example.com",
      password: "password123"
    });

    const res = await agent.post("/api/posts").send({
      content: "No title here"
    });

    expect(res.statusCode).toBe(400);
  });

  it("should not allow non-owner to update post", async () => {

    const agentA = request.agent(app);
    const agentB = request.agent(app);

    // User A
    await agentA.post("/api/auth/signup").send({
      name: "Owner",
      email: "owner@example.com",
      password: "password123"
    });

    await agentA.post("/api/auth/login").send({
      email: "owner@example.com",
      password: "password123"
    });

    const createRes = await agentA.post("/api/posts").send({
      title: "Original Title",
      content: "Original content"
    });

    const postId = createRes.body.data._id;

    // User B
    await agentB.post("/api/auth/signup").send({
      name: "Intruder",
      email: "intruder@example.com",
      password: "password123"
    });

    await agentB.post("/api/auth/login").send({
      email: "intruder@example.com",
      password: "password123"
    });

    const updateRes = await agentB
      .patch(`/api/posts/${postId}`)   // ✅ FIXED (was PUT)
      .send({ title: "Hacked Title" });

    expect(updateRes.statusCode).toBe(403);

    const postInDb = await Post.findById(postId);
    expect(postInDb.title).toBe("Original Title");
  });

  it("should toggle like correctly", async () => {

  const agent = request.agent(app);

  // signup + login
  await agent.post("/api/auth/signup").send({
    name: "Like User",
    email: "likeuser@example.com",
    password: "password123"
  });

  await agent.post("/api/auth/login").send({
    email: "likeuser@example.com",
    password: "password123"
  });

  // create post
  const createRes = await agent.post("/api/posts").send({
    title: "Trending Post",
    content: "Trending content"
  });

  const postId = createRes.body.data._id;

  // 🔹 FIRST LIKE
  const firstLikeRes = await agent.post(`/api/posts/${postId}/like`);

  expect(firstLikeRes.statusCode).toBe(200);
  expect(firstLikeRes.body.data.isLiked).toBe(true);

  // 🔹 SECOND LIKE (UNLIKE)
  const secondLikeRes = await agent.post(`/api/posts/${postId}/like`);

  expect(secondLikeRes.statusCode).toBe(200);
  expect(secondLikeRes.body.data.isLiked).toBe(false);

  });

  it("should handle concurrent likes correctly", async () => {

  const agent = request.agent(app);

  // signup + login
  await agent.post("/api/auth/signup").send({
    name: "Concurrent User",
    email: "concurrent@example.com",
    password: "password123"
  });

  await agent.post("/api/auth/login").send({
    email: "concurrent@example.com",
    password: "password123"
  });

  // create post
  const createRes = await agent.post("/api/posts").send({
    title: "Race Post",
    content: "Race content"
  });

  const postId = createRes.body.data._id;

  // 🔥 concurrent likes
  await Promise.all([
    agent.post(`/api/posts/${postId}/like`),
    agent.post(`/api/posts/${postId}/like`),
    agent.post(`/api/posts/${postId}/like`)
  ]);

  // check DB
  const post = await Post.findById(postId);

  expect(post.likes.length).toBeLessThanOrEqual(1);
});

  it("should toggle like and update Redis trending score", async () => {

    const agent = request.agent(app);

    // Signup & Login
    await agent.post("/api/auth/signup").send({
      name: "Like User",
      email: "likeuser@example.com",
      password: "password123"
    });

    await agent.post("/api/auth/login").send({
      email: "likeuser@example.com",
      password: "password123"
    });

    // Create post
    const createRes = await agent.post("/api/posts").send({
      title: "Trending Post",
      content: "Trending content"
    });

    const postId = createRes.body.data._id;

    // 🔹 LIKE
    const likeRes = await agent.post(`/api/posts/${postId}/like`);

    expect(likeRes.statusCode).toBe(200);
    expect(likeRes.body.data.isLiked).toBe(true);

    // Verify Mongo
    const postAfterLike = await Post.findById(postId);
    expect(postAfterLike.likes.length).toBe(1);

    // Verify Redis
    const redis = getRedis();
    const scoreAfterLike = await redis.zScore("trending_posts", postId);
    expect(Number(scoreAfterLike)).toBe(1);

    // 🔹 UNLIKE
    const unlikeRes = await agent.post(`/api/posts/${postId}/like`);

    expect(unlikeRes.statusCode).toBe(200);
    expect(unlikeRes.body.data.isLiked).toBe(false);

    const postAfterUnlike = await Post.findById(postId);
    expect(postAfterUnlike.likes.length).toBe(0);

    const scoreAfterUnlike = await redis.zScore("trending_posts", postId);
    expect(Number(scoreAfterUnlike)).toBe(0);
  });


});
