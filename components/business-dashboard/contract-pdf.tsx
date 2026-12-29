"use client";

import { useRef, useState, type FormEvent } from "react";
import { Download, Upload } from "lucide-react";
import createClient from "@/app/supabase/client";
import { useSave } from "@/components/business-dashboard/use-save";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SaveButton } from "@/components/ui/save-button";
import { CONTRACT_BUCKET, CONTRACT_PDF_LIMIT } from "@/lib/booth-rentals";
import { showToast } from "@/lib/toasts";

export function ContractPdf({
  renterId, contractId, attached, locked,
}: { renterId: string; contractId: string; attached: boolean; locked: boolean }) {
  const picker = useRef<HTMLInputElement>(null);
  const [hasPdf, setHasPdf] = useState(attached);
  const [isDownloading, setIsDownloading] = useState(false);
  const path = `${renterId}/${contractId}.pdf`;
  const { stage, result, isPending, save, onSettled } = useSave(async (file: File | undefined) => {
    if (!file || file.size > CONTRACT_PDF_LIMIT) return { error: "Choose a PDF that is 5 MB or smaller." };
    if (await file.slice(0, 5).text() !== "%PDF-") return { error: "Choose a valid PDF file." };
    const { error } = await createClient().storage.from(CONTRACT_BUCKET)
      .upload(path, file, { contentType: "application/pdf", cacheControl: "0", upsert: hasPdf })
      .catch((error: unknown) => ({ error }));
    if (error) return { error: "Couldn’t upload the PDF. Reload to check the attachment, then try again." };
    if (picker.current) picker.current.value = "";
    setHasPdf(true);
    return { success: "Contract PDF saved." };
  });

  function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save(picker.current?.files?.[0]);
  }

  async function download() {
    setIsDownloading(true);
    try {
      const { data, error } = await createClient().storage.from(CONTRACT_BUCKET).download(path);
      if (error) throw error;
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = "booth-rental-contract.pdf";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      showToast("Couldn’t download the PDF. Reload to check the attachment, then try again.", "error");
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{hasPdf ? "Private PDF attached" : "No PDF attached"}</p>
        {hasPdf && (
          <Button type="button" onClick={download} variant="outline" disabled={isDownloading || isPending}>
            <Download aria-hidden="true" /> {isDownloading ? "Downloading…" : "Download PDF"}
          </Button>
        )}
      </div>
      {!locked && <form onSubmit={upload} className="flex flex-wrap items-end gap-2">
        <label className="block min-w-0 flex-1 basis-52 text-sm font-medium">
          <span className="mb-1.5 block">{hasPdf ? "Replace contract PDF" : "Attach contract PDF"} <span className="font-normal text-muted-foreground">(up to 5 MB)</span></span>
          <Input ref={picker} type="file" accept="application/pdf,.pdf" required disabled={isPending} />
        </label>
        <SaveButton type="submit" variant="outline" stage={stage} savedLabel="Uploaded" onSettled={onSettled}>
          <Upload aria-hidden="true" /> {hasPdf ? "Replace PDF" : "Upload PDF"}
        </SaveButton>
      </form>}
      {!isPending && result.error && <p className="text-sm font-medium text-destructive">{result.error}</p>}
    </div>
  );
}
