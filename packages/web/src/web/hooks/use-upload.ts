import { useState } from "react";
import { api } from "../lib/api";

export function useUpload() {
  const [uploading, setUploading] = useState(false);

  async function upload(file: File): Promise<string> {
    setUploading(true);
    try {
      const res = await api.upload.presign.$post({ json: { filename: file.name, contentType: file.type } });
      const { url, key } = await res.json();
      await fetch(url, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
      return key;
    } finally {
      setUploading(false);
    }
  }

  async function viewUrl(key: string): Promise<string> {
    const res = await api.upload.view.$get({ query: { key } });
    const data = await res.json();
    return (data as { url: string }).url;
  }

  return { upload, viewUrl, uploading };
}
