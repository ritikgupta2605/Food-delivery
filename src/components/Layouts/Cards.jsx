import React from "react";
import { Col, Card } from "react-bootstrap";
import { Link } from "react-router-dom";
import { useStore, money } from "../../store";
export function Actions({ food }) {
  const { user, busy, change } = useStore();
  const qty = user?.cart.find((x) => x.food === food)?.qty || 0;
  const liked = user?.wishlist.includes(food);
  return (
    <div className="bar">
      <button
        disabled={busy || qty >= 30}
        onClick={() => change("cart", { food, qty: qty + 1 })}
      >
        <i className="bi bi-bag" /> Add to bag {qty ? "(" + qty + ")" : ""}
      </button>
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
          <Actions food={_id} />
        </Card.Body>
      </Card>
    </Col>
  );
}
