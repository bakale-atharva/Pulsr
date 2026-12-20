"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useConvex, useMutation, useQuery } from "convex/react";
import { Download, Trash2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { CONTROL_CLASS } from "@/components/calories/nutrient-fields";
import { Button } from "@/components/ui/button";
import { todayIn } from "@/lib/dates";
import {
  buildExportFilename,
  countExportedRecords,
  DELETE_ALL_CONFIRMATION,
  matchesDeleteConfirmation,
} from "@/lib/export-data";
import { browserTimeZone } from "@/lib/profile-form";

export function DataManagement() {
  const router = useRouter();
  const convex = useConvex();
  const profile = useQuery(api.profiles.get);
  const deleteAll = useMutation(api.account.deleteAll);

  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const canDelete = matchesDeleteConfirmation(confirmText) && !deleting;

  async function handleExport() {
    setExportError(null);
    setExportStatus(null);
    setExporting(true);
    try {
      const payload = await convex.query(api.account.exportAll, {});
      const timeZone = profile?.timeZone ?? browserTimeZone();
      const today = todayIn(timeZone);
      const exportPayload = {
        ...payload,
        exportedAt: new Date().toISOString(),
      };
      const json = JSON.stringify(exportPayload, null, 2);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = buildExportFilename(today);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);

      const count = countExportedRecords(payload);
      setExportStatus(`Exported ${count} records to ${buildExportFilename(today)}.`);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Could not export data.",
      );
    } finally {
      setExporting(false);
    }
  }

  async function handleDeleteAll(event: FormEvent) {
    event.preventDefault();
    if (!matchesDeleteConfirmation(confirmText)) {
      setDeleteError(`Type ${DELETE_ALL_CONFIRMATION} to confirm.`);
      return;
    }
    setDeleteError(null);
    setDeleting(true);
    try {
      await deleteAll({ confirmation: confirmText });
      setConfirmText("");
      router.replace("/welcome");
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Could not delete your data.",
      );
      setDeleting(false);
    }
  }

  return (
    <div>
      <section className="grid gap-5 border-t border-b border-rule py-8 @3xl/main:grid-cols-[260px_minmax(0,1fr)] @3xl/main:gap-10">
        <div>
          <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
            Export data
          </h2>
          <p className="mt-1.5 max-w-[42ch] text-[14px] leading-6 text-muted-foreground">
            Download a JSON archive of your profile, sleep nights, meals, recipes, foods, water, training logs, vitals, and pauses.
          </p>
        </div>
        <div className="min-w-0 space-y-3">
          <Button
            type="button"
            variant="outline"
            disabled={exporting}
            onClick={() => void handleExport()}
          >
            <Download className="size-4" aria-hidden />
            <span>{exporting ? "Exporting…" : "Export JSON"}</span>
          </Button>
          {exportError && (
            <p role="alert" className="text-[13px] text-destructive">
              {exportError}
            </p>
          )}
          {exportStatus && !exportError && (
            <p role="status" className="data text-[12px] text-muted-foreground">
              {exportStatus}
            </p>
          )}
        </div>
      </section>

      <section className="grid gap-5 border-b border-rule py-8 @3xl/main:grid-cols-[260px_minmax(0,1fr)] @3xl/main:gap-10">
        <div>
          <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
            Danger zone
          </h2>
          <p className="mt-1.5 max-w-[42ch] text-[14px] leading-6 text-muted-foreground">
            Delete every record stored in Pulsr for your account. This removes your profile and all logs permanently; your sign-in remains active.
          </p>
        </div>
        <form onSubmit={handleDeleteAll} className="min-w-0 max-w-md space-y-4">
          <div>
            <label
              htmlFor="delete-all-confirmation"
              className="signal-label mb-2 block"
            >
              Type {DELETE_ALL_CONFIRMATION} to confirm
            </label>
            <input
              id="delete-all-confirmation"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={confirmText}
              onChange={(e) => {
                setConfirmText(e.target.value);
                setDeleteError(null);
              }}
              placeholder={DELETE_ALL_CONFIRMATION}
              className={`${CONTROL_CLASS} data`}
            />
          </div>
          {deleteError && (
            <p role="alert" className="text-[13px] text-destructive">
              {deleteError}
            </p>
          )}
          <Button
            type="submit"
            variant="destructive"
            disabled={!canDelete}
          >
            <Trash2 className="size-4" aria-hidden />
            <span>{deleting ? "Deleting…" : "Delete all data"}</span>
          </Button>
        </form>
      </section>
    </div>
  );
}
