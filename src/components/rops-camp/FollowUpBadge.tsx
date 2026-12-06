import { Badge } from "@/components/ui/badge";
import {
  followUpBucket,
  type FollowUpBucket,
  type FollowUpSummary,
} from "@/lib/camp-follow-ups";

const BUCKET_STYLE: Record<FollowUpBucket, { label: string; className: string }> = {
  NOT_CALLED: { label: "Not called yet", className: "bg-clay-100 text-clay-600 hover:bg-clay-100" },
  UNREACHED: { label: "Not reached", className: "bg-amber-100 text-amber-800 hover:bg-amber-100" },
  COMING: { label: "Coming", className: "bg-green-100 text-green-800 hover:bg-green-100" },
  NOT_COMING: { label: "Not coming", className: "bg-red-100 text-red-700 hover:bg-red-100" },
  UNSURE: { label: "Not sure yet", className: "bg-blue-50 text-blue-700 hover:bg-blue-50" },
};

/** Where a camper stands after the pre-camp follow-up calls. */
export function FollowUpBadge({
  followUp,
  prefix,
}: {
  followUp: FollowUpSummary;
  /** Optional lead-in, e.g. "Call:" on the registrations table. */
  prefix?: string;
}) {
  const style = BUCKET_STYLE[followUpBucket(followUp)];
  return (
    <Badge className={style.className}>
      {prefix ? `${prefix} ` : ""}
      {style.label}
    </Badge>
  );
}
