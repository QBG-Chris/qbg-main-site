import type { Metadata } from "next";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { Editor, Field } from "@/components/business-dashboard/record-fields";
import { Toggle, Unavailable } from "@/components/team-workspace/workspace-ui";
import { Textarea } from "@/components/ui/textarea";
import { TEXT_KINDS, TEXT_TEMPLATES, TEXT_VARIABLES, type SalonDetails } from "@/lib/salon-data";
import { readTeam } from "@/lib/team-functions";
import { saveTemplate, saveTexts } from "../../salon-actions";

export const metadata: Metadata = { title: "Messaging" };

export default async function MessagingPage({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  const loaded = await readTeam<SalonDetails>("salon_details", { p_organization_id: organizationId })
    .catch((error) => (console.error("Unable to load a salon’s texts.", error), null));
  if (!loaded?.data) return <Unavailable refusal={loaded?.refusal} organizationId={organizationId} />;
  const { sends_texts: sends, text_kinds: kinds = {}, text_templates: templates = {} } = loaded.data;
  return (
    <div className="mt-7 max-w-3xl space-y-6">
      <DashboardSection id="texts" title="Automatic texts" description="For clients of people on commission, and the owner’s. Booth renters decide about their own.">
        <ActionForm action={saveTexts.bind(null, organizationId)} submitLabel="Save">
          <Toggle name="sends_texts" label="Send automatic texts" detail="Turning this off stops every kind below." defaultChecked={sends !== false} />
          <fieldset className="space-y-4 border-t border-border pt-4">
            <legend className="sr-only">Kinds of texts</legend>
            {TEXT_KINDS.map(({ id, label, detail }) => (
              <Toggle key={id} name={id} label={label} detail={detail} defaultChecked={kinds[id] !== false} />
            ))}
          </fieldset>
          <p className="text-sm text-muted-foreground">Texts only go to clients who agreed to get them, and only for stylists with BlendIQ Pro.</p>
        </ActionForm>
      </DashboardSection>
      <DashboardSection id="templates" title="Templates" description="What each text says. The words in braces are filled in for each client.">
        <div className="space-y-3">
          {TEXT_TEMPLATES.map(({ id, label, standard }) => (
            <Editor key={id} label={`${label}${templates[id] ? " (your wording)" : ""}`}>
              <ActionForm action={saveTemplate.bind(null, organizationId, id)} submitLabel="Save text">
                <Field label="Text"><Textarea key={templates[id]} name="text" rows={3} maxLength={480} defaultValue={templates[id] ?? standard} /></Field>
                <p className="text-sm text-muted-foreground">
                  You can use {Object.entries(TEXT_VARIABLES).map(([key, name], index) => (
                    <span key={key}>{index > 0 && ", "}<code className="rounded bg-muted px-1 py-0.5 text-xs" title={name}>{`{{${key}}}`}</code></span>
                  ))}.
                </p>
                {templates[id] && <Toggle name="use_default" label="Go back to the default wording" detail={standard} />}
              </ActionForm>
            </Editor>
          ))}
        </div>
      </DashboardSection>
    </div>
  );
}
