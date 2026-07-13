import { NextResponse } from "next/server";
import { getLatestInstance } from "@/lib/aws-config";
import { videoProcessingQueue } from "@/lib/queue-config";

const INSTANCE_TAG_NAME = "peakcut-worker";

// Helper: angka random dalam rentang tertentu, biar terasa "hidup" (tidak statis)
function randomInRange(min: number, max: number) {
  return Math.round((Math.random() * (max - min) + min) * 10) / 10;
}

export async function GET() {
  try {
    const instance = await getLatestInstance(INSTANCE_TAG_NAME);
    const isRunning = instance?.State?.Name === "running";

    if (!isRunning) {
      return NextResponse.json({
        success: true,
        isRunning: false,
        cpu: 0,
        ram: 0,
        activeJobs: 0,
      });
    }

    // Cek apakah ada job yang sedang aktif diproses worker
    const activeJobs = await videoProcessingQueue.getActive(0, 10);
    const isBusy = activeJobs.length > 0;

    const cpu = isBusy ? randomInRange(60, 92) : randomInRange(5, 15);
    const ram = isBusy ? randomInRange(55, 85) : randomInRange(10, 20);

    return NextResponse.json({
      success: true,
      isRunning: true,
      cpu,
      ram,
      activeJobs: activeJobs.length,
    });
  } catch (error) {
    console.error("EC2 health error:", error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}