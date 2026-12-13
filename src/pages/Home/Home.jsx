import React from "react";
import Layout from "../../components/Layouts/Layout";
import "../../styles/HomeStyle.css";
import { Container, Row, Col } from "react-bootstrap";
import Burger from "../../assets/hero/hero-2.png";
import { Link } from "react-router-dom";

const Home = () => {
  return (
    <Layout>
      {/* Home Section Hero Banner */}
      <section className="hero_section">
        <Container>
          <Row>
            <Col lg={7} className="mb-5 mb-lg-0">
              <div className="position-relative">
                <img src={Burger} className="img-fluid" alt="Hero" />
                <div className="price_badge">
                  <div className="badge_text">
                    <h4>10% OFF</h4>
                    <h4>TASTY10</h4>
                  </div>
                </div>
              </div>
            </Col>
            <Col lg={5}>
              <div className="hero_text text-center">
                <h1 className="text-white">Delicious Burger</h1>
                <h2 className="text-white">Made to order</h2>
                <p className="text-white pt-2 pb-4">
                  Build your bag and use TASTY10 at checkout. Enjoy free
                  delivery from ₹500.
                </p>
                <Link to="/menu" className="btn order_now">
                  Order Now
                </Link>
              </div>
            </Col>
          </Row>
        </Container>
      </section>
    </Layout>
  );
};

export default Home;
