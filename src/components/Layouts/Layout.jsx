import React from "react";
import { Link, useLocation } from "react-router-dom";
import { money, useData, useStore } from "../../store";
import Header from "./Header";
import Footer from "./Footer";

function CartBar({ count, version }) {
  const { data } = useData("/cart");
  const quote = data?.version === version ? data : null;
  const images = quote?.lines.filter((line) => line.image).slice(-3) || [];
  return (
    <div className="cart-dock">
      <Link
        className="cart-shortcut"
        to="/cart"
        onClick={() => window.scrollTo(0, 0)}
      >
        <span className="cart-preview" aria-hidden="true">
          {images.length ? (
            images.map((line) => (
              <img key={line.food} src={line.image} alt="" />
            ))
          ) : (
            <i className="bi bi-bag-fill" />
          )}
        </span>
        <span className="cart-summary" aria-live="polite" aria-atomic="true">
          <strong>
            {count} {count === 1 ? "item" : "items"}
          </strong>
          {quote && <span>{money(quote.subtotal)} subtotal</span>}
        </span>
        <strong className="cart-link">
          View cart <i className="bi bi-chevron-right" aria-hidden="true" />
        </strong>
      </Link>
    </div>
  );
}
function Layout({ children }) {
  const { user } = useStore();
  const { pathname } = useLocation();
  const count = user?.cart.reduce((sum, line) => sum + line.qty, 0) || 0;
  const visible =
    count > 0 && !/^\/(cart|admin|orders|profile)(\/|$)/.test(pathname);
  return (
    <>
      <Header />
      <div>{children}</div>
      <Footer />
      {visible && <CartBar count={count} version={user.__v} />}
    </>
  );
}
export default Layout;
