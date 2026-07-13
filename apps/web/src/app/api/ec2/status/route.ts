import { NextResponse } from "next/server";
import { getLatestInstance } from "@/lib/aws-config";

const INSTANCE_TAG_NAME = "peakcut-worker";

export async function GET() {
  try {
    const instance = await getLatestInstance(INSTANCE_TAG_NAME);

    if (!instance) {
      return NextResponse.json({
        success: true,
        state: "none",
        instanceId: null,
      });
    }

    return NextResponse.json({
      success: true,
      state: instance.State?.Name,
      instanceId: instance.InstanceId,
      launchTime: instance.LaunchTime,
      instanceType: instance.InstanceType,
    });
  } catch (error) {
    console.error("EC2 status error:", error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}