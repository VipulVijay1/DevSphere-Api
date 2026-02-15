import { Worker } from "bullmq";
import nodemailer from "nodemailer";
import logger from "../config/logger.js";

console.log("Email worker started...");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

if (process.env.NODE_ENV !== "test") {
  const worker = new Worker(
    "emailQueue",
    async (job) => {
      const { email } = job.data;

      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: email,
        subject: "Welcome to DevSphere",
        text: "Thanks for joining DevSphere!",
      });

      logger.info("Welcome email sent", { email });
    },
    {
      connection: {
        host: "127.0.0.1",
        port: 6379,
      },
    }
  );
}


// 🔴 FAILURE LISTENER (goes OUTSIDE job function)
worker.on("failed", (job, err) => {
  logger.error(
    {
      jobId: job.id,
      attempts: job.attemptsMade,
      error: err.message,
    },
    "Email job failed"
  );

});



