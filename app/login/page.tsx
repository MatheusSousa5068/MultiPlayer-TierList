import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DecorativeShapes } from "@/components/decorative-shapes";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { next } = await searchParams;

  if (user) {
    redirect(next && next.startsWith("/") ? next : "/dashboard");
  }

  return (
    <main className="relative isolate flex flex-1 items-center justify-center overflow-hidden p-6">
      <DecorativeShapes />
      <Card className="relative w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-3xl">Welcome back 👋</CardTitle>
          <CardDescription className="text-base">
            We&apos;ll email you a magic link — no password needed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm next={next} />
          <p className="mt-6 text-center text-xs text-muted-foreground">
            <Link href="/" className="underline underline-offset-4">
              ← Back home
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
