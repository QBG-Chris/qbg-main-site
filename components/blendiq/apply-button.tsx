import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function ApplyButton({ className }: { className?: string }) {
  return (
    <Button asChild size="lg" className={cn("h-13 rounded-full font-bold", className)}>
      <Link href="/blend-iq/get-beta-access">
        Apply for beta access
        <ArrowRight />
      </Link>
    </Button>
  );
}
