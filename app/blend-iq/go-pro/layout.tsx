import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "BlendIQ Checkout",
  description: "Start BlendIQ Pro, or Teams for your salon.",
  path: "/blend-iq/go-pro",
  noIndex: true,
});

export default function GoProLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}

