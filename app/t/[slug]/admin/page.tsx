import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DecorativeShapes } from "@/components/decorative-shapes";

export const metadata = { title: "Admin · tier list" };

const ADMIN_SHAPES = [
  { kind: "circle" as const,   className: "left-[-2rem] top-[-1rem] size-32 text-brand-orange opacity-50" },
  { kind: "star" as const,     className: "right-4 top-8 size-24 text-brand-violet opacity-40", rotate: 20 },
  { kind: "plus" as const,     className: "right-[-1rem] bottom-4 size-20 text-brand-sky opacity-40", rotate: -5 },
];

export default async function TierListAdminPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/t/${slug}/admin`);

  const { data: tierList } = await supabase
    .from("tier_lists")
    .select("id, slug, owner_id, title, description, closes_at, closed_at")
    .eq("slug", slug)
    .maybeSingle();

  if (!tierList) notFound();
  if (tierList.owner_id !== user.id) {
    notFound();
  }

  const publicHref = `/t/${tierList.slug}`;

  return (
    <main className="flex-1">
      {/* Header band */}
      <div className="relative isolate overflow-hidden bg-brand-violet/15">
        <DecorativeShapes shapes={ADMIN_SHAPES} />
        <div className="container relative mx-auto max-w-4xl p-6 py-10">
          <p className="text-sm">
            <Link
              href="/dashboard"
              className="font-semibold underline underline-offset-4"
            >
              ← Dashboard
            </Link>
          </p>
          <h1 className="mt-2 text-4xl font-extrabold tracking-tight">
            {tierList.title}
          </h1>
          {tierList.description ? (
            <p className="mt-1 text-base text-muted-foreground">
              {tierList.description}
            </p>
          ) : null}
        </div>
      </div>

      {/* Content */}
      <div className="container mx-auto max-w-4xl space-y-8 p-6 pb-10">
        <Card className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-brand-yellow opacity-80"
          />
          <CardHeader className="relative">
            <CardTitle className="text-2xl">Share 🔗</CardTitle>
            <CardDescription className="text-base">
              Send this link to participants.
            </CardDescription>
          </CardHeader>
          <CardContent className="relative space-y-3">
            <code className="block break-all rounded-2xl bg-muted px-4 py-3 text-sm font-semibold">
              {`/t/${tierList.slug}`}
            </code>
            <Link
              href={publicHref}
              className="inline-block font-bold underline underline-offset-4"
            >
              Open public page →
            </Link>
          </CardContent>
        </Card>

        <p className="text-sm text-muted-foreground">
          Live participants, kicks, and &ldquo;end voting now&rdquo; controls land
          here in Phase 5.
        </p>
      </div>
    </main>
  );
}
