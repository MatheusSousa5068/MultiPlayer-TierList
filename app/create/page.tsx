import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DecorativeShapes } from "@/components/decorative-shapes";
import { CreateWizard } from "./create-wizard";

export const metadata = { title: "Create tier list" };

const CREATE_SHAPES = [
  { kind: "blob" as const,     className: "left-[-4rem] top-[-2rem] size-48 text-brand-yellow opacity-60", rotate: -20 },
  { kind: "star" as const,     className: "right-[-2rem] top-16 size-28 text-brand-pink opacity-60",        rotate: 15 },
  { kind: "circle" as const,   className: "right-8 bottom-8 size-24 text-brand-sky opacity-50" },
  { kind: "plus" as const,     className: "left-8 bottom-20 size-20 text-brand-violet opacity-40",          rotate: -10 },
];

export default async function CreatePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/create");

  return (
    <main className="relative isolate flex-1 overflow-hidden">
      <DecorativeShapes shapes={CREATE_SHAPES} />
      <div className="container relative mx-auto max-w-3xl p-6 py-10">
        <CreateWizard />
      </div>
    </main>
  );
}
