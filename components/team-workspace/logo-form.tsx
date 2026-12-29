"use client";

import { useState, useTransition, type ChangeEvent } from "react";
import type { FormResult } from "@/app/account/dashboard/locations/actions";
import { saveLogo } from "@/app/account/organizations/salon-actions";
import createClient from "@/app/supabase/client";
import { connectionError } from "@/components/business-dashboard/action-form";
import { Button } from "@/components/ui/button";

const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const LIMIT = 5 * 1024 * 1024;

/** The salon's logo. The browser sends it straight to storage, into the person's own public folder. */
export function LogoForm({ organizationId, userId, url }: { organizationId: string; userId: string; url: string | null }) {
  const [result, setResult] = useState<FormResult>({});
  const [pending, startTransition] = useTransition();

  const save = (path: () => Promise<string | null>) => startTransition(async () => {
    try {
      setResult(await saveLogo(organizationId, await path()));
    } catch (error) {
      setResult(error instanceof UploadError ? { error: error.message } : connectionError(error));
    }
  });

  function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const extension = TYPES[file.type];
    if (!extension) return setResult({ error: "Choose a PNG, JPG or WebP image." });
    if (file.size > LIMIT) return setResult({ error: "Choose an image under 5 MB." });
    save(async () => {
      // A new name each time, so nobody is shown the old one from a cache.
      const path = `${userId}/salon/${crypto.randomUUID()}.${extension}`;
      const { error } = await createClient().storage.from("BookingProfiles").upload(path, file, { contentType: file.type });
      if (error) throw new UploadError("Couldn’t upload the logo. Try again.");
      return path;
    });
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
        <Button asChild variant="outline">
          <label className={pending ? "pointer-events-none opacity-60" : "cursor-pointer has-focus-visible:ring-3 has-focus-visible:ring-ring/50"}>
            {pending ? "Saving…" : url ? "Change logo" : "Upload logo"}
            <input type="file" accept={Object.keys(TYPES).join(",")} onChange={upload} disabled={pending} className="sr-only" />
          </label>
        </Button>
        {url && <Button type="button" variant="outline" disabled={pending} onClick={() => save(async () => null)}>Remove</Button>}
      </div>
      {!pending && result.error && <p role="alert" className="text-sm font-medium text-destructive">{result.error}</p>}
      {!pending && result.success && <p role="status" className="text-sm font-medium">{result.success}</p>}
    </div>
  );
}

class UploadError extends Error {}
