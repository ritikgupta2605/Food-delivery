import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useStore } from "../../store";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { authenticate, busy } = useStore();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    await authenticate("login", { email, password }, () => navigate("/menu"));
  };

  return (
    <div className="auth_page_wrapper">
      <div className="auth_container">
        <h2>Login</h2>
        <form onSubmit={handleLogin}>
          <input
            type="email"
            placeholder="Email"
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="password"
            minLength={8}
            placeholder="Password (8+ characters)"
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button disabled={busy} type="submit">
            Login
          </button>
        </form>
        <p>
          Don’t have an account? <Link to="/signup">Sign up</Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
