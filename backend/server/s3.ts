import "server-only";
import {
  CopyObjectCommand,
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomBytes } from "crypto";
import { prisma } from "./prisma";

function makeClient(endpoint: string | undefined) {
  return new S3Client({
    endpoint,
    region: process.env.S3_REGION ?? "garage",
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    },
  });
}

let _s3: S3Client | undefined;
let _signer: S3Client | undefined;
const s3 = () => (_s3 ??= makeClient(process.env.S3_ENDPOINT));
const signer = () =>
  (_signer ??= makeClient(process.env.S3_PUBLIC_ENDPOINT ?? process.env.S3_ENDPOINT));
const bucket = () => process.env.S3_BUCKET!;

export function newKey(prefix: string, owner: string, origName: string) {
  const safe = origName.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80) || "file";
  return `${prefix}/${owner}/${Date.now()}-${randomBytes(4).toString("hex")}-${safe}`;
}

export const presignPut = (Key: string, ContentType: string, size: number) =>
  getSignedUrl(
    signer(),
    new PutObjectCommand({ Bucket: bucket(), Key, ContentType, ContentLength: size }),
    {
      expiresIn: Number(process.env.S3_PUT_EXPIRY ?? 120),
      signableHeaders: new Set(["content-type"]),
    },
  );

export const presignGet = (Key: string, ContentType?: string) =>
  getSignedUrl(signer(), new GetObjectCommand({ Bucket: bucket(), Key, ResponseContentType: ContentType }), {
    expiresIn: Number(process.env.S3_GET_EXPIRY ?? 120),
  });

export const getObject = (Key: string, Range?: string) =>
  s3().send(new GetObjectCommand({ Bucket: bucket(), Key, Range }));

export const headObject = (Key: string) =>
  s3().send(new HeadObjectCommand({ Bucket: bucket(), Key }));

export const putServerFile = (Key: string, Body: Buffer, ContentType: string) =>
  s3().send(new PutObjectCommand({ Bucket: bucket(), Key, Body, ContentType }));

export const copyKey = (from: string, Key: string) =>
  s3().send(
    new CopyObjectCommand({ Bucket: bucket(), Key, CopySource: `${bucket()}/${from.split("/").map(encodeURIComponent).join("/")}` }),
  );

export const deleteKey = (Key: string) =>
  s3().send(new DeleteObjectCommand({ Bucket: bucket(), Key }));

export async function deleteUploadIfUnused(Key: string) {
  const [media, lead, task, service, message, team] = await Promise.all([
    prisma.mediaAttachment.count({ where: { pathname: Key } }),
    prisma.leadFile.count({ where: { key: Key } }),
    prisma.taskFile.count({ where: { key: Key } }),
    prisma.serviceFile.count({ where: { key: Key } }),
    prisma.message.count({ where: { OR: [{ imageKeys: { has: Key } }, { audioKey: Key }, { pdfKey: Key }] } }),
    prisma.teamMessage.count({ where: { OR: [{ imageKeys: { has: Key } }, { audioKey: Key }, { pdfKey: Key }] } }),
  ]);
  if (media + lead + task + service + message + team > 0) return false;
  try {
    await deleteKey(Key);
    return true;
  } catch (e) {
    console.warn("[storage] deleteUploadIfUnused failed", (e as { name?: string })?.name);
    return false;
  }
}
