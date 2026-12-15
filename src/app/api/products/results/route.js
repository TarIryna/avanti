import { baseEmails } from "@/data/emails";
import { getSectionAccess } from "@/lib/sectionAccess";
import Product from "@/models/product";
import { connectToDB } from "@/utils/database";

export const dynamic = "force-dynamic";

const values = (value) => {
  if (Array.isArray(value)) return value.filter((item) => item !== "" && item != null);
  if (value == null || value === "") return [];
  return String(value).split(",").filter(Boolean);
};

export const POST = async (request) => {
  if (await getSectionAccess(baseEmails) !== "allowed") {
    return new Response(null, { status: 403 });
  }

  try {
    await connectToDB();
    const {
      type,
      season,
      gender,
      view,
      vendor,
      color,
      company,
      material,
      year,
      yearMinus,
      yearPlus,
      page = 1,
      limit = 2000,
    } = await request.json();

    // Aggregation does not cast IDs from older imports to the schema type.
    const filter = {};
    if (type !== "" && type != null) filter.type = { $in: [Number(type), String(Number(type))] };

    const seasonValues = values(season).map(Number).filter(Number.isFinite);
    if (seasonValues.length) filter.season = { $in: seasonValues };

    const genderValues = values(gender).map(Number).filter(Number.isFinite);
    if (genderValues.length) filter.gender = { $in: genderValues };

    const vendorValues = values(vendor).map(Number).filter(Number.isFinite);
    if (vendorValues.length) filter.vendor = { $in: vendorValues };

    const colorValues = values(color).map(Number).filter(Number.isFinite);
    if (colorValues.length) filter.color = { $in: colorValues };

    const companyValues = values(company).map(Number);
    if (!companyValues.every(Number.isSafeInteger)) {
      return Response.json({ message: "Проверьте выбранного поставщика" }, { status: 400 });
    }
    if (companyValues.length) {
      filter.company = { $in: companyValues.flatMap(id => [id, String(id)]) };
    }

    if (view) filter.view = view;
    if (material !== "" && material != null) filter.material = Number(material);

    if (yearPlus || yearMinus) {
      const numericYear = { $convert: { input: "$year", to: "int", onError: null, onNull: null } };
      filter.$expr = { $and: [
        { $ne: [numericYear, null] },
        ...(yearPlus ? [{ $gte: [numericYear, Number(yearPlus)] }] : []),
        ...(yearMinus ? [{ $lte: [numericYear, Number(yearMinus)] }] : []),
      ] };
    } else if (year !== "" && year != null) {
      filter.year = { $in: [Number(year), String(Number(year))] };
    }

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(2000, Math.max(1, Number(limit) || 2000));

    const [result] = await Product.aggregate([
      { $match: filter },
      { $addFields: {
        totalGot: { $convert: { input: "$totalGot", to: "double", onError: 0, onNull: 0 } },
      } },
      // Supplier searches must also show imported cards with missing receipt counts.
      ...(companyValues.length ? [] : [{ $match: { totalGot: { $gt: 0 } } }]),
      {
        $addFields: {
          activityResult: {
            $subtract: [
              { $convert: { input: "$res", to: "double", onError: 0, onNull: 0 } },
              { $convert: { input: "$start", to: "double", onError: 0, onNull: 0 } },
            ],
          },
        },
      },
      {
        $facet: {
          products: [
            { $sort: { activityResult: -1, res: -1, code: 1 } },
            { $skip: (safePage - 1) * safeLimit },
            { $limit: safeLimit },
          ],
          meta: [{ $count: "total" }],
        },
      },
    ]);

    const products = result?.products ?? [];
    const total = result?.meta?.[0]?.total ?? 0;

    return Response.json({ products, total, pages: Math.ceil(total / safeLimit) });
  } catch (error) {
    console.error("POST /api/products/results error:", error);
    return Response.json({ error: "Failed to fetch product results", message: error.message }, { status: 500 });
  }
};
