import { hash } from "bcryptjs";
import User from "@/models/user";
import { connectToDB } from "@/utils/database";
import { baseEmails, shopEmails } from "@/data/emails";
import { adminEmails } from "@/components/Admin/constants";

const staffEmails = new Set([...baseEmails, ...shopEmails, ...adminEmails].map(
  (email) => email.trim().toLowerCase()
));

export async function POST(req) {
  try {
    const body = await req.json();
    const { email, password, username, name, surname, phone, city, address, cityDescription, addressDescription } =
      body;

    if (typeof email !== "string" || !email.trim() || staffEmails.has(email.trim().toLowerCase())) {
      return Response.json({ message: "Реєстрація з цією адресою недоступна." }, { status: 400 });
    }

    await connectToDB();

    const userExists = await User.findOne({ email });

    if (userExists) {
      return new Response(
        JSON.stringify({ message: "Пользователь уже существует" }),
        {
          status: 400,
        }
      );
    }

    const hashedPassword = await hash(password, 12);

    await User.create({
      email,
      password: hashedPassword,
      username,
      name,
      surname,
      phone,
      city,
      cityDescription,
      address,
      addressDescription
    });

    return new Response(
      JSON.stringify({ message: "Пользователь создан" }),
      {
        status: 201,
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ message: "Ошибка регистрации" }),
      {
        status: 500,
      }
    );
  }
}
