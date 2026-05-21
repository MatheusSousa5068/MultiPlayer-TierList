import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { DecorativeShapes } from "@/components/decorative-shapes";
import { JoinForm } from "./join-form";

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const createHref = user ? "/create" : "/login?next=/create";

  return (
    <div className="flex flex-col md:h-screen md:overflow-hidden">
      <section className="relative isolate overflow-hidden flex-1 flex flex-col justify-center">
        <DecorativeShapes />
        <div className="bg-dots absolute inset-0 -z-10" />
        <div className="container mx-auto max-w-5xl px-6 py-10 md:py-14">
          <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
            <span className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/70 px-4 py-1.5 text-sm font-semibold ring-2 ring-foreground/10">
              <span className="inline-block size-2 rounded-full bg-brand-green" />
              Multiplayer tier lists, live
            </span>
            <h1 className="text-5xl font-extrabold leading-[1.05] tracking-tight md:text-7xl">
              Rank{" "}
              <span className="rounded-2xl bg-brand-yellow px-3 py-1 inline-block -rotate-2">
                anything
              </span>
              <br />
              with your{" "}
              <span className="rounded-2xl bg-brand-pink px-3 py-1 inline-block rotate-2">
                friends
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">
              Build a tier list, share a link, and watch everyone&apos;s votes
              come together in real time.
            </p>
            <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">
              <Link href={createHref} className={buttonVariants({ size: "lg" })}>
                Create a tier list →
              </Link>
              {user ? (
                <Link
                  href="/dashboard"
                  className={buttonVariants({ size: "lg", variant: "outline" })}
                >
                  Go to dashboard
                </Link>
              ) : null}
            </div>
            {user ? (
              <p className="mt-3 text-xs text-muted-foreground">
                Signed in as {user.email}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <section className="px-6 pb-6">
        <div className="container mx-auto grid max-w-5xl gap-6 md:grid-cols-3">
          <FeatureBlob
            color="bg-brand-sky"
            n={1}
            title="Make a tier list"
            body="Add tiers, drop in items or images, set a deadline."
          />
          <FeatureBlob
            color="bg-brand-orange text-white"
            n={2}
            title="Share the link"
            body="Anyone can join — no sign-up. Just pick a name and start ranking."
          />
          <FeatureBlob
            color="bg-brand-green text-white"
            n={3}
            title="See the verdict"
            body="When voting closes, everyone sees the aggregated tier list."
          />
        </div>
      </section>

      <section className="px-6 pb-8">
        <div className="container mx-auto max-w-2xl">
          <div className="relative overflow-hidden rounded-[2.5rem] bg-brand-pink p-6 ring-2 ring-foreground/10 md:p-8">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-6 -top-6 size-32 rounded-full bg-brand-yellow opacity-90"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute -bottom-8 -left-8 size-40 rounded-full bg-brand-violet opacity-90"
            />
            <div className="relative">
              <h2 className="text-3xl font-extrabold tracking-tight">
                Got a join code?
              </h2>
              <p className="mt-2 text-foreground/80">
                Drop it below and you&apos;re in.
              </p>
              <div className="mt-6">
                <JoinForm />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function FeatureBlob({
  color,
  n,
  title,
  body,
}: {
  color: string;
  n: number;
  title: string;
  body: string;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-[2rem] ${color} p-6 ring-2 ring-foreground/10`}
    >
      <div className="absolute -right-4 -top-4 flex size-16 items-center justify-center rounded-full bg-white text-xl font-extrabold text-foreground ring-2 ring-foreground/10">
        {n}
      </div>
      <h3 className="mt-2 text-2xl font-extrabold tracking-tight">{title}</h3>
      <p className="mt-2 text-sm opacity-90">{body}</p>
    </div>
  );
}
