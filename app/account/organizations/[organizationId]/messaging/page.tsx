import type { Metadata } from "next";
import { SalonTexts } from "@/components/team-workspace/salon-texts";
import { Unavailable } from "@/components/team-workspace/workspace-ui";
import type { SalonDetails } from "@/lib/salon-data";
import { readTeam } from "@/lib/team-functions";

export const metadata: Metadata = { title: "Messaging" };

export default async function MessagingPage({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  const loaded = await readTeam<SalonDetails>("salon_details", { p_organization_id: organizationId })
    .catch((error) => (console.error("Unable to load a salon’s texts.", error), null));
  if (!loaded?.data) return <Unavailable refusal={loaded?.refusal} organizationId={organizationId} />;
  const { sends_texts, text_kinds, text_templates } = loaded.data;
  return <SalonTexts organizationId={organizationId} details={{ sends_texts, text_kinds, text_templates }} />;
}
