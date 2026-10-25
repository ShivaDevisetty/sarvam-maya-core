import { redirect } from "next/navigation";

// Deadlines merged into To-Do (dated tasks); old links open To-Do › Scheduled.
export default function DeadlinesPage() {
  redirect("/tasks?view=scheduled");
}
