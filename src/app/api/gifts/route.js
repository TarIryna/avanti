import { randomBytes, randomUUID } from "node:crypto";
import { giftDesigns, giftNominals, isGiftProduct } from "@/lib/gifts";
import { applyGiftPayment, giftHash } from "@/lib/giftPurchases";
import GiftPurchase from "@/models/giftPurchase";
import Product from "@/models/product";
import { connectToDB } from "@/utils/database";
import { createLiqPayCheckout, getLiqPayKeys, isLiqPayLoopback, readLiqPaySandboxStatus } from "@/utils/liqpay";

export const dynamic = "force-dynamic";

const accessCookie = "avanti_gift_access";
const accessPattern = /^[a-f0-9]{64}$/;

function readAccess(request) {
  const access = request.cookies.get(accessCookie)?.value ?? "";
  return accessPattern.test(access) ? access : null;
}

export async function POST(request) {
  const input = await request.json().catch(() => null);
  const code = String(input?.code ?? "");
  const design = input?.design;
  if (!isGiftProduct(code) || typeof design !== "string" || !Object.hasOwn(giftDesigns, design)) {
    return Response.json({ error: "Оберіть номінал і оформлення." }, { status: 400 });
  }

  const keys = getLiqPayKeys();
  const site = process.env.LIQPAY_SITE_URL;
  const siteUrl = site && URL.canParse(site) ? new URL(site) : null;
  const requestUrl = new URL(request.url);
  const localSandbox = process.env.NODE_ENV === "development" && keys?.sandbox && isLiqPayLoopback(requestUrl);
  const hasCallback = siteUrl?.protocol === "https:" && !isLiqPayLoopback(siteUrl);
  const access = readAccess(request) ?? randomBytes(32).toString("hex");
  const providerOrderId = `gift_${randomUUID()}`;
  const amount = giftNominals[code];
  const checkout = keys && (localSandbox || hasCallback) && createLiqPayCheckout(
    { providerOrderId, amount, currency: "UAH" }, keys, localSandbox ? requestUrl.origin : siteUrl.origin,
    { description: `Подарунковий сертифікат Avanti · ${amount} грн`,
      resultPath: `/info/gifts?purchase=${providerOrderId}`, localSandbox }
  );
  if (!checkout) {
    return Response.json({ error: "Онлайн-оплата наразі недоступна." }, { status: 503 });
  }

  await connectToDB();
  if (!await Product.exists({ code })) {
    return Response.json({ error: "Цей номінал наразі недоступний." }, { status: 409 });
  }
  await GiftPurchase.create({
    _id: providerOrderId, accessHash: giftHash(access), code, amount, design, sandbox: keys.sandbox,
  });
  return Response.json({ checkout }, { headers: {
    "Cache-Control": "private, no-store",
    "Set-Cookie": `${accessCookie}=${access}; Path=/api/gifts; Max-Age=31622400; HttpOnly; SameSite=Lax${localSandbox ? "" : "; Secure"}`,
  } });
}

export async function GET(request) {
  const id = new URL(request.url).searchParams.get("purchase") ?? "";
  const access = readAccess(request);
  const headers = { "Cache-Control": "private, no-store" };
  if (!access || !/^gift_[a-f0-9-]{36}$/.test(id)) return new Response(null, { status: 404, headers });

  const db = await connectToDB();
  const match = { _id: id, accessHash: giftHash(access) };
  let purchase = await GiftPurchase.findOne(match).lean();
  if (!purchase) return new Response(null, { status: 404, headers });
  if (purchase.sandbox && ["pending", "failed"].includes(purchase.status) &&
      process.env.NODE_ENV === "development" && isLiqPayLoopback(new URL(request.url))) {
    // LiqPay cannot deliver its server callback to localhost.
    const payment = await readLiqPaySandboxStatus(id, getLiqPayKeys());
    if (payment) {
      await applyGiftPayment(db, payment, true);
      purchase = await GiftPurchase.findOne(match).lean();
    }
  }
  const { status, design, amount, barcode, validThrough, sandbox } = purchase;
  return Response.json({
    status, design, amount, sandbox,
    ...(status === "paid" && { barcode, validThrough }),
  }, { headers });
}
