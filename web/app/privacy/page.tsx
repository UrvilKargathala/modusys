import type { Metadata } from "next";
import Link from "next/link";

// Public page (outside the (app) group, so no sign-in): the privacy policy and the account-deletion
// instructions Google Play asks for. Play Console links: https://modusys.co.in/privacy and
// https://modusys.co.in/privacy#delete-account. Keep it in step with what the app actually collects
// (mobile/android/app/src/main/AndroidManifest.xml, mobile/ios/Modusys/Info.plist).

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How the Modusys app and website collect, use and protect your information, and how to delete your account.",
};

const UPDATED = "01/12/2026";
const CONTACT = "developer@modusys.co.in";

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 space-y-3">
      <h2 className="font-heading text-lg font-semibold text-grey-900">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-grey-600">{children}</div>
    </section>
  );
}

function List({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-light px-5 py-10 font-body">
      <article className="mx-auto max-w-2xl space-y-8 rounded-lg bg-white p-6 shadow-sm sm:p-10">
        <header className="space-y-2">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary font-heading text-xl font-bold text-white">
            M
          </div>
          <h1 className="font-heading text-2xl font-semibold text-grey-900">Privacy policy</h1>
          <p className="text-sm text-grey-500">Modusys app and website · Last updated {UPDATED}</p>
        </header>

        <Section title="Who we are">
          <p>
            Modusys is the work app of <strong>THE FURN PROJECTS LLP</strong>, Surat, Gujarat, India (&quot;we&quot;).
            It is used by our own staff to manage customers, quotes, tasks and attendance. Accounts are created only by
            our administrators; there is no public sign-up.
          </p>
          <p>
            This policy covers the Modusys Android and iPhone apps and the website at modusys.co.in. For any privacy
            question or request, email <a className="text-secondary underline" href={`mailto:${CONTACT}`}>{CONTACT}</a>.
          </p>
        </Section>

        <Section title="What we collect and why">
          <List
            items={[
              <>
                <strong>Account details</strong>: your name, work email, phone number, role and password (stored only
                as a secure hash). Used to sign you in and show what your role may see.
              </>,
              <>
                <strong>Attendance</strong>: when you check in or out from the app, the time, your location at that
                moment (with the nearby address) and a selfie photo. Location is read only when you tap check in or
                check out, never in the background. At the office, check-in can also come from the office face-scan
                device.
              </>,
              <>
                <strong>Work records you enter</strong>: customers, architects, quotes, purchase orders, tasks, leave
                requests and notes, including customers&apos; names and contact details that staff add.
              </>,
              <>
                <strong>Chat messages and files</strong>: text, photos, voice notes and PDFs you send in a customer&apos;s
                chat. The camera, microphone and file picker are used only when you choose to take a photo, record a
                voice note or attach a file.
              </>,
              <>
                <strong>Notifications</strong>: a push-notification token for your phone, so we can alert you about
                tasks and messages. It is removed when you sign out.
              </>,
              <>
                <strong>Technical logs</strong>: error reports from the app and website (what failed, when, and on
                which screen), kept for 90 days to fix problems.
              </>,
            ]}
          />
          <p>
            <strong>Face ID and fingerprint</strong>: if you turn on biometric sign-in, your face or fingerprint never
            leaves your phone and we never see it. The phone&apos;s secure storage keeps your sign-in details locked
            behind your biometrics.
          </p>
          <p>We do not show ads, sell your information, or use it for anything other than running our business.</p>
        </Section>

        <Section title="Who we share it with">
          <p>Your information is stored on our own server, which only we manage. We share it only with:</p>
          <List
            items={[
              <>
                <strong>Google Firebase</strong>, to deliver push notifications to Android phones.
              </>,
              <>
                <strong>OpenStreetMap (Nominatim)</strong>, which receives the check-in coordinates to return the
                nearby street address.
              </>,
              <>
                <strong>Anthropic (Claude AI)</strong>, which reads a kitchen drawing only when a staff member chooses
                to import a drawing into a quote.
              </>,
              <>Authorities, when Indian law requires it.</>,
            ]}
          />
          <p>Inside the company, administrators can see staff attendance, and staff see the customers they work on.</p>
        </Section>

        <Section title="How long we keep it">
          <p>
            We keep account and attendance records while you work with us and afterwards for as long as Indian law
            requires for employment and tax records. Customer and quote records are kept as business records. Error
            logs are deleted after 90 days. Information sent to you is protected in transit with HTTPS.
          </p>
        </Section>

        <Section title="Your rights">
          <p>
            Under India&apos;s Digital Personal Data Protection Act, 2023, you can ask to see, correct or delete your
            personal information, and to withdraw consent. Email {CONTACT}; we reply within 30 days. You can also turn
            off camera, location, microphone and notification access at any time in your phone&apos;s settings (some
            features, such as remote check-in, then won&apos;t work).
          </p>
        </Section>

        <Section id="delete-account" title="Delete your account">
          <p>To delete your Modusys account and its personal data:</p>
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>
              Email <a className="text-secondary underline" href={`mailto:${CONTACT}?subject=Delete%20my%20Modusys%20account`}>{CONTACT}</a>{" "}
              from your work email with the subject &quot;Delete my Modusys account&quot;, or ask your administrator.
            </li>
            <li>We confirm it is you, then delete the account within 30 days and email you when it is done.</li>
          </ol>
          <p>
            <strong>Deleted</strong>: your sign-in, profile, phone number, push tokens, selfies and check-in
            locations. <strong>Kept</strong>: attendance and payroll totals for as long as Indian law requires us to
            keep them, and customer and quote records you created, which belong to the company and stay without
            your personal details.
          </p>
        </Section>

        <Section title="Children">
          <p>Modusys is a work tool for adults. We do not knowingly collect information from anyone under 18.</p>
        </Section>

        <Section title="Changes">
          <p>
            If we change this policy we update the date at the top of this page and, for important changes, tell staff
            in the app.
          </p>
        </Section>

        <footer className="border-t border-grey-100 pt-6 text-sm text-grey-500">
          THE FURN PROJECTS LLP · Surat, Gujarat, India ·{" "}
          <Link className="text-secondary underline" href="/sign-in">
            Sign in to Modusys
          </Link>
        </footer>
      </article>
    </main>
  );
}
