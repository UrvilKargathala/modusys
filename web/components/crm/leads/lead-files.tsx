"use client";

import { AttachedFiles, type FileRules } from "@/components/shared/attached-files";
import { leadsStore, type Lead } from "@/lib/store/leads-store";
import { LEAD_FILE_ACCEPT, LEAD_FILE_MAX_BYTES, leadFileMime } from "@shared/file-types";

const RULES: FileRules = {
  accept: LEAD_FILE_ACCEPT,
  maxBytes: LEAD_FILE_MAX_BYTES,
  allowed: (name) => leadFileMime(name) !== null,
  kinds: "AutoCAD, PDF, photo, Word or Excel",
};

export function LeadFiles({ lead, nameOf }: { lead: Lead; nameOf: (userId: string | null) => string }) {
  return (
    <AttachedFiles
      files={lead.files ?? []}
      rules={RULES}
      owner={lead.name || "Lead"}
      inputLabel="Add files to this lead"
      emptyText="No files yet. Add AutoCAD, PDF, photo, Word or Excel files, up to 100 MB each."
      sourceOf={(f) => (f.source === "email" ? "From email" : nameOf(f.uploadedById))}
      removeNote={`will be removed from this lead.${lead.customerId ? " The copy in the customer's gallery stays." : " This cannot be undone."}`}
      onUpload={async (files, onProgress) => {
        const failed: string[] = [];
        for (const [i, file] of files.entries()) {
          await leadsStore.addFile(lead.id, file, (percent) => onProgress(i, percent)).catch(() => failed.push(file.name));
        }
        return failed;
      }}
      onRemove={(fileId) => leadsStore.removeFile(lead.id, fileId)}
      className="border-b border-grey-100 p-5"
    />
  );
}
