import { Link } from "@tanstack/react-router";

import { useCart } from "@/hooks/use-cart";

export function ShopHeader() {
  const cart = useCart();

  return (
    <header className="flex items-center justify-between border-b px-4 py-3">
      <Link className="text-lg font-semibold tracking-tight" to="/">
        Zeitless
      </Link>
      <nav className="flex items-center gap-4 text-sm">
        <Link search={{ archive: true }} to="/">
          Archive
        </Link>
        <Link to="/account">Account</Link>
        <Link to="/cart">Cart ({cart.pieces.length})</Link>
      </nav>
    </header>
  );
}
