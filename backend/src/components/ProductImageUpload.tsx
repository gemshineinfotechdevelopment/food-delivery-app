"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";

import { CheckCircleIcon, UploadCloudIcon } from "@/components/Icons";
import {
  compressProductImage,
  isSupportedImageFile,
  MAX_IMAGE_UPLOAD_BYTES,
} from "@/lib/image-compression";
import type { ImageUploadFolder } from "@/lib/image-storage";

export interface ProductImageUploadProps {
  value: string;
  onChange: (nextUrl: string) => void;
  onUploadingChange?: (uploading: boolean) => void;
  disabled?: boolean;
  folder?: ImageUploadFolder;
}

type UploadStatus = "idle" | "compressing" | "uploading" | "success" | "error";

function formatSizeKb(bytes: number): string {
  if (bytes >= MAX_IMAGE_UPLOAD_BYTES) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function ProductImageUpload({
  value,
  onChange,
  onUploadingChange,
  disabled = false,
  folder = "products",
}: ProductImageUploadProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const localObjectUrlRef = useRef<string | null>(null);
  const sessionTempUrlsRef = useRef<Set<string>>(new Set());

  const [isDragging, setIsDragging] = useState(false);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [originalFileSize, setOriginalFileSize] = useState<number | null>(null);
  const [selectedFileSize, setSelectedFileSize] = useState<number | null>(null);
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [progress, setProgress] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastFailedFile, setLastFailedFile] = useState<File | null>(null);

  const revokeLocalPreview = useCallback(() => {
    if (localObjectUrlRef.current) {
      URL.revokeObjectURL(localObjectUrlRef.current);
      localObjectUrlRef.current = null;
    }
    setLocalPreviewUrl(null);
  }, []);

  useEffect(() => {
    return () => {
      xhrRef.current?.abort();
      if (localObjectUrlRef.current) {
        URL.revokeObjectURL(localObjectUrlRef.current);
        localObjectUrlRef.current = null;
      }
    };
  }, []);

  // Reset transient upload state when parent resets/changes product outside active upload
  useEffect(() => {
    if (!value && status !== "uploading" && status !== "compressing") {
      revokeLocalPreview();
      setSelectedFileName(null);
      setOriginalFileSize(null);
      setSelectedFileSize(null);
      setLastFailedFile(null);
      setProgress(0);
      if (status === "success") {
        setStatus("idle");
      }
    }
  }, [value, status, revokeLocalPreview]);

  const setUploadingFlag = useCallback(
    (uploading: boolean) => {
      onUploadingChange?.(uploading);
    },
    [onUploadingChange],
  );

  const deleteTempUrlOnServer = useCallback(async (urlToRemove: string) => {
    if (!sessionTempUrlsRef.current.has(urlToRemove)) return;
    sessionTempUrlsRef.current.delete(urlToRemove);
    try {
      await fetch(`/api/admin/upload?url=${encodeURIComponent(urlToRemove)}`, {
        method: "DELETE",
      });
    } catch {
      // Best-effort cleanup for unsaved session uploads
    }
  }, []);

  const uploadFile = useCallback(
    async (rawFile: File) => {
      if (!isSupportedImageFile(rawFile)) {
        setErrorMessage(
          "Unsupported file format. Please upload a JPG, PNG, or SVG image.",
        );
        setStatus("error");
        setLastFailedFile(null);
        return;
      }

      if (rawFile.size <= 0) {
        setErrorMessage(
          "Selected file is empty. Please choose a valid image.",
        );
        setStatus("error");
        setLastFailedFile(null);
        return;
      }

      xhrRef.current?.abort();
      revokeLocalPreview();

      const initialPreview = URL.createObjectURL(rawFile);
      localObjectUrlRef.current = initialPreview;
      setLocalPreviewUrl(initialPreview);
      setSelectedFileName(rawFile.name);
      setOriginalFileSize(rawFile.size);
      setSelectedFileSize(rawFile.size);
      setErrorMessage(null);
      setStatus("compressing");
      setProgress(0);
      setUploadingFlag(true);

      let uploadTarget = rawFile;
      try {
        const compressed = await compressProductImage(rawFile);
        uploadTarget = compressed.file;
        revokeLocalPreview();
        const optimizedPreview = URL.createObjectURL(uploadTarget);
        localObjectUrlRef.current = optimizedPreview;
        setLocalPreviewUrl(optimizedPreview);
        setSelectedFileName(uploadTarget.name);
        setOriginalFileSize(compressed.originalSize);
        setSelectedFileSize(compressed.compressedSize);
      } catch (err) {
        setUploadingFlag(false);
        setStatus("error");
        setLastFailedFile(null);
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Unable to optimize the selected image.",
        );
        return;
      }

      setLastFailedFile(uploadTarget);
      setStatus("uploading");

      const formData = new FormData();
      formData.append("file", uploadTarget);
      formData.append("folder", folder);
      if (value && sessionTempUrlsRef.current.has(value)) {
        formData.append("previousTempUrl", value);
      }

      const xhr = new XMLHttpRequest();
      xhrRef.current = xhr;
      xhr.open("POST", "/api/admin/upload", true);

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          const pct = Math.min(
            99,
            Math.max(0, Math.round((event.loaded / event.total) * 100)),
          );
          setProgress(pct);
        }
      };

      xhr.onload = () => {
        xhrRef.current = null;
        setUploadingFlag(false);

        let parsed: { url?: string; error?: string } = {};
        try {
          parsed = JSON.parse(xhr.responseText || "{}") as {
            url?: string;
            error?: string;
          };
        } catch {
          parsed = {};
        }

        if (xhr.status >= 200 && xhr.status < 300 && parsed.url) {
          if (value) {
            sessionTempUrlsRef.current.delete(value);
          }
          sessionTempUrlsRef.current.add(parsed.url);
          setProgress(100);
          setStatus("success");
          setErrorMessage(null);
          setLastFailedFile(null);
          onChange(parsed.url);
        } else {
          setStatus("error");
          setErrorMessage(
            parsed.error ?? "Upload failed. Please check the file and retry.",
          );
        }
      };

      xhr.onerror = () => {
        xhrRef.current = null;
        setUploadingFlag(false);
        setStatus("error");
        setErrorMessage("Network error while uploading image. Please retry.");
      };

      xhr.onabort = () => {
        xhrRef.current = null;
        setUploadingFlag(false);
      };

      xhr.send(formData);
    },
    [folder, onChange, revokeLocalPreview, setUploadingFlag, value],
  );

  function handleInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) {
      uploadFile(file);
    }
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      setIsDragging(true);
    }
  }

  function handleDragLeave(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      uploadFile(file);
    }
  }

  function openFileBrowser() {
    if (!disabled && status !== "uploading" && status !== "compressing") {
      fileInputRef.current?.click();
    }
  }

  async function handleRemove() {
    xhrRef.current?.abort();
    setUploadingFlag(false);
    revokeLocalPreview();
    setSelectedFileName(null);
    setOriginalFileSize(null);
    setSelectedFileSize(null);
    setLastFailedFile(null);
    setErrorMessage(null);
    setProgress(0);
    setStatus("idle");

    if (value) {
      await deleteTempUrlOnServer(value);
      onChange("");
    }
  }

  const activePreviewUrl = localPreviewUrl || value;

  return (
    <div className="image-upload-root">
      <input
        ref={fileInputRef}
        id="product-image-upload"
        type="file"
        accept=".jpg,.jpeg,.png,.svg,image/jpeg,image/png,image/svg+xml"
        onChange={handleInputChange}
        disabled={disabled}
        style={{ display: "none" }}
      />

      {activePreviewUrl ? (
        <div
          className={`image-upload-preview-card ${isDragging ? "image-upload-dropzone-active" : ""}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="image-upload-preview-box">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activePreviewUrl}
              alt={selectedFileName ?? "Product preview"}
              className="image-upload-preview-img"
            />
          </div>

          <div className="image-upload-preview-meta">
            <div className="image-upload-file-heading">
              <span className="image-upload-file-name">
                {selectedFileName ?? "Current product image"}
              </span>
              {selectedFileSize !== null && (
                <span className="image-upload-file-size">
                  {originalFileSize !== null &&
                  originalFileSize > selectedFileSize
                    ? `${formatSizeKb(originalFileSize)} -> ${formatSizeKb(selectedFileSize)}`
                    : formatSizeKb(selectedFileSize)}
                </span>
              )}
            </div>

            <p className="image-upload-helper">
              Supported formats: JPG, PNG, SVG • Auto-compressed up to 1 MB
            </p>

            {status === "compressing" && (
              <div className="upload-status-box upload-status-uploading">
                <div className="upload-status-row">
                  <span className="upload-status-label">
                    <span className="upload-spinner" aria-hidden="true" />
                    <span>Compressing &amp; optimizing image...</span>
                  </span>
                </div>
              </div>
            )}

            {status === "uploading" && (
              <div className="upload-status-box upload-status-uploading">
                <div className="upload-status-row">
                  <span className="upload-status-label">
                    <span className="upload-spinner" aria-hidden="true" />
                    <span>Uploading image...</span>
                  </span>
                  <span className="upload-percent">{progress}%</span>
                </div>
                <div
                  className="upload-progress-track"
                  role="progressbar"
                  aria-valuenow={progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="upload-progress-fill"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {status === "success" && (
              <div className="upload-status-box upload-status-success">
                <CheckCircleIcon />
                <span>Image uploaded successfully</span>
              </div>
            )}

            {status === "error" && errorMessage && (
              <div className="upload-status-box upload-status-error">
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="image-upload-actions">
              <button
                type="button"
                className="btn-outline"
                onClick={openFileBrowser}
                disabled={
                  disabled || status === "uploading" || status === "compressing"
                }
                style={{ padding: "8px 14px", fontSize: 13 }}
              >
                Change Image
              </button>

              {status === "error" && lastFailedFile && (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => uploadFile(lastFailedFile)}
                  disabled={disabled}
                  style={{ padding: "8px 14px", fontSize: 13 }}
                >
                  Retry Upload
                </button>
              )}

              <button
                type="button"
                className="btn-danger-ghost"
                onClick={() => void handleRemove()}
                disabled={disabled}
                style={{ padding: "8px 14px", fontSize: 13 }}
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          className={`image-upload-dropzone ${isDragging ? "image-upload-dropzone-active" : ""}`}
          onClick={openFileBrowser}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openFileBrowser();
            }
          }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="image-upload-icon-wrap">
            <UploadCloudIcon />
          </div>
          <div className="image-upload-text-group">
            <p className="image-upload-title">
              Drag &amp; Drop your image here{" "}
              <span className="image-upload-browse">
                <span>or </span>
                <span className="image-upload-browse-link">Browse Files</span>
              </span>
            </p>
            <p className="image-upload-specs">
              Supported formats: JPG, PNG, SVG &bull; Maximum file size: 1 MB
            </p>
          </div>
        </div>
      )}

      {!activePreviewUrl && status === "error" && errorMessage && (
        <div className="upload-status-box upload-status-error" style={{ marginTop: 10 }}>
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
