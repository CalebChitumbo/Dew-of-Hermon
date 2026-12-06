"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { format, formatDistanceToNow, parseISO } from "date-fns";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  ClipboardCheck,
  Flag,
  MessageCircle,
  Phone,
  PhoneCall,
  PhoneOff,
  RefreshCw,
  Search,
  Trash2,
  UserX,
  Users,
  UsersRound,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useCampFollowUpAccess } from "@/hooks/useCampFollowUpAccess";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { CAMP_PAYMENT_NUMBER, DEFAULT_CAMP_ID, getCamp } from "@/lib/camps";
import {
  ATTENDANCE_LABELS,
  FOLLOW_UP_ATTENDANCE,
  FOLLOW_UP_OUTCOMES,
  FOLLOW_UP_PAYMENTS,
  OUTCOME_LABELS,
  PAYMENT_LABELS,
  followUpBucket,
  needsReview,
  type FollowUpAttendance,
  type FollowUpBucket,
  type FollowUpCall,
  type FollowUpOutcome,
  type FollowUpPayment,
  type FollowUpSummary,
} from "@/lib/camp-follow-ups";
import { PageLoader, LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyStateLux, StatCardLux, luxSurface } from "@/components/shared/lux";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { FollowUpBadge } from "@/components/rops-camp/FollowUpBadge";

// ─── Types (the shape GET /api/camp-follow-ups returns) ─────────────────────

interface CamperRow {
  id: string;
  firstName: string;
  lastName: string;
  gender: string | null;
  churchOrSchool: string | null;
  phone: string | null;
  parentName: string | null;
  parentRelationship: string | null;
  parentAltPhone: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  paymentStatus: string;
  paymentAmount: number | null;
  payReference: string;
  paymentMarkedAt: string | null;
  sponsorName: string | null;
  sponsored: boolean;
  createdAt: string;
  followUp: FollowUpSummary;
}

interface CallerOption {
  id: string;
  name: string;
}

interface FollowUpData {
  viewer: { uid: string; name: string; canManage: boolean };
  registrations: CamperRow[];
  calls: FollowUpCall[];
  callers: CallerOption[] | null;
}

type Filter =
  | "all"
  | FollowUpBucket
  | "OWES"
  | "NEEDS"
  | "FLAGGED"
  | "TO_REVIEW";

const UNASSIGNED = "__none__";

// ─── Small helpers ──────────────────────────────────────────────────────────

function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/** wa.me link for a Zambian number written locally (0977…) or with +260. */
function whatsappHref(phone: string): string | null {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0") && digits.length === 10) digits = `260${digits.slice(1)}`;
  if (digits.length < 11) return null;
  return `https://wa.me/${digits}`;
}

function money(amount: number, currency: string): string {
  return `${currency} ${amount.toLocaleString()}`;
}

function relative(iso: string | null): string {
  if (!iso) return "";
  return formatDistanceToNow(new Date(iso), { addSuffix: true });
}

function niceDate(isoDate: string | null): string {
  if (!isoDate) return "";
  try {
    return format(parseISO(isoDate), "EEE d MMM");
  } catch {
    return isoDate;
  }
}



// ─── Page ───────────────────────────────────────────────────────────────────

export default function CampFollowUpPage() {
  const { loading, canCall } = useCampFollowUpAccess();
  if (loading) return <PageLoader />;
  if (!canCall) {
    return (
      <EmptyStateLux
        icon={PhoneCall}
        tone="clay"
        title="Access Denied"
        description="You haven't been given access to the camp follow-up call list. Ask the Chairperson to add you."
        className="min-h-[60vh] justify-center"
      />
    );
  }
  return <FollowUpInner />;
}

