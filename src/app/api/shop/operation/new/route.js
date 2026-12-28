import { recordSale } from "@/lib/opening";
import { OPERATION_TYPE } from "@/constants/constants";
import Operation from "@/models/operation";
import { findFop } from "@/data/fops";
import Product from "@/models/product";
import { saleRate } from "@/lib/uahRates";
import { saleUSD } from "@/lib/salesResults";
import Label from "@/models/label";
import Barcodes from "@/models/barcodes";
import { connectToDB } from "@/utils/database";
import { shopEmails } from "@/data/emails";
import { giftBarcodeRequired, giftDate, giftNominals, isGiftBarcode, isGiftProduct } from "@/lib/gifts";
import { findGiftBarcode } from "@/lib/giftPurchases";
import { denyApiAccess } from "@/lib/sectionAccess";
import GiftPurchase from "@/models/giftPurchase";
import { saleCheckTotal } from "@/utils/saleCheck";
import { findArrivalSize, planArrivalSize } from "@/lib/arrivalStock";

class InsufficientDispatchStock extends Error {}
class InvalidGiftReturn extends Error {}
class InvalidExchange extends Error {}
class InvalidArrival extends Error {}

export const POST = async (request) => {
  const denial = await denyApiAccess(shopEmails);
  if (denial) return denial;
  const { client, items, terminal, shop, type: operationType, exchangeId, addBarcodes = false, fopId = null } = await request.json();
  if (fopId !== null && !findFop(fopId)) return Response.json({ error: "Невідомий ФОП" }, { status: 400 });
  const isExchange = exchangeId !== undefined;
  const type = isExchange ? undefined : operationType;
  const isSalePrice = type === OPERATION_TYPE.SALE || type === OPERATION_TYPE.RETURN;
  
  // Флаги типов операций на основе вашего справочника
  const isReturn = type === OPERATION_TYPE.RETURN;          // id: 2 (Повернення)
  const isArrival = type === OPERATION_TYPE.ARRIVAL;        // id: 3 (Прихід)
  const isDecrease = type === OPERATION_TYPE.DECREASE;      // id: 4 (Списання / Межмаг. транзит на shop 3)
  const isTransit = type === OPERATION_TYPE.TRANSIT;        // id: 5 (Передано в доставку на балансы 4, 5, 6)

  // Принудительно сохраняем shopKey как строку для работы с объектом sizes_all в JS
  const shopKey = String(shop);
  const shop3 = "3"; // Склад обычного транзита (ночные продажи)
  
  // Массив интернет-балансов "В дороге к клиенту"
  const internetShops = ["4", "5", "6"]; 
  
  // Проверяем, относится ли текущий магазин операции к интернет-площадкам
  const isInternetShop = internetShops.includes(shopKey);

  try {
    if (isArrival && (!Array.isArray(items) || !items.length || items.some((item) => (
      !Array.isArray(item?.size) || !item.size.length || item.size.some((entry) => (
        !String(entry?.size ?? "").trim() || !Number.isSafeInteger(Number(entry.q)) || Number(entry.q) < 1
      )) || item.quantity !== item.size.reduce((sum, entry) => sum + Number(entry.q), 0)
    )))) {
      return Response.json({ success: false, error: "Перевірте розміри та кількість пар у приході." }, { status: 400 });
    }

    let exchangeTerminalType;
    let exchangeTerminalTotal;
    let exchangeItems;
    if (isExchange) {
      if (!["1", "2", "3"].includes(shopKey) || typeof exchangeId !== "string" ||
        !/^[a-f0-9]{24}$/.test(exchangeId) || !Array.isArray(items) ||
        items.some((item) => {
          if (item && isGiftProduct(item.code)) {
            return item.type !== OPERATION_TYPE.RETURN || item.quantity !== 1 ||
              typeof item.giftBarcode !== "string" || !isGiftBarcode(item.giftBarcode) ||
              item.salePrice !== giftNominals[item.code] || !Array.isArray(item.size) || item.size.length !== 0;
          }
          return !item || ![OPERATION_TYPE.SALE, OPERATION_TYPE.RETURN].includes(item.type) ||
          !(Number.isSafeInteger(item.code) && item.code > 0 ||
            typeof item.code === "string" && /^[\p{L}\d]+$/u.test(item.code) && !/^0+$/.test(item.code)) ||
          item.giftBarcode != null ||
          !Number.isSafeInteger(Math.round(item.salePrice * 100)) || item.salePrice < 0 ||
          item.salePrice !== Math.round(item.salePrice * 100) / 100 ||
          !Number.isSafeInteger(item.quantity) || !Array.isArray(item.size) || !item.size.length ||
          item.size.some((size) => !size || typeof size.size !== "string" || !size.size ||
            !Number.isSafeInteger(size.q) || size.q < 1) ||
          item.quantity !== item.size.reduce((sum, size) => sum + size.q, 0);
        })) {
        return Response.json({ success: false, error: "Перевірте товари та кількість в обміні." }, { status: 400 });
      }
      const sales = items.filter((item) => item.type === OPERATION_TYPE.SALE);
      const returns = items.filter((item) => item.type === OPERATION_TYPE.RETURN);
      const saleTotal = saleCheckTotal(sales);
      const returnTotal = saleCheckTotal(returns);
      const difference = Math.round((saleTotal - returnTotal) * 100) / 100;
      if (!sales.length || !returns.length || !Number.isFinite(difference) ||
        !Number.isFinite(terminal) || terminal < 0 || terminal > Math.abs(difference) ||
        terminal !== Math.round(terminal * 100) / 100) {
        return Response.json({ success: false, error: "Додайте товари з обох боків та перевірте суму терміналом." }, { status: 400 });
      }
      exchangeTerminalType = difference >= 0 ? OPERATION_TYPE.SALE : OPERATION_TYPE.RETURN;
      exchangeTerminalTotal = difference >= 0 ? saleTotal : returnTotal;
      exchangeItems = [...returns, ...sales];
    }
    const giftReturns = isReturn ? items.filter((item) => isGiftProduct(item.code) || item.giftBarcode != null) : [];
    if (giftReturns.length) {
      for (const item of giftReturns) {
        if (!isGiftProduct(item.code) || typeof item.giftBarcode !== "string" || !isGiftBarcode(item.giftBarcode)) {
          return Response.json({ success: false, error: giftBarcodeRequired }, { status: 400 });
        }
        item.salePrice = giftNominals[item.code];
        item.quantity = 1;
      }
    }
    const db = await connectToDB();
    if (isDecrease && items.some((item) => !Number.isInteger(Number(item.destination)) || Number(item.destination) < 1)) {
      return Response.json({ success: false, error: "Для списання потрібно вказати призначення" }, { status: 400 });
    }
    const checkArrivalTransfers = async (session) => {
      const sourceOperationIds = items.map((item) => item.sourceOperationId).filter(Boolean);
      if (sourceOperationIds.length) {
        const existingArrival = await Operation.exists({
          type: OPERATION_TYPE.ARRIVAL,
          shop: Number(shop),
          sourceOperationId: { $in: sourceOperationIds },
        }).session(session);
        if (existingArrival || new Set(sourceOperationIds).size !== sourceOperationIds.length) {
          throw new InvalidArrival("Одне або кілька списань вже додані в прихід");
        }
      }
    };
    const isRozetkaDispatch = (item) => isDecrease && Number(item.destination) === 4 && shopKey !== "4";
    const createdAt = new Date();
    const needsRate = isExchange || (isSalePrice && giftReturns.length < items.length);
    const rate = needsRate ? await saleRate(createdAt) : null;
    if (needsRate && !rate) {
      return Response.json({ error: "Відсутній курс UAH/USD на момент продажу." }, { status: 409 });
    }
    
    const operationId = isExchange ? `exchange_${exchangeId}` : `op_${Date.now()}`;

    const totalSum = isSalePrice ? items.reduce(
      (sum, item) => sum + item.salePrice * (item.quantity || 1),
      0
    ) : 0;

    const processItem = async (item, session = null, exchangeTerminalPart = 0) => {
        const type = isExchange ? item.type : operationType;
        const isSale = type === OPERATION_TYPE.SALE;
        const isReturn = type === OPERATION_TYPE.RETURN;
        const isInternetSale = isSale && isInternetShop;
        const dispatchToRozetka = isRozetkaDispatch(item);
        const itemTotal = isSalePrice ? item.salePrice * (item.quantity || 1) : 0;

        const terminalPart = isExchange ? exchangeTerminalPart : isSalePrice && terminal && totalSum > 0
          ? Math.round((itemTotal / totalSum) * terminal)
          : 0;

        if (isReturn && isGiftProduct(item.code)) {
          const gift = await findGiftBarcode(item.giftBarcode, session);
          const invalid = "Сертифікат уже використаний, прострочений або недійсний.";
          if (!gift || gift.unavailable || gift.code !== String(item.code) || gift.amount !== item.salePrice) {
            throw new InvalidGiftReturn(invalid);
          }
          if (gift.purchase) {
            const redeemedAt = new Date();
            const redeemed = await GiftPurchase.updateOne(
              { _id: gift.purchase._id, sandbox: false, status: "paid", validThrough: { $gte: giftDate(redeemedAt) } },
              { status: "redeemed", redeemedAt }, { session }
            );
            if (!redeemed.modifiedCount) throw new InvalidGiftReturn(invalid);
          } else {
            const removed = await Product.updateOne(
              { _id: gift.product._id, barcodes: item.giftBarcode },
              { $pull: { barcodes: item.giftBarcode } }, { session }
            );
            if (!removed.modifiedCount) throw new InvalidGiftReturn(invalid);
          }
          return {
            fopId,
            clientPhone: client?.phone || null,
            ...(gift.purchase ? { giftPurchaseId: gift.purchase._id } : { product: gift.product._id }),
            salePrice: item.salePrice,
            image: gift.images?.[0] || "",
            size: [],
            code: item.code,
            quantity: 1,
            terminal: Math.abs(terminalPart),
            operationId: isExchange ? `${operationId}_${type}` : operationId,
            type,
            shop: Number(shop),
            comment: "Погашення подарункового сертифіката",
          };
        }

        const productQuery = Product.findOne({ code: item.code });
        const product = await (session ? productQuery.session(session) : productQuery);
        if (!product && dispatchToRozetka) throw new InsufficientDispatchStock();
        if (!product && isExchange) throw new InvalidExchange(`Товар ${item.code} не знайдено.`);
        if (!product && isArrival) throw new InvalidArrival(`Товар ${item.code} не знайдено.`);

        // Множитель количества для записи в историю операций
        const multiplier = [OPERATION_TYPE.SALE, OPERATION_TYPE.DECREASE, OPERATION_TYPE.TRANSIT].includes(type) ? -1 : 1;
        const currentQuantity = (item.quantity ?? 1) * multiplier;

        const totalUSD = isSale || isReturn ? saleUSD(item.salePrice, currentQuantity, rate) : undefined;
        if (product) {
          const sizesAll = product.get("sizes_all");
          const sizes = product.get("sizes");
          if (isExchange && isSale) {
            const needed = new Map();
            for (const { size, q } of item.size) needed.set(size, (needed.get(size) ?? 0) + q);
            for (const [size, quantity] of needed) {
              const available = sizesAll[shopKey]?.find((entry) => entry.size === size)?.q ?? 0;
              if (available < quantity) throw new InvalidExchange(`Товар ${item.code}, розмір ${size}: недостатньо залишку.`);
            }
          }
          if (dispatchToRozetka) {
            const neededBySize = new Map();
            for (const { size, q } of item.size) {
              const quantity = Number(q);
              if (!Number.isSafeInteger(quantity) || quantity < 1) throw new InsufficientDispatchStock();
              neededBySize.set(size, (neededBySize.get(size) ?? 0) + quantity);
            }
            for (const [size, needed] of neededBySize) {
              const available = sizesAll[shopKey]?.find((entry) => entry.size === size)?.q ?? 0;
              if (!(available >= needed)) throw new InsufficientDispatchStock();
            }
          }

          // --- 1. ГЛОБАЛЬНЫЙ МАССИВ SIZES (ОБЩИЙ ОСТАТОК НА САЙТЕ) ---
          for (const itemSize of item.size) {
            const sizeObj = sizes.find((s) => s.size === String(itemSize.size));

            if (isReturn) {
              if (sizeObj) {
                sizeObj.q += itemSize.q;
              } else {
                sizes.push({ size: itemSize.size, q: itemSize.q });
              }
            }

            // Уменьшаем глобальный остаток только при:
            // - Передаче в доставку интернет-площадкам (isTransit), чтобы товар сразу исчез с витрины сайта
            // - Прямой физической продаже из обычных магазинов (isSale, но НЕ когда списываем с интернет-балансов 4, 5, 6)
            // Списание тоже уменьшает остаток на сайте.
            if (isDecrease || isTransit || (isSale && !isInternetSale)) {
              if (sizeObj) {
                sizeObj.q = Math.max(0, sizeObj.q - itemSize.q);
              }
            }
          }

          // --- 2. ЛОКАЛЬНЫЕ ОСТАТКИ ПО МАГАЗИНАМ (SIZES_ALL) ---
          if (!sizesAll[shopKey]) {
            sizesAll[shopKey] = [];
          }
          const shopSizes = sizesAll[shopKey];
          
          for (const itemSize of item.size) {
            let sizeObj = shopSizes.find((s) => s.size === itemSize.size);

            // А) Интернет-продажа (Подтверждение получения с балансов 4, 5 или 6)
            if (isInternetSale) {
              if (sizeObj) {
                sizeObj.q = Math.max(0, sizeObj.q - itemSize.q);
              }
            }

            // Б) Обычная физическая продажа (Магазины 1, 2)
            else if (isSale) {
              if (sizeObj) {
                sizeObj.q = Math.max(0, sizeObj.q - itemSize.q);
              }
            }

            // В) Передано в доставку (TRANSIT) — снимаем с физ. магазина, кладем в "дорогу" на 4, 5 или 6
            else if (isTransit) {
              if (sizeObj) sizeObj.q = Math.max(0, sizeObj.q - itemSize.q);

              if (!sizesAll[shopKey]) sizesAll[shopKey] = [];
              let tObj = sizesAll[shopKey].find((s) => s.size === itemSize.size);
              if (tObj) tObj.q += itemSize.q;
              else sizesAll[shopKey].push({ size: itemSize.size, q: itemSize.q });
            }

            else if (isArrival) {
              const size = String(itemSize.size);
              const q = Number(itemSize.q);
              const plan = planArrivalSize(sizesAll, shopKey, { ...itemSize, size, q }, Boolean(item.sourceOperationId));
              if (plan.error) throw new InvalidArrival(`Товар ${item.code}, розмір ${size}: ${plan.error}`);

              sizeObj = findArrivalSize(shopSizes, size);
              if (sizeObj) sizeObj.q = Number(sizeObj.q ?? 0) + q;
              else shopSizes.push({ size, q });

              if (plan.regular || plan.shortage) {
                sizesAll[shop3] ??= [];
                const transitSize = findArrivalSize(sizesAll[shop3], size);
                const balance = Number(transitSize?.q ?? 0) - plan.regular - plan.shortage;
                if (transitSize) transitSize.q = balance;
                else sizesAll[shop3].push({ size, q: balance });
              }

              if (plan.online) {
                findArrivalSize(sizesAll[plan.source], size).q -= plan.online;
                const onlineCatalogSize = findArrivalSize(sizes, size);
                if (onlineCatalogSize) onlineCatalogSize.q = Number(onlineCatalogSize.q ?? 0) + plan.online;
                else sizes.push({ size, q: plan.online });
              }
            }

            // Д) Списание (DECREASE) — снимаем из магазина, временно кладем на склад транзита "3"
            else if (dispatchToRozetka) {
              const moved = Number(itemSize.q);
              sizeObj.q -= moved;
              sizesAll["4"] ??= [];
              const transitSize = sizesAll["4"].find((entry) => entry.size === itemSize.size);
              if (transitSize) transitSize.q = Number(transitSize.q ?? 0) + moved;
              else sizesAll["4"].push({ size: itemSize.size, q: moved });
            }
            else if (isDecrease) {
              if (sizeObj) sizeObj.q = Math.max(0, sizeObj.q - itemSize.q);

              if (!sizesAll[shop3]) sizesAll[shop3] = [];
              let tObj = sizesAll[shop3].find((s) => s.size === itemSize.size);
              if (tObj) tObj.q += itemSize.q;
              else sizesAll[shop3].push({ size: itemSize.size, q: itemSize.q });
            }

            // Е) Возврат (RETURN) — возвращаем в текущий магазин
            else if (isReturn) {
              if (sizeObj) sizeObj.q += itemSize.q;
              else shopSizes.push({ size: itemSize.size, q: itemSize.q });
            }
          }

          // --- 3. ФИКСАЦИЯ АНАЛИТИКИ (POP / RES) ---
          if (isSale || isReturn) {
            recordSale(product, shop, currentQuantity, totalUSD, createdAt);
          }

          //---5 Сортировка всех массивов для идеального порядка в базе данных
          sizes.sort((a, b) => Number(a.size) - Number(b.size));
          shopSizes.sort((a, b) => Number(a.size) - Number(b.size));
          if (sizesAll[shop3]) sizesAll[shop3].sort((a, b) => Number(a.size) - Number(b.size));
          internetShops.forEach(id => {
            if (sizesAll[id]) sizesAll[id].sort((a, b) => Number(a.size) - Number(b.size));
          });

          product.markModified("sizes_all");
          product.markModified("sizes");
          await product.save(session ? { session } : undefined);
        } else {
          console.warn(`ВНИМАНИЕ: Товар с кодом ${item.code} не найден при создании операции ${type}`);
        }
   
        // Автоматическое формирование красивых лог-комментариев
        let autoComment = item.comment ?? null;
        if (isExchange) autoComment = autoComment ? `Обмін · ${autoComment}` : "Обмін";
        if (isArrival) autoComment = String(item.comment ?? "").trim() || null;
        if (isDecrease) autoComment = `${item.comment ?? ''} `.trim();
        
        if (isTransit) {
          const shopNames = { "4": "Розетка", "5": "Пром", "6": "Сайт" };
          const platform = shopNames[shopKey] || shopKey;
          autoComment = `${item.comment ?? ''} (відправлено в дорозі до клієнта ${platform})`.trim();
        }
        if (isInternetSale) {
          const shopNames = { "4": "Розетка", "5": "Пром", "6": "Сайт" };
          const platform = shopNames[shopKey] || shopKey;
          autoComment = `${item.comment ?? ''} (продано та знято з балансу ${platform})`.trim();
        }

        return {
          fopId,
          clientPhone: client?.phone || null,
          product: product ? product._id : null,
          salePrice: item.salePrice,
          image: item.images?.[0] || "",
          size: item.size,
          code: item.code,
          quantity: currentQuantity,
          createdAt, totalUSD, rate: totalUSD == null ? undefined : rate,
          terminal: Math.abs(terminalPart / (currentQuantity || 1)),
          operationId: isExchange ? `${operationId}_${type}` : operationId,
          sourceOperationId: item.sourceOperationId,
          type,
          shop: Number(shop), // ИСПРАВЛЕНО: Принудительное приведение к числу для схемы Mongoose
          destination: item.destination ?? null,
          comment: autoComment,
          staff: item.staff ?? null
        };
    };

    if (isExchange) {
      await db.connection.transaction(async (session) => {
        if (await Operation.exists({ _id: exchangeId, operationId: `${operationId}_${OPERATION_TYPE.RETURN}`, shop: Number(shop) }).session(session)) return;
        const operations = [];
        let processedTotal = 0;
        let allocatedCents = 0;
        for (const item of exchangeItems) {
          let terminalPart = 0;
          if (terminal && item.type === exchangeTerminalType) {
            processedTotal += item.salePrice * item.quantity;
            const cents = Math.round(processedTotal / exchangeTerminalTotal * terminal * 100);
            terminalPart = (cents - allocatedCents) / 100;
            allocatedCents = cents;
          }
          const operation = await processItem(item, session, terminalPart);
          if (!operations.length) operation._id = exchangeId;
          operations.push(operation);
        }
        await Operation.insertMany(operations, { session });
      });
    } else {
      await db.connection.transaction(async (session) => {
        if (isArrival) await checkArrivalTransfers(session);
        const operations = [];
        for (const item of items) operations.push(await processItem(item, session));
        const saved = await Operation.insertMany(operations, { session });
        if (isArrival) {
          await Label.insertMany(saved.map((operation, index) => ({
            _id: operation._id,
            code: items[index].code,
            shop: operation.shop,
          })), { session });
        }
        if (isArrival && addBarcodes) {
          await Barcodes.insertMany(saved.map((operation, index) => ({
            _id: operation._id,
            code: items[index].code,
            amount: operation.quantity,
            shop: operation.shop,
          })), { session });
        }
      });
    }
    return new Response(JSON.stringify({ success: true }), { status: 201 });

  } catch (error) {
    if (error instanceof InvalidExchange || error instanceof InvalidArrival) {
      return Response.json({ success: false, error: error.message }, { status: 409 });
    }
    if (error instanceof InvalidGiftReturn) {
      return Response.json({ success: false, error: error.message }, { status: 409 });
    }
    if (error instanceof InsufficientDispatchStock) {
      return Response.json({ success: false, error: "Недостатньо пар для списання на Rozetka." }, { status: 409 });
    }
    console.error("POST /api/operation error:", error);
    return Response.json({ success: false, error: "Не вдалося зберегти операцію." }, { status: 500 });
  }
};




