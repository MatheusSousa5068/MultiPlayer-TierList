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

export const metadata = { title: "Admin · tier list" };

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
    // Don't leak existence vs. ownership — 404 either way.
    notFound();
  }

  const publicHref = `/t/${tierList.slug}`;

  return (
    <main className="container mx-auto max-w-4xl flex-1 space-y-8 p-6 py-10">
      <header className="space-y-2">
        <p className="text-sm">
          <Link
            href="/dashboard"
            className="font-semibold underline underline-offset-4"
          >
            ← Dashboard
          </Link>
        </p>
        <h1 className="text-4xl font-extrabold tracking-tight">
          {tierList.title}
        </h1>
        {tierList.description ? (
          <p className="text-base text-muted-foreground">
            {tierList.description}
          </p>
        ) : null}
      </header>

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
    </main>
  );
}
