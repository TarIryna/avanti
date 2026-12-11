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

export async function denyApiAccess(allowedEmails, session = undefined) {
  const access = await getSectionAccess(allowedEmails, session);
  if (access === "allowed") return null;
  return accessDenial(access === "unauthenticated" ? 401 : 403);
}

function accessDenial(status) {
  return Response.json(
    { error: status === 401 ? "Увійдіть в обліковий запис." : "Недостатньо прав доступу." },
    { status }
  );
}

export async function denyOtherUser(userId, session = undefined) {
  if (session === undefined) session = await getServerSession(authOptions);
  if (!session?.user?.id) return accessDenial(401);
  if (typeof userId !== "string" || userId !== session.user.id) return accessDenial(403);
  return null;
}
