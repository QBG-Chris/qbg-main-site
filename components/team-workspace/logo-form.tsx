"use client";

import { useRef, type ChangeEvent } from "react";
import { saveLogo } from "@/app/account/organizations/salon-actions";
import createClient from "@/app/supabase/client";
import { useSave } from "@/components/business-dashboard/use-save";
import { SaveButton } from "@/components/ui/save-button";

const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const LIMIT = 5 * 1024 * 1024;

/** The salon's logo. The browser sends it straight to storage, into the person's own public folder. */
export function LogoForm({ organizationId, userId, url }: { organizationId: string; userId: string; url: string | null }) {
  const picker = useRef<HTMLInputElement>(null);
  // A file to use, or null to have none.
  const { stage, result, input: chosen, isPending, save, onSettled } = useSave(async (file: File | null) => {
    if (!file) return saveLogo(organizationId, null);
    const extension = TYPES[file.type];
    if (!extension) return { error: "Choose a PNG, JPG or WebP image." };
    if (file.size > LIMIT) return { error: "Choose an image under 5 MB." };
    // A new name each time, so nobody is shown the old one from a cache.
    const path = `${userId}/salon/${crypto.randomUUID()}.${extension}`;
    const { error } = await createClient().storage.from("BookingProfiles").upload(path, file, { contentType: file.type });
    return error ? { error: "Couldn’t upload the logo. Try again." } : saveLogo(organizationId, path);
  });
  const isRemoving = chosen === null;

  function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) save(file);
  }

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">Logo</p>
      <div className="flex flex-wrap items-center gap-4">
        {url ? (
          // Storage serves it, at whatever size the salon uploaded.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="The salon’s logo" className="h-16 max-w-40 rounded-lg border border-border bg-white object-contain p-1.5" />
        ) : <p className="text-sm text-muted-foreground">None yet. Your team sees it when they switch workspaces in the app.</p>}
        <input ref={picker} type="file" accept={Object.keys(TYPES).join(",")} onChange={upload} hidden aria-label="Logo" />
        <SaveButton
          type="button" variant="outline" stage={isRemoving ? "ready" : stage} onSettled={onSettled}
          disabled={isPending && isRemoving} onClick={() => picker.current?.click()}
        >
          {url ? "Change logo" : "Upload logo"}
        </SaveButton>
        {url && (
          <SaveButton
            type="button" variant="outline" savedLabel="Removed" stage={isRemoving ? stage : "ready"} onSettled={onSettled}
            disabled={isPending && !isRemoving} onClick={() => save(null)}
          >
            Remove
          </SaveButton>
        )}
      </div>
      {!isPending && result.error && <p className="text-sm font-medium text-destructive">{result.error}</p>}
    </div>
  );
}
