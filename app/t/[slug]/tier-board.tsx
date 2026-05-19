"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import Image from "next/image";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { ItemRow, TierRow } from "./participant-view";

const UNRANKED_ZONE = "unranked";
const DEBOUNCE_MS = 300;

type SaveStatus = "idle" | "saving" | "saved" | "error";

type PendingChange =
  | { kind: "upsert"; itemId: string; tierId: string }
  | { kind: "delete"; itemId: string };

export function TierBoard({
  tiers,
  items,
  placements,
  onPlacementsChange,
  sessionTokenRef,
  onKicked,
  onClosed,
}: {
  tiers: TierRow[];
  items: ItemRow[];
  placements: Record<string, string | null>;
  onPlacementsChange: (next: Record<string, string | null>) => void;
  sessionTokenRef: RefObject<string | null>;
  onKicked: () => void;
  onClosed: () => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor)
  );

  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [status, setStatus] = useState<SaveStatus>("idle");

  // Per-item debounce: only the latest change for each item is flushed.
  const pending = useRef<Map<string, PendingChange>>(new Map());
  const timers = useRef<Map<string, number>>(new Map());
  const inFlight = useRef<number>(0);

  const flush = useCallback(
    async (itemId: string) => {
      timers.current.delete(itemId);
      const change = pending.current.get(itemId);
      if (!change) return;
      pending.current.delete(itemId);
      const token = sessionTokenRef.current;
      if (!token) return;

      inFlight.current += 1;
      setStatus("saving");

      const { error } =
        change.kind === "upsert"
          ? await supabase.rpc("upsert_ranking", {
              p_session_token: token,
              p_item_id: change.itemId,
              p_tier_id: change.tierId,
            })
          : await supabase.rpc("delete_ranking", {
              p_session_token: token,
              p_item_id: change.itemId,
            });

      inFlight.current = Math.max(0, inFlight.current - 1);

      if (error) {
        if (error.message.includes("kicked")) {
          onKicked();
          return;
        }
        if (error.message.includes("closed")) {
          onClosed();
          return;
        }
        setStatus("error");
        toast.error(error.message);
        return;
      }

      if (inFlight.current === 0 && pending.current.size === 0) {
        setStatus("saved");
      }
    },
    [supabase, sessionTokenRef, onKicked, onClosed]
  );

  const scheduleSave = useCallback(
    (change: PendingChange) => {
      pending.current.set(change.itemId, change);
      setStatus("saving");
      const existing = timers.current.get(change.itemId);
      if (existing) window.clearTimeout(existing);
      const id = window.setTimeout(() => {
        void flush(change.itemId);
      }, DEBOUNCE_MS);
      timers.current.set(change.itemId, id);
    },
    [flush]
  );

  // Cleanup pending timers on unmount.
  useEffect(() => {
    const timerMap = timers.current;
    return () => {
      for (const id of timerMap.values()) window.clearTimeout(id);
      timerMap.clear();
    };
  }, []);

  function onDragStart(e: DragStartEvent) {
    setActiveItemId(String(e.active.id));
  }

  function onDragEnd(e: DragEndEvent) {
    setActiveItemId(null);
    const { active, over } = e;
    if (!over) return;
    const itemId = String(active.id);
    const zoneId = String(over.id);
    const newTierId = zoneId === UNRANKED_ZONE ? null : zoneId;
    if (placements[itemId] === newTierId) return;

    onPlacementsChange({ ...placements, [itemId]: newTierId });

    if (newTierId) {
      scheduleSave({ kind: "upsert", itemId, tierId: newTierId });
    } else {
      scheduleSave({ kind: "delete", itemId });
    }
  }

  const itemsByZone = useMemo(() => {
    const map: Record<string, ItemRow[]> = { [UNRANKED_ZONE]: [] };
    for (const t of tiers) map[t.id] = [];
    for (const it of items) {
      const z = placements[it.id] ?? UNRANKED_ZONE;
      if (!map[z]) map[z] = [];
      map[z].push(it);
    }
    return map;
  }, [tiers, items, placements]);

  const activeItem = activeItemId
    ? items.find((it) => it.id === activeItemId)
    : null;

  return (
    <div className="space-y-3">
      <SaveIndicator status={status} />
      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd}>
        <div className="space-y-2">
          {tiers.map((tier) => (
            <TierZone
              key={tier.id}
              tier={tier}
              items={itemsByZone[tier.id] ?? []}
            />
          ))}
        </div>

        <UnrankedZone items={itemsByZone[UNRANKED_ZONE] ?? []} />

        <DragOverlay>
          {activeItem ? <ItemChip item={activeItem} dragging /> : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}

