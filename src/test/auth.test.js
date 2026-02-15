import dotenv from "dotenv";
dotenv.config({ path: ".env.test" });

import redisClient from "../config/redis.js";
import request from "supertest";
import mongoose from "mongoose";
import app from "../app.js";
import { User } from "../models/user.model.js";
import { emailQueue } from "../queues/email.queue.js";


describe("Auth API Integration Tests", () => {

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
    await new Promise(resolve => setTimeout(resolve, 100));
  });


  describe("POST /api/auth/signup", () => {

    it("should register a new user successfully", async () => {
      const res = await request(app)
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

      const res = await request(app)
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

    const res = await request(app)
        .post("/api/auth/login")
        .send({
        email: "logintest@example.com",
        password: "wrongpassword",
        });

    expect(res.statusCode).toBe(401);
    });

  });

});
