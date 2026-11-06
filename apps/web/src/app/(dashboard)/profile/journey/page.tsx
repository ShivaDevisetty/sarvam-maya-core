import { getServerSession } from "next-auth";
import { JourneyView } from "@/components/journey/JourneyView";
import { PageHeader } from "@/components/ui/PageHeader";
import { authOptions } from "@/lib/auth";

// My Journey (Plan): the admin's and every member's own life story. Its title is the one place outside the logo that
// uses the brand fonts (DESIGN.md, My Journey).
export default async function JourneyPage() {
  const session = await getServerSession(authOptions);
  return (
    <div className="flex min-h-screen flex-col pb-16">
      <PageHeader title={<span className="brand-wordmark">Life Odyssey &amp; Profile</span>} subtitle={<span className="brand-tagline">My Journey</span>} />
      <JourneyView name={session?.user?.name ?? "My resume"} />
    </div>
  );
}
