import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileCheck2,
  FileText,
  Loader2,
  Plus,
  X,
} from "lucide-react";

export default function MessageInput({
  onSend,
  onUploadFile,
  disabled = false,
}) {
  const [text, setText] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadingName, setUploadingName] = useState("");
  const [attachedFile, setAttachedFile] = useState(null);
  const [uploadError, setUploadError] = useState("");

  const menuRef = useRef(null);
  const resumeInputRef = useRef(null);
  const documentInputRef = useRef(null);

  useEffect(() => {
    const handleMouseDown = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const submitMessage = () => {
    if (disabled || uploading) return;
    const trimmed = text.trim();
    if (!trimmed && !attachedFile) return;

    const effectiveText =
      trimmed ||
      (attachedFile.kind === "resume"
        ? `Please review my newly uploaded resume (${attachedFile.filename}) and suggest matching roles.`
        : `Please summarize and analyze my uploaded document (${attachedFile.filename}).`);

    const payload = attachedFile
      ? `[Uploaded ${attachedFile.kind}: ${attachedFile.filename}] ${effectiveText}`
      : effectiveText;

    onSend(payload);
    setText("");
    setAttachedFile(null);
    setUploadError("");
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submitMessage();
    }
  };

  const handleFileChange = async (file, kind) => {
    if (!file || !onUploadFile) return;
    setMenuOpen(false);
    setUploadError("");
    setUploading(true);
    setUploadingName(file.name);
    try {
      const result = await onUploadFile(file, kind);
      setAttachedFile({
        kind,
        filename: result?.filename || file.name,
        meta:
          kind === "resume"
            ? "Active Resume"
            : result?.status === "ready"
            ? "Document Ready"
            : "Uploaded",
      });
    } catch (err) {
      setUploadError(
        err?.response?.data?.detail ||
          err?.message ||
          "Failed to upload file. Please try again."
      );
    } finally {
      setUploading(false);
      setUploadingName("");
    }
  };

  const canSend = !disabled && !uploading && (Boolean(text.trim()) || Boolean(attachedFile));

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-2 shadow-sm space-y-2">
      {(uploading || attachedFile || uploadError) && (
        <div className="px-1 flex flex-wrap items-center gap-2">
          {uploading && (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1 text-xs font-medium text-blue-700">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span className="truncate max-w-[260px]">
                Uploading {uploadingName}...
              </span>
            </span>
          )}

          {attachedFile && !uploading && (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              <span className="truncate max-w-[220px] font-semibold">
                {attachedFile.filename}
              </span>
              <span className="text-[11px] text-emerald-700">
                ({attachedFile.meta})
              </span>
              <button
                type="button"
                onClick={() => setAttachedFile(null)}
                className="text-emerald-600 hover:text-emerald-900 ml-0.5"
                aria-label="Remove attachment"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          )}

          {uploadError && (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700">
              <AlertCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
              <span>{uploadError}</span>
              <button
                type="button"
                onClick={() => setUploadError("")}
                className="text-rose-500 hover:text-rose-800 ml-0.5"
                aria-label="Dismiss upload error"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          )}
        </div>
      )}

      <div className="flex items-end gap-2">
        {/* Left "+" Upload Button + Menu */}
        <div ref={menuRef} className="relative shrink-0">
          <input
            ref={resumeInputRef}
            type="file"
            accept=".pdf,.doc,.docx"
            className="hidden"
            onChange={(e) => {
              handleFileChange(e.target.files?.[0], "resume");
              e.target.value = "";
            }}
          />
          <input
            ref={documentInputRef}
            type="file"
            accept=".pdf,.docx,.doc,.txt,.md,.csv,.json,.log"
            className="hidden"
            onChange={(e) => {
              handleFileChange(e.target.files?.[0], "document");
              e.target.value = "";
            }}
          />

          <button
            type="button"
            disabled={disabled || uploading}
            onClick={() => setMenuOpen((prev) => !prev)}
            title="Upload resume or document"
            aria-label="Upload resume or document"
            aria-expanded={menuOpen}
            className={`h-9 w-9 rounded-lg border flex items-center justify-center transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
              menuOpen
                ? "border-rose-300 bg-rose-50 text-rose-600"
                : "border-gray-200 bg-gray-50 text-gray-600 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200"
            }`}
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
          </button>

          {menuOpen && (
            <div className="absolute bottom-11 left-0 z-30 w-64 rounded-xl border border-gray-200 bg-white shadow-lg p-1.5 space-y-1">
              <button
                type="button"
                onClick={() => resumeInputRef.current?.click()}
                className="w-full flex items-start gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-rose-50/70 transition-colors"
              >
                <FileCheck2 className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-gray-900">
                    Upload Resume
                  </p>
                  <p className="text-[11px] text-gray-500">
                    PDF, DOC, DOCX · Sets active resume
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => documentInputRef.current?.click()}
                className="w-full flex items-start gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-blue-50/70 transition-colors"
              >
                <FileText className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-gray-900">
                    Upload Document / Other File
                  </p>
                  <p className="text-[11px] text-gray-500">
                    PDF, DOCX, DOC, TXT, MD, CSV, JSON
                  </p>
                </div>
              </button>
            </div>
          )}
        </div>

        <textarea
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder="Ask a research question or upload a file with +..."
          className="flex-1 resize-none border-0 bg-transparent px-2 py-1.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none disabled:opacity-60"
        />

        <button
          type="button"
          onClick={submitMessage}
          disabled={!canSend}
          className="px-4 py-2 rounded-lg bg-rose-600 text-white text-sm font-semibold hover:bg-rose-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Send
        </button>
      </div>
    </div>
  );
}