// import { OPERATION_TYPE } from "@/constants/constants";
// import Operation from "@/models/operation";
// import Product from "@/models/product";
// import Rate from "@/models/rate";
// import { connectToDB } from "@/utils/database";

// export const POST = async (request) => {
//   const { client, items, terminal, shop, type } = await request.json();
//   const isSalePrice = type === OPERATION_TYPE.SALE || type === OPERATION_TYPE.RETURN;
//   const decreaseType = type === OPERATION_TYPE.SALE || type === OPERATION_TYPE.DECREASE;
//   const increaseType = type === OPERATION_TYPE.RETURN || type === OPERATION_TYPE.ARRIVAL;

//   try {
//     await connectToDB();
//     const lastRate = await Rate.findOne().sort({ timestamp: -1 });
//     const rate = lastRate?.rate ?? 45;
    
//     // Общий id чека (связывает операции)
//     const operationId = `op_${Date.now()}`;

//     // Считаем общий total по товарам
//     const totalSum = isSalePrice ? items.reduce(
//       (sum, item) => sum + item.salePrice * (item.quantity || 1),
//       0
//     ) : 0;

//     // Создаём операции
//     const operations = await Promise.all(
//       items.map(async (item) => {
//         const itemTotal = isSalePrice ? item.salePrice * (item.quantity || 1) : 0;

