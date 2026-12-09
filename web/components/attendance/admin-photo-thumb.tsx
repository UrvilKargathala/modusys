"use client";

import { useState } from "react";

export function AdminPhotoThumb({
  recordId,
  side,
  title,
}: {
  recordId: string;
  side: "checkIn" | "checkOut";
  title?: string;
}) {
  const [big, setBig] = useState(false);
  const src = `/api/files/att_${recordId}?side=${side}`;
  return (
    <>
      <button
        type="button"
        onClick={() => setBig(true)}
        title={title}
        aria-label={`Open ${title ?? side} photo`}
        className="block"
      >
        <img src={src} alt={title ?? side} className="h-10 w-10 rounded object-cover" />
      </button>
      {big && (
        <div
          onClick={() => setBig(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <img src={src} alt="" className="max-h-full max-w-full rounded shadow-xl" />
        </div>
      )}
    </>
  );
}
