import React from "react";
import { Dropdown } from "react-bootstrap";
import { Link, NavLink } from "react-router-dom";
import Logo from "../../assets/logo/logo.png";
import { useStore } from "../../store";

export default function Header() {
  const { user, logout } = useStore();
  const count = user?.cart.reduce((n, x) => n + x.qty, 0) || 0;
  return (
    <header className="topline">
      <nav className="container" aria-label="Main">
        <Link className="brand" to="/" aria-label="Tasty Burger">
          <img src={Logo} alt="Tasty Burger" />
        </Link>
        <NavLink to="/" end>
          <i className="bi bi-house" aria-hidden="true" />
          Home
        </NavLink>
        <NavLink to="/menu">
          <i className="bi bi-grid" />
          Menu
        </NavLink>
        {user ? (
          <Dropdown align="end">
            <Dropdown.Toggle variant="light" id="account">
              <i className="bi bi-person-circle" />
              Account
            </Dropdown.Toggle>
            <Dropdown.Menu>
              <Dropdown.Item as={Link} to="/orders">
                Orders
              </Dropdown.Item>
              <Dropdown.Item as={Link} to="/wishlist">
                Wishlist
              </Dropdown.Item>
              <Dropdown.Item as={Link} to="/profile">
                Profile
              </Dropdown.Item>
              {user.admin && (
                <Dropdown.Item as={Link} to="/admin">
                  Dashboard
                </Dropdown.Item>
              )}
              <Dropdown.Divider />
              <Dropdown.Item onClick={logout}>Sign out</Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown>
        ) : (
          <Link to="/login">
            <i className="bi bi-person-circle" />
            Sign in
          </Link>
        )}
        <NavLink className="basket" to={user ? "/cart" : "/login"}>
          <i className="bi bi-bag" />
          Cart{count > 0 && <b>{count}</b>}
        </NavLink>
      </nav>
    </header>
  );
}