function SaveIndicator({ status }: { status: SaveStatus }) {
  if (status === "idle") return <div className="h-6" aria-hidden />;
  const label =
    status === "saving"
      ? "Saving…"
      : status === "saved"
      ? "Saved ✓"
      : "Save failed";
  return (
    <p
      className={
        "inline-block rounded-full px-3 py-1 text-xs font-bold " +
        (status === "error"
          ? "bg-destructive/15 text-destructive"
          : status === "saved"
          ? "bg-brand-green/20 text-foreground"
          : "bg-muted text-muted-foreground")
      }
      aria-live="polite"
    >
      {label}
    </p>
  );
}

function TierZone({ tier, items }: { tier: TierRow; items: ItemRow[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: tier.id });
  return (
    <div
      ref={setNodeRef}
      className={
        "flex min-h-24 items-stretch gap-3 rounded-3xl bg-white p-3 ring-2 transition-colors " +
        (isOver ? "ring-4 ring-primary" : "ring-foreground/10")
      }
    >
      <div
        className="flex w-20 shrink-0 items-center justify-center rounded-2xl text-2xl font-extrabold text-white ring-2 ring-foreground/10"
        style={{ backgroundColor: tier.color ?? "#a1a1aa" }}
      >
        {tier.label}
      </div>
      <div className="flex flex-1 flex-wrap content-start gap-2">
        {items.map((it) => (
          <ItemChip key={it.id} item={it} />
        ))}
      </div>
    </div>
  );
}

function UnrankedZone({ items }: { items: ItemRow[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: UNRANKED_ZONE });
  return (
    <div
      ref={setNodeRef}
      className={
        "mt-6 rounded-3xl border-2 border-dashed border-foreground/20 bg-muted/40 p-4 transition-colors " +
        (isOver ? "ring-4 ring-primary border-primary" : "")
      }
    >
      <p className="mb-3 text-sm font-bold uppercase tracking-wide text-foreground/70">
        Unranked ({items.length})
      </p>
      <div className="flex flex-wrap gap-2">
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Drop items here to remove them from a tier.
          </p>
        ) : null}
        {items.map((it) => (
          <ItemChip key={it.id} item={it} />
        ))}
      </div>
    </div>
  );
}

function ItemChip({
  item,
  dragging,
}: {
  item: ItemRow;
  dragging?: boolean;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: item.id,
  });

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={{ touchAction: "none" }}
      className={
        "flex max-w-[12rem] cursor-grab select-none items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm font-semibold ring-2 ring-foreground/10 shadow-[0_2px_0_0_rgba(20,20,43,0.08)] " +
        (isDragging && !dragging ? "opacity-30" : "") +
        (dragging ? "rotate-2 shadow-[0_6px_0_0_rgba(20,20,43,0.18)]" : "")
      }
    >
      {item.image_url ? (
        <Image
          src={item.image_url}
          alt=""
          width={32}
          height={32}
          className="size-8 shrink-0 rounded-full object-cover ring-2 ring-foreground/10"
          unoptimized
        />
      ) : null}
      {item.label ? (
        <span className="truncate">{item.label}</span>
      ) : item.image_url ? null : (
        <span className="text-muted-foreground">item</span>
      )}
    </div>
  );
}

