import React, { createContext, useState, useContext, useEffect } from "react";
import axios from "axios";
import { Navigate, useNavigate } from "react-router-dom";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  timeout: 65000,
});
api.interceptors.request.use((c) => {
  if (sessionStorage.token)
    c.headers.Authorization = "Bearer " + sessionStorage.token;
  return c;
});
const Store = createContext();
export const useStore = () => useContext(Store);
export const money = (p) => "₹" + (p / 100).toFixed(2);
export function Provider({ children }) {
  const [user, set] = useState(),
    [ready, start] = useState(!sessionStorage.token),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [version, refresh] = useState(0);
  const nav = useNavigate();
  function logout() {
    sessionStorage.removeItem("token");
    set(null);
    nav("/login");
  }
  async function run(fn) {
    wait(true);
    warn("");
    try {
      return await fn();
    } catch (e) {
      if (e.response?.status === 401 && sessionStorage.token) logout();
      warn(e.response?.data?.error || e.message || "Please retry");
    } finally {
      wait(false);
    }
  }
  async function reload() {
    const token = sessionStorage.token;
    const r = await api.get("/me");
    if (token === sessionStorage.token) set(r.data);
  }
  useEffect(() => {
    if (sessionStorage.token) run(reload).finally(() => start(true));
  }, []);
  function authenticate(path, data, done, onChallenge) {
    run(async () => {
      const result = (await api.post("/" + path, data)).data;
      if (result.verificationRequired) return onChallenge();
      sessionStorage.token = result.token;
      await reload();
      done();
    });
  }
  function change(path, data, done) {
    if (!user) return nav("/login");
    return run(async () => {
      set((await api.put("/me/" + path, data)).data);
      refresh((v) => v + 1);
      done?.();
    });
  }
  return (
    <Store.Provider
      value={{
        user,
        busy,
        run,
        authenticate,
        logout,
        change,
        version,
        reload,
        refresh: () => refresh((v) => v + 1),
      }}
    >
      {error && (
        <button
          className="alert alert-danger notice"
          role="alert"
          onClick={() => warn("")}
        >
          {error} ×
        </button>
      )}
      {busy && (
        <div className="progressbar" role="status">
          Saving…
        </div>
      )}
      {ready ? children : "Loading…"}
    </Store.Provider>
  );
}
export function Guard({ children, admin }) {
  const { user } = useStore();
  return !user ? (
    <Navigate to="/login" replace />
  ) : admin && !user.admin ? (
    <Navigate to="/menu" replace />
  ) : (
    children
  );
}
export function useData(url, poll = false) {
  const { version } = useStore(),
    [result, set] = useState({});
  useEffect(() => {
    if (!url) return;
    let active = true;
    const load = () =>
      api
        .get(url)
        .then((r) => {
          if (active) set({ url, data: r.data });
        })
        .catch((e) => {
          if (active) set({ url, error: e.response?.data?.error || e.message });
        });
    load();
    const timer = poll && setInterval(load, 20000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [url, version, poll]);
  return result.url === url ? result : {};
}
export function Load({ result, children }) {
  return result.error ? (
    <p role="alert">
      {result.error}{" "}
      <button onClick={() => window.location.reload()}>Retry</button>
    </p>
  ) : result.data ? (
    children(result.data)
  ) : (
    <p role="status">Loading…</p>
  );
}
export function Pages({ page, set, count, size = 10 }) {
  return count > size || page > 1 ? (
    <div className="bar">
      <button disabled={page === 1} onClick={() => set(page - 1)}>
        Previous
      </button>{" "}
      Page {page}{" "}
      <button disabled={page * size >= count} onClick={() => set(page + 1)}>
        Next
      </button>
    </div>
  ) : null;
}
