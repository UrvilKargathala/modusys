export const CUSTOMER_RULE_MESSAGES = {
  name: "Name is required",
  mobile: "Enter a valid 10-digit Indian mobile number",
  email: "Enter a valid email address",
  postcode: "Postcode must be numeric",
} as const;

export const isIndianMobile = (v: string) => v === "" || /^(\+91[\s-]?)?[6-9]\d{9}$/.test(v.replace(/\s/g, ""));

const EMAIL = /^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9-]*\.)+[A-Z]{2,}$/i;
export const isEmail = (v: string) => v === "" || EMAIL.test(v);

export const isPostcode = (v: string) => v === "" || /^\d+$/.test(v);
