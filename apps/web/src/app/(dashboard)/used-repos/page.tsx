import { redirect } from "next/navigation";

// Used Repos moved into Settings › Credits; old links land there.
export default function UsedReposPage() {
  redirect("/settings?section=credits");
}
