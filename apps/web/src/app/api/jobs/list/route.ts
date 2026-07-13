import { NextResponse } from "next/server";
import { videoProcessingQueue } from "@/lib/queue-config";

export async function GET() {
  try {
    // Ambil job dari tiap kategori status, maksimal 20 terbaru per kategori
    const [waiting, active, completed, failed] = await Promise.all([
      videoProcessingQueue.getWaiting(0, 20),
      videoProcessingQueue.getActive(0, 20),
      videoProcessingQueue.getCompleted(0, 20),
      videoProcessingQueue.getFailed(0, 20),
    ]);

    function mapJob(job: any, status: string) {
      return {
        id: job.id,
        status,
        videoKey: job.data?.videoKey,
        sensitivity: job.data?.sensitivity,
        progress: job.progress || 0,
        createdAt: job.data?.createdAt,
        failedReason: job.failedReason,
        returnValue: job.returnvalue,
      };
    }

    const allJobs = [
      ...waiting.map((j) => mapJob(j, "queueing")),
      ...active.map((j) => mapJob(j, "processing")),
      ...completed.map((j) => mapJob(j, "completed")),
      ...failed.map((j) => mapJob(j, "failed")),
    ];

    // Urutkan dari yang paling baru
    allJobs.sort((a, b) => Number(b.id) - Number(a.id));

    return NextResponse.json({ success: true, jobs: allJobs });
  } catch (error) {
    console.error("List jobs error:", error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}