function FollowUpInner() {
  const { toast } = useToast();
  const camp = getCamp(DEFAULT_CAMP_ID)!;

  const [data, setData] = useState<FollowUpData | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"mine" | "all" | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [logging, setLogging] = useState<CamperRow | null>(null);
  const [reviewing, setReviewing] = useState<CamperRow | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [assigningId, setAssigningId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchWithAuth(`/api/camp-follow-ups?campId=${DEFAULT_CAMP_ID}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load");
      setData(json);
    } catch (err) {
      toast({
        title: "Couldn't load the call list",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const rows = useMemo(() => data?.registrations ?? [], [data]);
  const viewer = data?.viewer;
  const canManage = viewer?.canManage ?? false;

  const mine = useMemo(
    () => rows.filter((r) => viewer && r.followUp.assignedToUid === viewer.uid),
    [rows, viewer]
  );

  // Callers land on their own list once they have one; admins on everyone.
  const effectiveView: "mine" | "all" =
    view ?? (!canManage && mine.length > 0 ? "mine" : "all");

  const callsByReg = useMemo(() => {
    const map = new Map<string, FollowUpCall[]>();
    for (const c of data?.calls ?? []) {
      const list = map.get(c.registrationId) ?? [];
      list.push(c);
      map.set(c.registrationId, list);
    }
    return map;
  }, [data]);

  const base = effectiveView === "mine" ? mine : rows;

  const stats = useMemo(() => {
    const count = (b: FollowUpBucket) =>
      base.filter((r) => followUpBucket(r.followUp) === b).length;
    return {
      total: base.length,
      called: base.filter((r) => r.followUp.callCount > 0).length,
      notCalled: count("NOT_CALLED"),
      unreached: count("UNREACHED"),
      coming: count("COMING"),
      notComing: count("NOT_COMING"),
      unsure: count("UNSURE"),
      toReview: base.filter((r) => needsReview(r.followUp)).length,
      flagged: base.filter((r) => r.followUp.flagged && !r.followUp.reviewed).length,
    };
  }, [base]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return base.filter((r) => {
      const f = r.followUp;
      switch (filter) {
        case "all":
          break;
        case "OWES":
          if (r.paymentStatus === "PAID" || r.sponsored) return false;
          break;
        case "NEEDS":
          if (!f.needs) return false;
          break;
        case "FLAGGED":
          if (!f.flagged) return false;
          break;
        case "TO_REVIEW":
          if (!needsReview(f)) return false;
          break;
        default:
          if (followUpBucket(f) !== filter) return false;
      }
      if (!q) return true;
      const hay = `${r.firstName} ${r.lastName} ${r.phone ?? ""} ${r.parentName ?? ""} ${
        r.parentAltPhone ?? ""
      } ${r.churchOrSchool ?? ""} ${f.assignedToName ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [base, filter, search]);

  const callerLoads = useMemo(() => {
    const loads = new Map<string, number>();
    for (const r of rows) {
      const uid = r.followUp.assignedToUid;
      if (uid) loads.set(uid, (loads.get(uid) ?? 0) + 1);
    }
    return loads;
  }, [rows]);

  const unassignedCount = rows.filter((r) => !r.followUp.assignedToUid).length;

  const toggleExpanded = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const assignOne = async (row: CamperRow, callerUid: string | null) => {
    setAssigningId(row.id);
    try {
      const res = await fetchWithAuth(`/api/camp-follow-ups/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignments: [{ registrationId: row.id, callerUid }] }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      await load();
    } catch (err) {
      toast({
        title: "Couldn't change the caller",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setAssigningId(null);
    }
  };

  const deleteCall = async (call: FollowUpCall) => {
    if (!window.confirm("Remove this call from the log?")) return;
    try {
      const res = await fetchWithAuth(`/api/camp-follow-ups/calls?id=${call.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Failed");
      toast({ title: "Call removed" });
      await load();
    } catch (err) {
      toast({
        title: "Couldn't remove the call",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    }
  };

  if (!data && loading) return <PageLoader />;

  const filterOptions: { value: Filter; label: string }[] = [
    { value: "all", label: "Everyone" },
    { value: "NOT_CALLED", label: "Not called yet" },
    { value: "UNREACHED", label: "Couldn't reach" },
    { value: "COMING", label: "Coming" },
    { value: "NOT_COMING", label: "Not coming" },
    { value: "UNSURE", label: "Not sure yet" },
    { value: "OWES", label: "Not paid (per app)" },
    { value: "NEEDS", label: "Need something" },
    { value: "FLAGGED", label: "Flagged" },
    ...(canManage ? [{ value: "TO_REVIEW" as Filter, label: "To review" }] : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        icon={PhoneCall}
        tone="teal"
        backHref={canManage ? "/manage/rops-camp" : undefined}
        title="Follow-up calls"
        description={`${camp.name} · phone every camper and record what they tell you`}
        actions={
          <>
            {canManage && (
              <Button
                variant="gold"
                className="flex-1 rounded-xl sm:flex-none"
                onClick={() => setAssignOpen(true)}
              >
                <UsersRound className="mr-2 h-4 w-4" />
                Assign callers
              </Button>
            )}
            <Button
              variant="outline"
              className="flex-1 rounded-xl sm:flex-none"
              onClick={load}
              disabled={loading}
            >
              <RefreshCw className={cn("mr-2 h-4 w-4", loading && "animate-spin")} />
              Refresh
            </Button>
          </>
        }
      />

      {/* Call guide — what to ask, so every caller covers the same ground. */}
      <div className={cn("p-4 sm:p-5", luxSurface)}>
        <button
          type="button"
          className="flex w-full items-center justify-between text-left"
          onClick={() => setGuideOpen((o) => !o)}
        >
          <span className="flex items-center gap-2 font-display text-base font-semibold text-clay-700">
            <CircleHelp className="h-5 w-5 text-teal" />
            What to ask on each call
          </span>
          {guideOpen ? (
            <ChevronUp className="h-4 w-4 text-clay-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-clay-400" />
          )}
        </button>
        {guideOpen && (
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-clay-700">
            <li>
              Greet them, say you&rsquo;re calling from the ROPs Camp team, and confirm
              you&rsquo;re speaking to the camper or their parent/guardian.
            </li>
            <li>
              <strong>Are they still coming</strong> to camp (
              {format(parseISO(camp.startDate), "d")}–
              {format(parseISO(camp.endDate), "d MMMM")} at {camp.venue})?
            </li>
            <li>
              <strong>Payment.</strong> Each card shows what the app has. If it says
              paid, just thank them. If not: have they paid in full, paid part (how
              much?), or not yet — and <strong>when will they pay</strong>? Remind them
              to send it to <strong>{CAMP_PAYMENT_NUMBER}</strong> quoting the
              reference on the card. The fee is {money(camp.fee, camp.currency)}.
            </li>
            <li>
              <strong>Do they need anything?</strong> Transport, drop-off, help with the
              fee, what to pack, health needs we should know about…
            </li>
            <li>
              Log the call straight away. If they didn&rsquo;t pick up, log that too —
              then try again later. Tick &ldquo;Flag for the Chairperson&rdquo; for anything
              that needs a decision.
            </li>
          </ol>
        )}
      </div>

      {canManage && data?.callers && (
        <CallerStrip
          callers={data.callers}
          rows={rows}
          unassigned={unassignedCount}
          onAssign={() => setAssignOpen(true)}
        />
      )}

      {/* Views + stats */}
      <div className="flex flex-wrap gap-2">
        <ViewButton
          active={effectiveView === "mine"}
          onClick={() => setView("mine")}
          label="My list"
          count={mine.length}
        />
        <ViewButton
          active={effectiveView === "all"}
          onClick={() => setView("all")}
          label="All campers"
          count={rows.length}
        />
      </div>

      {effectiveView === "mine" && mine.length === 0 && (
        <p className="rounded-xl border border-dashed border-clay-200 bg-cream/40 p-4 text-sm text-clay-600">
          No campers have been assigned to you yet. You can still call anyone from{" "}
          <button
            type="button"
            className="font-medium text-teal underline"
            onClick={() => setView("all")}
          >
            All campers
          </button>
          .
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-6">
        <FilterStat onClick={() => setFilter("NOT_CALLED")}>
          <StatCardLux
            icon={PhoneCall}
            tone="teal"
            label="Called"
            value={`${stats.called} / ${stats.total}`}
            hint={`${stats.notCalled} still to call`}
            accent="bg-teal"
          />
        </FilterStat>
        <FilterStat onClick={() => setFilter("COMING")}>
          <StatCardLux
            icon={CheckCircle2}
            tone="emerald"
            label="Coming"
            value={stats.coming}
            hint="confirmed on the phone"
            accent="bg-green-500"
          />
        </FilterStat>
        <FilterStat onClick={() => setFilter("NOT_COMING")}>
          <StatCardLux
            icon={UserX}
            tone="rose"
            label="Not coming"
            value={stats.notComing}
            hint="told us they won't make it"
            accent="bg-red-400"
            highlight={stats.notComing > 0}
          />
        </FilterStat>
        <FilterStat onClick={() => setFilter("UNSURE")}>
          <StatCardLux
            icon={CircleHelp}
            tone="blue"
            label="Not sure"
            value={stats.unsure}
            hint="call again closer to camp"
            accent="bg-blue-400"
          />
        </FilterStat>
        <FilterStat onClick={() => setFilter("UNREACHED")}>
          <StatCardLux
            icon={PhoneOff}
            tone="amber"
            label="Not reached"
            value={stats.unreached}
            hint="no answer / phone off"
            accent="bg-gold"
          />
        </FilterStat>
        {canManage ? (
          <FilterStat onClick={() => setFilter("TO_REVIEW")}>
            <StatCardLux
              icon={ClipboardCheck}
              tone="gold"
              label="To review"
              value={stats.toReview}
              hint={stats.flagged ? `${stats.flagged} flagged by callers` : "new answers to look at"}
              accent="bg-gold"
              highlight={stats.flagged > 0}
            />
          </FilterStat>
        ) : (
          <FilterStat onClick={() => setFilter("FLAGGED")}>
            <StatCardLux
              icon={Flag}
              tone="gold"
              label="Flagged"
              value={stats.flagged}
              hint="waiting for the Chairperson"
              accent="bg-gold"
            />
          </FilterStat>
        )}
      </div>

      {/* List */}
      <div className={luxSurface}>
        <div className="flex flex-col gap-3 border-b border-clay-100/80 p-4 sm:p-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal/10 text-teal">
              <Users className="h-5 w-5" />
            </span>
            <h2 className="font-display text-lg font-semibold text-clay-700">
              {effectiveView === "mine" ? "Your campers" : "All campers"}{" "}
              <span className="text-sm font-normal text-clay-400">({filtered.length})</span>
            </h2>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-auto">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-clay-400" />
              <Input
                placeholder="Search name, phone, church..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-11 w-full rounded-xl pl-9 sm:w-[240px]"
              />
            </div>
            <Select value={filter} onValueChange={(v) => setFilter(v as Filter)}>
              <SelectTrigger className="h-11 w-full rounded-xl sm:w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {filterOptions.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="p-3 sm:p-5">
          {loading && !data ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner />
            </div>
          ) : filtered.length === 0 ? (
            <EmptyStateLux
              icon={Search}
              tone="teal"
              title={rows.length === 0 ? "No registrations yet" : "Nobody here"}
              description={
                rows.length === 0
                  ? "Campers will appear here once they register."
                  : "No campers match this view and filter."
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {filtered.map((row) => (
                <CamperCard
                  key={row.id}
                  row={row}
                  camp={camp}
                  calls={callsByReg.get(row.id) ?? []}
                  viewerUid={viewer?.uid ?? ""}
                  canManage={canManage}
                  callers={data?.callers ?? null}
                  assigning={assigningId === row.id}
                  expanded={expanded.has(row.id)}
                  onToggleHistory={() => toggleExpanded(row.id)}
                  onLog={() => setLogging(row)}
                  onReview={() => setReviewing(row)}
                  onAssign={(uid) => assignOne(row, uid)}
                  onDeleteCall={deleteCall}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {logging && (
        <LogCallDialog
          row={logging}
          camp={camp}
          onClose={() => setLogging(null)}
          onSaved={async () => {
            setLogging(null);
            await load();
          }}
        />
      )}

      {reviewing && (
        <ReviewDialog
          row={reviewing}
          camp={camp}
          calls={callsByReg.get(reviewing.id) ?? []}
          onClose={() => setReviewing(null)}
          onSaved={async () => {
            setReviewing(null);
            await load();
          }}
        />
      )}

      {assignOpen && data?.callers && (
        <AssignDialog
          rows={rows}
          callers={data.callers}
          loads={callerLoads}
          onClose={() => setAssignOpen(false)}
          onSaved={async () => {
            setAssignOpen(false);
            await load();
          }}
        />
      )}
    </div>
  );
}

/** A stat card that filters the list below when tapped. */
function FilterStat({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="block w-full rounded-3xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
    >
      {children}
    </button>
  );
}

function ViewButton({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full border px-4 py-2 text-sm font-medium transition-colors",
        active
          ? "border-teal bg-teal text-white"
          : "border-clay-200 bg-white text-clay-600 hover:bg-cream"
      )}
    >
      {label} <span className={active ? "text-white/80" : "text-clay-400"}>({count})</span>
    </button>
  );
}

// ─── Caller strip (admins) ──────────────────────────────────────────────────

function CallerStrip({
  callers,
  rows,
  unassigned,
  onAssign,
}: {
  callers: CallerOption[];
  rows: CamperRow[];
  unassigned: number;
  onAssign: () => void;
}) {
  const progress = useMemo(() => {
    const map = new Map<string, { name: string; assigned: number; called: number }>();
    for (const r of rows) {
      const f = r.followUp;
      if (!f.assignedToUid) continue;
      const entry = map.get(f.assignedToUid) ?? {
        name: f.assignedToName ?? callers.find((c) => c.id === f.assignedToUid)?.name ?? "Unknown",
        assigned: 0,
        called: 0,
      };
      entry.assigned += 1;
      if (f.callCount > 0) entry.called += 1;
      map.set(f.assignedToUid, entry);
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [rows, callers]);

  return (
    <div className={cn("p-4 sm:p-5", luxSurface)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-clay-400">
          Callers&rsquo; progress
        </p>
        {unassigned > 0 && (
          <button
            type="button"
            onClick={onAssign}
            className="text-xs font-medium text-amber-700 underline"
          >
            {unassigned} camper{unassigned === 1 ? "" : "s"} not assigned to anyone
          </button>
        )}
      </div>
      {progress.length === 0 ? (
        <p className="mt-2 text-sm text-clay-500">
          No calls assigned yet. Use <strong>Assign callers</strong> to share the campers
          out among the team ({callers.length} people can make calls).
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {progress.map((p) => (
            <div
              key={p.name}
              className="rounded-xl border border-clay-100 bg-white/70 px-3 py-2 text-sm"
            >
              <span className="font-medium text-clay-800">{p.name}</span>
              <span className="ml-2 text-clay-500">
                {p.called}/{p.assigned} called
              </span>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-clay-100">
                <div
                  className="h-full rounded-full bg-teal"
                  style={{ width: `${p.assigned ? (p.called / p.assigned) * 100 : 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Camper card ────────────────────────────────────────────────────────────

function AppPaymentLine({
  row,
  camp,
}: {
  row: CamperRow;
  camp: { fee: number; currency: string };
}) {
  if (row.sponsored) {
    return (
      <span className="text-teal-dark">
        Sponsored{row.sponsorName ? ` by ${row.sponsorName}` : ""} — nothing to pay
      </span>
    );
  }
  if (row.paymentStatus === "PAID") {
    return (
      <span className="text-green-700">
        Paid {money(row.paymentAmount ?? camp.fee, camp.currency)}
        {row.paymentMarkedAt ? ` · confirmed ${format(new Date(row.paymentMarkedAt), "d MMM")}` : ""}
      </span>
    );
  }
  if (row.paymentStatus === "REFUNDED") {
    return <span className="text-clay-600">Refunded</span>;
  }
  return (
    <span className="text-amber-700">
      Not paid
      {row.paymentAmount ? ` (${money(row.paymentAmount, camp.currency)} recorded)` : ""} ·
      ref <span className="font-mono">{row.payReference}</span>
    </span>
  );
}

function PhoneLinks({ phone }: { phone: string }) {
  const wa = whatsappHref(phone);
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      <a
        href={telHref(phone)}
        className="inline-flex items-center gap-1 font-medium text-teal-dark underline-offset-2 hover:underline"
      >
        <Phone className="h-3.5 w-3.5" />
        {phone}
      </a>
      {wa && (
        <a
          href={wa}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs text-clay-500 hover:text-green-700"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          WhatsApp
        </a>
      )}
    </span>
  );
}

function CamperCard({
  row,
  camp,
  calls,
  viewerUid,
  canManage,
  callers,
  assigning,
  expanded,
  onToggleHistory,
  onLog,
  onReview,
  onAssign,
  onDeleteCall,
}: {
  row: CamperRow;
  camp: { fee: number; currency: string };
  calls: FollowUpCall[];
  viewerUid: string;
  canManage: boolean;
  callers: CallerOption[] | null;
  assigning: boolean;
  expanded: boolean;
  onToggleHistory: () => void;
  onLog: () => void;
  onReview: () => void;
  onAssign: (uid: string | null) => void;
  onDeleteCall: (call: FollowUpCall) => void;
}) {
  const f = row.followUp;
  const isMine = f.assignedToUid === viewerUid;

  return (
    <div
      className={cn(
        "flex flex-col rounded-2xl border bg-white/70 p-4",
        f.flagged && !f.reviewed ? "border-gold" : "border-clay-100/80"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate font-medium text-clay-800">
            {row.firstName} {row.lastName}
          </div>
          <div className="mt-0.5 truncate text-xs text-clay-500">
            {row.churchOrSchool || "—"}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
          <FollowUpBadge followUp={f} />
          {f.flagged && !f.reviewed && (
            <Badge className="bg-gold/20 text-gold-dark hover:bg-gold/20">
              <Flag className="mr-1 h-3 w-3" />
              Flagged
            </Badge>
          )}
        </div>
      </div>

      <dl className="mt-3 space-y-1.5 text-xs">
        <div className="flex gap-2">
          <dt className="w-20 shrink-0 text-clay-400">Phone</dt>
          <dd className="min-w-0 flex-1">
            {row.phone ? <PhoneLinks phone={row.phone} /> : "—"}
          </dd>
        </div>
        {(row.parentName || row.parentAltPhone) && (
          <div className="flex gap-2">
            <dt className="w-20 shrink-0 text-clay-400">Guardian</dt>
            <dd className="min-w-0 flex-1 text-clay-700">
              {row.parentName ?? "—"}
              {row.parentRelationship ? ` (${row.parentRelationship})` : ""}
              {row.parentAltPhone && (
                <span className="mt-0.5 block">
                  <PhoneLinks phone={row.parentAltPhone} />
                </span>
              )}
            </dd>
          </div>
        )}
        {f.callCount > 0 && f.attendance === null && row.emergencyContactPhone && (
          <div className="flex gap-2">
            <dt className="w-20 shrink-0 text-clay-400">Emergency</dt>
            <dd className="min-w-0 flex-1 text-clay-700">
              {row.emergencyContactName ?? "—"}
              <span className="mt-0.5 block">
                <PhoneLinks phone={row.emergencyContactPhone} />
              </span>
            </dd>
          </div>
        )}
        <div className="flex gap-2">
          <dt className="w-20 shrink-0 text-clay-400">App shows</dt>
          <dd className="min-w-0 flex-1">
            <AppPaymentLine row={row} camp={camp} />
          </dd>
        </div>
      </dl>

      {/* What the calls found out */}
      {f.callCount > 0 && (
        <div className="mt-3 space-y-1 rounded-xl bg-cream/60 p-3 text-xs text-clay-700">
          {f.payment && (
            <div>
              <span className="text-clay-400">Payment: </span>
              {PAYMENT_LABELS[f.payment]}
              {f.payment === "PAID_PART" && f.amountPaid !== null
                ? ` — ${money(f.amountPaid, camp.currency)} so far`
                : ""}
              {f.expectedPaymentDate ? (
                <span className="font-medium"> · will pay by {niceDate(f.expectedPaymentDate)}</span>
              ) : null}
            </div>
          )}
          {f.needs && (
            <div>
              <span className="text-clay-400">Needs: </span>
              {f.needs}
            </div>
          )}
          {f.lastNotes && (
            <div className="whitespace-pre-wrap break-words">
              <span className="text-clay-400">Notes: </span>
              {f.lastNotes}
            </div>
          )}
          <div className="text-clay-500">
            {f.callCount} call{f.callCount === 1 ? "" : "s"} · last:{" "}
            {f.lastOutcome ? OUTCOME_LABELS[f.lastOutcome] : "—"}
            {f.lastCallByName ? ` by ${f.lastCallByName}` : ""} {relative(f.lastCallAt)}
          </div>
          {canManage && f.reviewed && (
            <div className="border-t border-clay-200/70 pt-1 text-green-800">
              <ClipboardCheck className="mr-1 inline h-3.5 w-3.5" />
              Reviewed by {f.reviewedByName ?? "admin"}
              {f.reviewNote ? `: ${f.reviewNote}` : ""}
            </div>
          )}
        </div>
      )}

      {/* Who is calling */}
      <div className="mt-3 flex items-center gap-2 text-xs text-clay-500">
        <span className="shrink-0">Caller:</span>
        {canManage && callers ? (
          <Select
            value={f.assignedToUid ?? UNASSIGNED}
            onValueChange={(v) => onAssign(v === UNASSIGNED ? null : v)}
            disabled={assigning}
          >
            <SelectTrigger className="h-8 w-full max-w-[220px] rounded-lg text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={UNASSIGNED}>Not assigned</SelectItem>
              {/* Keep a caller who has since lost access selectable as-is. */}
              {f.assignedToUid && !callers.some((c) => c.id === f.assignedToUid) && (
                <SelectItem value={f.assignedToUid}>{f.assignedToName ?? "Unknown"}</SelectItem>
              )}
              {callers.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <span className={cn("font-medium", isMine ? "text-teal-dark" : "text-clay-700")}>
            {isMine ? "You" : f.assignedToName ?? "Not assigned"}
          </span>
        )}
      </div>

      {expanded && (
        <CallHistory
          calls={calls}
          camp={camp}
          viewerUid={viewerUid}
          canManage={canManage}
          onDelete={onDeleteCall}
        />
      )}

      <div className="flex-1" />
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-clay-100/80 pt-3">
        <Button size="sm" variant="teal" className="flex-1 rounded-lg" onClick={onLog}>
          <PhoneCall className="mr-1.5 h-4 w-4" />
          Log call
        </Button>
        {canManage && f.callCount > 0 && (
          <Button
            size="sm"
            variant={needsReview(f) ? "gold" : "outline"}
            className="rounded-lg"
            onClick={onReview}
          >
            <ClipboardCheck className="mr-1.5 h-4 w-4" />
            {needsReview(f) ? "Review" : "Reviewed"}
          </Button>
        )}
        {calls.length > 0 && (
          <Button size="sm" variant="ghost" className="rounded-lg" onClick={onToggleHistory}>
            History ({calls.length})
            {expanded ? (
              <ChevronUp className="ml-1 h-4 w-4" />
            ) : (
              <ChevronDown className="ml-1 h-4 w-4" />
            )}
          </Button>
        )}
      </div>
    </div>
  );
}

function CallHistory({
  calls,
  camp,
  viewerUid,
  canManage,
  onDelete,
}: {
  calls: FollowUpCall[];
  camp: { currency: string };
  viewerUid: string;
  canManage: boolean;
  onDelete?: (call: FollowUpCall) => void;
}) {
  if (calls.length === 0) {
    return <p className="mt-3 text-xs text-clay-500">No calls logged yet.</p>;
  }
  return (
    <ol className="mt-3 space-y-2">
      {calls.map((c) => (
        <li key={c.id} className="rounded-xl border border-clay-100 bg-white p-3 text-xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="font-medium text-clay-800">{OUTCOME_LABELS[c.outcome]}</span>
              <span className="text-clay-500">
                {" "}
                · {c.callerName} · {format(new Date(c.createdAt), "d MMM, HH:mm")}
              </span>
            </div>
            {onDelete && (canManage || c.callerUid === viewerUid) && (
              <button
                type="button"
                onClick={() => onDelete(c)}
                className="text-clay-400 hover:text-red-600"
                aria-label="Remove this call"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {(c.attendance || c.payment) && (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {c.attendance && (
                <Badge variant="outline" className="text-[11px]">
                  {ATTENDANCE_LABELS[c.attendance]}
                </Badge>
              )}
              {c.payment && (
                <Badge variant="outline" className="text-[11px]">
                  {PAYMENT_LABELS[c.payment]}
                  {c.amountPaid !== null ? ` · ${money(c.amountPaid, camp.currency)}` : ""}
                  {c.expectedPaymentDate ? ` · by ${niceDate(c.expectedPaymentDate)}` : ""}
                </Badge>
              )}
              {c.flagged && (
                <Badge className="bg-gold/20 text-[11px] text-gold-dark hover:bg-gold/20">
                  Flagged
                </Badge>
              )}
            </div>
          )}
          {c.needs && (
            <p className="mt-1 text-clay-700">
              <span className="text-clay-400">Needs: </span>
              {c.needs}
            </p>
          )}
          {c.notes && (
            <p className="mt-1 whitespace-pre-wrap break-words text-clay-700">{c.notes}</p>
          )}
        </li>
      ))}
    </ol>
  );
}

// ─── Log a call ─────────────────────────────────────────────────────────────

function ChoiceChips<T extends string>({
  options,
  labels,
  value,
  onChange,
}: {
  options: readonly T[];
  labels: Record<T, string>;
  value: T | null;
  onChange: (value: T | null) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(value === o ? null : o)}
          className={cn(
            "rounded-full border px-3 py-1.5 text-sm transition-colors",
            value === o
              ? "border-teal bg-teal text-white"
              : "border-clay-200 bg-white text-clay-700 hover:bg-cream"
          )}
        >
          {labels[o]}
        </button>
      ))}
    </div>
  );
}

function LogCallDialog({
  row,
  camp,
  onClose,
  onSaved,
}: {
  row: CamperRow;
  camp: { fee: number; currency: string };
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const [outcome, setOutcome] = useState<FollowUpOutcome | null>(null);
  const [attendance, setAttendance] = useState<FollowUpAttendance | null>(null);
  const [payment, setPayment] = useState<FollowUpPayment | null>(null);
  const [amountPaid, setAmountPaid] = useState("");
  const [payBy, setPayBy] = useState("");
  const [needs, setNeeds] = useState("");
  const [notes, setNotes] = useState("");
  const [flagged, setFlagged] = useState(false);
  const [saving, setSaving] = useState(false);

  const reached = outcome === "REACHED";
  const appPaid = row.paymentStatus === "PAID" || row.sponsored;
  const prev = row.followUp;

  const save = async () => {
    if (!outcome) return;
    setSaving(true);
    try {
      const res = await fetchWithAuth(`/api/camp-follow-ups/calls`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationId: row.id,
          outcome,
          attendance: reached ? attendance : null,
          payment: reached ? payment : null,
          amountPaid: reached && payment === "PAID_PART" ? amountPaid : null,
          expectedPaymentDate:
            reached && (payment === "PAID_PART" || payment === "NOT_PAID") ? payBy : null,
          needs: reached ? needs : null,
          notes,
          flagged,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      toast({
        title: "Call logged",
        description: `${row.firstName} ${row.lastName} · ${OUTCOME_LABELS[outcome]}`,
      });
      onSaved();
    } catch (err) {
      toast({
        title: "Couldn't save the call",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            Log a call — {row.firstName} {row.lastName}
          </DialogTitle>
          <DialogDescription>
            {row.phone ? (
              <>
                <a href={telHref(row.phone)} className="font-medium text-teal-dark underline">
                  {row.phone}
                </a>
                {row.parentName ? ` · ${row.parentName}` : ""}
              </>
            ) : (
              "No phone number on file"
            )}
            {prev.callCount > 0 && (
              <span className="mt-1 block text-xs">
                Already called {prev.callCount}×
                {prev.attendance ? ` · last answer: ${ATTENDANCE_LABELS[prev.attendance]}` : ""}
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[62vh] space-y-5 overflow-y-auto pr-1">
          <div className="space-y-2">
            <Label>How did the call go?</Label>
            <ChoiceChips
              options={FOLLOW_UP_OUTCOMES}
              labels={OUTCOME_LABELS}
              value={outcome}
              onChange={setOutcome}
            />
          </div>

          {reached && (
            <>
              <div className="space-y-2">
                <Label>Are they coming to camp?</Label>
                <ChoiceChips
                  options={FOLLOW_UP_ATTENDANCE}
                  labels={{
                    COMING: "Yes, confirmed",
                    NOT_COMING: "No, not coming",
                    UNSURE: "Not sure yet",
                  }}
                  value={attendance}
                  onChange={setAttendance}
                />
              </div>

              <div className="space-y-2">
                <Label>Payment</Label>
                <p
                  className={cn(
                    "rounded-lg px-3 py-2 text-xs",
                    appPaid ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-800"
                  )}
                >
                  The app shows: <AppPaymentLine row={row} camp={camp} />.{" "}
                  {appPaid
                    ? "Just confirm it with them."
                    : `Ask what they've paid. Payments go to ${CAMP_PAYMENT_NUMBER}.`}
                </p>
                <ChoiceChips
                  options={FOLLOW_UP_PAYMENTS}
                  labels={{
                    PAID_FULL: `Paid in full (${money(camp.fee, camp.currency)})`,
                    PAID_PART: "Paid part",
                    NOT_PAID: "Not paid yet",
                  }}
                  value={payment}
                  onChange={setPayment}
                />
                {payment === "PAID_PART" && (
                  <div className="space-y-1">
                    <Label htmlFor="fu-amount" className="text-xs text-clay-600">
                      How much have they paid so far? ({camp.currency})
                    </Label>
                    <Input
                      id="fu-amount"
                      type="number"
                      min={0}
                      inputMode="decimal"
                      value={amountPaid}
                      onChange={(e) => setAmountPaid(e.target.value)}
                      placeholder="e.g. 200"
                    />
                  </div>
                )}
                {(payment === "PAID_PART" || payment === "NOT_PAID") && (
                  <div className="space-y-1">
                    <Label htmlFor="fu-payby" className="text-xs text-clay-600">
                      When do they say they&rsquo;ll pay{payment === "PAID_PART" ? " the rest" : ""}?
                    </Label>
                    <Input
                      id="fu-payby"
                      type="date"
                      value={payBy}
                      onChange={(e) => setPayBy(e.target.value)}
                    />
                  </div>
                )}
                {payment === "PAID_FULL" && !appPaid && (
                  <p className="text-xs text-clay-500">
                    The app doesn&rsquo;t have their payment yet — ask them to send the proof
                    of payment to {CAMP_PAYMENT_NUMBER} so it can be confirmed.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="fu-needs">Do they need anything?</Label>
                <Textarea
                  id="fu-needs"
                  rows={2}
                  value={needs}
                  onChange={(e) => setNeeds(e.target.value)}
                  placeholder="Transport, help with the fee, packing list, health needs…"
                />
              </div>
            </>
          )}

          {outcome && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="fu-notes">
                  {reached ? "Notes from the conversation" : "Notes (optional)"}
                </Label>
                <Textarea
                  id="fu-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    reached
                      ? "Who you spoke to and anything else they said"
                      : "e.g. Rang twice, will try again after 6pm"
                  }
                />
              </div>

              <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-clay-200 p-3 text-sm">
                <Checkbox
                  checked={flagged}
                  onCheckedChange={(v) => setFlagged(v === true)}
                  className="mt-0.5"
                />
                <span>
                  <span className="font-medium text-clay-800">Flag for the Chairperson</span>
                  <span className="block text-xs text-clay-500">
                    Something here needs a decision — a request, a problem, a refund…
                  </span>
                </span>
              </label>
            </>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="teal" onClick={save} disabled={saving || !outcome}>
            {saving ? "Saving..." : "Save call"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Review (camp admins) ───────────────────────────────────────────────────

function ReviewDialog({
  row,
  camp,
  calls,
  onClose,
  onSaved,
}: {
  row: CamperRow;
  camp: { fee: number; currency: string };
  calls: FollowUpCall[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const f = row.followUp;
  const [note, setNote] = useState(f.reviewNote ?? "");
  const [saving, setSaving] = useState(false);

  const save = async (reviewed: boolean) => {
    setSaving(true);
    try {
      const res = await fetchWithAuth(`/api/camp-follow-ups/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ registrationId: row.id, reviewed, note }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      toast({
        title: reviewed ? "Marked as reviewed" : "Back on the review list",
        description: `${row.firstName} ${row.lastName}`,
      });
      onSaved();
    } catch (err) {
      toast({
        title: "Couldn't save the review",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            Review — {row.firstName} {row.lastName}
          </DialogTitle>
          <DialogDescription>
            {row.churchOrSchool ? `${row.churchOrSchool} · ` : ""}
            App: <AppPaymentLine row={row} camp={camp} />
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <FollowUpBadge followUp={f} />
            {f.payment && (
              <Badge variant="outline">
                {PAYMENT_LABELS[f.payment]}
                {f.amountPaid !== null ? ` · ${money(f.amountPaid, camp.currency)}` : ""}
                {f.expectedPaymentDate ? ` · by ${niceDate(f.expectedPaymentDate)}` : ""}
              </Badge>
            )}
          </div>
          {f.payment === "PAID_FULL" && row.paymentStatus !== "PAID" && !row.sponsored && (
            <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              They say they&rsquo;ve paid in full but the app still shows them unpaid. Check
              the proof of payment, then mark them paid on the Registrations page.
            </p>
          )}

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-clay-500">
              Calls
            </p>
            <CallHistory calls={calls} camp={camp} viewerUid="" canManage={false} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="fu-review-note">Decision / next step</Label>
            <Textarea
              id="fu-review-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Give them until Friday · Offer a sponsor · Release the spot"
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          {f.reviewed && (
            <Button
              variant="ghost"
              className="sm:mr-auto"
              onClick={() => save(false)}
              disabled={saving}
            >
              Un-review
            </Button>
          )}
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="gold" onClick={() => save(true)} disabled={saving}>
            {saving ? "Saving..." : f.reviewed ? "Save note" : "Mark reviewed"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Assign callers (camp admins) ───────────────────────────────────────────

function AssignDialog({
  rows,
  callers,
  loads,
  onClose,
  onSaved,
}: {
  rows: CamperRow[];
  callers: CallerOption[];
  loads: Map<string, number>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(callers.filter((c) => loads.has(c.id)).map((c) => c.id))
  );
  const [scope, setScope] = useState<"unassigned" | "all">("unassigned");
  const [saving, setSaving] = useState(false);

  const unassigned = rows.filter((r) => !r.followUp.assignedToUid);
  const targets = scope === "unassigned" ? unassigned : rows;

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  /**
   * Share the targets out so everyone ends up with about the same number.
   * When only topping up the unassigned, people who already have campers get
   * fewer new ones. Campers from the same church/school stay together where
   * the order allows, so one caller handles a group's questions.
   */
  const plan = useMemo(() => {
    const chosen = callers.filter((c) => selected.has(c.id));
    if (chosen.length === 0) return [];
    const load = new Map(
      chosen.map((c) => [c.id, scope === "unassigned" ? loads.get(c.id) ?? 0 : 0])
    );
    const ordered = [...targets].sort((a, b) =>
      `${a.churchOrSchool ?? ""} ${a.lastName}`.localeCompare(
        `${b.churchOrSchool ?? ""} ${b.lastName}`
      )
    );
    // Hand out contiguous runs, always to whoever currently has the fewest.
    const totalAfter =
      ordered.length + Array.from(load.values()).reduce((s, n) => s + n, 0);
    const fairShare = Math.ceil(totalAfter / chosen.length);
    const out: { registrationId: string; callerUid: string }[] = [];
    let idx = 0;
    const byLoad = () =>
      [...chosen].sort((a, b) => (load.get(a.id)! - load.get(b.id)!) || a.name.localeCompare(b.name));
    for (const c of byLoad()) {
      const take = Math.max(0, fairShare - load.get(c.id)!);
      for (let i = 0; i < take && idx < ordered.length; i++, idx++) {
        out.push({ registrationId: ordered[idx].id, callerUid: c.id });
        load.set(c.id, load.get(c.id)! + 1);
      }
    }
    // Anyone left over (rounding) goes to the lightest loads.
    while (idx < ordered.length) {
      const c = byLoad()[0];
      out.push({ registrationId: ordered[idx].id, callerUid: c.id });
      load.set(c.id, load.get(c.id)! + 1);
      idx++;
    }
    return out;
  }, [callers, selected, scope, targets, loads]);

  const perCaller = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of plan) m.set(p.callerUid, (m.get(p.callerUid) ?? 0) + 1);
    return m;
  }, [plan]);

  const save = async () => {
    if (plan.length === 0) return;
    setSaving(true);
    try {
      const res = await fetchWithAuth(`/api/camp-follow-ups/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignments: plan }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      toast({
        title: "Calls assigned",
        description: `${json.updated} camper${json.updated === 1 ? "" : "s"} shared among ${
          perCaller.size
        } caller${perCaller.size === 1 ? "" : "s"}.`,
      });
      onSaved();
    } catch (err) {
      toast({
        title: "Couldn't assign the calls",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Assign callers</DialogTitle>
          <DialogDescription>
            Pick the people making calls and the campers are shared out evenly among them.
            You can still move a single camper to someone else from their card.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setScope("unassigned")}
              className={cn(
                "w-full rounded-xl border p-3 text-left text-sm transition-colors",
                scope === "unassigned" ? "border-gold bg-gold/10" : "border-clay-200 hover:bg-cream/60"
              )}
            >
              <div className="font-medium text-clay-800">
                Only campers not assigned yet ({unassigned.length})
              </div>
              <div className="text-xs text-clay-500">
                Keeps everyone&rsquo;s current list and tops it up.
              </div>
            </button>
            <button
              type="button"
              onClick={() => setScope("all")}
              className={cn(
                "w-full rounded-xl border p-3 text-left text-sm transition-colors",
                scope === "all" ? "border-gold bg-gold/10" : "border-clay-200 hover:bg-cream/60"
              )}
            >
              <div className="font-medium text-clay-800">Re-share everyone ({rows.length})</div>
              <div className="text-xs text-clay-500">
                Starts the split from scratch. Calls already logged are kept.
              </div>
            </button>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-clay-500">
                Callers ({selected.size} chosen)
              </p>
              <button
                type="button"
                className="text-xs text-teal underline"
                onClick={() =>
                  setSelected(
                    selected.size === callers.length
                      ? new Set()
                      : new Set(callers.map((c) => c.id))
                  )
                }
              >
                {selected.size === callers.length ? "Clear" : "Select all"}
              </button>
            </div>
            {callers.length === 0 ? (
              <p className="text-sm text-clay-500">
                Nobody has the calling permission yet. Add people to the ROPs Camp
                department, or grant &ldquo;Make Camp Follow-up Calls&rdquo; in Settings →
                Access Control.
              </p>
            ) : (
              <div className="space-y-1.5">
                {callers.map((c) => (
                  <label
                    key={c.id}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-clay-100 px-3 py-2 text-sm hover:bg-cream/50"
                  >
                    <span className="flex items-center gap-2">
                      <Checkbox
                        checked={selected.has(c.id)}
                        onCheckedChange={() => toggle(c.id)}
                      />
                      {c.name}
                    </span>
                    <span className="text-xs text-clay-500">
                      {scope === "unassigned" && loads.get(c.id)
                        ? `has ${loads.get(c.id)}`
                        : ""}
                      {perCaller.get(c.id) ? (
                        <span className="ml-1 font-medium text-teal-dark">
                          +{perCaller.get(c.id)}
                        </span>
                      ) : null}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="gold" onClick={save} disabled={saving || plan.length === 0}>
            {saving
              ? "Assigning..."
              : plan.length === 0
                ? "Assign"
                : `Assign ${plan.length} camper${plan.length === 1 ? "" : "s"}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
