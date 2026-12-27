import CartItem from "./CartItem/CartItem";
import { cartPrice } from "./helpers/cartPrice";
import { CartListProducts } from "./styles";

const CartList = ({ products, status, total, prices }) => {
  const lines = products.map((item, index) =>
    status === "new" ? cartPrice(item, prices?.[index]) : null
  );
  const savings = lines.reduce((sum, line, index) =>
    sum + Math.round((line?.discount ?? 0) * 100) * (products[index].quantity ?? 1), 0
  ) / 100;

  return (
    <CartListProducts>
      {products.map((item, index) => (
        <CartItem data={item} key={index} status={status} quote={lines[index]} />
      ))}
      <div aria-live="polite">
        {savings > 0 && <div>Загальна знижка: {savings} грн</div>}
        <div>Всього за замовлення: {total} грн.</div>
      </div>
    </CartListProducts>
  );
};
export default CartList;
