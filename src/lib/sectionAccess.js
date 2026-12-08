import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";

export async function getSectionAccess(allowedEmails, session = undefined) {
  if (session === undefined) session = await getServerSession(authOptions);
  if (!session) return "unauthenticated";
  const email = session?.user?.email?.trim().toLowerCase();
  const isAllowed = email && allowedEmails.some(
    (allowedEmail) => allowedEmail.trim().toLowerCase() === email
  );
  return isAllowed ? "allowed" : "forbidden";
}

export async function requireSectionAccess(allowedEmails) {
  if (await getSectionAccess(allowedEmails) !== "allowed") {
    redirect("/");
  }
}
