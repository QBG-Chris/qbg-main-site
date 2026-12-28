import TeamCards from "@/components/team/team-cards";
import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "About Our Beauty Education Team",
  description:
    "Meet the licensed educators and technical team behind Quantum Beauty Group's modern beauty education and salon technology.",
  path: "/about",
});

export default function About() {
  return (
    <main className="qbg-section min-h-screen">
      <div className="qbg-container">
        <div className="mx-auto max-w-3xl text-center">
          <p className="qbg-eyebrow qbg-rise">The people behind QBG</p>
          <h1 className="qbg-title qbg-rise mt-4 [--rise-delay:80ms]">
            Meet your <span className="qbg-pink-gradient-text">team.</span>
          </h1>
          <p className="qbg-rise mt-5 text-lg leading-8 text-muted-foreground [--rise-delay:160ms]">
            A small crew with big energy, here to help you navigate an ever-changing industry, work smarter,
            and keep your craft at the center.
          </p>
        </div>

        <TeamCards />
      </div>
    </main>
  );
}
