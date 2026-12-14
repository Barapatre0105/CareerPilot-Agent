import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  RotateCcw,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import * as profileService from "../../services/profileService.js";

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);
const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];
const CROP_BOX_SIZE = 280;
const EXPORT_SIZE = 512;
const PREVIEW_SIZE = 96;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function getTargetFormat(mimeType = "") {
  const lower = mimeType.toLowerCase();
  if (lower === "image/png") return { mime: "image/png", ext: ".png" };
  if (lower === "image/webp") return { mime: "image/webp", ext: ".webp" };
  return { mime: "image/jpeg", ext: ".jpg" };
}

export default function ProfilePhotoModal({
  open,
  hasExistingPhoto,
  onClose,
  onUploaded,
  notify,
}) {
  const fileInputRef = useRef(null);
  const previewCanvasRef = useRef(null);
  const imageElRef = useRef(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, baseX: 0, baseY: 0 });

  const [selectedFile, setSelectedFile] = useState(null);
  const [imageSrc, setImageSrc] = useState("");
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!open) {
      if (imageSrc) URL.revokeObjectURL(imageSrc);
      setSelectedFile(null);
      setImageSrc("");
      setNaturalSize({ width: 0, height: 0 });
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setError("");
      setUploading(false);
      setProgress(0);
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (imageSrc) URL.revokeObjectURL(imageSrc);
    };
  }, [imageSrc]);

  const computeMaxOffset = (natW, natH, nextZoom) => {
    if (!natW || !natH) return { maxX: 0, maxY: 0, effScale: 1 };
    const baseScale = Math.max(CROP_BOX_SIZE / natW, CROP_BOX_SIZE / natH);
    const effScale = baseScale * nextZoom;
    const renderedW = natW * effScale;
    const renderedH = natH * effScale;
    return {
      maxX: Math.max(0, (renderedW - CROP_BOX_SIZE) / 2),
      maxY: Math.max(0, (renderedH - CROP_BOX_SIZE) / 2),
      effScale,
    };
  };

  const drawCropToCanvas = (canvas, targetSize) => {
    const img = imageElRef.current;
    if (!canvas || !img || !naturalSize.width || !naturalSize.height) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = targetSize;
    canvas.height = targetSize;
    ctx.clearRect(0, 0, targetSize, targetSize);

    const { effScale } = computeMaxOffset(
      naturalSize.width,
      naturalSize.height,
      zoom
    );
    const ratio = targetSize / CROP_BOX_SIZE;
    const drawW = naturalSize.width * effScale * ratio;
    const drawH = naturalSize.height * effScale * ratio;
    const drawX = (targetSize - drawW) / 2 + offset.x * ratio;
    const drawY = (targetSize - drawH) / 2 + offset.y * ratio;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  };

  useEffect(() => {
    if (imageSrc && naturalSize.width > 0) {
      drawCropToCanvas(previewCanvasRef.current, PREVIEW_SIZE);
    }
  }, [imageSrc, naturalSize, zoom, offset]);

  const handleFilePicked = (file) => {
    if (!file) return;
    setError("");

    const lowerName = (file.name || "").toLowerCase();
    const validExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    const validMime =
      !file.type || ALLOWED_MIME_TYPES.has(file.type.toLowerCase());

    if (!validExt || !validMime) {
      setError("Unsupported format. Please select a JPG, JPEG, PNG, or WEBP image.");
      return;
    }

    if (file.size === 0) {
      setError("Selected image file is empty.");
      return;
    }

    if (file.size > MAX_PHOTO_BYTES) {
      setError("Image size must not exceed 2 MB.");
      return;
    }

    if (imageSrc) URL.revokeObjectURL(imageSrc);
    const objectUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setImageSrc(objectUrl);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const handleImageLoad = (e) => {
    const img = e.currentTarget;
    imageElRef.current = img;
    setNaturalSize({
      width: img.naturalWidth || 1,
      height: img.naturalHeight || 1,
    });
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const handleZoomChange = (nextZoom) => {
    const clampedZoom = clamp(nextZoom, 1, 3);
    const { maxX, maxY } = computeMaxOffset(
      naturalSize.width,
      naturalSize.height,
      clampedZoom
    );
    setZoom(clampedZoom);
    setOffset((prev) => ({
      x: clamp(prev.x, -maxX, maxX),
      y: clamp(prev.y, -maxY, maxY),
    }));
  };

  const handlePointerDown = (e) => {
    if (!imageSrc || uploading) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      baseX: offset.x,
      baseY: offset.y,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const { maxX, maxY } = computeMaxOffset(
      naturalSize.width,
      naturalSize.height,
      zoom
    );
    setOffset({
      x: clamp(dragRef.current.baseX + dx, -maxX, maxX),
      y: clamp(dragRef.current.baseY + dy, -maxY, maxY),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const canvasToBlob = (canvas, mime, quality) =>
    new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), mime, quality);
    });

  const handleSave = async () => {
    if (!selectedFile || !imageElRef.current) {
      setError("Please select an image to upload.");
      return;
    }
    setUploading(true);
    setProgress(10);
    setError("");

    try {
      const exportCanvas = document.createElement("canvas");
      drawCropToCanvas(exportCanvas, EXPORT_SIZE);

      let { mime, ext } = getTargetFormat(selectedFile.type);
      let blob = await canvasToBlob(exportCanvas, mime, 0.92);

      if ((!blob || blob.size > MAX_PHOTO_BYTES) && mime !== "image/jpeg") {
        mime = "image/jpeg";
        ext = ".jpg";
        blob = await canvasToBlob(exportCanvas, mime, 0.9);
      }

      if (!blob || blob.size > MAX_PHOTO_BYTES) {
        throw new Error("Cropped image exceeds 2 MB. Try zooming out or using another image.");
      }

      const uploadFile = new File([blob], `profile-photo${ext}`, { type: mime });
      await profileService.uploadProfilePhoto(uploadFile, (pct) =>
        setProgress(Math.max(15, pct))
      );

      setProgress(100);
      notify(
        "success",
        hasExistingPhoto ? "Profile photo updated." : "Profile photo uploaded."
      );
      await onUploaded();
      onClose();
    } catch (err) {
      const msg =
        err?.response?.data?.detail ||
        err?.message ||
        "Failed to upload profile photo.";
      setError(msg);
      notify("error", msg);
    } finally {
      setUploading(false);
    }
  };

  if (!open) return null;

  const { effScale } = computeMaxOffset(
    naturalSize.width,
    naturalSize.height,
    zoom
  );
  const renderedW = naturalSize.width * effScale;
  const renderedH = naturalSize.height * effScale;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-[1px] p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Camera className="h-4.5 w-4.5" />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {hasExistingPhoto ? "Update Profile Photo" : "Upload Profile Photo"}
              </h3>
              <p className="text-xs text-slate-500">
                JPG, JPEG, PNG, or WEBP · Max 2 MB · 1:1 square crop
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={uploading}
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 disabled:opacity-50"
            aria-label="Close photo modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              handleFilePicked(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          {!imageSrc ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFilePicked(e.dataTransfer.files?.[0]);
              }}
              className="rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/40 p-8 text-center space-y-3 hover:border-blue-400 transition-colors"
            >
              <div className="h-14 w-14 mx-auto rounded-full bg-blue-100 text-blue-600 flex items-center justify-center">
                <Upload className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  Drag and drop your photo here
                </p>
                <p className="text-xs text-slate-500">
                  Supported formats: JPG, JPEG, PNG, WEBP (up to 2 MB)
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 shadow-sm transition-colors"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Choose Image</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-center gap-6 justify-center">
                {/* 1:1 Interactive Square Cropper */}
                <div className="space-y-2">
                  <div
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    style={{ width: CROP_BOX_SIZE, height: CROP_BOX_SIZE }}
                    className="relative overflow-hidden rounded-xl border border-slate-300 bg-slate-900 cursor-grab active:cursor-grabbing select-none touch-none"
                  >
                    <img
                      src={imageSrc}
                      alt="Crop preview"
                      onLoad={handleImageLoad}
                      draggable={false}
                      style={{
                        width: renderedW ? `${renderedW}px` : "100%",
                        height: renderedH ? `${renderedH}px` : "100%",
                        left: "50%",
                        top: "50%",
                        transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                      }}
                      className="absolute max-w-none pointer-events-none"
                    />
                    {/* Circular Framing Guide */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-full border-2 border-white/90 shadow-[0_0_0_9999px_rgba(15,23,42,0.45)]"
                    />
                  </div>
                  <p className="text-[11px] text-center text-slate-500">
                    Drag to reposition · Square 1:1 aspect ratio
                  </p>
                </div>

                {/* Live Circular Avatar Preview */}
                <div className="flex flex-col items-center gap-2.5">
                  <span className="text-xs font-semibold text-slate-700">
                    Avatar Preview
                  </span>
                  <canvas
                    ref={previewCanvasRef}
                    width={PREVIEW_SIZE}
                    height={PREVIEW_SIZE}
                    className="h-24 w-24 rounded-full border-2 border-blue-200 shadow-sm bg-slate-100"
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline disabled:opacity-50"
                  >
                    Choose Another Image
                  </button>
                </div>
              </div>

              {/* Zoom & Reset Controls */}
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-3 flex items-center gap-3">
                <button
                  type="button"
                  disabled={uploading || zoom <= 1}
                  onClick={() => handleZoomChange(zoom - 0.15)}
                  className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-200/70 disabled:opacity-40"
                  aria-label="Zoom out"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <input
                  type="range"
                  min="1"
                  max="3"
                  step="0.05"
                  value={zoom}
                  disabled={uploading}
                  onChange={(e) => handleZoomChange(Number(e.target.value))}
                  aria-label="Zoom level"
                  className="flex-1 accent-blue-600"
                />
                <button
                  type="button"
                  disabled={uploading || zoom >= 3}
                  onClick={() => handleZoomChange(zoom + 0.15)}
                  className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-200/70 disabled:opacity-40"
                  aria-label="Zoom in"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <span className="text-xs font-semibold text-slate-600 w-10 text-right">
                  {zoom.toFixed(1)}x
                </span>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => {
                    setZoom(1);
                    setOffset({ x: 0, y: 0 });
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          )}

          {uploading && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium text-blue-700">
                <span>Uploading photo...</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-blue-100 overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-slate-200 bg-slate-50/70">
          <button
            type="button"
            disabled={uploading}
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!imageSrc || uploading}
            onClick={handleSave}
            className="px-5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 shadow-sm disabled:opacity-50"
          >
            {uploading ? "Saving..." : "Save Photo"}
          </button>
        </div>
      </div>
    </div>
  );
}
