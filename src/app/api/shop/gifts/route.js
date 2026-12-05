import { shopEmails } from "@/data/emails";
import { getSectionAccess } from "@/lib/sectionAccess";
import { findGiftBarcode } from "@/lib/giftPurchases";
import { giftNominals, isGiftBarcode } from "@/lib/gifts";
import { connectToDB } from "@/utils/database";

export async function POST(request) {
  if (await getSectionAccess(shopEmails) !== "allowed") return new Response(null, { status: 403 });
  const { barcode } = await request.json().catch(() => ({}));
  if (typeof barcode !== "string" || !isGiftBarcode(barcode)) return new Response(null, { status: 400 });
  await connectToDB();
  const gift = await findGiftBarcode(barcode);
  if (!gift) return new Response(null, { status: 404 });
  if (gift.unavailable) {
    return Response.json({ error: "Сертифікат уже використаний, прострочений або недійсний." }, { status: 409 });
  }
  const { code, images } = gift.product;
  return Response.json({ code, images, amount: giftNominals[code] });
}
