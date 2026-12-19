import { baseEmails, shopEmails } from "@/data/emails";
import { getSizesList } from "@/data/sizes";
import { denyApiAccess } from "@/lib/sectionAccess";
import Product from "@/models/product";
import { connectToDB } from "@/utils/database";

export async function PATCH(request) {
  const denial = await denyApiAccess([...baseEmails, ...shopEmails]);
  if (denial) return denial;

  const { code, sizesGroup } = (await request.json().catch(() => null)) ?? {};
  if (typeof code !== "string" || !code.trim() || !getSizesList({ sizesGroup })?.length) {
    return Response.json({ error: "Некоректний код або розмірна сітка" }, { status: 400 });
  }

  try {
    await connectToDB();
    const result = await Product.updateOne({ code }, { $set: { sizesGroup } });
    if (!result.matchedCount) {
      return Response.json({ error: "Товар не знайдено" }, { status: 404 });
    }
    return Response.json({ sizesGroup });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Не вдалося зберегти розмірну сітку" }, { status: 500 });
  }
}
