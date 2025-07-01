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
              <h4>We Guarantee</h4>
              <h2>30 Minutes Delivery!</h2>
              <p>
                Aliquam a augue suscipit, luctus neque purus ipsum neque undo
                dolor primis libero tempus, blandit a cursus varius luctus neque
                magna
              </p>
              <Link to="/home" className="btn btn_red px-4 py-2 rounded-0">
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
