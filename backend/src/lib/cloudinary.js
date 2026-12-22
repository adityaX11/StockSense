import { v2 as cloudinary } from "cloudinary";
import { hasCloudinaryConfig } from "../config/env.js";
import { ServiceUnavailableError } from "./errors.js";

let configured = false;

function ensureConfigured() {
  if (!hasCloudinaryConfig()) {
    throw new ServiceUnavailableError(
      "Cloudinary storage is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET."
    );
  }
  if (!configured) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
  }
}

export async function uploadDocumentBuffer({
  buffer,
  fileName,
  businessId,
  mimeType,
}) {
  ensureConfigured();

  const safeBase = String(fileName || "document")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 80);

  const folder = `stocksense/${businessId}/documents`;
  const publicId = `${Date.now()}_${safeBase}`;

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: publicId,
        resource_type: "raw",
        use_filename: false,
        unique_filename: true,
        overwrite: false,
        type: "authenticated",
        context: `businessId=${businessId}|mimeType=${mimeType || "application/octet-stream"}`,
      },
      (error, result) => {
        if (error) return reject(error);
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
          resourceType: result.resource_type,
          bytes: result.bytes,
          version: result.version,
        });
      }
    );
    stream.end(buffer);
  });
}

export function getSignedDownloadUrl(publicId, expiresInSeconds = 300) {
  ensureConfigured();
  const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;
  return cloudinary.utils.private_download_url(publicId, "", {
    resource_type: "raw",
    type: "authenticated",
    expires_at: expiresAt,
  });
}

export async function downloadDocumentBuffer({ fileUrl, publicId }) {
  ensureConfigured();
  let targetUrl = fileUrl;
  if (publicId) {
    try {
      targetUrl = getSignedDownloadUrl(publicId, 600);
    } catch {
      targetUrl = fileUrl;
    }
  }
  const response = await fetch(targetUrl, {
    method: "GET",
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(
      `Failed to download document from storage (HTTP ${response.status})`
    );
  }
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

export async function deleteDocumentAsset(publicId) {
  if (!publicId || !hasCloudinaryConfig()) return;
  ensureConfigured();
  await cloudinary.uploader.destroy(publicId, {
    resource_type: "raw",
    type: "authenticated",
  });
}
