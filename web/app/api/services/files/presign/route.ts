import { handlePresign } from "@backend/server/presign";
import { requireUser } from "@backend/server/require-user";
import { TASK_FILE_MAX_BYTES, TASK_FILE_MIMES, taskFileMime } from "@shared/file-types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  return handlePresign(req, {
    prefix: "services",
    owner: auth.user.id,
    accept: TASK_FILE_MIMES,
    maxBytes: TASK_FILE_MAX_BYTES,
    allowName: (name) => taskFileMime(name) !== null,
  });
}
