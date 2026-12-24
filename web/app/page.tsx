import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@backend/server/session-token";
import { ContactDetails } from "@/components/site/contact-details";
import { KitchenElevation } from "@/components/site/kitchen-elevation";
import { SiteShell } from "@/components/site/site-shell";
import { COMPANY } from "@/lib/site/company";

export const metadata: Metadata = {
  title: { absolute: "Modusys by THE FURN PROJECTS LLP" },
  description:
    "THE FURN PROJECTS LLP is a modular kitchen, wardrobe and interiors company in Surat, Gujarat. Modusys is the app our staff use to run the work.",
};

const USES = [
  {
    title: "Customers",
    text: "Each customer from first enquiry to site completion, with the team's chat, photos and drawings in one place.",
  },
  {
    title: "Quotes and purchase orders",
    text: "Prices for every unit, shutter and fitting, then the orders that follow once a quote is approved.",
  },
  {
    title: "Attendance and leave",
    text: "Check in and out from the office or a site, and apply for leave from the phone.",
  },
  {
    title: "Tasks",
    text: "Who is doing what and by when, with an alert when something new is assigned.",
  },
];

export default async function Home() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (token && verifySessionToken(token)) redirect("/dashboard");

  return (
    <SiteShell>
      <section className="mx-auto w-full max-w-6xl px-5 pt-10 sm:px-8 sm:pt-16">
        <h1 className="max-w-4xl font-heading text-4xl leading-[1.1] text-balance text-grey-900 sm:text-6xl">
          Modular kitchens, wardrobes and interiors in Surat
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-grey-700">
          {COMPANY.name} plans each room unit by unit. Modusys is the app our staff use to run that work, from the first
          enquiry to the finished site.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a
            href="#contact"
            className="rounded-lg border border-transparent bg-primary px-5 py-3 text-base text-white hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Contact us
          </a>
          <Link
            href="/sign-in"
            className="rounded-lg border border-grey-200 px-5 py-3 text-base text-grey-900 hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Staff sign in
          </Link>
        </div>
      </section>

      <div className="mx-auto mt-12 w-full max-w-6xl overflow-hidden px-5 sm:mt-16 sm:px-8">
        <KitchenElevation className="h-auto w-full min-w-[44rem]" />
      </div>

      <section className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1fr_2fr] lg:gap-16">
        <div>
          <h2 className="font-heading text-3xl text-grey-900">What Modusys does</h2>
          <p className="mt-4 max-w-md leading-relaxed text-grey-700">
            It works on the web and on Android phones. Accounts are for our own staff and are created by an
            administrator, so there is no public sign-up.
          </p>
        </div>
        <dl className="grid gap-x-12 gap-y-9 sm:grid-cols-2">
          {USES.map((use) => (
            <div key={use.title}>
              <dt className="font-heading text-xl text-grey-900">{use.title}</dt>
              <dd className="mt-2 leading-relaxed text-grey-700">{use.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="contact" className="scroll-mt-6 bg-primary-transparent">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 className="font-heading text-3xl text-grey-900">Contact us</h2>
          <div className="space-y-6">
            <ContactDetails />
            <p className="leading-relaxed text-grey-700">
              Need help with the app? See the{" "}
              <Link href="/support" className="text-primary underline underline-offset-4">
                support page
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
