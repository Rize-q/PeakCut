import { NextResponse } from "next/server";
import { RunInstancesCommand } from "@aws-sdk/client-ec2";
import { ec2Client, getLatestInstance } from "@/lib/aws-config";

const INSTANCE_TAG_NAME = "peakcut-worker";

export async function POST() {
  try {
    const existingInstance = await getLatestInstance(INSTANCE_TAG_NAME);

    if (
      existingInstance &&
      ["running", "pending"].includes(existingInstance.State?.Name || "")
    ) {
      return NextResponse.json({
        success: true,
        message: "Instance sudah berjalan",
        instanceId: existingInstance.InstanceId,
        state: existingInstance.State?.Name,
      });
    }

    const runCommand = new RunInstancesCommand({
      ImageId: "ami-1e749f67",
      InstanceType: "t2.micro",
      MinCount: 1,
      MaxCount: 1,
      TagSpecifications: [
        {
          ResourceType: "instance",
          Tags: [{ Key: "Name", Value: INSTANCE_TAG_NAME }],
        },
      ],
    });

    const result = await ec2Client.send(runCommand);
    const instance = result.Instances?.[0];

    return NextResponse.json({
      success: true,
      message: "Instance berhasil dinyalakan",
      instanceId: instance?.InstanceId,
      state: instance?.State?.Name,
    });
  } catch (error) {
    console.error("EC2 start error:", error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}