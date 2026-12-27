'use client'
import CartList from "./CartList";
import { useState } from "react";
import DeliveryCart from "./DeliveryCart";
import { Button } from "@/components/ui";

const CartNew = ({ products,  total }) => {
  const [isDeliveryDataShown, setIsDeliveryDataShown] = useState(false);
  const openDelivery = () => {
    setIsDeliveryDataShown(true);
  };

  return (
    <div>
      {!isDeliveryDataShown && <CartList status="new" products={products} total={total}/>}
      {isDeliveryDataShown ? (
        <DeliveryCart />
      ) : (
        <Button size="lg" onClick={openDelivery}>Продовжити оформлення замовлення</Button>
      )}
    </div>
  );
};
export default CartNew;
