"use client";

import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/shared/select-field";
import { cn } from "@/lib/utils";
import { asksProduct, cleanFileChoice, driveChoiceProblem, RECEIVED_DOC_TYPES, TASK_PRODUCTS, type FileChoice } from "@shared/task-docs";

const FIELD = "w-full rounded-lg border border-grey-100 bg-card px-3 py-2 text-sm font-body text-grey-900 outline-none focus:border-primary";

export const NO_CHOICE: FileChoice = { docType: null, product: null };

export function FileTypeField({
  id,
  choice,
  onChange,
  needed,
  showProblem,
  disabled,
}: {
  id: string;
  choice: FileChoice;
  onChange: (next: FileChoice) => void;
  needed: boolean;
  showProblem: boolean;
  disabled: boolean;
}) {
  const withProduct = asksProduct(choice.docType);
  const problem = needed && showProblem ? driveChoiceProblem(choice) : null;
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{needed ? "File type" : "File type (optional)"}</Label>
      <div className={cn("grid gap-2", withProduct && "sm:grid-cols-2")}>
        <SelectField
          id={id}
          value={choice.docType ?? ""}
          disabled={disabled}
          onChange={(e) => onChange({ ...cleanFileChoice({ docType: e.target.value }), product: choice.product })}
          className={FIELD}
        >
          <option value="">Pick a file type</option>
          {RECEIVED_DOC_TYPES.map((d) => (
            <option key={d.key} value={d.key}>{d.label}</option>
          ))}
        </SelectField>
        {withProduct && (
          <SelectField
            aria-label="Product"
            value={choice.product ?? ""}
            disabled={disabled}
            onChange={(e) => onChange(cleanFileChoice({ docType: choice.docType, product: e.target.value }))}
            className={FIELD}
          >
            <option value="" disabled>Pick a product</option>
            {TASK_PRODUCTS.map((p) => (
              <option key={p.key} value={p.key}>{p.label}</option>
            ))}
          </SelectField>
        )}
      </div>
      {problem ? (
        <span className="text-xs font-body text-error">{problem}</span>
      ) : (
        <span className="text-xs font-body text-grey-500">Used for every file you save to Google Drive.</span>
      )}
    </div>
  );
}
