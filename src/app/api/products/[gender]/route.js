import { getGender, getTypeId } from "@/data/getData";
import Product from "@/models/product";
import { publicProductProjection } from "@/lib/productProjection";
import { connectToDB } from "@/utils/database";

export const GET = async (request, { params }) => {
  try {
    await connectToDB();
    const { searchParams } = new URL(request.url);

    const genderQuery = searchParams.get("gender");
    const gender = getGender(genderQuery)
    const type = getTypeId(searchParams.get("type"));
    const view = searchParams.get("view");
    const season = searchParams.get("season");
    const size = searchParams.get("size");
    const material = searchParams.get("material");
    const color = searchParams.get("color");
    const sort = searchParams.get("sort");
    const page = Number(searchParams.get("page") ?? 1);
    const limit = Number(searchParams.get("limit") ?? 24);
    const query = { gender, type };
    const isSale = genderQuery === 'sale'

    // Добавляешь фильтры только если они есть
    if (view) query.view = view;
    if (season) query.season = season;
    if (size) query.size = size;
    if (material) query.material = material;
    if (color) query.color = color;
    if (sort) query.sort = sort;
    if (isSale) query.price2 = { $exists: true, $ne: null };

    const products = await Product.find(query)
      .select(publicProductProjection)
      .limit(limit)
      .skip((page - 1) * limit);

    return new Response(JSON.stringify(products), { status: 200 });
  } catch (error) {
    console.error(error);
    return new Response("Internal Server Error", { status: 500 });
  }
};

export const POST = async (request, { params }) => {
  try {
    await connectToDB();
    if (params.gender === "bags") {
      const product = await Product.find({
        type: 3,
      }).select(publicProductProjection).limit(24);
      if (!product) return new Response("Product Not Found", { status: 404 });
      return new Response(JSON.stringify(product), { status: 200 });
    } else {
      const product = await Product.find({
        gender: getGender(params?.gender),
      }).select(publicProductProjection).limit(24);
      if (!product) return new Response("Product Not Found", { status: 404 });
      return new Response(JSON.stringify(product), { status: 200 });
    }
  } catch (error) {
    return new Response("Internal Server Error", { status: 500 });
  }
};
