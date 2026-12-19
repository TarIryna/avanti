import { baseEmails } from "@/data/emails";
import { getSectionAccess } from "@/lib/sectionAccess";
import SectionAccessNotice from "@/components/SectionAccessNotice";

export default async function BaseLayout({ children }) {
  const access = await getSectionAccess(baseEmails);
  if (access !== "allowed") return <SectionAccessNotice access={access} section="База" />;

  return children;
}
