import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { Boxes } from "lucide-react";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection, EmptyState } from "@/components/business-dashboard/dashboard-ui";
import { Editor, Field, selectClass } from "@/components/business-dashboard/record-fields";
import { Panel, Panels, quantity, Unavailable } from "@/components/team-workspace/workspace-ui";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { managesPeople } from "@/lib/organization-roles";
import { requireSection } from "@/lib/organizations";
import { formatCents } from "@/lib/plan";
import type { StockItem } from "@/lib/salon-data";
import { readTeam } from "@/lib/team-functions";
import { changeStock, deleteStock, saveStock } from "../../salon-actions";

export const metadata: Metadata = { title: "Inventory" };

const KINDS = [{ id: "backbar", label: "Backbar" }, { id: "retail", label: "Retail" }] as const;
const changedOn = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "America/Chicago" });
const amount = (cents: number | null | undefined) => (cents == null ? "" : (cents / 100).toFixed(2));

function StockFields({ item }: { item?: StockItem }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Name"><Input name="name" maxLength={160} defaultValue={item?.name} required /></Field>
      <Field label="Kind">
        <select name="kind" defaultValue={item?.kind ?? "backbar"} className={selectClass} required>
          {KINDS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </Field>
      <Field label="Brand (optional)"><Input name="brand" maxLength={120} defaultValue={item?.brand ?? ""} /></Field>
      <Field label="Size (optional)"><Input name="size" maxLength={40} placeholder="60 ml" defaultValue={item?.size ?? ""} /></Field>
      {!item && <Field label="How many"><Input name="quantity" inputMode="decimal" defaultValue="1" required /></Field>}
      <Field label="Running low at (optional)"><Input name="low_at" inputMode="decimal" defaultValue={item?.low_at ?? ""} /></Field>
      <Field label="Cost each in USD (optional)"><Input name="cost" inputMode="decimal" defaultValue={amount(item?.cost_cents)} /></Field>
      <Field label="Retail price in USD (optional)"><Input name="price" inputMode="decimal" defaultValue={amount(item?.price_cents)} /></Field>
    </div>
  );
}

export default async function InventoryPage({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  const { place } = await requireSection(organizationId, "inventory");
  const loaded = await readTeam<StockItem[]>("salon_stock", { p_organization_id: organizationId })
    .catch((error) => (console.error("Unable to load a salon’s stock.", error), null));
  if (!loaded?.data) return <Unavailable refusal={loaded?.refusal} organizationId={organizationId} />;
  const stock = loaded.data;
  const canEdit = managesPeople(place.role);
  return (
    <div className="mt-7 max-w-3xl space-y-6">
      {canEdit && (
        <Editor label="Add a product">
          <ActionForm action={saveStock.bind(null, organizationId, randomUUID())} submitLabel="Add product" resetOnSuccess>
            <StockFields />
            <p className="text-sm text-muted-foreground">Everyone who works for the salon sees the list and can say what they took. Only the owner and managers see costs.</p>
          </ActionForm>
        </Editor>
      )}
      {KINDS.map(({ id: kind, label }) => {
        const items = stock.filter((item) => item.kind === kind);
        return (
          <DashboardSection key={kind} id={kind} title={label}>
            {items.length ? (
              <ul className="divide-y divide-border">
                {items.map((item) => (
                  <li key={item.item_id} className="space-y-1 py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 wrap-anywhere">
                        <h3 className="flex flex-wrap items-center gap-2 font-semibold">
                          {item.name}
                          {item.low_at !== null && item.quantity <= item.low_at && (
                            <Badge variant="outline" className="border-destructive/35 bg-destructive/10 text-destructive">{item.quantity === 0 ? "Out of stock" : "Running low"}</Badge>
                          )}
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          {[
                            item.brand, item.size,
                            item.price_cents !== null && `sells for ${formatCents(item.price_cents)}`,
                            item.cost_cents !== null && `costs ${formatCents(item.cost_cents)}`,
                          ].filter(Boolean).join(" · ")}
                        </p>
                        {item.last_change && (
                          <p className="text-sm text-muted-foreground">
                            {item.last_change.by ?? "Someone who left"} {item.last_change.change < 0 ? "took" : "added"}{" "}
                            {quantity(Math.abs(item.last_change.change))} on {changedOn.format(new Date(item.last_change.at))}
                          </p>
                        )}
                      </div>
                      <p className="text-lg font-bold tabular-nums">{quantity(item.quantity)}</p>
                    </div>
                    <Panels>
                      <Panel group={item.item_id} label={<>Take or add<span className="sr-only"> {item.name}</span></>}>
                        <ActionForm action={changeStock.bind(null, organizationId, item.item_id)} submitLabel="Update" resetOnSuccess>
                          <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="What happened">
                              <select name="direction" defaultValue="take" className={selectClass}>
                                <option value="take">Took some out</option>
                                <option value="add">Put some in</option>
                              </select>
                            </Field>
                            <Field label="How many"><Input name="amount" inputMode="decimal" defaultValue="1" required /></Field>
                          </div>
                        </ActionForm>
                      </Panel>
                      {canEdit && (
                        <>
                          <Panel group={item.item_id} label={<>Edit<span className="sr-only"> {item.name}</span></>}>
                            <ActionForm action={saveStock.bind(null, organizationId, item.item_id)} submitLabel="Save"><StockFields item={item} /></ActionForm>
                          </Panel>
                          <Panel group={item.item_id} label={<>Delete<span className="sr-only"> {item.name}</span></>}>
                            <ActionForm action={deleteStock.bind(null, organizationId, item.item_id)} submitLabel="Delete product" variant="destructive" />
                          </Panel>
                        </>
                      )}
                    </Panels>
                  </li>
                ))}
              </ul>
            ) : <EmptyState Icon={Boxes} title={`No ${label.toLowerCase()} products yet`}>{canEdit ? "Add the first one above." : "The owner and managers add them."}</EmptyState>}
          </DashboardSection>
        );
      })}
      <p className="text-sm text-muted-foreground">This is the salon’s own stock. What’s in someone’s Backbar Butler, and what a visit uses at checkout, is counted in the app.</p>
    </div>
  );
}
