import { useRef, useState } from "react";
import { uploadDocument } from "../services/documentService.js";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

export default function FileUploader({ onUploaded }) {
  const inputRef = useRef(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setError("");
    setStatus("");

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError("File is too large. Maximum allowed size is 10 MB.");
      if (inputRef.current) {
        inputRef.current.value = "";
      }
      return;
    }

    setUploading(true);
    setStatus("Indexing...");

    try {
      await uploadDocument(file);
      setStatus("Uploaded and indexed successfully.");
      onUploaded?.();
    } catch (err) {
      setStatus("");
      setError(
        err.response?.data?.detail ||
          err.message ||
          "Failed to upload document."
      );
    } finally {
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
      <label className="block text-sm font-medium text-gray-700">
        Upload Document (.pdf, .docx, .txt — max 10 MB)
      </label>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx,.txt"
        onChange={handleFileChange}
        disabled={uploading}
        className="block w-full text-sm text-gray-700 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-rose-50 file:text-rose-700 hover:file:bg-rose-100 disabled:opacity-50"
      />

      {status && <p className="text-sm text-rose-600 font-medium">{status}</p>}
      {error && <p className="text-sm text-red-600 font-medium">{error}</p>}
    </div>
  );
}
