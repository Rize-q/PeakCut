"use client";

import { useEffect, useState, useCallback } from "react";
import {
  UploadCloud,
  FileVideo,
  CheckCircle2,
  XCircle,
  Sparkles,
  Trash2,
} from "lucide-react";
import Navbar from "@/components/Navbar";

const PART_SIZE = 10 * 1024 * 1024;

interface MediaFile {
  key: string;
  size: number;
  lastModified: string;
  previewUrl: string;
}

const SENSITIVITY_OPTIONS = [
  { value: "low", label: "Low — hanya suara sangat keras" },
  { value: "medium", label: "Medium — standar" },
  { value: "high", label: "High — lebih banyak klip" },
];

export default function UploadPage() {
  // --- State untuk form upload ---
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string>("");
  const [statusType, setStatusType] = useState<"idle" | "success" | "error">("idle");
  const [progress, setProgress] = useState<number>(0);
  const [isUploading, setIsUploading] = useState(false);

  // --- State untuk daftar video raw ---
  const [files, setFiles] = useState<MediaFile[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(true);
  const [sensitivityMap, setSensitivityMap] = useState<Record<string, string>>({});
  const [processingStatus, setProcessingStatus] = useState<Record<string, string>>({});
  const [deletingKey, setDeletingKey] = useState<string | null>(null);

  const fetchFiles = useCallback(async () => {
    try {
      const res = await fetch("/api/media/list?type=raw");
      const data = await res.json();
      if (data.success) {
        setFiles(data.files);
        setSensitivityMap((prev) => {
          const updated = { ...prev };
          data.files.forEach((f: MediaFile) => {
            if (!updated[f.key]) updated[f.key] = "medium";
          });
          return updated;
        });
      }
    } finally {
      setIsLoadingFiles(false);
    }
  }, []);

  useEffect(() => {
    fetchFiles();
  }, [fetchFiles]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setStatus("");
      setStatusType("idle");
      setProgress(0);
    }
  }

  async function handleUpload() {
    if (!selectedFile) return;

    setIsUploading(true);
    setProgress(0);
    setStatusType("idle");
    setStatus("Memulai sesi upload...");

    let uploadId = "";
    let key = "";

    try {
      const initRes = await fetch("/api/upload/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: selectedFile.name,
          fileType: selectedFile.type,
        }),
      });
      const initData = await initRes.json();
      if (!initData.success) throw new Error(initData.error);

      uploadId = initData.uploadId;
      key = initData.key;

      const totalParts = Math.ceil(selectedFile.size / PART_SIZE);
      const uploadedParts: { ETag: string; PartNumber: number }[] = [];

      setStatus(`Mengupload ${totalParts} bagian...`);

      for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
        const start = (partNumber - 1) * PART_SIZE;
        const end = Math.min(start + PART_SIZE, selectedFile.size);
        const chunk = selectedFile.slice(start, end);

        const presignRes = await fetch("/api/upload/presign-part", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key, uploadId, partNumber }),
        });
        const presignData = await presignRes.json();
        if (!presignData.success) throw new Error(presignData.error);

        const uploadRes = await fetch(presignData.url, {
          method: "PUT",
          body: chunk,
        });

        if (!uploadRes.ok) throw new Error(`Gagal upload part ${partNumber}`);

        const etag = uploadRes.headers.get("ETag") || "";
        uploadedParts.push({ ETag: etag, PartNumber: partNumber });

        setProgress(Math.round((partNumber / totalParts) * 100));
        setStatus(`Bagian ${partNumber} dari ${totalParts} selesai...`);
      }

      setStatus("Menggabungkan semua bagian...");
      const completeRes = await fetch("/api/upload/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, uploadId, parts: uploadedParts }),
      });
      const completeData = await completeRes.json();
      if (!completeData.success) throw new Error(completeData.error);

      setStatusType("success");
      setStatus(`Upload selesai! Tersimpan di: ${key}`);
      setSelectedFile(null);
      await fetchFiles(); // refresh daftar video raw
    } catch (error) {
      setStatusType("error");
      setStatus(`Gagal: ${(error as Error).message}`);

      if (uploadId && key) {
        await fetch("/api/upload/abort", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key, uploadId }),
        });
      }
    } finally {
      setIsUploading(false);
    }
  }

  function handleSensitivityChange(key: string, value: string) {
    setSensitivityMap((prev) => ({ ...prev, [key]: value }));
  }

  async function handleProcess(key: string) {
    setProcessingStatus((prev) => ({ ...prev, [key]: "Mengirim job..." }));
    try {
      const res = await fetch("/api/jobs/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoKey: key,
          sensitivity: sensitivityMap[key] || "medium",
        }),
      });
      const data = await res.json();
      setProcessingStatus((prev) => ({
        ...prev,
        [key]: data.success
          ? `Job #${data.jobId} masuk antrian`
          : `Gagal: ${data.error}`,
      }));
    } catch (err) {
      setProcessingStatus((prev) => ({
        ...prev,
        [key]: `Error: ${(err as Error).message}`,
      }));
    }
  }

  async function handleDelete(key: string) {
    if (!confirm("Hapus video ini secara permanen?")) return;

    setDeletingKey(key);
    try {
      await fetch("/api/media/delete", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
      });
      await fetchFiles();
    } finally {
      setDeletingKey(null);
    }
  }

  function formatSize(bytes: number) {
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  }

  function getFileName(key: string) {
    const parts = key.split("-");
    return parts.slice(1).join("-");
  }

  return (
    <div className="min-h-screen">
      <div className="bg-glow" />
      <Navbar />

      <div className="max-w-4xl mx-auto px-6 py-16">
        <h1 className="text-2xl font-bold mb-1">
          Upload <span className="text-cyan-400">VOD</span>
        </h1>
        <p className="text-sm text-gray-500 mb-8">
          Unggah rekaman siaran langsung untuk dianalisis.
        </p>

        {/* Form Upload */}
        <div className="glow-border surface rounded-lg p-10 text-center mb-10">
          <label
            htmlFor="file-input"
            className="cursor-pointer flex flex-col items-center gap-3"
          >
            {selectedFile ? (
              <FileVideo className="w-10 h-10 text-cyan-400" strokeWidth={1.5} />
            ) : (
              <UploadCloud className="w-10 h-10 text-gray-500" strokeWidth={1.5} />
            )}
            <span className="text-sm text-gray-400">
              {selectedFile ? "Klik untuk ganti file" : "Klik untuk pilih file video"}
            </span>
          </label>
          <input
            id="file-input"
            type="file"
            accept="video/*"
            onChange={handleFileChange}
            disabled={isUploading}
            className="hidden"
          />

          {selectedFile && (
            <p className="text-xs text-gray-500 mt-4">
              {selectedFile.name} ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
            </p>
          )}

          <button
            onClick={handleUpload}
            disabled={!selectedFile || isUploading}
            className="mt-6 w-full bg-cyan-500 text-black font-medium text-sm py-2.5 rounded hover:bg-cyan-400 disabled:bg-gray-800 disabled:text-gray-500 transition-colors"
          >
            {isUploading ? "Mengupload..." : "Upload"}
          </button>

          {isUploading && (
            <div className="mt-4 w-full bg-gray-800 rounded-full h-2 overflow-hidden">
              <div
                className="bg-gradient-to-r from-cyan-400 to-violet-400 h-2 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}

          {status && (
            <div
              className={`mt-4 flex items-center justify-center gap-2 text-xs ${
                statusType === "success"
                  ? "text-green-400"
                  : statusType === "error"
                  ? "text-red-400"
                  : "text-gray-400"
              }`}
            >
              {statusType === "success" && <CheckCircle2 className="w-4 h-4" />}
              {statusType === "error" && <XCircle className="w-4 h-4" />}
              <span>{status}</span>
            </div>
          )}
        </div>

        {/* Daftar Video Raw */}
        <h2 className="text-sm font-semibold text-gray-300 mb-4">
          Video Terupload ({files.length})
        </h2>

        {isLoadingFiles ? (
          <p className="text-gray-500 text-sm">Memuat daftar video...</p>
        ) : files.length === 0 ? (
          <p className="text-gray-500 text-sm">Belum ada video yang diupload.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {files.map((file) => (
              <div key={file.key} className="glow-border surface rounded-lg overflow-hidden">
                <video src={file.previewUrl} controls className="w-full aspect-video bg-black" />
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{getFileName(file.key)}</p>
                      <p className="text-xs text-gray-500">{formatSize(file.size)}</p>
                    </div>
                    <button
                      onClick={() => handleDelete(file.key)}
                      disabled={deletingKey === file.key}
                      className="shrink-0 p-1.5 text-gray-500 hover:text-red-400 transition-colors disabled:opacity-50"
                      title="Hapus video"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <select
                    value={sensitivityMap[file.key] || "medium"}
                    onChange={(e) => handleSensitivityChange(file.key, e.target.value)}
                    className="w-full text-xs bg-black border border-gray-700 rounded p-2 mb-3 text-gray-300 focus:border-cyan-500 focus:outline-none"
                  >
                    {SENSITIVITY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={() => handleProcess(file.key)}
                    disabled={processingStatus[file.key]?.startsWith("Mengirim")}
                    className="w-full flex items-center justify-center gap-2 bg-violet-500 text-black font-medium text-sm py-2 rounded hover:bg-violet-400 disabled:bg-gray-800 disabled:text-gray-500 transition-colors"
                  >
                    <Sparkles className="w-4 h-4" />
                    Proses Video
                  </button>

                  {processingStatus[file.key] && (
                    <p className="text-xs mt-2 text-gray-400">{processingStatus[file.key]}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}