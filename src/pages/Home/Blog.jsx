import React from "react";
import Layout from "../../components/Layouts/Layout";
import { Container, Carousel } from "react-bootstrap";
import { Link } from "react-router-dom";
import { Load, useData } from "../../store";
export default function Blog() {
  const result = useData("/reviews");
  return (
    <Layout>
      <section className="blog_section text-white text-center">
        <Container>
          <h1>From our customers</h1>
          <Load result={result}>
            {(reviews) =>
              reviews.length ? (
                <Carousel>
                  {reviews.map((r) => (
                    <Carousel.Item key={r._id}>
                      <Carousel.Caption>
                        <div className="user_img">
                          <img src={r.image} alt={r.title} />
                        </div>
                        <p>{r.text}</p>
                        <div className="item_rating mb-2">
                          {"★".repeat(r.rating)}
                        </div>
                        <h5>
                          {r.name} ·{" "}
                          <Link className="text-white" to={"/food/" + r.food}>
                            {r.title}
                          </Link>
                        </h5>
                      </Carousel.Caption>
                    </Carousel.Item>
                  ))}
                </Carousel>
              ) : (
                <p>
                  Be the first to{" "}
                  <Link className="text-warning" to="/menu">
                    review a burger
                  </Link>
                  .
                </p>
              )
            }
          </Load>
        </Container>
      </section>
    </Layout>
  );
}
