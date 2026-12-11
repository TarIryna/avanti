import { denyOtherUser } from "@/lib/sectionAccess";
import Order from "@/models/order";
import { connectToDB } from "@/utils/database";

export const GET = async (request, { params }) => {
  const denial = await denyOtherUser(params.id);
  if (denial) return denial;
  try {
    await connectToDB();
    const orders = await Order.find({
      creator: params.id,
    }).populate("creator", "-password");

    return new Response(JSON.stringify(orders ?? []), { status: 200 });
  } catch (error) {
    return new Response("Failed to fetch orders created by user", {
      status: 500,
    });
  }
};
