import { denyOtherUser, denyApiAccess } from "@/lib/sectionAccess";
import { adminEmails } from "@/components/Admin/constants";
import Order from "@/models/order";
import { connectToDB } from "@/utils/database";

export const GET = async (request, { params }) => {
  const denial = await denyOtherUser(params.id);
  if (denial) return denial;
  try {
    await connectToDB();

    const orders = await Order.find({
      creator: params.id,
      status: "in process",
    }).populate("creator", "-password");

    return new Response(JSON.stringify(orders), { status: 200 });
  } catch (error) {
    return new Response("Failed to fetch orders created by user", {
      status: 500,
    });
  }
};

export const POST = async (request) => {
  const denial = await denyApiAccess(adminEmails);
  if (denial) return denial;
  const { userId } = await request.json();
  const orderId = Math.random();
  try {
    await connectToDB();

    const products = await Order.find({
      creator: userId,
      status: "in process",
    }).populate("creator", "-password");

    products.map((item) => {
      const newItem = new Order({
        creator: userId,
        product: item,
        date: new Date(),
        orderId,
      });
      newItem.save();
      return new Response(JSON.stringify(newItem), { status: 201 });
    });
  } catch (error) {
    return new Response("Failed to fetch orders created by user", {
      status: 500,
    });
  }
};

