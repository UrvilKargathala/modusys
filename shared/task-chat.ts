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

export function taskChatMessages(title: string, files: ChatFile[], assigneeIds: string[]): TaskChatMessage[] {
  if (files.length === 0) return [];
  const mentionedUserIds = [...assigneeIds];
  const images = files.filter((f) => f.type === "image");
  const others = files.filter((f) => f.type !== "image");
  const first: TaskChatMessage =
    images.length > 0
      ? {
          kind: "image",
          text: title,
          imageKeys: images.map((f) => f.key),
          imageNames: images.map((f) => f.name),
          imageName: images[0].name,
          mentionedUserIds,
        }
      : { kind: "chat", text: title, mentionedUserIds };
  return [
    first,
    ...others.map((f) => ({ kind: "pdf" as const, pdfKey: f.key, pdfName: f.name, pdfSize: f.sizeBytes, mentionedUserIds: [] })),
  ];
}