//         // Доля терминала
//         const terminalPart = isSalePrice && terminal && totalSum > 0
//           ? Math.round((itemTotal / totalSum) * terminal)
//           : 0;

//         const product = await Product.findOne({ code: item.code });

//         const multiplier = [OPERATION_TYPE.SALE, OPERATION_TYPE.DECREASE, OPERATION_TYPE.INSIDE].includes(type) ? -1 : 1;
//         const currentQuantity = (item.quantity ?? 1) * multiplier;


//         if (product) {
//           const sizesAll = product.get("sizes_all");
//           const sizes = product.get("sizes");

//           for (const itemSize of item.size) {
//             let sizeObj = sizes.find((s) => s.size === itemSize.size);

//             // Добавление товара (Возврат / Приход)
//             if (increaseType) {
//               if (sizeObj) {
//                 sizeObj.q += itemSize.q;
//               } else {
//                 sizes.push({ size: itemSize.size, q: itemSize.q });
//               }
//             }

//             // Списание товара (Продажа / Списание / Перемещение)
//             if (decreaseType) {
//               if (sizeObj) {
//                 sizeObj.q = Math.max(0, sizeObj.q - itemSize.q);
//               }
//             }
//           }

//           const shopKey = shop.toString();

//          if (!sizesAll[shopKey]) {
//             sizesAll[shopKey] = [];
//           }
//           const shopSizes = sizesAll[shopKey];
          
