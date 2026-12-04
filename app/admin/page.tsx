import { redirect } from "next/navigation";

// Workspace administration (team members, invitations, audit log) lives in Settings.
export default function AdminPage() {
  redirect("/settings");
}
