import { Queue } from "bullmq";

let emailQueue = null;

if (process.env.NODE_ENV !== "test") {
  emailQueue = new Queue("emailQueue", {
    connection: {
      host: process.env.REDIS_HOST || "127.0.0.1",
      port: process.env.REDIS_PORT || 6379,
    },
  });
}

export { emailQueue };
