import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { Row } from "react-bootstrap";
import Layout from "../../components/Layouts/Layout";
import Cards from "../../components/Layouts/Cards";
import Burger from "../../assets/hero/hero-2.png";
import { useData, Load } from "../../store";
import "../../styles/HomeStyle.css";

export default function Home() {
  const picks = useData("/foods?sort=rating");
  const go = useNavigate();
  return (
    <Layout>
      <main className="container landing">
        <section className="welcome">
          <div className="intro">
            <span className="offer">
              <i className="bi bi-ticket-perforated" /> 10% off with{" "}
              <b>TASTY10</b>
            </span>
            <h1>
              Find your
              <br />
              next <em>burger.</em>
            </h1>
            <p>Free delivery on orders from ₹500.</p>
            <form
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                const q = e.currentTarget.q.value.trim();
                go(q ? "/menu?q=" + encodeURIComponent(q) : "/menu");
              }}
            >
              <i className="bi bi-search" />
              <input
                aria-label="Search burgers"
                maxLength={80}
                type="search"
                name="q"
                placeholder="Search burgers or ingredients"
              />
              <button aria-label="Search menu">
                <i className="bi bi-arrow-right" />
              </button>
            </form>
          </div>
          <div className="hero-food">
            <img
              src={Burger}
              alt="Burger with fresh toppings"
              fetchpriority="high"
            />
          </div>
        </section>
        <section className="store picks">
          <div className="section-title">
            <h2>Kitchen picks</h2>
            <Link to="/menu">
              View menu <i className="bi bi-arrow-right" />
            </Link>
          </div>
          <Load result={picks}>
            {(data) =>
              data.count ? (
                <Row>
                  {data.items.slice(0, 4).map((item) => (
                    <Cards key={item._id} item={item} />
                  ))}
                </Row>
              ) : (
                <p>Check back soon for new dishes.</p>
              )
            }
          </Load>
        </section>
      </main>
    </Layout>
  );
}
