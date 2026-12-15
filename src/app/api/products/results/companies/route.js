import { companyResults } from "@/lib/companyRevenue";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { baseEmails } from "@/data/emails";
import Product from "@/models/product";
import { connectToDB } from "@/utils/database";

export const dynamic = "force-dynamic";

export const POST = async (request) => {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.trim().toLowerCase();
  const isAllowed = email && baseEmails.some(
    (allowedEmail) => allowedEmail.trim().toLowerCase() === email
  );

  if (!isAllowed) {
    return Response.json({ message: "Доступ запрещен" }, { status: 403 });
  }

  try {
    const { year, detailCompany } = await request.json();
    const yearValue = Number(year);
    if (!Number.isFinite(yearValue)) {
      return Response.json({ message: "Укажите год-сезон" }, { status: 400 });
    }

    await connectToDB();
    const filter = { year: { $in: [yearValue, String(yearValue)] } };
    if (detailCompany !== undefined) {
      if (detailCompany !== null && !Number.isSafeInteger(detailCompany)) {
        return Response.json({ message: "Проверьте поставщика" }, { status: 400 });
      }
      filter.company = detailCompany === null ? null : { $in: [detailCompany, String(detailCompany)] };
    }
    // Raw collection preserves the original types of imported numbers.
    const products = Product.collection.find(filter, {
      projection: { _id: 0, code: 1, company: 1, totalGot: 1, pop: 1, res: 1, start: 1 },
    });
    return Response.json(await companyResults(products, detailCompany), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("POST /api/products/results/companies error:", error);
    return Response.json(
      { message: "Не удалось загрузить результаты", error: error.message },
      { status: 500 }
    );
  }
};
