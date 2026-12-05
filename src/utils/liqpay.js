import { createHash, timingSafeEqual } from "node:crypto";

export const getLiqPayKeys = () => {
  const publicKey = process.env["LIQPAY_PUBLIC_KEY"];
  const privateKey = process.env["LIQPAY_PRIVATE_KEY"];
  if (!publicKey || !privateKey) return null;
  const sandbox = publicKey.startsWith("sandbox_");
  if (sandbox !== privateKey.startsWith("sandbox_")) return null;
  return { publicKey, privateKey, sandbox };
};

const sign = (data, privateKey) =>
  createHash("sha3-256").update(privateKey + data + privateKey).digest();

const signedPayload = (payload, keys) => {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64");
  return { data, signature: sign(data, keys.privateKey).toString("base64") };
};

export const isLiqPayLoopback = (site) =>
  ["localhost", "127.0.0.1", "[::1]"].includes(site?.hostname);

export const createLiqPayCheckout = (payment, keys, origin, options = {}) => {
  const site = URL.canParse(origin) ? new URL(origin) : null;
  const hasPublicCallback = site?.protocol === "https:" && !isLiqPayLoopback(site);
  const hasLocalResult = options.localSandbox && keys.sandbox && isLiqPayLoopback(site);
  if (!keys.sandbox && !hasPublicCallback) return null;

  return signedPayload({
    version: 7,
    public_key: keys.publicKey,
    action: "pay",
    amount: payment.amount,
    currency: payment.currency,
    description: options.description ?? (keys.sandbox ? "Тестова оплата замовлення Avanti" : "Оплата замовлення Avanti"),
    order_id: payment.providerOrderId,
    ...(hasPublicCallback && { server_url: new URL("/api/payment/liqpay", site).href }),
    ...((hasPublicCallback || hasLocalResult) && {
      result_url: new URL(options.resultPath ?? `/payment/liqpay/${payment.providerOrderId}`, site).href,
    }),
    language: "uk",
  }, keys);
};

export const readLiqPaySandboxStatus = async (orderId, keys) => {
  if (!keys?.sandbox) return null;
  const response = await fetch("https://www.liqpay.ua/api/request", {
    method: "POST",
    body: new URLSearchParams(signedPayload({
      version: 7, public_key: keys.publicKey, action: "status", order_id: orderId,
    }, keys)),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  }).catch(() => null);
  if (!response?.ok) return null;
  const payment = await response.json().catch(() => null);
  return payment?.order_id === orderId && payment.currency === "UAH" ? payment : null;
};

export const readLiqPayCallback = (data, signature, keys) => {
  if (typeof data !== "string" || typeof signature !== "string") return null;
  const expected = sign(data, keys.privateKey);
  const received = Buffer.from(signature, "base64");
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null;

  try {
    const payload = JSON.parse(Buffer.from(data, "base64").toString("utf8"));
    return payload?.public_key === keys.publicKey ? payload : null;
  } catch {
    return null;
  }
};
