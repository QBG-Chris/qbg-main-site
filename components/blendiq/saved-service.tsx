import { EllipsisVertical, Package, Scissors } from "lucide-react";
import { AppIconTile, appRowClass } from "./app-ui";
import { cn } from "@/lib/utils";
import { productOf } from "./backbar-stock";
import type { Service } from "./client-cards";

/** A service with what went into it, as the app's Client Vault keeps it. */
export default function SavedService({ service: { name, materials, note } }: { service: Service }) {
  return (
    <li className={cn(appRowClass, "px-3 py-2.5")}>
      <div className="flex items-center gap-3">
        <AppIconTile icon={Scissors} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{name}</p>
          <p className="text-xs text-(--app-muted)">{materials ? `${materials.length} materials` : "Note only"}</p>
        </div>
        <EllipsisVertical aria-hidden="true" className="size-4.5 shrink-0" />
      </div>
      {note && <p className={cn(appRowClass, "mt-2.5 rounded-[5px] bg-(--app-idle)/60 px-3 py-2")}>{note}</p>}
      {materials && (
        <ul className="mt-1">
          {materials.map(([id, amount]) => {
            const { name: product, unit } = productOf(id);
            return (
              <li key={id} className="flex items-center gap-2.5 py-1.5 last:pb-0">
                <Package aria-hidden="true" className="size-4.5 shrink-0 text-(--app-accent)" />
                <span className="flex-1">{product}</span>
                <b className="font-semibold tabular-nums">{amount} {unit}</b>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}
