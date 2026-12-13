import React, { useState } from "react";
import Layout from "../../components/Layouts/Layout";
import { Container, Row } from "react-bootstrap";
import Cards, { Actions } from "../../components/Layouts/Cards";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useData, useStore, Pages, api, money, Load } from "../../store";
export function Filters({ onChange, query = "" }) {
  const cats = useData("/categories");
  return (
    <form
      className="bar filters"
      onSubmit={(e) => e.preventDefault()}
      onChange={(e) =>
        onChange(new URLSearchParams(new FormData(e.currentTarget)).toString())
      }
    >
      <input
        name="q"
        defaultValue={query}
        type="search"
        placeholder="Search burgers or ingredients"
        aria-label="Search"
        maxLength="80"
      />
      <select name="category" aria-label="Category">
        <option value="">All categories</option>
        {cats.data?.map((c) => (
          <option key={c._id} value={c._id}>
            {c.name}
          </option>
        ))}
      </select>
      <select name="sort" aria-label="Sort">
        <option value="">Menu order</option>
        <option value="low">Price ↑</option>
        <option value="high">Price ↓</option>
        <option value="rating">Top rated</option>
      </select>
    </form>
  );
}
export default function OurMenu({ saved = false }) {
  const [params] = useSearchParams();
  const query = params.get("q") || "";
  const [filters, set] = useState("q=" + encodeURIComponent(query)),
    [page, go] = useState(1);
  const result = useData(
    saved ? "/wishlist" : "/foods?page=" + page + "&" + filters,
  );
  return (
    <Layout>
      <section className="menu_section store">
        <Container>
          <h2 className="text-center">
            {saved ? "Your wishlist" : "Our menu"}
          </h2>
          <p className="text-center">
            Use TASTY10 for 10% off · Free delivery from ₹500
          </p>
          {!saved && (
            <Filters
              query={query}
              onChange={(v) => {
                set(v);
                go(1);
              }}
            />
          )}
          <Load result={result}>
            {(data) => (
              <>
                <Row>
                  {(saved ? data : data.items).map((item) => (
                    <Cards key={item._id} item={item} />
                  ))}
                </Row>
                {!(saved ? data.length : data.count) && (
                  <p>
                    No items here yet. <Link to="/menu">Browse menu</Link>
                  </p>
                )}
                {!saved && (
                  <Pages page={page} set={go} count={data.count} size={8} />
                )}
              </>
            )}
          </Load>
        </Container>
      </section>
    </Layout>
  );
}
export function Details() {
  const { id } = useParams(),
    url = "/foods/" + id,
    result = useData(url),
    { run, user, busy, refresh } = useStore();
  return (
    <Layout>
      <main className="store container">
        <Link to="/menu">← Menu</Link>
        <Load result={result}>
          {(f) => (
            <div className="split">
              <img
                src={f.image}
                alt={f.title}
                className="img-fluid rounded-4"
              />
              <div className="panel">
                <h1>{f.title}</h1>
                <p>{f.paragraph}</p>
                <h3>{money(f.price)}</h3>
                <Actions food={id} title={f.title} />
                <h3 className="mt-4">Reviews ({f.reviews.length})</h3>
                {user ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const form = e.currentTarget;
                      run(async () => {
                        await api.post(url + "/reviews", {
                          rating: Number(form.rating.value),
                          text: form.review.value,
                        });
                        form.reset();
                        refresh();
                      });
                    }}
                  >
                    <select name="rating" aria-label="Rating">
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} stars
                        </option>
                      ))}
                    </select>
                    <textarea
                      name="review"
                      placeholder="How was it?"
                      minLength="2"
                      maxLength="500"
                      required
                    />
                    <button disabled={busy}>Save review</button>
                  </form>
                ) : (
                  <Link to="/login">Sign in to review</Link>
                )}
                {f.reviews.map((r) => (
                  <p key={r._id}>
                    <strong>
                      {r.name} · {r.rating} ★
                    </strong>{" "}
                    {r.text}
                  </p>
                ))}
              </div>
            </div>
          )}
        </Load>
      </main>
    </Layout>
  );
}
