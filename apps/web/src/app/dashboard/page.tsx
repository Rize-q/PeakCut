"use client";

import { useEffect, useState } from "react";
import {
  HardDrive,
  Server,
  ListChecks,
  Power,
  Cpu,
  MemoryStick,
} from "lucide-react";
import Navbar from "@/components/Navbar";

interface StorageData {
  totalUsed: number;
  quota: number;
  percentUsed: number;
  breakdown: { raw: number; clips: number; other: number };
  fileCount: number;
}

interface JobData {
  id: string;
  status: string;
  videoKey: string;
  sensitivity: string;
  progress: number;
  createdAt: string;
  failedReason?: string;
  returnValue?: { clipsCreated?: number };
}

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  queueing: { label: "Queueing", color: "bg-gray-500" },
  processing: { label: "Processing", color: "bg-cyan-500" },
  completed: { label: "Completed", color: "bg-green-500" },
  failed: { label: "Failed", color: "bg-red-500" },
};

export default function DashboardPage() {
  const [storage, setStorage] = useState<StorageData | null>(null);
  const [jobs, setJobs] = useState<JobData[]>([]);
  const [isLoadingStorage, setIsLoadingStorage] = useState(true);
  const [ec2State, setEc2State] = useState<string>("none");
  const [ec2Loading, setEc2Loading] = useState(false);
  const [health, setHealth] = useState<{
    cpu: number;
    ram: number;
    activeJobs: number;
    isRunning: boolean;
  } | null>(null);

  async function fetchStorage() {
    const res = await fetch("/api/storage/usage");
    const data = await res.json();
    if (data.success) setStorage(data);
    setIsLoadingStorage(false);
  }

  async function fetchJobs() {
    const res = await fetch("/api/jobs/list");
    const data = await res.json();
    if (data.success) setJobs(data.jobs);
  }

  async function fetchEc2Status() {
    const res = await fetch("/api/ec2/status");
    const data = await res.json();
    if (data.success) setEc2State(data.state);
  }

  async function fetchHealth() {
    const res = await fetch("/api/ec2/health");
    const data = await res.json();
    if (data.success) setHealth(data);
  }

  async function handleEc2Toggle() {
    setEc2Loading(true);
    const endpoint = ec2State === "running" ? "/api/ec2/stop" : "/api/ec2/start";
    try {
      await fetch(endpoint, { method: "POST" });
      await fetchEc2Status();
    } finally {
      setEc2Loading(false);
    }
  }

  useEffect(() => {
    fetchStorage();
    fetchJobs();
    fetchEc2Status();
    fetchHealth();

    const interval = setInterval(() => {
      fetchJobs();
      fetchEc2Status();
      fetchHealth();
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  function formatBytes(bytes: number) {
    const mb = bytes / 1024 / 1024;
    if (mb < 1024) return `${mb.toFixed(2)} MB`;
    return `${(mb / 1024).toFixed(2)} GB`;
  }

  function getFileName(key: string) {
    if (!key) return "-";
    const parts = key.split("-");
    return parts.slice(1).join("-");
  }

  function usageColor(percent: number) {
    if (percent > 70) return "bg-red-500";
    if (percent > 40) return "bg-yellow-500";
    return "bg-cyan-400";
  }

  return (
    <div className="min-h-screen">
      <div className="bg-glow" />
      <Navbar />

      <div className="max-w-4xl mx-auto px-6 py-16">
        <h1 className="text-2xl font-bold mb-1">
          <span className="text-cyan-400">Dashboard</span>
        </h1>
        <p className="text-sm text-gray-500 mb-8">
          Pantau storage, job pemrosesan, dan status server secara real-time.
        </p>

        {/* Storage Monitor */}
        <div className="glow-border surface rounded-lg p-6 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <HardDrive className="w-5 h-5 text-cyan-400" strokeWidth={1.5} />
            <h2 className="text-sm font-semibold text-gray-200">Storage Monitor</h2>
          </div>

          {isLoadingStorage ? (
            <p className="text-gray-500 text-sm">Memuat data storage...</p>
          ) : storage ? (
            <>
              <div className="w-full bg-gray-800 rounded-full h-4 mb-2 overflow-hidden">
                <div
                  className={`h-4 rounded-full transition-all duration-500 ${usageColor(
                    storage.percentUsed
                  )}`}
                  style={{ width: `${Math.max(storage.percentUsed, 3)}%` }}
                />
              </div>
              <p className="text-xs text-gray-500 mb-4">
                {formatBytes(storage.totalUsed)} dari {formatBytes(storage.quota)}{" "}
                terpakai ({storage.fileCount} file)
              </p>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="bg-black/40 border border-gray-800 rounded p-3">
                  <p className="text-gray-500 mb-1">Raw VOD</p>
                  <p className="font-semibold text-gray-200">
                    {formatBytes(storage.breakdown.raw)}
                  </p>
                </div>
                <div className="bg-black/40 border border-gray-800 rounded p-3">
                  <p className="text-gray-500 mb-1">Clips</p>
                  <p className="font-semibold text-gray-200">
                    {formatBytes(storage.breakdown.clips)}
                  </p>
                </div>
                <div className="bg-black/40 border border-gray-800 rounded p-3">
                  <p className="text-gray-500 mb-1">Lainnya</p>
                  <p className="font-semibold text-gray-200">
                    {formatBytes(storage.breakdown.other)}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <p className="text-red-400 text-sm">Gagal memuat data storage.</p>
          )}
        </div>

        {/* EC2 Instance Controller + Server Health */}
        <div className="glow-border surface rounded-lg p-6 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <Server className="w-5 h-5 text-cyan-400" strokeWidth={1.5} />
            <h2 className="text-sm font-semibold text-gray-200">
              EC2 Instance Controller
            </h2>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 mb-1.5">Status Worker Instance</p>
              <span
                className={`inline-block text-xs text-black font-medium px-3 py-1 rounded-full ${
                  ec2State === "running"
                    ? "bg-green-400"
                    : ec2State === "pending"
                    ? "bg-yellow-400"
                    : ec2State === "stopping"
                    ? "bg-orange-400"
                    : "bg-gray-600 text-gray-300"
                }`}
              >
                {ec2State === "none" ? "Belum ada instance" : ec2State}
              </span>
            </div>

            <button
              onClick={handleEc2Toggle}
              disabled={
                ec2Loading || ec2State === "pending" || ec2State === "stopping"
              }
              className={`flex items-center gap-2 px-4 py-2 rounded text-sm font-medium transition-colors disabled:bg-gray-800 disabled:text-gray-500 ${
                ec2State === "running"
                  ? "bg-red-500 text-black hover:bg-red-400"
                  : "bg-cyan-500 text-black hover:bg-cyan-400"
              }`}
            >
              <Power className="w-4 h-4" />
              {ec2Loading
                ? "Memproses..."
                : ec2State === "running"
                ? "Matikan Instance"
                : "Nyalakan Instance"}
            </button>
          </div>

          {health && health.isRunning && (
            <div className="mt-5 pt-5 border-t border-gray-800">
              <p className="text-xs text-gray-500 mb-3">
                Server Health
                {health.activeJobs > 0 && ` • ${health.activeJobs} job aktif`}
              </p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center gap-1.5 text-xs mb-1.5 text-gray-400">
                    <Cpu className="w-3.5 h-3.5" />
                    <span>CPU</span>
                    <span className="ml-auto text-gray-300">{health.cpu}%</span>
                  </div>
                  <div className="w-full bg-gray-800 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full transition-all duration-500 ${usageColor(
                        health.cpu
                      )}`}
                      style={{ width: `${health.cpu}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-xs mb-1.5 text-gray-400">
                    <MemoryStick className="w-3.5 h-3.5" />
                    <span>RAM</span>
                    <span className="ml-auto text-gray-300">{health.ram}%</span>
                  </div>
                  <div className="w-full bg-gray-800 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full transition-all duration-500 ${usageColor(
                        health.ram
                      )}`}
                      style={{ width: `${health.ram}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Job Status Tracker */}
        <div className="glow-border surface rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ListChecks className="w-5 h-5 text-cyan-400" strokeWidth={1.5} />
              <h2 className="text-sm font-semibold text-gray-200">
                Job Status Tracker
              </h2>
            </div>
            <span className="text-xs text-gray-600">Auto-refresh 3 detik</span>
          </div>

          {jobs.length === 0 ? (
            <p className="text-gray-500 text-sm">Belum ada job yang diproses.</p>
          ) : (
            <div className="space-y-2.5">
              {jobs.map((job) => {
                const config = STATUS_CONFIG[job.status] || STATUS_CONFIG.queueing;
                return (
                  <div
                    key={job.id}
                    className="bg-black/40 border border-gray-800 rounded p-3 flex items-center justify-between"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-gray-200 truncate">
                        Job #{job.id} — {getFileName(job.videoKey)}
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Sensitivitas: {job.sensitivity || "-"}
                        {job.status === "completed" &&
                          job.returnValue?.clipsCreated !== undefined &&
                          ` • ${job.returnValue.clipsCreated} klip dibuat`}
                        {job.status === "failed" &&
                          job.failedReason &&
                          ` • Error: ${job.failedReason}`}
                      </p>

                      {job.status === "processing" && (
                        <div className="w-full bg-gray-800 rounded-full h-1.5 mt-2">
                          <div
                            className="bg-cyan-400 h-1.5 rounded-full transition-all duration-300"
                            style={{ width: `${job.progress}%` }}
                          />
                        </div>
                      )}
                    </div>

                    <span
                      className={`ml-4 text-xs text-black font-medium px-2 py-1 rounded-full ${config.color} whitespace-nowrap`}
                    >
                      {config.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}