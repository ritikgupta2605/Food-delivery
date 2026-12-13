import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useStore } from "../../store";

const Signup = () => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const { authenticate, busy } = useStore();
  const navigate = useNavigate();

  const [pending, setPending] = useState(false);
  const [code, setCode] = useState("");
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  function submit(otp) {
    authenticate("register", { name, email, password, otp }, () => navigate("/menu"), () => {
      setPending(true);
      setCode("");
      setSeconds(60);
    });
  }

  const handleSignup = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      alert("Passwords do not match.");
      return;
    }

    submit(pending ? code : undefined);
  };

  return (
    <div className="auth_page_wrapper">
      <div className="auth_container">
        <h2>{pending ? "Verify your email" : "Sign up"}</h2>
        <form onSubmit={handleSignup}>
          {pending ? <>
            <p role="status">Enter the 6-digit code sent to <strong>{email}</strong>. It expires in 10 minutes.</p>
            <input aria-label="Email verification code" autoComplete="one-time-code"
              inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoFocus
              placeholder="000000" required value={code}
              onChange={e => setCode(e.target.value.replace(/[^0-9]/g, ""))} />
            <button disabled={busy || code.length !== 6}>Verify &amp; sign up</button>
            <div className="otp-actions">
              <button type="button" disabled={busy || !!seconds} onClick={() => submit()}>
                {seconds ? "Resend in " + seconds + "s" : "Resend code"}
              </button>
              <button type="button" disabled={busy} onClick={() => setPending(false)}>Change email</button>
            </div>
          </> : <>
          <input
            type="text"
            placeholder="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="password"
            minLength={8}
            placeholder="Password (8+ characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Confirm Password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />
          <button disabled={busy} type="submit">
            Sign Up
          </button>
          </>}
        </form>
        <p>
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </div>
    </div>
  );
};

export default Signup;