//           for (const itemSize of item.size) {
//             let sizeObj = shopSizes.find((s) => s.size === itemSize.size);

//             // Добавление товара по конкретному магазину
//             if (increaseType) {
//               if (sizeObj) {
//                 sizeObj.q += itemSize.q;
//               } else {
//                 shopSizes.push({ size: itemSize.size, q: itemSize.q });
//               }
//             }

//             // Списание товара по конкретному магазину
//             if (decreaseType) {
//               if (sizeObj) {
//                 sizeObj.q = Math.max(0, sizeObj.q - itemSize.q);
//               }
//             }
//           }

//           // ИСПРАВЛЕНО: Корректный приоритет скобок для вычисления pop и res
//           if (type === OPERATION_TYPE.SALE) {
//             product.pop = (product.pop || 0) + currentQuantity;
//             product.res = Number((product.res || 0) + (item.salePrice / rate)).toFixed(2);
//           }
          
//           if (type === OPERATION_TYPE.RETURN) {
//             product.pop = Math.max(0, (product.pop || 0) - currentQuantity);
//             product.res = Number((product.res || 0) - (item.salePrice / rate)).toFixed(2);
//           }

//           sizes.sort((a, b) => Number(a.size) - Number(b.size));
//           shopSizes.sort((a, b) => Number(a.size) - Number(b.size));
//           product.markModified("sizes_all");
//           product.markModified("sizes");
//           await product.save();
//         } else {
//           // Залогируем критический пропуск, если товара со штрихкодом нет в базе
//           console.warn(`ВНИМАНИЕ: Товар с кодом ${item.code} не найден при создании операции ${type}`);
//         }
   
//         return {
//           clientPhone: client?.phone || null,
//           product: product ? product._id : null, // Запишет ObjectId, если товар найден
//           salePrice: item.salePrice,
//           image: item.images?.[0] || "",
//           size: item.size,
//           code: item.code,
//           quantity: currentQuantity,
//           terminal: terminalPart / (-1 * currentQuantity || 1),
//           operationId,
//           type,
//           shop,
//           comment: item.comment ?? null,
//           staff: item.staff ?? null
//         };
//       })
//     );

//     // Сохраняем все сформированные операции пакетным запросом
//     await Operation.insertMany(operations);

//     return new Response(JSON.stringify({ success: true }), { status: 201 });

//   } catch (error) {
//     console.error("POST /api/operation error:", error);
//     return new Response("Failed to create operations", { status: 500 });
//   }
// };
