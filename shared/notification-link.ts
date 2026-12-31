export const TEAM_CHAT_PAGE = "/crm?tab=team-chat&chat=all";

export function notificationPage(type: string, relatedTaskId: string | null | undefined): string | null {
  switch (type) {
    case "leave-requested":
      return "/admin/leaves";
    case "leave-approved":
    case "leave-rejected":
      return "/leaves";
    case "attendance-correction":
      return relatedTaskId || "/attendance/calendar";
    case "vendor-enquiry":
      return relatedTaskId || "/crm?tab=vendors";
    case "service-assigned":
      return relatedTaskId || "/crm?tab=services";
    case "app-error":
      return relatedTaskId || "/admin/logs?tab=errors";
    default:
      return null;
  }
}

export function alertLink(type: string, relatedTaskId: string | null | undefined): string {
  const page = notificationPage(type, relatedTaskId);
  if (page) return page;
  return relatedTaskId ? `/crm?tab=tasks&task=${encodeURIComponent(relatedTaskId)}` : "/crm";
}

export function taskInLink(link: string): string | null {
  const query = link.split("#")[0].split("?")[1];
  return new URLSearchParams(query ?? "").get("task") || null;
}

export function linkWithoutTask(link: string): string {
  const [page, query] = link.split("#")[0].split("?");
  const params = new URLSearchParams(query ?? "");
  params.delete("task");
  return params.size > 0 ? `${page}?${params}` : page;
}
