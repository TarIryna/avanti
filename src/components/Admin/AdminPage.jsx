"use client";

import { useEffect, useState } from "react";
import { useUserSession } from "@/fetchActions/user/useUser";
import { adminEmails } from "./constants";
import * as S from "./styles";
import { OrderAdmin } from "./OrderAdmin";
import { useQuery } from "@tanstack/react-query";
import { fetchOrders } from "@/fetchActions/orders/fetchOrders";
import { statuses } from "@/constants/constants";
import { SelectControl } from "@/components/ui";

const AdminPage = () => {
  const { data: user } = useUserSession();
  const [isAdmin, setIsAdmin] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState("");

  const {
    data: orders = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["orders"],
    queryFn: fetchOrders,
    enabled: isAdmin, // 👈 запрос только если есть доступ
  });

  var object = orders.reduce((acc, cur) => {
    const user = cur.creator;
    acc[user] = acc[user] || {
      products: [],
    };
    acc[user].products.push(cur);
    return acc;
  }, {});

  var users = [];
  for (const user in object) {
    users.push(object[user]);
  }

  useEffect(() => {
    setIsAdmin(!!user && adminEmails.includes(user.email))
  }, [user])

  const visibleOrders = selectedStatus
    ? orders.filter(({ status }) =>
        status === selectedStatus || (selectedStatus === "in_progress" && status === "in process")
      )
    : orders;

  return (
    <section className="container page">
      {isAdmin ? (
        <S.Title>АДМІН ПАНЕЛЬ</S.Title>
      ) : (
        <S.Title>У вас нема доступу до адмін панелі</S.Title>
      )}

      {isAdmin && isLoading && <p>Завантаження...</p>}
      {isAdmin && isError && <p>Помилка завантаження</p>}

      {isAdmin && !isLoading && !isError && (
        <>
          <S.StatusFilter>
            Статус замовлення
            <SelectControl value={selectedStatus} onChange={(event) => setSelectedStatus(event.target.value)}>
              <option value="">Усі статуси</option>
              {Object.entries(statuses).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </SelectControl>
          </S.StatusFilter>
          {visibleOrders.length
            ? visibleOrders.map((order) => <OrderAdmin key={order._id} order={order} />)
            : <p>Замовлень за цим фільтром немає.</p>}
        </>
      )}
    </section>
  );
};

export default AdminPage;
