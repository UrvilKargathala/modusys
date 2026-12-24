import type { Metadata } from "next";
import Link from "next/link";
import { ContactDetails } from "@/components/site/contact-details";
import { SiteShell } from "@/components/site/site-shell";

export const metadata: Metadata = {
  title: "Support",
  description: "Get help with the Modusys app and website: contact details and answers to common questions.",
};

const LINK = "text-primary underline underline-offset-4";

const QUESTIONS: { question: string; answer: React.ReactNode }[] = [
  {
    question: "I forgot my password",
    answer: "Ask your administrator to set a new one. Passwords are managed inside the company, so there is no reset email.",
  },
  {
    question: "It says there were too many attempts",
    answer: "After 5 wrong passwords the account is locked for up to 15 minutes. Wait, then try again with the right password.",
  },
  {
    question: "How do I get an account?",
    answer: "Modusys is for staff of THE FURN PROJECTS LLP. An administrator creates your account and gives you your first password.",
  },
  {
    question: "I can't check in from my phone",
    answer:
      "Check-in needs your location and a selfie. Open your phone's settings, find Modusys, and allow Location and Camera. Then turn on location and try again.",
  },
  {
    question: "I don't get notifications",
    answer:
      "Open your phone's settings, find Modusys, and allow Notifications. If they are already on, sign out of the app and sign in again.",
  },
  {
    question: "How do I delete my account?",
    answer: (
      <>
        Follow the steps in{" "}
        <Link href="/privacy#delete-account" className={LINK}>
          Delete your account
        </Link>
        . The page also explains what is deleted and what the law requires us to keep.
      </>
    ),
  },
];

export default function SupportPage() {
  return (
    <SiteShell>
      <section className="mx-auto w-full max-w-6xl px-5 pt-10 pb-12 sm:px-8 sm:pt-16">
        <h1 className="font-heading text-4xl leading-[1.1] text-grey-900 sm:text-5xl">Modusys support</h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-grey-700">
          Email us about a problem with the app or website, or a question about our company. Tell us which phone or browser
          you use, what you were doing, and what you saw. A screenshot helps. Never send your password.
        </p>
      </section>

      <section className="bg-primary-transparent">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-12 sm:px-8 sm:py-14 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 className="font-heading text-3xl text-grey-900">Contact us</h2>
          <ContactDetails />
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1fr_2fr] lg:gap-16">
        <h2 className="font-heading text-3xl text-grey-900">Common questions</h2>
        <div className="space-y-9">
          {QUESTIONS.map((item) => (
            <div key={item.question}>
              <h3 className="font-heading text-xl text-grey-900">{item.question}</h3>
              <p className="mt-2 max-w-2xl leading-relaxed text-grey-700">{item.answer}</p>
            </div>
          ))}
        </div>
      </section>
    </SiteShell>
  );
}
