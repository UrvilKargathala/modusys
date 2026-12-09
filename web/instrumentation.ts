import type { Instrumentation } from "next";

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportError } = await import("@backend/server/report-error");
  const digest = typeof err === "object" && err !== null && "digest" in err ? String(err.digest) : undefined;
  await reportError({
    source: "server",
    error: err,
    code: digest,
    path: request.path,
    method: request.method,
    routeType: context.routeType,
    headers: request.headers,
    notify: context.renderSource !== "server-rendering",
  });
};
