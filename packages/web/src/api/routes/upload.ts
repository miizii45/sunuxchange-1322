import { Hono } from "hono";
import { PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { s3, S3_BUCKET } from "../lib/s3";
import { requireAuth } from "../middleware/auth";

export const upload = new Hono()
  .post("/presign", requireAuth, async (c) => {
    const { filename, contentType } = await c.req.json();
    const safe = String(filename ?? "file").replace(/[^a-zA-Z0-9._-]/g, "_");
    const key = `uploads/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safe}`;
    const url = await getSignedUrl(
      s3,
      new PutObjectCommand({ Bucket: S3_BUCKET, Key: key, ContentType: contentType }),
      { expiresIn: 600 },
    );
    return c.json({ url, key }, 200);
  })
  // Get a temporary view URL for a stored key
  .get("/view", requireAuth, async (c) => {
    const key = c.req.query("key");
    if (!key) return c.json({ message: "key requis" }, 400);
    const url = await getSignedUrl(
      s3,
      new GetObjectCommand({ Bucket: S3_BUCKET, Key: key }),
      { expiresIn: 3600 },
    );
    return c.json({ url }, 200);
  });
