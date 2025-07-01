import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Home from "./pages/Home/Home";
import About from './pages/Home/About';
import OurMenu from "./pages/Home/OurMenu";
import Shop from "./pages/Home/Shop";
import Blog from "./pages/Home/Blog";
import Contact from "./pages/Home/Contact";
import Login from "./pages/Home/Login";
import Signup from "./pages/Home/Signup";


function App() {
  return (
    <Router>
      <Routes>
        <Route path="/home" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/menu" element={<OurMenu />} />
        <Route path="/shop" element={<Shop />} />
        <Route path="/blog" element={<Blog />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Signup />} />
      </Routes>
    </Router>
  );
}

export default App;
