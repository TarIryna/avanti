"use client";

import { useEffect, useRef } from "react";
import { useModal } from "@ebay/nice-modal-react";
import { MODALS } from "@/constants/constants";
import { useSession } from "next-auth/react";
import styled from "@emotion/styled";
import { Button } from "@/components/ui";

const Dialog = styled.dialog`
  position: fixed;
  inset: 24px 0 auto;
  margin: 0 auto;
  width: min(560px, calc(100% - 32px));
  padding: 20px;
  border: 1px solid #ddd;
  border-radius: 14px;
  background: white;
  color: #222;

  &::backdrop {
    background: rgb(0 0 0 / 25%);
  }

  h2 {
    margin: 0 36px 12px 0;
    font-size: 20px;
  }

  > button {
    position: absolute;
    top: 12px;
    right: 12px;
    width: 40px;
    height: 40px;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font-size: 28px;
    line-height: 1;
    cursor: pointer;

    &:focus {
      outline: none;
      box-shadow: none;
    }

    &:hover, &:focus-visible {
      font-weight: 700;
    }
  }

  nav {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .shops {
    display: flex;
    gap: 8px;
  }
`;

export default function StaffSectionDialog() {
  const { data: session, status } = useSession();
  const { visible: loginOpen } = useModal(MODALS.AUTHORIZATION);
  const allowed = !loginOpen && status === "authenticated" && session?.isBaseStaff === true;
  const dialog = useRef(null);

  useEffect(() => {
    if (!allowed) return;
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, [allowed]);

  if (!allowed) return null;
  const close = () => dialog.current.close();

  return (
    <Dialog ref={dialog} aria-labelledby="staff-section-title">
      <h2 id="staff-section-title">Оберіть розділ</h2>
      <button type="button" aria-label="Закрити" onClick={close}>×</button>
      <nav aria-label="Робочі розділи">
        {session.canManageOrders && (
          <Button as="a" href="/admin">Замовлення з сайту</Button>
        )}
        <div className="shops">
          <Button as="a" href="/shop/1">А1</Button>
          <Button as="a" href="/shop/2">А2</Button>
        </div>
        <Button as="a" href="/base">База</Button>
      </nav>
    </Dialog>
  );
}
