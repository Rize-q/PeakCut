import { NextRequest, NextResponse } from "next/server";
import { videoProcessingQueue } from "@/lib/queue-config";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { videoKey, sensitivity } = body;

    if (!videoKey) {
      return NextResponse.json(
        { success: false, error: "videoKey wajib diisi" },
        { status: 400 }
      );
    }

    // sensitivity: "low" | "medium" | "high" - default "medium" kalau tidak diisi
    const job = await videoProcessingQueue.add("process-video", {
      videoKey,
      sensitivity: sensitivity || "medium",
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({
      success: true,
      jobId: job.id,
      message: "Job berhasil masuk antrian",
    });
  } catch (error) {
    console.error("Create job error:", error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}