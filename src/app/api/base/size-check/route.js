import { baseEmails } from "@/data/emails";
import { getSectionAccess } from "@/lib/sectionAccess";
import { checkProductSizes } from "@/lib/sizeCheck";
import Product from "@/models/product";
import { connectToDB } from "@/utils/database";

export const dynamic = "force-dynamic";

export async function GET() {
  if (await getSectionAccess(baseEmails) !== "allowed") {
    return Response.json({ error: "Немає доступу до перевірки." }, { status: 403 });
  }
  try {
    await connectToDB();
    const products = Product.find().select("code sizesGroup sizes_all -_id").lean().cursor();
    const issues = [];
    let checked = 0;
    for await (const product of products) {
      checked++;
      const issue = checkProductSizes(product);
      if (issue) issues.push(issue);
    }
    issues.sort((a, b) => String(a.code).localeCompare(String(b.code), "uk", { numeric: true }));
    return Response.json({ checked, issues });
  } catch (error) {
    console.error("Size check failed", error);
    return Response.json({ error: "Не вдалося перевірити розміри." }, { status: 500 });
  }
}
