import { Modal } from "react-bootstrap";
import { Quantity } from "./components/Layouts/Cards";
import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api, useData, useStore, money, Load, Pages } from "./store";
import Layout from "./components/Layouts/Layout";
export const Page = ({ title, children }) => (
  <Layout>
    <main className="container store">
      <h1>{title}</h1>
      {children}
    </main>
  </Layout>
);
function address(a) {
  return [a.line, a.city, a.pin, a.phone].join(", ");
}
function Addresses({ select, value }) {
  const { user, change, busy } = useStore(),
    [edit, set] = useState(null);
  return (
    <section className="panel">
      <h3>Delivery addresses</h3>
      {user.addresses.map((a) => (
        <div key={a._id} className="line">
          <label>
            {select && (
              <input
                type="radio"
                name="address"
                checked={value === a._id}
                onChange={() => select(a._id)}
              />
            )}{" "}
            {address(a)}
          </label>
          <div className="bar">
            <button className="soft" onClick={() => set(a)}>
              Edit
            </button>
            <button
              className="soft"
              disabled={busy}
              onClick={() => change("remove", { id: a._id }, () => set(null))}
            >
              Delete
            </button>
          </div>
        </div>
      ))}
      <form
        key={edit?._id || user.addresses.length}
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget;
          change(
            "address",
            { id: edit?._id, ...Object.fromEntries(new FormData(f)) },
            () => {
              set(null);
              f.reset();
            },
          );
        }}
      >
        {["line", "city", "pin", "phone"].map((k, i) => (
          <label key={k}>
            {
              [
                "House, street and locality",
                "City",
                "6-digit PIN code",
                "10-digit mobile number",
              ][i]
            }
            <input
              name={k}
              defaultValue={edit?.[k]}
              required
              pattern={
                [undefined, undefined, "[1-9][0-9]{5}", "[6-9][0-9]{9}"][i]
              }
              inputMode={i > 1 ? "numeric" : "text"}
            />
          </label>
        ))}
        <button disabled={busy}>{edit ? "Update" : "Add"} address</button>
        {edit && (
          <button type="button" className="soft" onClick={() => set(null)}>
            Cancel
          </button>
        )}
      </form>
    </section>
  );
}
export function Profile() {
  const { user, change, busy } = useStore(),
    [saved, set] = useState(false);
  return (
    <Page title="Your profile">
      <div className="split">
        <section className="panel">
          <h3>{user.email}</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              change("profile", { name: e.target.full.value }, () => set(true));
            }}
          >
            <label>
              Full name
              <input
                name="full"
                defaultValue={user.name}
                required
                onChange={() => set(false)}
              />
            </label>
            <button disabled={busy}>
              {saved ? "Saved ✓" : "Save profile"}
            </button>
          </form>
        </section>
        <Addresses />
      </div>
    </Page>
  );
}
async function loadGateway() {
  if (window.Razorpay) return;
  await new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = resolve;
    s.onerror = () => reject(Error("Could not load Razorpay"));
    document.head.append(s);
  });
}
export function Cart() {
  const { user, change, busy, run, reload } = useStore(),
    [code, apply] = useState(""),
    [chosen, select] = useState(""),
    [demo, setDemo] = useState(false),
    [method, pay] = useState("COD"),
    nav = useNavigate();
  const result = useData("/cart?coupon=" + encodeURIComponent(code));
  const selected =
    user.addresses.find((a) => a._id === chosen) || user.addresses[0];
  function submit(bill, demoOutcome) {
    setDemo(false);
    run(async () => {
      if (method === "Razorpay") await loadGateway();
      const {
        data: { order, key },
      } = await api.post("/orders", {
        address: selected._id,
        demoOutcome,
        method,
        coupon: code,
        total: bill.total,
        version: bill.version,
      });
      if (method === "Razorpay") {
        await reload();
        const outcome = await new Promise((resolve) => {
          const modal = new window.Razorpay({
            key,
            order_id: order.gateway,
            amount: order.total,
            currency: "INR",
            name: "Tasty Burger",
            prefill: { email: user.email, contact: selected.phone },
            handler: resolve,
            retry: { enabled: false },
            modal: { ondismiss: () => resolve({ outcome: "Cancelled" }) },
          });
          modal.on("payment.failed", () => {
            resolve({ outcome: "Failed" });
            modal.close();
          });
          modal.open();
        });
        try {
          await api.post("/orders/" + order._id + "/payment", outcome);
        } finally {
          nav("/orders");
        }
      }
      await reload();
      nav("/orders");
    });
  }
  return (
    <Page title="Your cart">
      <Link to="/menu">← Continue shopping</Link>
      {!user.cart.length ? (
        <p>Your cart is empty.</p>
      ) : (
        <div className="split">
          <div>
            <Load result={result}>
              {(b) => (
                <section className="panel">
                  {b.lines.map(({ food, title, qty, price, image }) => (
                    <div className="line" key={food}>
                      {image && <img className="thumb" alt="" src={image} />}
                      <strong>
                        {title} · {money(price * qty)}
                      </strong>
                      <div className="bar">
                        <Quantity food={food} title={title} />
                        <button
                          className="soft"
                          disabled={busy}
                          onClick={() => change("cart", { food, qty: 0 })}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </section>
              )}
            </Load>
            <form
              className="bar panel"
              onSubmit={(e) => {
                e.preventDefault();
                apply(e.target.code.value.trim());
              }}
            >
              <input name="code" placeholder="Coupon · TASTY10" />
              <button>Apply</button>
              <button className="soft" type="reset" onClick={() => apply("")}>
                Clear
              </button>
            </form>
            <Addresses select={select} value={selected?._id} />
          </div>
          <section className="panel">
            <h3>Order summary</h3>
            <Load result={result}>
              {(b) => (
                <>
                  {["subtotal", "discount", "tax", "delivery", "total"].map(
                    (k) => (
                      <div key={k} className="line text-capitalize">
                        {k === "tax" ? "Tax (5%)" : k}
                        <strong>
                          {k === "discount" ? "−" : ""}
                          {money(b[k])}
                        </strong>
                      </div>
                    ),
                  )}
                  {b.portfolio && (
                    <p className="alert alert-warning">
                      Portfolio demo only. Use fictional delivery details. No
                      payments or deliveries will be made.
                    </p>
                  )}
                  <label>
                    Payment method
                    <select
                      value={method}
                      onChange={(e) => pay(e.target.value)}
                    >
                      <option value="COD">Cash on delivery</option>
                      {b.demo && (
                        <option value="Demo">
                          Demo payment · no real money
                        </option>
                      )}
                      {b.online && (
                        <option value="Razorpay">Razorpay · test mode</option>
                      )}
                    </select>
                  </label>
                  {!selected && <p>Add a delivery address first.</p>}
                  {b.version !== user.__v && (
                    <button onClick={() => window.location.reload()}>
                      Refresh cart
                    </button>
                  )}
                  <button
                    className="w-100"
                    disabled={busy || !selected || b.version !== user.__v}
                    onClick={() =>
                      method === "Demo" ? setDemo(true) : submit(b)
                    }
                  >
                    {method === "COD"
                      ? "Place order"
                      : method === "Demo"
                        ? "Try demo payment"
                        : "Pay in test mode"}{" "}
                    · {money(b.total)}
                  </button>
                  <Modal
                    centered
                    show={demo}
                    onHide={() => setDemo(false)}
                    aria-labelledby="demo-title"
                  >
                    <Modal.Header closeButton>
                      <Modal.Title id="demo-title">Demo payment</Modal.Title>
                    </Modal.Header>
                    <Modal.Body className="demo-pay">
                      <h3>{money(b.total)}</h3>
                      <p>
                        Choose a test result. No money will move and no food
                        will be delivered.
                      </p>
                      <button
                        className="btn btn-success"
                        disabled={busy}
                        onClick={() => submit(b, "Successful")}
                      >
                        Simulate success
                      </button>
                      <button
                        className="btn btn-outline-danger"
                        disabled={busy}
                        onClick={() => submit(b, "Declined")}
                      >
                        Simulate decline
                      </button>
                      <button
                        className="btn btn-light"
                        disabled={busy}
                        onClick={() => submit(b, "Cancelled")}
                      >
                        Cancel demo payment
                      </button>
                    </Modal.Body>
                  </Modal>
                </>
              )}
            </Load>
          </section>
        </div>
      )}
    </Page>
  );
}
const flow = {
  Placed: "Preparing",
  Preparing: "Out for delivery",
  "Out for delivery": "Delivered",
};
function Receipt({ order: o, close }) {
  const stages = [...Object.keys(flow), "Delivered"];
  const stage = stages.indexOf(o.status);
  return (
    <Modal
      show
      onHide={close}
      centered
      scrollable
      fullscreen="sm"
      aria-labelledby="receipt-heading"
      className="receipt"
    >
      <Modal.Header closeButton>
        <Modal.Title id="receipt-heading">Order #{o._id.slice(-7)}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <small>{new Date(o.createdAt).toLocaleString()}</small>
        {stage < 0 ? (
          <h3>{o.status}</h3>
        ) : (
          <ol aria-label="Order progress">
            {stages.map((label, i) => (
              <li
                key={label}
                aria-current={i === stage ? "step" : undefined}
                className={i <= stage ? "reached" : ""}
              >
                {label}
              </li>
            ))}
          </ol>
        )}
        {o.method === "Demo" && (
          <p className="simulation">
            Simulation only · No charge or real delivery.
          </p>
        )}
        <h3>Items</h3>
        {o.lines.map((x) => (
          <div className="charge" key={x.food}>
            <span>
              {x.qty} × {x.title}
              <small>{money(x.price)} each</small>
            </span>
            <strong>{money(x.qty * x.price)}</strong>
          </div>
        ))}
        <h3>Bill details</h3>
        <div className="charge">
          Subtotal<span>{money(o.subtotal)}</span>
        </div>
        {o.discount > 0 && (
          <div className="charge saving">
            Discount ({o.coupon})<span>−{money(o.discount)}</span>
          </div>
        )}
        <div className="charge">
          Delivery<span>{o.delivery ? money(o.delivery) : "Free"}</span>
        </div>
        <div className="charge">
          Tax<span>{money(o.tax)}</span>
        </div>
        <div className="charge grand">
          Order total<strong>{money(o.total)}</strong>
        </div>
        <h3>Payment</h3>
        <p>
          {o.method === "COD" ? "Cash on delivery" : o.method} · {o.payment}
        </p>
        <h3>Delivery address</h3>
        <address>
          {o.address.line}
          <br />
          {o.address.city} · {o.address.pin}
          <br />
          {o.address.phone}
        </address>
        <small>Order ID · {o._id}</small>
      </Modal.Body>
    </Modal>
  );
}
export function Orders({ admin = false }) {
  const [selected, selectOrder] = useState(null);
  const [page, set] = useState(1),
    result = useData((admin ? "/admin" : "") + "/orders?page=" + page, true),
    { run, busy, refresh, reload } = useStore();
  return (
    <Load result={result}>
      {(d) => (
        <>
          {!d.count && <p>No orders yet.</p>}
          {d.items.map((o) => {
            const url = "/orders/" + o._id;
            function update(status) {
              run(async () => {
                if (status) await api.patch(url, { status });
                else {
                  await api.post(url + "/payment", { reconcile: true });
                  await reload();
                }
                refresh();
              });
            }
            return (
              <section
                className="panel order-card"
                key={o._id}
                onClick={(event) => {
                  if (
                    event.currentTarget.contains(event.target) &&
                    !event.target.closest("a,button") &&
                    !window.getSelection()?.toString()
                  )
                    selectOrder(o._id);
                }}
              >
                <div className="line">
                  <h3>
                    #{o._id.slice(-7)} · {o.status}
                  </h3>
                  <strong>
                    {money(o.total)} · {o.method} · {o.payment}
                  </strong>
                </div>
                <p>
                  {new Date(o.createdAt).toLocaleString()} {admin && o.email}
                </p>
                <p>{o.lines.map((x) => x.qty + " × " + x.title).join(" · ")}</p>
                <p>{address(o.address)}</p>
                {o.method === "Demo" && (
                  <p>
                    Simulation only · No charge or real delivery.{" "}
                    {o.payment !== "Successful" && !admin && (
                      <Link to="/cart">Return to cart</Link>
                    )}
                  </p>
                )}
                <div className="bar">
                  <button
                    type="button"
                    className="view-order"
                    aria-label={"View order #" + o._id.slice(-7)}
                    onClick={() => selectOrder(o._id)}
                  >
                    View details{" "}
                    <i className="bi bi-chevron-right" aria-hidden="true" />
                  </button>
                  {admin && flow[o.status] && (
                    <button
                      disabled={busy}
                      onClick={() => update(flow[o.status])}
                    >
                      Mark {flow[o.status]}
                    </button>
                  )}
                  {o.status === "Placed" && o.method === "COD" && (
                    <button
                      className="soft"
                      disabled={busy}
                      onClick={() => update("Cancelled")}
                    >
                      Cancel order
                    </button>
                  )}
                  {!admin &&
                    o.method === "Razorpay" &&
                    o.payment !== "Paid" && (
                      <button disabled={busy} onClick={() => update()}>
                        Check payment
                      </button>
                    )}
                </div>
                {selected === o._id && (
                  <Receipt order={o} close={() => selectOrder(null)} />
                )}
              </section>
            );
          })}
          <Pages page={page} set={set} count={d.count} />
        </>
      )}
    </Load>
  );
}
