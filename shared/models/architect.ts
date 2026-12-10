export type ArchitectPartner = {
  id?: string;
  prefix: string;
  firstName: string;
  lastName: string;
  mobile: string;
};

export type ArchitectSiteEngineer = {
  prefix: string;
  firstName: string;
  lastName: string;
  mobile: string;
};

export type Architect = {
  id: string;
  prefix: string;
  firstName: string;
  lastName: string;
  partners: ArchitectPartner[];
  siteEngineers: ArchitectSiteEngineer[];
  mobile: string;
  office: string;
  company: string;
  instagram: string;
  address: string;
  city: string;
  state: string;
  postcode: string;
  birthdayMonth: string;
  birthdayDay: string;
  birthdayYear: string;
  createdAt: string;
  createdById: string;
  deleted?: boolean;
};

export function fullName(a: Pick<Architect, "firstName" | "lastName"> & { prefix?: string }) {
  return `${a.prefix ? `${a.prefix} ` : ""}${a.firstName} ${a.lastName}`.trim();
}

export function partnerFullName(p: { prefix: string; firstName: string; lastName: string }) {
  return `${p.prefix ? `${p.prefix} ` : ""}${p.firstName} ${p.lastName}`.trim();
}
