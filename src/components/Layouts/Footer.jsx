import React from "react";
import { Link } from "react-router-dom";
import logo from "../../assets/logo/logo.png";

export default function Footer() {
  return (
    <footer className="footnote">
      <div className="container">
        <Link className="footer-brand" to="/">
          <img src={logo} alt="" width="60" />
          <strong>Tasty Burger</strong>
        </Link>
        <nav aria-label="Footer">
          <Link to="/about">About</Link>
          <Link to="/blog">Reviews</Link>
          <Link to="/contact">Help</Link>
        </nav>
        <small>© {new Date().getFullYear()}<span className="footer-name"> Tasty Burger</span><span className="footer-demo"> · Demo store</span></small>
      </div>
    </footer>
  );
}
