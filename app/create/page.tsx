import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CreateWizard } from "./create-wizard";

export const metadata = { title: "Create tier list" };

export default async function CreatePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/create");

  return (
    <main className="container mx-auto max-w-3xl flex-1 p-6 py-10">
      <CreateWizard />
    </main>
  );
}
