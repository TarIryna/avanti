import Order from "@/models/order";
import { adminEmails } from "@/components/Admin/constants";
import { getSectionAccess } from "@/lib/sectionAccess";
import { connectToDB } from "@/utils/database";
import { isValidObjectId } from "mongoose";
import { ORDER_STATUSES_BEFORE_SHIPPING } from "@/constants/constants";

export const PUT = async (request) => {
  try {
    const access = await getSectionAccess(adminEmails);
    if (access !== "allowed") {
      return new Response(null, { status: access === "unauthenticated" ? 401 : 403 });
    }
    const body = await request.json();
    const data = body.data;
    if (!isValidObjectId(data?.orderId)) return new Response(null, { status: 400 });
    const withoutTtn = {
      _id: data.orderId,
      status: { $in: ORDER_STATUSES_BEFORE_SHIPPING },
      "ttn.IntDocNumber": { $in: [null, ""] },
      "delivery.ttn": { $in: [null, ""] },
    };
    await connectToDB();
    if (!await Order.exists(withoutTtn)) return new Response(null, { status: 409 });

    const phone = `38${data?.phone?.replace(/\D/g, "")}`;

    // =========================
    // CREATE RECIPIENT
    // =========================

    const paramsRecipient = {
      apiKey: process.env.NOVA_POSHTA_API_KEY,
      modelName: "Counterparty",
      calledMethod: "save",
      methodProperties: {
        FirstName: data.name,
        LastName: data.surname,
        MiddleName: "",
        Phone: phone,

        CounterpartyType: "PrivatePerson",
        CounterpartyProperty: "Recipient",
      },
    };

    const responseRecipient = await fetch(
      "https://api.novaposhta.ua/v2.0/json/",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(paramsRecipient),
      }
    );

    const resultRecipient = await responseRecipient.json();

    if (!resultRecipient.success) {

      return new Response(
        JSON.stringify({
          error: "Recipient creation failed",
          details: resultRecipient,
        }),
        { status: 400 }
      );
    }

    const recipientRef = resultRecipient?.data?.[0]?.Ref;

    // =========================
    // CREATE CONTACT PERSON
    // =========================

      const paramsContactRecipient = {
        apiKey: process.env.NOVA_POSHTA_API_KEY,
        modelName: "ContactPerson",
        calledMethod: "save",
        methodProperties: {
          CounterpartyRef: recipientRef,
          FirstName: data.name,
          LastName: data.surname,
          MiddleName: "",
          Phone: phone,
        },
      }

    const responseContact = await fetch(
      "https://api.novaposhta.ua/v2.0/json/",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(paramsContactRecipient),
      }
    );

    const resultContact = await responseContact.json();

    if (!resultContact.success) {

      return new Response(
        JSON.stringify({
          error: "Contact creation failed",
          details: resultContact,
        }),
        { status: 400 }
      );
    }

    const contactRecipientRef = resultContact?.data?.[0]?.Ref;

    // =========================
    // CREATE WAYBILL
    // =========================

    const hasAfterpayment = Number(data.payment) > 0;

    const params = {
      apiKey: process.env.NOVA_POSHTA_API_KEY,
      modelName: "InternetDocument",
      calledMethod: "save",
      methodProperties: {
        // За доставку платит получатель в отделении. 
        // Способ оплаты доставки ТОЛЬКО "Cash" (безнал для Recipient запрещен API).
        PayerType: "Recipient",
        PaymentMethod: "Cash", 
        
        DateTime: new Date().toLocaleDateString("uk-UA"),
        CargoType: "Parcel",
        Weight: "2",
        ServiceType: "WarehouseWarehouse",
        SeatsAmount: "1",

        // Массив мест (защита от "OptionsSeat is empty")
        OptionsSeat: [
          {
            volumetricVolume: "1",
            volumetricWidth: "20",
            volumetricLength: "30",
            volumetricHeight: "15",
            weight: "2"
          }
        ],

        Sender: "3d6a1bb1-5103-11f0-a1d5-48df37b921da",
        SenderAddress: "a9f834ab-e9be-11e4-8a92-005056887b8d",
        SendersPhone: "380506927217",
        ContactSender: "5cf486c6-5103-11f0-a1d5-48df37b921da",

        Recipient: recipientRef,
        ContactRecipient: contactRecipientRef,
        RecipientAddress: data.address,
        RecipientsPhone: phone,

        CitySender: "e221d627-391c-11dd-90d9-001a92567626",
        CityRecipient: data.city,
        Description: "Взуття",
        
        // Оценочная стоимость (для страховки) всегда должна быть реальной, даже если payment: "0"
        Cost: String(data.cost || 100), 

        // Если это наложенный платеж (оплата при получении ТОВАРА), добавляем блок
        ...(hasAfterpayment && {
          AfterpaymentOnGoodsCost: String(data.payment),
        }),
      },
    };


    const response = await fetch(
      "https://api.novaposhta.ua/v2.0/json/",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(params),
      }
    );

    const result = await response.json();

    const ttn = result?.data?.[0];
    if (!result.success || !ttn?.IntDocNumber) {
      return new Response(
        JSON.stringify({
          error: "TTN creation failed",
          details: result,
        }),
        { status: 400 }
      );
    }
    
    const order = await Order.findOneAndUpdate(
      withoutTtn,
      {
        $set: {
          ttn,
          status: "delivery"
        },
      },
      { new: true }
    );
    if (!order) return new Response(null, { status: 409 });
    return Response.json({ ttn: order.ttn, status: order.status });

  } catch (error) {
    console.error(error);

    return new Response(
      JSON.stringify({
        error: "Internal Server Error",
      }),
      {
        status: 500,
      }
    );
  }
};

