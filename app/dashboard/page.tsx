import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { signOut } from "@/app/auth/actions";

export const metadata = { title: "Dashboard" };

const BLOB_COLORS = [
  "bg-brand-yellow",
  "bg-brand-sky",
  "bg-brand-pink",
  "bg-brand-green",
  "bg-brand-orange",
  "bg-brand-violet",
];

function statusOf(row: { closed_at: string | null; closes_at: string }) {
  if (row.closed_at) return "closed" as const;
  if (new Date(row.closes_at).getTime() <= Date.now()) return "closed" as const;
  return "open" as const;
}

function formatDeadline(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard");

  const { data: tierLists, error } = await supabase
    .from("tier_lists")
    .select("id, slug, title, description, closes_at, closed_at, created_at")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <main className="container mx-auto max-w-5xl flex-1 p-6 space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight">
            Your tier lists
          </h1>
          <p className="text-sm text-muted-foreground">{user.email}</p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/create"
            className={buttonVariants({ size: "lg" })}
          >
            + New tier list
          </Link>
          <form action={signOut}>
            <Button type="submit" variant="outline" size="lg">
              Sign out
            </Button>
          </form>
        </div>
      </header>

      {error ? (
        <p className="text-sm text-destructive">
          Could not load tier lists: {error.message}
        </p>
      ) : null}

      {!error && (!tierLists || tierLists.length === 0) ? (
        <Card className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-brand-yellow opacity-80"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-10 -left-10 size-32 rounded-full bg-brand-pink opacity-80"
          />
          <CardHeader className="relative">
            <CardTitle className="text-2xl">No tier lists yet ✨</CardTitle>
            <CardDescription className="text-base">
              Create your first one and get a shareable link in under a minute.
            </CardDescription>
          </CardHeader>
          <CardContent className="relative">
            <Link
              href="/create"
              className={buttonVariants({ size: "lg" })}
            >
              Create one →
            </Link>
          </CardContent>
        </Card>
      ) : null}

      <ul className="grid gap-5 md:grid-cols-2">
        {tierLists?.map((tl, i) => {
          const status = statusOf(tl);
          const accent = BLOB_COLORS[i % BLOB_COLORS.length];
          return (
            <li key={tl.id}>
              <Card className="relative h-full overflow-hidden">
                <div
                  aria-hidden
                  className={`pointer-events-none absolute -right-10 -top-10 size-32 rounded-full ${accent} opacity-80`}
                />
                <CardHeader className="relative">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <CardTitle>
                        <Link
                          href={`/t/${tl.slug}/admin`}
                          className="hover:underline"
                        >
                          {tl.title}
                        </Link>
                      </CardTitle>
                      {tl.description ? (
                        <CardDescription>{tl.description}</CardDescription>
                      ) : null}
                    </div>
                    <span
                      className={
                        "shrink-0 rounded-full px-3 py-1 text-xs font-bold ring-2 ring-foreground/10 " +
                        (status === "open"
                          ? "bg-brand-green text-white"
                          : "bg-white text-foreground/70")
                      }
                    >
                      {status}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="relative flex items-center justify-between text-sm text-muted-foreground">
                  <span>
                    {status === "open" ? "Closes " : "Closed "}
                    {formatDeadline(tl.closed_at ?? tl.closes_at)}
                  </span>
                  <div className="flex gap-3 font-medium text-foreground">
                    <Link
                      href={`/t/${tl.slug}`}
                      className="underline underline-offset-4"
                    >
                      Public
                    </Link>
                    <Link
                      href={`/t/${tl.slug}/admin`}
                      className="underline underline-offset-4"
                    >
                      Admin
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
