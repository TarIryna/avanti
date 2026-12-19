"use client";

import { useEffect, useState } from "react";
import { useUserSession } from "@/fetchActions/user/useUser";
import { shopEmails } from "@/data";
import { shopsData } from "./data";
import * as S from "./styles";

const ShopPage = () => {
      const shops = shopsData.filter(i => i.isShop === true || i.source)
  // const { data: user, isLoading, isError } = useUserSession();
  // const [isAdmin, setIsAdmin] = useState(false);

  // useEffect(() => {
  //   const isAdmin = user && shopEmails.some(i => i === user.email)
  //   setIsAdmin(isAdmin)
  // }, [user])


  return (
     <section className="container page">
      {/* {isAdmin ? ( */}
        <S.Title>МАГАЗИН ОНЛАЙН</S.Title>
        <S.MenuList>
          {shops.map((i) => (
                 <S.MenuShopButton as="a" key={i.id} href={`/shop/${i.id}`} target="_blank" rel="noopener noreferrer">{i.source ? i.adress : i.name}</S.MenuShopButton>
                ))}
          <S.MenuShopButton as="a" href="/base/revalue" target="_blank" rel="noopener noreferrer">Переоцінка</S.MenuShopButton>
        </S.MenuList>
        
      {/* ) : ( */}
        {/* <S.Title>У вас нема доступу до адмін панелі</S.Title> */}
      {/* )} */}

      {/* {isLoading && <p>Завантаження...</p>}
      {isError && <p>Помилка завантаження</p>} */}

    </section>
  );
};

export default ShopPage;
