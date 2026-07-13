import { S3Client } from "@aws-sdk/client-s3";
import { EC2Client } from "@aws-sdk/client-ec2";
import { DescribeInstancesCommand } from "@aws-sdk/client-ec2";

const endpoint = process.env.LOCALSTACK_ENDPOINT || "http://localhost:4566";
const region = process.env.AWS_REGION || "ap-southeast-1";

const credentials = {
  accessKeyId: process.env.AWS_ACCESS_KEY_ID || "test",
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "test",
};

export const s3Client = new S3Client({
  endpoint,
  region,
  credentials,
  forcePathStyle: true, // wajib true untuk LocalStack, supaya URL bucket formatnya benar
});

export const ec2Client = new EC2Client({
  endpoint,
  region,
  credentials,
});


export async function getLatestInstance(tagName: string) {
  const command = new DescribeInstancesCommand({
    Filters: [{ Name: "tag:Name", Values: [tagName] }],
  });

  const result = await ec2Client.send(command);
  const allInstances = (result.Reservations || [])
    .flatMap((r) => r.Instances || [])
    .filter((i) => i.State?.Name !== "terminated");

  if (allInstances.length === 0) return null;

  // Urutkan berdasarkan LaunchTime, ambil yang paling baru
  allInstances.sort(
    (a, b) =>
      new Date(b.LaunchTime || 0).getTime() -
      new Date(a.LaunchTime || 0).getTime()
  );

  return allInstances[0];
}