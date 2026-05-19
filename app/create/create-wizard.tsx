"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  AGGREGATION_METHODS,
  DEFAULT_TIERS,
  PARTICIPANT_VISIBILITY,
  type CreateTierListInput,
  type ItemInput,
  type TierInput,
} from "@/lib/schemas/tier-list";
import { createTierList } from "./actions";
import { BasicsStep } from "./steps/basics-step";
import { TiersStep } from "./steps/tiers-step";
import { ItemsStep } from "./steps/items-step";
import { SettingsStep } from "./steps/settings-step";

type StepIndex = 0 | 1 | 2 | 3;

const STEP_LABELS = ["Basics", "Tiers", "Items", "Settings"] as const;

function defaultClosesAt(): string {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  // datetime-local input expects YYYY-MM-DDTHH:mm (no seconds, local time)
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function CreateWizard() {
  const [step, setStep] = useState<StepIndex>(0);
  const [pending, startTransition] = useTransition();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tiers, setTiers] = useState<TierInput[]>(
    DEFAULT_TIERS.map((t, i) => ({ label: t.label, color: t.color, position: i }))
  );
  const [items, setItems] = useState<ItemInput[]>([]);
  const [closesAtLocal, setClosesAtLocal] = useState<string>(defaultClosesAt());
  const [aggregation, setAggregation] = useState<
    (typeof AGGREGATION_METHODS)[number]
  >("average_position");
  const [visibility, setVisibility] = useState<
    (typeof PARTICIPANT_VISIBILITY)[number]
  >("private");

  const canAdvance = useMemo(() => {
    if (step === 0) return title.trim().length > 0;
    if (step === 1) return tiers.length >= 2 && tiers.every((t) => t.label.trim().length > 0);
    if (step === 2)
      return (
        items.length >= 2 &&
        items.every((it) => (it.label && it.label.length > 0) || !!it.image_url)
      );
    return true;
  }, [step, title, tiers, items]);

  function next() {
    if (step < 3) setStep((step + 1) as StepIndex);
  }
  function back() {
    if (step > 0) setStep((step - 1) as StepIndex);
  }

  function submit() {
    const closesAtIso = new Date(closesAtLocal).toISOString();
    const payload: CreateTierListInput = {
      title: title.trim(),
      description: description.trim() ? description.trim() : null,
      aggregation_method: aggregation,
      participant_visibility: visibility,
      closes_at: closesAtIso,
      tiers: tiers.map((t, i) => ({ ...t, position: i })),
      items: items.map((it, i) => ({ ...it, position: i })),
    };

    startTransition(async () => {
      const result = await createTierList(payload);
      // On success the server action calls redirect() and we never reach here.
      if (result?.status === "error") {
        toast.error(result.message);
      }
    });
  }

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <h1 className="text-4xl font-extrabold tracking-tight">
          Create a tier list ✨
        </h1>
        <p className="text-sm text-muted-foreground">
          Step {step + 1} of 4 · {STEP_LABELS[step]}
        </p>
        <ol className="flex flex-wrap gap-2 text-sm font-semibold">
          {STEP_LABELS.map((label, i) => (
            <li
              key={label}
              className={
                "rounded-full px-4 py-1.5 ring-2 ring-foreground/10 " +
                (i === step
                  ? "bg-primary text-primary-foreground"
                  : i < step
                  ? "bg-brand-green text-white"
                  : "bg-white text-muted-foreground")
              }
            >
              {i + 1}. {label}
            </li>
          ))}
        </ol>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>{STEP_LABELS[step]}</CardTitle>
          <CardDescription>
            {step === 0 && "Give your tier list a title."}
            {step === 1 && "Configure the tiers participants will rank into."}
            {step === 2 && "Add the items to be ranked."}
            {step === 3 && "Voting deadline and aggregation rules."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {step === 0 && (
            <BasicsStep
              title={title}
              description={description}
              onTitle={setTitle}
              onDescription={setDescription}
            />
          )}
          {step === 1 && <TiersStep tiers={tiers} onChange={setTiers} />}
          {step === 2 && <ItemsStep items={items} onChange={setItems} />}
          {step === 3 && (
            <SettingsStep
              closesAt={closesAtLocal}
              onClosesAt={setClosesAtLocal}
              aggregation={aggregation}
              onAggregation={setAggregation}
              visibility={visibility}
              onVisibility={setVisibility}
            />
          )}
        </CardContent>
      </Card>

      <div className="flex justify-between">
        <Button variant="outline" onClick={back} disabled={step === 0 || pending}>
          Back
        </Button>
        {step < 3 ? (
          <Button onClick={next} disabled={!canAdvance}>
            Next
          </Button>
        ) : (
          <Button onClick={submit} disabled={pending}>
            {pending ? "Creating…" : "Create tier list"}
          </Button>
        )}
      </div>
    </div>
  );
}
