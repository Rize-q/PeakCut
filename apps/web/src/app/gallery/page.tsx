"use client";

import { useEffect, useState, useCallback } from "react";
import { Clapperboard, Trash2, Download } from "lucide-react";
import Navbar from "@/components/Navbar";

interface MediaFile {
  key: string;
  size: number;
  lastModified: string;
  previewUrl: string;
}

export default function GalleryPage() {
  const [files, setFiles] = useState<MediaFile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingKey, setDeletingKey] = useState<string | null>(null);

  const fetchFiles = useCallback(async () => {
    try {
      const res = await fetch("/api/media/list?type=clips");
      const data = await res.json();
      if (!data.success) {
        setError(data.error);
      } else {
        setFiles(data.files);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFiles();
  //   // Auto-refresh tiap 5 detik, supaya klip baru dari job yang sedang
  //   // diproses otomatis muncul tanpa perlu reload manual
  //   const interval = setInterval(fetchFiles, 5000);
  //   return () => clearInterval(interval);
  }, [fetchFiles]);

  async function handleDelete(key: string) {
    if (!confirm("Hapus klip ini secara permanen?")) return;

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
    // key clips formatnya: "clips/{jobId}-clip-{n}.mp4"
    const parts = key.split("/");
    return parts[parts.length - 1];
  }

  return (
    <div className="min-h-screen">
      <div className="bg-glow" />
      <Navbar />

      <div className="max-w-6xl mx-auto px-6 py-16">
        <h1 className="text-2xl font-bold mb-1">
          Clip <span className="text-cyan-400">Gallery</span>
        </h1>
        <p className="text-sm text-gray-500 mb-8">
          Hasil klip otomatis, siap ditonton atau dibagikan.
        </p>

        {isLoading && <p className="text-gray-500 text-sm">Memuat galeri...</p>}
        {error && <p className="text-red-400 text-sm">Error: {error}</p>}

        {!isLoading && !error && files.length === 0 && (
          <div className="glow-border surface rounded-lg p-10 text-center text-gray-500 text-sm">
            <Clapperboard className="w-8 h-8 mx-auto mb-3 text-gray-600" strokeWidth={1.5} />
            Belum ada klip. Proses video dulu lewat halaman Upload.
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {files.map((file) => (
            <div key={file.key} className="glow-border surface rounded-lg overflow-hidden">
              <video src={file.previewUrl} controls className="w-full aspect-video bg-black" />
              <div className="p-4">
                <p className="text-sm font-medium truncate mb-0.5">
                  {getFileName(file.key)}
                </p>
                <p className="text-xs text-gray-500 mb-3">{formatSize(file.size)}</p>

                <div className="flex gap-2">
                  <a href={file.previewUrl}
                    download
                    className="flex-1 flex items-center justify-center gap-2 bg-cyan-500 text-black font-medium text-sm py-2 rounded hover:bg-cyan-400 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    Unduh
                  </a>
                  <button
                    onClick={() => handleDelete(file.key)}
                    disabled={deletingKey === file.key}
                    className="px-3 border border-gray-700 rounded text-gray-500 hover:text-red-400 hover:border-red-400/50 transition-colors disabled:opacity-50"
                    title="Hapus klip"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}