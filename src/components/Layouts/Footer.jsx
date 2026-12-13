import React from "react";
import { Link } from "react-router-dom";
export default function Footer() {
  return (
    <footer className="footnote">
      <div className="container">
        <strong>Tasty Burger</strong>
        <Link to="/about">About</Link>
        <Link to="/blog">Reviews</Link>
        <Link to="/contact">Help</Link>
      </div>
    </footer>
  );
}
