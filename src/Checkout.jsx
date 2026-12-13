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
    [method, pay] = useState("COD"),
    nav = useNavigate();
  const result = useData("/cart?coupon=" + encodeURIComponent(code));
  const selected =
    user.addresses.find((a) => a._id === chosen) || user.addresses[0];
  function submit(bill) {
    run(async () => {
      if (method === "Razorpay") await loadGateway();
      const {
        data: { order, key },
      } = await api.post("/orders", {
        address: selected._id,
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
    <Page title="Your bag">
      <Link to="/menu">← Continue shopping</Link>
      {!user.cart.length ? (
        <p>Your bag is empty.</p>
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
                        {[-1, 1, 0].map((n) => (
                          <React.Fragment key={n}>
                            {n === 1 && qty}
                            <button
                              className="soft"
                              disabled={busy || (qty >= 30 && n === 1)}
                              onClick={() =>
                                change("cart", { food, qty: n ? qty + n : 0 })
                              }
                            >
                              {n === 0 ? "Remove" : n === 1 ? "+" : "−"}
                            </button>
                          </React.Fragment>
                        ))}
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
                  <label>
                    Payment method
                    <select
                      value={method}
                      onChange={(e) => pay(e.target.value)}
                    >
                      <option value="COD">Cash on delivery</option>
                      <option disabled={!b.online} value="Razorpay">
                        {b.online
                          ? "Razorpay · test mode"
                          : "Razorpay · not configured"}
                      </option>
                    </select>
                  </label>
                  {!selected && <p>Add a delivery address first.</p>}
                  {b.version !== user.__v && (
                    <button onClick={() => window.location.reload()}>
                      Refresh bag
                    </button>
                  )}
                  <button
                    className="w-100"
                    disabled={busy || !selected || b.version !== user.__v}
                    onClick={() => submit(b)}
                  >
                    {method === "COD" ? "Place order" : "Pay in test mode"} ·{" "}
                    {money(b.total)}
                  </button>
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
export function Orders({ admin = false }) {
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
              <section className="panel" key={o._id}>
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
                <div className="bar">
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
              </section>
            );
          })}
          <Pages page={page} set={set} count={d.count} />
        </>
      )}
    </Load>
  );
}
