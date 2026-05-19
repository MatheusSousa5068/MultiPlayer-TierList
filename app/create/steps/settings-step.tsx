"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AGGREGATION_METHODS,
  PARTICIPANT_VISIBILITY,
} from "@/lib/schemas/tier-list";

const AGGREGATION_LABELS: Record<(typeof AGGREGATION_METHODS)[number], string> = {
  average_position: "Average position (snap to nearest tier)",
  weighted_score: "Weighted score (top tier = N points)",
  side_by_side: "Side by side (per-participant + consensus)",
};

const VISIBILITY_LABELS: Record<(typeof PARTICIPANT_VISIBILITY)[number], string> = {
  private: "Private — each participant sees only their own board",
  live_aggregate: "Live aggregate — everyone sees the running aggregate",
  vote_count: "Vote count — show only how many have voted",
};

export function SettingsStep({
  closesAt,
  onClosesAt,
  aggregation,
  onAggregation,
  visibility,
  onVisibility,
}: {
  closesAt: string;
  onClosesAt: (v: string) => void;
  aggregation: (typeof AGGREGATION_METHODS)[number];
  onAggregation: (v: (typeof AGGREGATION_METHODS)[number]) => void;
  visibility: (typeof PARTICIPANT_VISIBILITY)[number];
  onVisibility: (v: (typeof PARTICIPANT_VISIBILITY)[number]) => void;
}) {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="closes_at">Voting deadline</Label>
        <Input
          id="closes_at"
          type="datetime-local"
          value={closesAt}
          onChange={(e) => onClosesAt(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          You can also end voting early from the admin page.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="aggregation">Aggregation method</Label>
        <Select value={aggregation} onValueChange={(v) => onAggregation(v as typeof aggregation)}>
          <SelectTrigger id="aggregation">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {AGGREGATION_METHODS.map((m) => (
              <SelectItem key={m} value={m}>
                {AGGREGATION_LABELS[m]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="visibility">Participant visibility during voting</Label>
        <Select value={visibility} onValueChange={(v) => onVisibility(v as typeof visibility)}>
          <SelectTrigger id="visibility">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PARTICIPANT_VISIBILITY.map((v) => (
              <SelectItem key={v} value={v}>
                {VISIBILITY_LABELS[v]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
