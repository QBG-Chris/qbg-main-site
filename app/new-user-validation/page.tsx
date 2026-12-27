import { createPageMetadata } from "@/lib/seo";
import { EmailLink } from "./email-link";

export const metadata = createPageMetadata({
  title: "Welcome to QBG",
  description: "Quantum Beauty Group account confirmation.",
  path: "/new-user-validation",
  noIndex: true,
});

export default function NewUserValidationPage() {
  return (
    <main className="relative isolate flex min-h-[60vh] flex-col items-center justify-center overflow-hidden px-5 py-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 size-[36rem] max-w-[140vw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/12 blur-3xl"
      />
      <EmailLink />
    </main>
  );
}
