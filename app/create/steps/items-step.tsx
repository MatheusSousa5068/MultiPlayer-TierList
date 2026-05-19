"use client";

import { useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ItemInput } from "@/lib/schemas/tier-list";
import { uploadItemImage } from "@/lib/storage/upload-item-image";

export function ItemsStep({
  items,
  onChange,
}: {
  items: ItemInput[];
  onChange: (next: ItemInput[]) => void;
}) {
  const [singleLabel, setSingleLabel] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);

  function addItem(label: string | null, imageUrl: string | null) {
    const next: ItemInput = {
      label,
      image_url: imageUrl,
      position: items.length,
    };
    onChange([...items, next]);
  }

  function addSingle() {
    const trimmed = singleLabel.trim();
    if (!trimmed) return;
    addItem(trimmed, null);
    setSingleLabel("");
  }

  function addBulk() {
    const lines = bulkText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    const start = items.length;
    const additions: ItemInput[] = lines.map((label, i) => ({
      label,
      image_url: null,
      position: start + i,
    }));
    onChange([...items, ...additions]);
    setBulkText("");
  }

  function update(index: number, patch: Partial<ItemInput>) {
    onChange(items.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  }
  function remove(index: number) {
    onChange(
      items.filter((_, i) => i !== index).map((it, i) => ({ ...it, position: i }))
    );
  }

  async function uploadFor(index: number, file: File) {
    setUploadingIndex(index);
    try {
      const r = await uploadItemImage(file);
      if (r.status === "ok") {
        update(index, { image_url: r.url });
      } else {
        toast.error(r.message);
      }
    } finally {
      setUploadingIndex(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <Label htmlFor="item-label">Add an item</Label>
        <div className="flex gap-2">
          <Input
            id="item-label"
            value={singleLabel}
            onChange={(e) => setSingleLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addSingle();
              }
            }}
            maxLength={80}
            placeholder="Pepperoni"
          />
          <Button variant="outline" onClick={addSingle} disabled={!singleLabel.trim()}>
            Add
          </Button>
        </div>
      </section>

      <section className="space-y-2">
        <Label htmlFor="bulk">Bulk add (one per line)</Label>
        <Textarea
          id="bulk"
          value={bulkText}
          onChange={(e) => setBulkText(e.target.value)}
          rows={4}
          placeholder={"Pepperoni\nMushroom\nOlives"}
        />
        <div className="flex justify-end">
          <Button variant="outline" onClick={addBulk} disabled={!bulkText.trim()}>
            Add all
          </Button>
        </div>
      </section>

      <section className="space-y-2">
        <p className="text-sm text-muted-foreground">
          {items.length} item{items.length === 1 ? "" : "s"} (min 2, max 200)
        </p>
        <ul className="space-y-2">
          {items.map((it, i) => (
            <li
              key={i}
              className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-2 ring-foreground/10"
            >
              {it.image_url ? (
                <Image
                  src={it.image_url}
                  alt=""
                  width={48}
                  height={48}
                  className="size-12 shrink-0 rounded-2xl object-cover ring-2 ring-foreground/10"
                  unoptimized
                />
              ) : (
                <div
                  className="size-12 shrink-0 rounded-2xl bg-muted text-xs flex items-center justify-center text-muted-foreground ring-2 ring-foreground/10"
                  aria-hidden
                >
                  no img
                </div>
              )}
              <Input
                value={it.label ?? ""}
                onChange={(e) =>
                  update(i, { label: e.target.value ? e.target.value : null })
                }
                placeholder="Label (optional if image)"
                maxLength={80}
                className="flex-1"
              />
              <label className="cursor-pointer">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  disabled={uploadingIndex !== null}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void uploadFor(i, file);
                    e.target.value = "";
                  }}
                />
                <span className="inline-flex h-10 cursor-pointer items-center rounded-full border-2 border-foreground/15 bg-white px-4 text-sm font-semibold hover:bg-muted">
                  {uploadingIndex === i ? "Uploading…" : it.image_url ? "Replace" : "Upload"}
                </span>
              </label>
              <Button variant="ghost" size="sm" onClick={() => remove(i)}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
