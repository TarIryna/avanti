export function getOrderStatusActions(source, status) {
  switch (source) {
    case "avanti":
      if (status === "new") return [{ status: "in process", label: "Взяти в обробку" }];
      if (status === "in process") {
        return [
          { status: "new", label: "Повернути в нові" },
          { status: "success", label: "Позначити виконаним", confirm: "Позначити це замовлення виконаним?" },
        ];
      }
      break;
    case "prom":
      if (status === "pending") return [{ status: "received", label: "Прийняти замовлення" }];
      if (status === "received") {
        return [{ status: "delivered", label: "Позначити виконаним", confirm: "Позначити це замовлення виконаним у Prom?" }];
      }
      break;
    case "rozetka":
      if (status === 1) return [{ status: 2, label: "Взяти в обробку" }];
      break;
  }
  return [];
}
