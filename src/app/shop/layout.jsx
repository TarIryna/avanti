import { shopEmails } from "@/data/emails";
import { getSectionAccess } from "@/lib/sectionAccess";
import SectionAccessNotice from "@/components/SectionAccessNotice";

export default async function ShopLayout({ children }) {
  const access = await getSectionAccess(shopEmails);
  if (access !== "allowed") return <SectionAccessNotice access={access} section="Магазин" />;

  return children;
}
