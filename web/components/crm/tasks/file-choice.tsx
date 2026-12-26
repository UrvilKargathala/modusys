"use client";

import { SelectField } from "@/components/shared/select-field";
import { asksProduct, cleanFileChoice, driveChoiceProblem, RECEIVED_DOC_TYPES, TASK_PRODUCTS, type FileChoice } from "@shared/task-docs";

const FIELD = "w-full rounded-md border border-grey-100 bg-card px-2 py-1.5 text-xs font-body text-grey-900 outline-none focus:border-primary";

export function FileChoiceFields({
  fileName,
  choice,
  onChange,
  showProblem,
  disabled,
}: {
  fileName: string;
  choice: FileChoice;
  onChange: (next: FileChoice) => void;
  showProblem: boolean;
  disabled: boolean;
}) {
  const problem = showProblem ? driveChoiceProblem(choice) : null;
  return (
    <div className="flex flex-col gap-1">
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        <SelectField
          aria-label={`File type for ${fileName}`}
          value={choice.docType ?? ""}
          disabled={disabled}
          onChange={(e) => onChange({ ...cleanFileChoice({ docType: e.target.value }), product: choice.product })}
          className={FIELD}
        >
          <option value="" disabled>File type</option>
          {RECEIVED_DOC_TYPES.map((d) => (
            <option key={d.key} value={d.key}>{d.label}</option>
          ))}
        </SelectField>
        {asksProduct(choice.docType) && (
          <SelectField
            aria-label={`Product for ${fileName}`}
            value={choice.product ?? ""}
            disabled={disabled}
            onChange={(e) => onChange(cleanFileChoice({ docType: choice.docType, product: e.target.value }))}
            className={FIELD}
          >
            <option value="" disabled>Product</option>
            {TASK_PRODUCTS.map((p) => (
              <option key={p.key} value={p.key}>{p.label}</option>
            ))}
          </SelectField>
        )}
      </div>
      {problem && <span className="text-xs font-body text-error">{problem}</span>}
    </div>
  );
}
