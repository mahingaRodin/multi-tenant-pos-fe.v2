import { useState } from "react";
import { api, getApiErrorMessage } from "@/lib/api";
import { fmtMoney } from "@/lib/format";
import type { ShiftReportDto as Shift } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { toast } from "sonner";

// Kinyarwanda draft. Native-speaker review required before release.
const labels = {
  open: ["Opening float", "Amafaranga yo gutangira"],
  cash: ["Expected cash", "Amafaranga ateganyijwe"],
  count: ["Counted cash", "Amafaranga yabazwe"],
  variance: ["Variance", "Ikinyuranyo"],
  note: ["Reason for difference", "Impamvu y’ikinyuranyo"],
  close: ["Close shift", "Soza akazi"],
  start: ["Start shift", "Tangira akazi"],
  review: ["Review difference", "Suzuma ikinyuranyo"],
  print: ["Print daily report", "Capa raporo y’umunsi"],
  missing: ["Count unavailable", "Umubare ntuboneka"],
  retry: ["Reload", "Ongera ufungure"],
  rules: [
    "Simulation · No manual cash movements",
    "Imyitozo · Nta yandi mafaranga yinjira cyangwa asohoka",
  ],
  mobile: ["Simulated mobile", "Kwishyura kuri telefoni mu myitozo"],
  paid: ["Cash paid back", "Amafaranga yasubijwe"],
  sales: ["Sales", "Ibyacurujwe"],
  CASH: ["Cash", "Amafaranga mu ntoki"],
  CARD: ["Card", "Ikarita"],
};
const base = "/api/shift-reports";
import { kigali } from "@/lib/register";
function useLabels() {
  const [rw, set] = useState(false);
  return {
    t: (key: keyof typeof labels) => labels[key][rw ? 1 : 0],
    language: (
      <Button className="print:hidden" size="sm" variant="outline" onClick={() => set(!rw)}>
        {rw ? "English" : "Kinyarwanda"}
      </Button>
    ),
  };
}
type T = ReturnType<typeof useLabels>["t"];
function Summary({ s, t }: { s: Shift; t: T }) {
  return (
    <div className="space-y-1 text-sm tabular-nums">
      <div>
        {kigali(s.shiftEnd ?? s.shiftStart)} · Kigali · {s.cashierId?.slice(0, 8)}
      </div>
      {s.paymentSummaries?.map((p) => (
        <div key={p.type}>
          {t(p.type === "UPI" ? "mobile" : p.type === "CARD" ? "CARD" : "CASH")} ·{" "}
          {fmtMoney(p.totalAmount)}
        </div>
      ))}
      <div>
        {t("sales")} · {fmtMoney(s.totalSales)}
      </div>
      {s.openingFloat != null && (
        <>
          <div>
            {t("open")} · {fmtMoney(s.openingFloat)}
          </div>
          <div>
            {t("paid")} · {fmtMoney(s.totalRefunds)}
          </div>
          <strong>
            {t("cash")} · {fmtMoney(s.expectedCash)}
          </strong>
        </>
      )}
      {s.shiftEnd &&
        (s.countedCash == null ? (
          <div>{t("missing")}</div>
        ) : (
          <>
            <div>
              {t("count")} · {fmtMoney(s.countedCash)}
            </div>
            <strong>
              {t("variance")} · {fmtMoney(s.variance)}
            </strong>
            <p className="break-words">{s.closeNote}</p>
            {s.reviewedBy && (
              <p>
                ✓ {s.reviewedBy.slice(0, 8)} · {kigali(s.reviewedAt)}
              </p>
            )}
          </>
        ))}
    </div>
  );
}
export function Till({
  current,
  onChange,
}: {
  current: Shift | null;
  onChange: (s: Shift | null) => void;
}) {
  const { t, language } = useLabels();
  const [open, show] = useState(false),
    [busy, wait] = useState(false);
  const [snapshot, set] = useState<Shift | null>(null);
  const [value, count] = useState(""),
    [note, reason] = useState(""),
    [error, fail] = useState("");
  const delta = Number(value) - (snapshot?.expectedCash ?? 0);
  async function load() {
    show(true);
    wait(true);
    fail("");
    set(null);
    count("");
    reason("");
    try {
      if (current) set((await api.get<Shift>(base + "/current")).data);
    } catch (e) {
      fail(getApiErrorMessage(e));
    } finally {
      wait(false);
    }
  }
  async function save() {
    wait(true);
    fail("");
    try {
      if (snapshot) {
        const result = await api.patch<Shift>(base + "/end", {
          shiftId: snapshot.id,
          countedCash: Number(value),
          ledgerVersion: snapshot.ledgerVersion,
          note,
        });
        onChange(null);
        toast.success(t("variance") + " · " + fmtMoney(result.data.variance));
      } else
        onChange(
          (await api.post<Shift>(base + "/start", null, { params: { openingFloat: value } })).data,
        );
      show(false);
    } catch (e) {
      fail(getApiErrorMessage(e));
    } finally {
      wait(false);
    }
  }
  const title = t(current ? "close" : "start");
  return (
    <>
      <Button onClick={load} disabled={busy}>
        {title}
      </Button>
      <Dialog open={open} onOpenChange={show}>
        <DialogContent className="max-h-[90vh] overflow-auto">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t("rules")}</DialogDescription>
          {language}
          {snapshot && <Summary s={snapshot} t={t} />}
          {(!current || snapshot) && (
            <>
              <label>
                {t(current ? "count" : "open")} · RWF
                <Input inputMode="numeric" value={value} onChange={(e) => count(e.target.value)} />
              </label>
              {snapshot && value && (
                <>
                  <div>
                    {t("variance")} · {fmtMoney(delta)}
                  </div>
                  {delta !== 0 && (
                    <label>
                      {t("note")}
                      <Input
                        maxLength={500}
                        value={note}
                        onChange={(e) => reason(e.target.value)}
                      />
                    </label>
                  )}
                </>
              )}
              <Button
                disabled={
                  busy ||
                  !/^\d+$/.test(value) ||
                  !Number.isSafeInteger(Number(value)) ||
                  !!(snapshot && delta && !note.trim())
                }
                onClick={save}
              >
                {title}
              </Button>
            </>
          )}
          {busy && "…"}
          {error && (
            <>
              <p role="alert">{error}</p>
              <Button onClick={load}>{t("retry")}</Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
export function Daily({ rows, reload }: { rows: Shift[]; reload: () => void }) {
  const { language, t } = useLabels();
  const [day, choose] = useState(kigali(new Date().toISOString()).slice(0, 10));
  const [busy, wait] = useState(false);
  const closed = rows.filter((r) => r.shiftEnd && kigali(r.shiftEnd).startsWith(day));
  const pending = rows.filter((r) => r.variance && !r.reviewedBy);
  async function review(s: Shift) {
    wait(true);
    try {
      await api.patch(base + "/" + s.id + "/review");
      reload();
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section id="daily" className="my-4 space-y-3">
      <div className="flex flex-wrap gap-2 print:hidden">
        {language}
        <Button onClick={reload}>{t("retry")}</Button>
        <Button onClick={() => window.print()}>{t("print")}</Button>
      </div>
      <div className="print:hidden">
        <h2 className="font-semibold">
          {t("review")} ({pending.length})
        </h2>
        {pending.map((s) => (
          <div className="rounded-xl border p-3" key={s.id}>
            <Summary s={s} t={t} />
            <Button disabled={busy} onClick={() => review(s)}>
              {t("review")}
            </Button>
          </div>
        ))}
      </div>
      <Input
        className="print:hidden w-44"
        type="date"
        value={day}
        onChange={(e) => choose(e.target.value)}
      />
      <h2 className="font-bold">
        {day} · Kigali · {t("sales")}{" "}
        {fmtMoney(closed.reduce((n, s) => n + (s.totalSales ?? 0), 0))}
      </h2>
      <div>{t("rules")}</div>
      {closed.map((s) => (
        <article key={s.id} className="break-inside-avoid rounded-xl border bg-card p-4">
          <Summary s={s} t={t} />
        </article>
      ))}
    </section>
  );
}

export function ShiftDetail({ s }: { s: Shift }) {
  const { t, language } = useLabels();
  return (
    <div className="lg:col-span-2 rounded-xl border bg-card p-6">
      {language}
      <Summary s={s} t={t} />
    </div>
  );
}
