import User from "@/models/user";
import { connectToDB } from "@/utils/database";
import { denyOtherUser } from "@/lib/sectionAccess";

const editableProfileFields = [
  "username", "name", "surname", "fathername", "phone", "city",
  "cityDescription", "address", "addressDescription", "isViber",
];

export const PATCH = async (request, { params }) => {
  const denial = await denyOtherUser(params.id);
  if (denial) return denial;
  const data = await request.json().catch(() => null);
  if (!data?.user || typeof data.user !== "object" || Array.isArray(data.user)) {
    return Response.json({ error: "Некоректні дані профілю." }, { status: 400 });
  }
  const updates = Object.fromEntries(
    editableProfileFields.filter((field) => Object.hasOwn(data.user, field))
      .map((field) => [field, data.user[field]])
  );
  if (!Object.keys(updates).length) {
    return Response.json({ error: "Немає даних для оновлення." }, { status: 400 });
  }
  
  try {
    await connectToDB();

    const updatedUser = await User.findByIdAndUpdate(
      params.id,
      { $set: updates },
      { new: true, runValidators: true } // вернуть обновлённый документ + валидация схемы
    ).select("-password");

    if (!updatedUser) {
      return new Response("User not found", { status: 404 });
    }

    return new Response(JSON.stringify(updatedUser), { status: 200 });
  } catch (error) {
    console.error("Update error:", error);
    return new Response("Error Updating User", { status: 500 });
  }
};
