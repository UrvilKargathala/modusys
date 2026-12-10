import { z, type ZodRawShape } from "zod";
import { passwordMeetsAllRequirements } from "@/components/auth/password-requirements";

export function withPasswordFields<T extends ZodRawShape>(shape: T) {
  return z
    .object({
      ...shape,
      password: z.string().refine(passwordMeetsAllRequirements, "Password doesn't meet all requirements"),
      confirmPassword: z.string(),
    })
    .superRefine((values, ctx) => {
      const v = values as { password: string; confirmPassword: string };
      if (v.password !== v.confirmPassword) {
        ctx.addIssue({ code: "custom", message: "Passwords don't match", path: ["confirmPassword"] });
      }
    });
}
