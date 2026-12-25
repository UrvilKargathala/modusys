export type ChatFile = { type: string; name: string; key: string; sizeBytes: number };

export type TaskChatMessage = {
  kind: "image" | "chat" | "pdf";
  text?: string;
  imageKeys?: string[];
  imageNames?: string[];
  imageName?: string;
  pdfKey?: string;
  pdfName?: string;
  pdfSize?: number;
  mentionedUserIds: string[];
};

const isPdf = (f: ChatFile) => /\.pdf$/i.test(f.name.trim());

export function taskChatMessages(title: string, files: ChatFile[], assigneeId: string | null): TaskChatMessage[] {
  if (files.length === 0) return [];
  const mentionedUserIds = assigneeId ? [assigneeId] : [];
  const images = files.filter((f) => f.type === "image");
  const pdfs = files.filter((f) => f.type !== "image" && isPdf(f));
  const others = files.filter((f) => f.type !== "image" && !isPdf(f));
  const text = others.length > 0 ? `${title}\nIn Media: ${others.map((f) => f.name).join(", ")}` : title;
  const first: TaskChatMessage =
    images.length > 0
      ? {
          kind: "image",
          text,
          imageKeys: images.map((f) => f.key),
          imageNames: images.map((f) => f.name),
          imageName: images[0].name,
          mentionedUserIds,
        }
      : { kind: "chat", text, mentionedUserIds };
  return [
    first,
    ...pdfs.map((f) => ({ kind: "pdf" as const, pdfKey: f.key, pdfName: f.name, pdfSize: f.sizeBytes, mentionedUserIds: [] })),
  ];
}
