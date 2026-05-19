"use client";

import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { TierInput } from "@/lib/schemas/tier-list";

const PALETTE = [
  "#ef4444", "#f97316", "#f59e0b", "#eab308",
  "#84cc16", "#22c55e", "#14b8a6", "#06b6d4",
  "#3b82f6", "#6366f1", "#8b5cf6", "#a855f7",
  "#ec4899", "#71717a",
];

export function TiersStep({
  tiers,
  onChange,
}: {
  tiers: TierInput[];
  onChange: (next: TierInput[]) => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Stable id per row — index is unstable across reorders.
  // We use position as the id since tiers don't have db ids yet.
  const ids = tiers.map((_, i) => `tier-${i}`);

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(active.id as string);
    const to = ids.indexOf(over.id as string);
    if (from < 0 || to < 0) return;
    const moved = arrayMove(tiers, from, to).map((t, i) => ({ ...t, position: i }));
    onChange(moved);
  }

  function update(index: number, patch: Partial<TierInput>) {
    onChange(tiers.map((t, i) => (i === index ? { ...t, ...patch } : t)));
  }
  function remove(index: number) {
    onChange(
      tiers.filter((_, i) => i !== index).map((t, i) => ({ ...t, position: i }))
    );
  }
  function add() {
    const next: TierInput = {
      label: `Tier ${tiers.length + 1}`,
      color: PALETTE[tiers.length % PALETTE.length],
      position: tiers.length,
    };
    onChange([...tiers, next]);
  }

  return (
    <div className="space-y-4">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ul className="space-y-2">
            {tiers.map((tier, i) => (
              <SortableTierRow
                key={ids[i]}
                id={ids[i]}
                tier={tier}
                onLabel={(label) => update(i, { label })}
                onColor={(color) => update(i, { color })}
                onRemove={tiers.length > 2 ? () => remove(i) : undefined}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      <div className="flex items-center justify-between text-sm">
        <p className="text-muted-foreground">
          {tiers.length} tier{tiers.length === 1 ? "" : "s"} · drag to reorder, top tier is best
        </p>
        <Button variant="outline" onClick={add} disabled={tiers.length >= 20}>
          Add tier
        </Button>
      </div>
    </div>
  );
}

function SortableTierRow({
  id,
  tier,
  onLabel,
  onColor,
  onRemove,
}: {
  id: string;
  tier: TierInput;
  onLabel: (v: string) => void;
  onColor: (v: string) => void;
  onRemove?: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id });
  const labelId = useId();

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
    touchAction: "none",
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-2 ring-foreground/10"
    >
      <button
        type="button"
        className="cursor-grab text-muted-foreground hover:text-foreground px-2 text-lg"
        aria-label="Drag to reorder"
        {...attributes}
        {...listeners}
      >
        ⋮⋮
      </button>
      <div
        className="flex size-12 shrink-0 items-center justify-center rounded-2xl text-lg font-extrabold text-white ring-2 ring-foreground/10"
        style={{ backgroundColor: tier.color ?? "#a1a1aa" }}
        aria-hidden
      >
        {tier.label.slice(0, 2).toUpperCase()}
      </div>
      <div className="flex-1">
        <Label htmlFor={labelId} className="sr-only">
          Tier label
        </Label>
        <Input
          id={labelId}
          value={tier.label}
          onChange={(e) => onLabel(e.target.value)}
          maxLength={20}
        />
      </div>
      <input
        type="color"
        value={tier.color ?? "#a1a1aa"}
        onChange={(e) => onColor(e.target.value)}
        className="h-10 w-12 cursor-pointer rounded-full border-2 border-foreground/15"
        aria-label="Tier color"
      />
      {onRemove ? (
        <Button variant="ghost" size="sm" onClick={onRemove}>
          Remove
        </Button>
      ) : null}
    </li>
  );
}
