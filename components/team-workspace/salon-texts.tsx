"use client";

import { useState } from "react";
import { saveTemplate, saveTexts } from "@/app/account/organizations/salon-actions";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { Editor } from "@/components/business-dashboard/record-fields";
import { TemplateField } from "@/components/team-workspace/template-field";
import { Toggle } from "@/components/team-workspace/workspace-ui";
import { Collapse } from "@/components/ui/collapse";
import { TEXT_KINDS, TEXT_TEMPLATES, type SalonDetails, type TextKind } from "@/lib/salon-data";

/**
 * A salon's automatic texts: whether they go out, which kinds, and what those say. What's off is
 * closed rather than removed, so saving keeps the choices in it.
 */
export function SalonTexts({ organizationId, details }: {
  organizationId: string;
  details: Pick<SalonDetails, "sends_texts" | "text_kinds" | "text_templates">;
}) {
  const templates = details.text_templates ?? {};
  const [sends, setSends] = useState(details.sends_texts !== false);
  const [kinds, setKinds] = useState<Partial<Record<TextKind, boolean>>>(details.text_kinds ?? {});
  const isOn = (kind: TextKind) => kinds[kind] !== false;

  return (
    <div className="mt-7 max-w-3xl">
      <DashboardSection id="texts" title="Automatic texts" description="For clients of people on commission, and the owner’s. Booth renters decide about their own.">
        <ActionForm action={saveTexts.bind(null, organizationId)} submitLabel="Save">
          <div>
            <Toggle name="sends_texts" label="Send automatic texts" detail="No texts go out while this is off." defaultChecked={sends} onChange={setSends} />
            <Collapse open={sends} className="pt-4">
              <fieldset className="space-y-4 border-t border-border pt-4">
                <legend className="sr-only">Kinds of texts</legend>
                {TEXT_KINDS.map(({ id, label, detail }) => (
                  <Toggle
                    key={id} name={id} label={label} detail={detail} defaultChecked={isOn(id)}
                    onChange={(value) => setKinds((now) => ({ ...now, [id]: value }))}
                  />
                ))}
              </fieldset>
              <p className="pt-4 text-sm text-muted-foreground">Texts only go to clients who agreed to get them, and only for stylists with BlendIQ Pro.</p>
            </Collapse>
          </div>
        </ActionForm>
      </DashboardSection>
      <Collapse open={sends && TEXT_TEMPLATES.some(({ kind }) => isOn(kind))} className="pt-6">
        <DashboardSection id="templates" title="Templates" description="What each text says. The highlighted words are filled in for each client.">
          <div className="-mb-3">
            {TEXT_TEMPLATES.map(({ id, kind, label, standard }) => (
              <Collapse key={id} open={isOn(kind)} className="pb-3">
                <Editor label={`${label}${templates[id] ? " (your wording)" : ""}`}>
                  <ActionForm action={saveTemplate.bind(null, organizationId, id)} submitLabel="Save text">
                    <TemplateField value={templates[id] ?? standard} standard={standard} />
                  </ActionForm>
                </Editor>
              </Collapse>
            ))}
          </div>
        </DashboardSection>
      </Collapse>
    </div>
  );
}
