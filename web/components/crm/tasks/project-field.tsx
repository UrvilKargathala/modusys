"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/shared/select-field";
import { NEW_PROJECT, type ProjectPickState } from "@/lib/hooks/use-project-pick";
import { PROJECT_NAME_MAX } from "@shared/task-docs";

export function ProjectField({ id, project, showProblem, disabled }: { id: string; project: ProjectPickState; showProblem: boolean; disabled: boolean }) {
  const { projects, status, naming } = project;
  const first = projects.length === 0;
  const nameId = first ? id : `${id}-name`;

  if (status === "error") {
    return (
      <div role="alert" className="flex items-center justify-between gap-2 rounded-lg border border-grey-100 p-3">
        <span className="text-xs font-body text-error">Could not load this customer&apos;s projects.</span>
        <Button type="button" variant="outline" size="sm" onClick={project.retry}>Try again</Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>Project</Label>
      {status === "loading" && <span role="status" className="text-xs font-body text-grey-500">Loading projects…</span>}
      {status === "ready" && !first && (
        <SelectField
          id={id}
          value={project.id}
          onChange={(e) => project.setId(e.target.value)}
          disabled={disabled}
          searchPlaceholder="Search projects"
          className="w-full rounded-lg border border-grey-100 bg-card px-3 py-2 text-sm font-body text-grey-900 outline-none focus:border-primary"
        >
          <option value="" disabled>Pick a project</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
          {project.canStart && <option value={NEW_PROJECT}>Start a new project</option>}
        </SelectField>
      )}
      {naming && (
        <Input
          id={nameId}
          aria-label={first ? undefined : "New project name"}
          value={project.name}
          maxLength={PROJECT_NAME_MAX}
          disabled={disabled}
          placeholder="e.g. 3BHK Residential Interior"
          aria-invalid={showProblem && !project.pick}
          onChange={(e) => project.setName(e.target.value)}
        />
      )}
      {first && naming && <span className="text-xs font-body text-grey-500">Asked once. Later files use this project.</span>}
      {showProblem && status === "ready" && !project.pick && (
        <span className="text-xs font-body text-error">{naming ? "Type a project name" : "Pick a project"}</span>
      )}
    </div>
  );
}
