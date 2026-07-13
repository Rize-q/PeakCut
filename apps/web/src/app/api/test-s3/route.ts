import { NextResponse } from "next/server";
import { ListBucketsCommand } from "@aws-sdk/client-s3";
import { s3Client } from "@/lib/aws-config";

export async function GET() {
  try {
    const command = new ListBucketsCommand({});
    const response = await s3Client.send(command);

    return NextResponse.json({
      success: true,
      buckets: response.Buckets?.map((b) => b.Name) || [],
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: (error as Error).message },
      { status: 500 }
    );
  }
}