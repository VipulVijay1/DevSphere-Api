import dotenv from "dotenv";
dotenv.config({ path: ".env.test" });

import request from "supertest";
import mongoose from "mongoose";
import app from "../app.js";
import { User } from "../models/user.model.js";
import { connectRedis, closeRedis } from "../config/redis.js";
import { emailQueue } from "../queues/email.queue.js";

describe("Auth API Integration Tests", () => {

  let agent;

  beforeAll(async () => {
    process.env.NODE_ENV = "test";
    await mongoose.connect(process.env.MONGO_TEST_URI);
    await connectRedis();
    agent = request.agent(app);
  });

  afterEach(async () => {
    await mongoose.connection.db.dropDatabase();
  });

  afterAll(async () => {
    await mongoose.connection.close();
    await closeRedis();
    if (emailQueue) await emailQueue.close();
  });

  describe("POST /api/auth/signup", () => {

    it("should register a new user successfully", async () => {
      const res = await agent
        .post("/api/auth/signup")
        .send({
          name: "Test User",
          email: "test@example.com",
          password: "password123"
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.message).toBe("User registered Successfully");
    });

    it("should fail if email already exists", async () => {

      await User.create({
        name: "Existing",
        email: "existing@example.com",
        password: "password123"
      });

      const res = await agent
        .post("/api/auth/signup")
        .send({
          name: "Test",
          email: "existing@example.com",
          password: "password123"
        });

      expect(res.statusCode).toBe(409);
    });

    it("should fail login with incorrect password", async () => {

      await User.create({
        name: "Test",
        email: "logintest@example.com",
        password: "password123",
      });

      const res = await agent
        .post("/api/auth/login")
        .send({
          email: "logintest@example.com",
          password: "wrongpassword",
        });

      expect(res.statusCode).toBe(401);
    });

  });

});
