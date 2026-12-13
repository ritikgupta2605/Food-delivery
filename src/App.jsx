import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Home from "./pages/Home/Home";
import About from "./pages/Home/About";
import OurMenu from "./pages/Home/OurMenu";
import Shop from "./pages/Home/Shop";
import Blog from "./pages/Home/Blog";
import Contact from "./pages/Home/Contact";
import Login from "./pages/Home/Login";
import Signup from "./pages/Home/Signup";
import { Guard, Provider } from "./store";
import { Details } from "./pages/Home/OurMenu";
import { Profile, Cart, Page, Orders } from "./Checkout";
import Admin from "./Admin";

function App() {
  return (
    <Router>
      <Provider>
        <Routes>
          <Route path="/home" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/menu" element={<OurMenu />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/login" element={<Login />} />

          <Route path="/" element={<Home />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/food/:id" element={<Details />} />
          <Route
            path="/profile"
            element={
              <Guard>
                <Profile />
              </Guard>
            }
          />
          <Route
            path="/wishlist"
            element={
              <Guard>
                <OurMenu saved />
              </Guard>
            }
          />
          <Route
            path="/cart"
            element={
              <Guard>
                <Cart />
              </Guard>
            }
          />
          <Route
            path="/orders"
            element={
              <Guard>
                <Page title="Your orders">
                  <Orders />
                </Page>
              </Guard>
            }
          />
          <Route
            path="/admin"
            element={
              <Guard admin>
                <Admin />
              </Guard>
            }
          />
          <Route path="*" element={<Home />} />
        </Routes>
      </Provider>
    </Router>
  );
}

export default App;
