import { NextResponse } from "next/server";
import { StopInstancesCommand } from "@aws-sdk/client-ec2";
import { ec2Client, getLatestInstance } from "@/lib/aws-config";

const INSTANCE_TAG_NAME = "peakcut-worker";

export async function POST() {
  try {
    const instance = await getLatestInstance(INSTANCE_TAG_NAME);

    if (
      !instance ||
      !instance.InstanceId ||
      !["running", "pending"].includes(instance.State?.Name || "")
    ) {
      return NextResponse.json({
        success: true,
        message: "Tidak ada instance yang sedang berjalan",
      });
    }

    const stopCommand = new StopInstancesCommand({
      InstanceIds: [instance.InstanceId],
    });
    const result = await ec2Client.send(stopCommand);

    return NextResponse.json({
      success: true,
      message: "Instance berhasil dimatikan",
      instanceId: instance.InstanceId,
      state: result.StoppingInstances?.[0]?.CurrentState?.Name,
    });
  } catch (error) {
    console.error("EC2 stop error:", error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}