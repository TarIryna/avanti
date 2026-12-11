"use client";

import Link from "next/link";
import { useState, useRef } from "react";

import Popper from "@mui/material/Popper";
import Grow from "@mui/material/Grow";
import Paper from "@mui/material/Paper";
import ClickAwayListener from "@mui/material/ClickAwayListener";
import MenuList from "@mui/material/MenuList";
import MenuItem from "@mui/material/MenuItem";
import useMediaQuery from "@mui/material/useMediaQuery";

import { menuData } from "@/utils/data";
import { useMenuStore } from "@/components/GeneralProvider/context/MenuProvider"

const panelStyles = {
  width: "min(320px, calc(100vw - 32px))",
  maxHeight: "calc(100dvh - 104px)",
  overflowY: "auto",
  overscrollBehavior: "contain",
  padding: "6px",
  border: "1px solid #dce0e5",
  borderRadius: "14px",
  boxShadow: "0 5px 18px #17233b1a",
  color: "#252a33",
  "& .MuiMenu-list": { padding: 0 },
  "& .MuiMenuItem-root": {
    minHeight: 40,
    padding: "7px 10px",
    borderRadius: "8px",
    whiteSpace: "normal",
    lineHeight: 1.35,
    "&.Mui-focusVisible": { backgroundColor: "#e9eef5" },
  },
  "& .MuiList-root .MuiList-root": {
    margin: "4px 0 2px",
    paddingLeft: "8px",
    borderLeft: "1px solid #dce0e5",
  },
};

const branchStyles = {
  display: "block",
  "&[aria-expanded=true]": { backgroundColor: "#f5f6f8" },
};

const rowStyles = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "10px",
};

const Menu = ({ anchorRef }) => {
  const [submenu, setSubmenu] = useState(null);
  const [subtab, setSubtab] = useState(null);
  const submenuRef = useRef(null);
  const subsubRef = useRef(null);
  const lastTabRef = useRef(null);
  const menu = Object.keys(menuData);
  const { isOpenMenu, setIsOpenMenu } = useMenuStore();
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  const tabMenu = (tab) => {
    const result = Object.keys(menuData[tab]);
    return result;
  };

  const subMenu = (tab) => {
    const currentMenu = menuData[submenu];
    return Object.keys(currentMenu[tab]);
  };

  const openMenu = (value) => {
    setSubmenu(value);
  };

  const openSubMenu = (value) => {
    setSubtab(value);
  };

  const getLink = (item) => {
    const routeText = menuData[submenu][subtab][item];
    const route = `/${routeText?.gender}?page=1&limit=24&season=${routeText?.season}&view=${routeText?.view}`;
    return route;
  };

  const onClose = () => {
    setIsOpenMenu(false);
  };

  function handleListKeyDown(event) {
  if (event.key === "Tab") {
    event.preventDefault();
    setIsOpenMenu(false);
  } else if (event.key === "Escape") {
    setIsOpenMenu(false);
    anchorRef.current?.focus();
  }
}

  return (
    <div className="relative">
      <Popper
        open={isOpenMenu}
        anchorEl={() => anchorRef.current}
        role={undefined}
        placement="bottom-start"
        modifiers={[{ name: "offset", options: { offset: [0, 10] } }]}
        transition
        disablePortal
        sx={{ zIndex: 20 }}
      >
        {({ TransitionProps, placement }) => (
          <Grow
            {...TransitionProps}
            timeout={reduceMotion ? 0 : 160}
            style={{
              transformOrigin:
                placement === "bottom-start" ? "left top" : "left bottom",
            }}
          >
            <Paper elevation={0} sx={panelStyles}>
              <ClickAwayListener onClickAway={() => onClose()}>
                <MenuList
                  autoFocusItem={isOpenMenu}
                  id="composition-menu"
                  aria-labelledby="composition-button"
                  onKeyDown={handleListKeyDown}
                >
                  {menuData &&
                    menu &&
                    menu?.map((tab) => (
                      <MenuItem
                        key={tab}
                        onClick={() => openMenu(tab)}
                        aria-expanded={submenu === tab}
                        sx={branchStyles}
                        ref={submenuRef}
                      >
                        <span style={rowStyles}>
                          {tab}<span aria-hidden="true">{submenu === tab ? "⌄" : "›"}</span>
                        </span>
                        {submenu && submenu === tab && (
                          <MenuList
                            aria-labelledby="composition-button"
                            onKeyDown={handleListKeyDown}
                          >
                            {tabMenu(tab).map((item) => (
                              <MenuItem
                                key={item}
                                onClick={() => openSubMenu(item)}
                                aria-expanded={subtab === item}
                                sx={branchStyles}
                                ref={subsubRef}
                              >
                                <span style={rowStyles}>
                                  {item}<span aria-hidden="true">{subtab === item ? "⌄" : "›"}</span>
                                </span>
                                {subtab && subtab === item && (
                                  <MenuList
                                    component="div"
                                    aria-labelledby="composition-button"
                                    onKeyDown={handleListKeyDown}
                                  >
                                    {subMenu(item).map((item) => (
                                        <MenuItem
                                          key={item}
                                          component={Link}
                                          href={getLink(item)}
                                          onClick={() => onClose()}
                                          sx={{ display: "block" }}
                                          ref={lastTabRef}
                                        >
                                          {item}
                                        </MenuItem>
                                    ))}
                                  </MenuList>
                                )}
                              </MenuItem>
                            ))}
                          </MenuList>
                        )}
                      </MenuItem>
                    ))}
                </MenuList>
              </ClickAwayListener>
            </Paper>
          </Grow>
        )}
      </Popper>
    </div>
  );
};

export default Menu;
