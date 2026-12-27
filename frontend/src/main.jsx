import { createRoot } from "react-dom/client";
import { useState, useEffect } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { Gem, Menu, UserRound, ArrowUpRight } from "lucide-react";
import { api, Form, Load, label } from "./ui";
import {
  Home,
  Catalog,
  Detail,
  Inventory,
  Orders,
  Design,
  Designs,
} from "./store";
import { Sell, Cases, CaseDetail } from "./cases";
import "@fontsource/manrope/400.css";
import "@fontsource/manrope/600.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/cormorant-garamond/600-italic.css";
import "./style.css";
function Dashboard({ user }) {
  const cards = {
    CUSTOMER: [
      ["My gem orders", "/orders"],
      ["My selling requests", "/cases"],
      ["My custom jewelry requests", "/designs"],
    ],
    ADMIN: [
      ["Available gems", "/inventory"],
      ["Purchase cases", "/cases"],
      ["Pending reviews", "/cases", "SUBMITTED,PRELIMINARY_REVIEW"],
      [
        "Accepted offers",
        "/cases",
        "OFFER_ACCEPTED,AGREEMENT_PENDING,PAYOUT_PENDING",
      ],
      ["Custom jewelry requests", "/designs"],
      ["Gem orders", "/orders"],
    ],
    GEMOLOGIST: [
      [
        "Pending inspections",
        "/cases",
        "INSPECTION_SCHEDULED,ITEM_RECEIVED,GEMOLOGIST_REVIEW",
      ],
      ["Valuation cases", "/cases", "VALUATION_PENDING"],
      ["Assigned cases", "/cases"],
    ],
    COMPLIANCE: [["Pending KYC checks", "/cases"]],
    FINANCE: [
      ["Pending seller payouts", "/cases", "PAYOUT_PENDING"],
      ["Payment history", "/cases"],
    ],
  }[user.role];
  return (
    <>
      <small>{label(user.role)} dashboard</small>
      <h1>Welcome, {user.name}</h1>
      <div className="grid md:grid-cols-3 gap-4">
        {cards.map(([title, path, filter]) => (
          <Link
            key={title}
            className="panel"
            to={path + (filter ? "?status=" + filter : "")}
          >
            <ArrowUpRight className="float-right" />
            <h3>{title}</h3>
            <Load
              url={
                {
                  "/inventory": "/gems",
                  "/cases": "/purchase-submissions",
                  "/designs": "/custom-jewelry",
                }[path] || path
              }
            >
              {(rows) => (
                <h2>
                  {
                    rows.filter(
                      (x) => !filter || filter.split(",").includes(x.status),
                    ).length
                  }
                </h2>
              )}
            </Load>
          </Link>
        ))}
      </div>
    </>
  );
}
function Auth({ register, setUser }) {
  const go = useNavigate(),
    { state } = useLocation();
  return (
    <section className="panel auth">
      <small>Serendib · Members</small>
      <h2>{register ? "Create account" : "Welcome back"}</h2>
      <Form
        fields={register ? "name email password" : "email password"}
        submit={register ? "Register" : "Log in"}
        onSave={async (b) => {
          const { data } = await api.post(
            register ? "/auth/register" : "/auth/login",
            b,
          );
          localStorage.token = data.token;
          setUser(data.user);
          go(state?.from || "/dashboard", { replace: true });
        }}
      />
      <p>Password must contain at least 8 characters.</p>
      <Link state={state} to={register ? "/login" : "/register"}>
        {register ? "Already registered? Log in" : "Create a customer account"}{" "}
        →
      </Link>
    </section>
  );
}
function App() {
  const [user, setUser] = useState(localStorage.token ? undefined : null),
    [open, toggle] = useState(false);
  const location = useLocation(),
    go = useNavigate();
  useEffect(() => {
    if (localStorage.token)
      api
        .get("/auth/me")
        .then((r) => setUser(r.data))
        .catch(() => {
          localStorage.removeItem("token");
          setUser(null);
        });
  }, []);
  useEffect(() => {
    toggle(false);
    window.scrollTo(0, 0);
  }, [location]);
  if (user === undefined) return <p>Loading…</p>;
  const role = user?.role,
    admin = role === "ADMIN",
    customer = role === "CUSTOMER";
  const guard = (page, allowed = true) =>
    !user ? (
      <Navigate replace to="/login" state={{ from: location.pathname }} />
    ) : allowed ? (
      page
    ) : (
      <Navigate replace to="/dashboard" />
    );
  return (
    <>
      <header>
        <div className="wrap bar">
          <Link className="brand" to="/">
            <Gem />
            <div>
              SERENDIB<span>GEMS & JEWELRY</span>
            </div>
          </Link>
          <nav className={open ? "open" : ""}>
            {[
              ["Home", "/"],
              ["Buy Gems", "/gems"],
              ...(!user || customer
                ? [
                    ["Sell Your Gem", "/sell"],
                    ["Custom Jewelry", "/design"],
                  ]
                : []),
              ["Dashboard", "/dashboard"],
            ].map(([title, path]) => (
              <NavLink key={path} to={path}>
                {title}
              </NavLink>
            ))}
          </nav>
          {user ? (
            <button
              onClick={() => {
                localStorage.removeItem("token");
                setUser(null);
                go("/");
              }}
            >
              Log out
            </button>
          ) : (
            <Link className="button" to="/login">
              <UserRound size={17} /> Login / Register
            </Link>
          )}
          <button
            aria-label="Menu"
            className="mobile"
            onClick={() => toggle(!open)}
          >
            <Menu />
          </button>
        </div>
      </header>
      <main className={location.pathname === "/" ? "" : "wrap page"}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/gems" element={<Catalog />} />
          <Route path="/gems/:id" element={<Detail user={user} />} />
          <Route path="/login" element={<Auth setUser={setUser} />} />
          <Route
            path="/register"
            element={<Auth register setUser={setUser} />}
          />
          <Route path="/dashboard" element={guard(<Dashboard user={user} />)} />
          <Route path="/inventory" element={guard(<Inventory />, admin)} />
          <Route
            path="/orders"
            element={guard(<Orders admin={admin} />, admin || customer)}
          />
          <Route path="/design" element={guard(<Design />, customer)} />
          <Route
            path="/designs"
            element={guard(<Designs admin={admin} />, admin || customer)}
          />
          <Route path="/sell" element={guard(<Sell />, customer)} />
          <Route path="/cases" element={guard(<Cases role={role} />)} />
          <Route
            path="/cases/:id"
            element={guard(<CaseDetail role={role} />)}
          />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
      <footer>Serendib Gems & Jewelry · Colombo, Sri Lanka</footer>
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
