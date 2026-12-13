// src/pages/Contact.js
import React from "react";
import Layout from "../../components/Layouts/Layout";
import { Container, Row, Col } from "react-bootstrap";
import { Link } from "react-router-dom";

function Contact() {
  return (
    <Layout>
      <section className="contact_section">
        <Container>
          <Row className="justify-content-center">
            <Col sm={8} className="text-center">
              <h4>Need help?</h4>
              <h2>Contact the kitchen</h2>
              <p>For an order enquiry, have your order number ready.</p>
              <Link
                to="tel:7905630259"
                className="btn btn_red px-4 py-2 rounded-0"
              >
                Call: 7905630259
              </Link>
            </Col>
          </Row>
        </Container>
      </section>
    </Layout>
  );
}

export default Contact;
