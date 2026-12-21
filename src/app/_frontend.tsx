/// <reference types="vite/client" />

import { createFileRoute, Outlet } from "@tanstack/react-router";

import { ShopHeader } from "@/components/shop/header";

import styles from "../styles.css?url";

function FrontendLayout() {
  return (
    <>
      <ShopHeader />
      <Outlet />
    </>
  );
}

export const Route = createFileRoute("/_frontend")({
  component: FrontendLayout,
  head: () => ({
    links: [{ rel: "stylesheet", href: styles }],
  }),
});
