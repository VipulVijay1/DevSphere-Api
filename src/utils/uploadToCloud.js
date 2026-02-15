import fs from "fs";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const s3 = new S3Client({
  endpoint: process.env.MINIO_ENDPOINT,
  region: "us-east-1", // MinIO ignores region, but SDK requires it
  credentials: {
    accessKeyId: process.env.MINIO_ACCESS_KEY,
    secretAccessKey: process.env.MINIO_SECRET_KEY,
  },
  forcePathStyle: true, // IMPORTANT for MinIO
});

export const uploadToMinio = async (file) => {
  const fileStream = fs.createReadStream(file.path);

  const params = {
    Bucket: process.env.MINIO_BUCKET,
    Key: file.filename,
    Body: fileStream,
    ContentType: file.mimetype,
  };

  await s3.send(new PutObjectCommand(params));

  // Public URL (local MinIO)
  const fileUrl = `${process.env.MINIO_ENDPOINT}/${process.env.MINIO_BUCKET}/${file.filename}`;

  return fileUrl;
};
