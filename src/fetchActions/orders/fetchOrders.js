export const fetchOrders = async () => {
  const response = await fetch("/api/order/all");
  if (!response.ok) throw new Error(`Не вдалося завантажити замовлення (HTTP ${response.status}).`);
  const orders = await response.json();
  if (!Array.isArray(orders)) throw new Error("Сервер не повернув список замовлень.");
  return orders;
};
