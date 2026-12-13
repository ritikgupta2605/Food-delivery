import React, { useState } from "react";
import { api, useStore, useData, Load, Pages, money } from "./store";
import { Orders, Page } from "./Checkout";
import { Filters } from "./pages/Home/OurMenu";
function useSave() {
  const { run, refresh } = useStore();
  return (method, path, data, done) =>
    run(async () => {
      await api({ method, url: "/admin/" + path, data });
      refresh();
      done?.();
    });
}
function Catalog() {
  const [edit, set] = useState(null),
    [page, go] = useState(1),
    [filters, filter] = useState(""),
    save = useSave(),
    cats = useData("/categories"),
    items = useData("/foods?page=" + page + "&" + filters),
    { busy, run, refresh } = useStore();
  function submit(e) {
    e.preventDefault();
    const form = e.currentTarget,
      data = Object.fromEntries(new FormData(form));
    run(async () => {
      const file = form.photo.files[0];
      if (file)
        data.image = (
          await api.post("/admin/image", file, {
            headers: { "Content-Type": file.type },
          })
        ).data.url;
      data.price = Math.round(Number(data.price) * 100);
      await api({
        method: edit ? "put" : "post",
        url: "/admin/foods" + (edit ? "/" + edit._id : ""),
        data,
      });
      set(null);
      form.reset();
      refresh();
    });
  }
  return (
    <div className="split">
      <div>
        <section className="panel">
          <h3>Categories</h3>
          <Load result={cats}>
            {(rows) => (
              <>
                {[...rows, {}].map((c) => (
                  <form
                    className="bar"
                    key={c._id || "new"}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = e.currentTarget;
                      save(
                        c._id ? "put" : "post",
                        "categories" + (c._id ? "/" + c._id : ""),
                        { name: f.titleField.value },
                        () => {
                          if (!c._id) f.reset();
                        },
                      );
                    }}
                  >
                    <input
                      name="titleField"
                      aria-label="Category name"
                      defaultValue={c.name}
                      placeholder="New category"
                      required
                    />
                    <button disabled={busy}>
                      {c._id ? "Rename" : "Create"}
                    </button>
                    {c._id && (
                      <button
                        className="soft"
                        type="button"
                        disabled={busy}
                        onClick={() => save("delete", "categories/" + c._id)}
                      >
                        Delete
                      </button>
                    )}
                  </form>
                ))}
              </>
            )}
          </Load>
        </section>
        <form
          className="panel"
          id="editor"
          key={edit?._id || "new"}
          onSubmit={submit}
        >
          <h3>{edit ? "Edit" : "Add"} food</h3>
          <label>
            Title
            <input name="title" defaultValue={edit?.title} required />
          </label>
          <label>
            Description
            <textarea
              name="paragraph"
              defaultValue={edit?.paragraph}
              required
            />
          </label>
          <label>
            Price in rupees
            <input
              type="number"
              min="1"
              max="10000"
              step="0.01"
              name="price"
              defaultValue={edit ? edit.price / 100 : ""}
              required
            />
          </label>
          <label>
            Category
            <select name="category" required defaultValue={edit?.category}>
              {cats.data?.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Existing menu path or Cloudinary URL
            <input
              name="image"
              defaultValue={edit?.image || "/menu/burger-11.jpg"}
            />
          </label>
          <label>
            Or upload an image (4 MB max)
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              id="photo"
            />
          </label>
          <button disabled={busy}>Save food</button>
          {edit && (
            <button type="button" className="soft" onClick={() => set(null)}>
              Cancel
            </button>
          )}
        </form>
      </div>
      <div>
        <Filters
          onChange={(v) => {
            filter(v);
            go(1);
          }}
        />
        <Load result={items}>
          {(d) => (
            <>
              {d.items.map((f) => (
                <div className="panel line" key={f._id}>
                  <img className="thumb" src={f.image} alt="" />
                  <strong>
                    {f.title} · {money(f.price)}
                  </strong>
                  <div className="bar">
                    <button
                      onClick={() => {
                        set(f);
                        document.getElementById("editor").scrollIntoView();
                      }}
                    >
                      Edit
                    </button>
                    <button
                      className="soft"
                      disabled={busy}
                      onClick={() =>
                        window.confirm("Delete " + f.title + "?") &&
                        save("delete", "foods/" + f._id)
                      }
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
              <Pages page={page} set={go} count={d.count} size={8} />
            </>
          )}
        </Load>
      </div>
    </div>
  );
}
function Users() {
  const [page, set] = useState(1),
    data = useData("/admin/users?page=" + page),
    save = useSave(),
    { busy } = useStore();
  return (
    <Load result={data}>
      {(d) => (
        <>
          {d.items.map((u) => (
            <div className="line panel" key={u._id}>
              {u.name} · {u.email}
              {u.admin ? (
                " · Admin"
              ) : (
                <button
                  disabled={busy}
                  onClick={() =>
                    save("patch", "users/" + u._id, { blocked: !u.blocked })
                  }
                >
                  {u.blocked ? "Unblock" : "Block"}
                </button>
              )}
            </div>
          ))}
          <Pages page={page} set={set} count={d.count} />
        </>
      )}
    </Load>
  );
}
export default function Admin() {
  const [tab, set] = useState("Overview"),
    stats = useData("/admin/stats", true);
  return (
    <Page title="Store dashboard">
      <div className="bar mb-4">
        {["Overview", "Menu", "Orders", "Users"].map((t) => (
          <button
            key={t}
            className={tab === t ? "" : "soft"}
            onClick={() => set(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Menu" ? (
        <Catalog />
      ) : tab === "Orders" ? (
        <Orders admin />
      ) : tab === "Users" ? (
        <Users />
      ) : (
        <Load result={stats}>
          {(d) => (
            <>
              <div className="metrics">
                {["users", "orders", "foods", "revenue"].map((k) => (
                  <section className="panel text-capitalize" key={k}>
                    {k}
                    <h3>{k === "revenue" ? money(d[k]) : d[k]}</h3>
                  </section>
                ))}
              </div>
              <h3>Paid sales by order date · IST</h3>
              {!d.sales.length && "No paid orders yet."}
              {d.sales.map((s) => (
                <div className="line" key={s._id}>
                  {s._id} · {s.orders} orders <strong>{money(s.amount)}</strong>
                </div>
              ))}
            </>
          )}
        </Load>
      )}
    </Page>
  );
}
