import React from "react";
import { Col, Card } from "react-bootstrap";
import { Link } from "react-router-dom";
import { useStore, money } from "../../store";
export function Quantity({ food, title }) {
  const { user, busy, change } = useStore();
  const qty = user?.cart.find((x) => x.food === food)?.qty || 0;
  const adjust = (delta) => change("cart", { food, qty: qty + delta });
  if (!qty)
    return (
      <button disabled={busy} onClick={() => adjust(1)}>
        <i className="bi bi-bag" /> Add to cart
      </button>
    );
  return (
    <div className="quantity" role="group" aria-label={title + " quantity"}>
      <button
        disabled={busy}
        title={qty === 1 ? "Remove from cart" : "Decrease quantity"}
        aria-label={"Decrease " + title}
        onClick={() => adjust(-1)}
      >
        −
      </button>
      <output aria-live="polite">{qty}</output>
      <button
        disabled={busy || qty >= 30}
        aria-label={"Increase " + title}
        onClick={() => adjust(1)}
      >
        +
      </button>
    </div>
  );
}
export function Actions({ food, title }) {
  const { user, busy, change } = useStore();
  const liked = user?.wishlist.includes(food);
  return (
    <div className="bar">
      <Quantity food={food} title={title} />
      <button
        className="soft"
        disabled={busy}
        aria-label="Wishlist"
        aria-pressed={!!liked}
        onClick={() => change("wishlist", { food })}
      >
        <i className={"bi bi-heart" + (liked ? "-fill" : "")} />
      </button>
    </div>
  );
}
export default function Cards({ item }) {
  const { image, rating, title, paragraph, price, _id } = item;
  return (
    <Col sm={6} lg={4} xl={3} className="mb-4">
      <Card className="overflow-hidden h-100">
        <Link to={"/food/" + _id} className="overflow-hidden">
          <Card.Img variant="top" src={image} alt={title} />
        </Link>
        <Card.Body className="d-flex flex-column">
          <div className="bar justify-content-between">
            <span className="item_rating">
              <i className="bi bi-star-fill" />{" "}
              {rating ? rating.toFixed(1) : "New"}
            </span>
            <div className="menu_price">
              <h5 className="mb-0">{money(price)}</h5>
            </div>
          </div>
          <Card.Title className="mt-3">
            <Link to={"/food/" + _id}>{title}</Link>
          </Card.Title>
          <Card.Text className="flex-grow-1">{paragraph}</Card.Text>
          <Actions food={_id} title={title} />
        </Card.Body>
      </Card>
    </Col>
  );
}
