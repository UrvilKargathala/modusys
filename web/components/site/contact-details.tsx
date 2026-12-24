import { COMPANY } from "@/lib/site/company";

const LINK = "text-primary underline underline-offset-4 break-words";

export function ContactDetails() {
  return (
    <dl className="grid gap-x-8 gap-y-3 text-base sm:grid-cols-[7rem_1fr]">
      <dt className="text-grey-500">Company</dt>
      <dd className="text-grey-900">{COMPANY.name}</dd>
      <dt className="text-grey-500">Email</dt>
      <dd>
        <a className={LINK} href={`mailto:${COMPANY.email}`}>
          {COMPANY.email}
        </a>
      </dd>
      {COMPANY.phone && (
        <>
          <dt className="text-grey-500">Phone</dt>
          <dd>
            <a className={LINK} href={`tel:${COMPANY.phone.replace(/[^+\d]/g, "")}`}>
              {COMPANY.phone}
            </a>
          </dd>
        </>
      )}
      <dt className="text-grey-500">Address</dt>
      <dd className="text-grey-900">
        {COMPANY.address ? `${COMPANY.address}, ` : ""}
        {COMPANY.city}
      </dd>
    </dl>
  );
}
