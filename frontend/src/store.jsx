import { useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { ArrowRight, Gem, ScanSearch, PenTool } from "lucide-react";
import {
  api,
  asset,
  Form,
  Facts,
  Load,
  Picture,
  money,
  Badge,
  Empty,
} from "./ui";
const categories = [
  "Blue Sapphire",
  "Ruby",
  "Padparadscha",
  "Yellow Sapphire",
  "Star Sapphire",
  "Other Gemstones",
];
export function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <small>Fine gemstones · Sri Lanka</small>
          <h1>
            The brilliance
            <br />
            of <em>Ceylon.</em>
          </h1>
          <p>
            Discover Sri Lankan gemstones, sell your own stone or create a piece
            of jewelry uniquely yours.
          </p>
          <div className="flex gap-3 flex-wrap">
            <Link className="button gold" to="/gems">
              Explore gems <ArrowRight size={17} />
            </Link>
            <Link className="button outlineBtn" to="/sell">
              Sell your gem
            </Link>
          </div>
        </div>
      </section>
      <div className="wrap">
        <section className="services">
          {[
            [Gem, "Buy Gems", "Explore our verified collection.", "/gems"],
            [
              ScanSearch,
              "Sell Your Gem",
              "Submit a stone for expert evaluation.",
              "/sell",
            ],
            [
              PenTool,
              "Custom Jewelry",
              "Design with your gem or one of ours.",
              "/design",
            ],
          ].map(([Icon, title, copy, url]) => (
            <Link to={url} key={title}>
              <Icon />
              <div>
                <h3>{title}</h3>
                <p>{copy}</p>
              </div>
              <ArrowRight size={18} />
            </Link>
          ))}
        </section>
        <section className="collection">
          <small>Our collection</small>
          <h2>Shop by gemstone</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {categories.map((name, i) => (
              <Link key={name} to={"/gems?type=" + encodeURIComponent(name)}>
                <Picture src={"tile:" + i} />
                <h3>{name}</h3>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
export function Catalog() {
  const [params] = useSearchParams(),
    [filter, set] = useState({ gemType: params.get("type") || "" });
  return (
    <>
      <small>Company inventory</small>
      <h1>Buy gems</h1>
      <Load url="/gems">
        {(gems) => {
          const list = gems.filter((g) =>
            Object.entries(filter).every(
              ([k, v]) =>
                !v ||
                (k === "search"
                  ? [g.name, g.sku, g.colour, g.gemType]
                      .join(" ")
                      .toLowerCase()
                      .includes(v.toLowerCase())
                  : k === "max"
                    ? g.priceLKR <= +v
                    : v === categories[5]
                      ? !categories.slice(0, 5).includes(g.gemType)
                      : g[k] === v),
            ),
          );
          const props = (k) => ({
            value: filter[k] || "",
            onChange: (e) => set({ ...filter, [k]: e.target.value }),
          });
          return (
            <>
              <div className="filters">
                <input placeholder="Search gems" {...props("search")} />
                {["gemType", "origin", "treatment"].map((k, i) => (
                  <select key={k} {...props(k)}>
                    <option value="">
                      {["All types", "All origins", "All treatments"][i]}
                    </option>
                    {[
                      ...new Set([
                        ...gems.map((g) => g[k]),
                        ...(i ? [] : categories),
                      ]),
                    ].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                ))}
                <input type="number" placeholder="Max LKR" {...props("max")} />
                <button onClick={() => set({})}>Reset</button>
              </div>
              {!list.length && <Empty />}
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {list.map((g) => (
                  <Link key={g.id} className="product" to={"/gems/" + g.id}>
                    <Picture src={g.imageUrl} />
                    <h3>{g.name}</h3>
                    <p>
                      {g.caratWeight} ct · {g.shape} · {g.origin}
                    </p>
                    <b>{money(g.priceLKR)}</b>
                  </Link>
                ))}
              </div>
            </>
          );
        }}
      </Load>
    </>
  );
}
const specs =
  "gemType caratWeight colour clarity shape cut dimensions transparency origin treatment certificateLab certificateNumber";
export function Detail({ user }) {
  const { id } = useParams(),
    go = useNavigate();
  return (
    <Load url={"/gems/" + id}>
      {(g) => (
        <div className="grid md:grid-cols-2 gap-10">
          <Picture src={g.imageUrl} />
          <div>
            <small>
              {g.sku} · {g.caratWeight} ct
            </small>
            <h1>{g.name}</h1>
            <p>{g.description}</p>
            <h3>{money(g.priceLKR)}</h3>
            <Facts data={g} fields={specs} />
            {!user ? (
              <Link
                className="button"
                to="/login"
                state={{ from: "/gems/" + id }}
              >
                Sign in to reserve
              </Link>
            ) : (
              user.role === "CUSTOMER" && (
                <Form
                  submit="Reserve / Buy"
                  onSave={async () => {
                    await api.post("/orders", { gemId: id });
                    go("/orders");
                  }}
                />
              )
            )}
          </div>
        </div>
      )}
    </Load>
  );
}
export function Inventory() {
  return (
    <>
      <h1>Gem inventory</h1>
      <Load url="/admin/gems">
        {(gems, refresh) =>
          [{}, ...gems].map((g) => (
            <details key={g.id || 0} className="panel">
              <summary>
                {g.id ? (
                  <>
                    {g.sku} · {g.name} · {money(g.priceLKR)}{" "}
                    <Badge value={g.status} />
                  </>
                ) : (
                  "+ Create gem"
                )}
              </summary>
              <Form
                initial={g}
                fields={
                  "sku name " + specs + " priceLKR description imageUrl status"
                }
                optional="description imageUrl certificateLab certificateNumber"
                options={{
                  status: ["AVAILABLE", "RESERVED", "SOLD", "HIDDEN"],
                }}
                submit="Save gem"
                onSave={async (body) => {
                  await (g.id
                    ? api.put("/gems/" + g.id, body)
                    : api.post("/gems", body));
                  refresh();
                }}
              />
            </details>
          ))
        }
      </Load>
    </>
  );
}
export function Orders({ admin }) {
  return (
    <>
      <h1>{admin ? "Gem orders" : "My gem orders"}</h1>
      <Load url="/orders">
        {(list, refresh) =>
          list.length ? (
            list.map((o) => (
              <article className="panel" key={o.id}>
                <Badge value={o.status} />
                <h3>
                  #{o.id} · {o.gem.name}
                </h3>
                {o.user.email} · {money(o.amount)}
                {admin &&
                  ["PENDING", "PAYMENT_CONFIRMED"].includes(o.status) && (
                    <Form
                      fields="status"
                      options={{
                        status:
                          o.status === "PENDING"
                            ? ["PAYMENT_CONFIRMED", "CANCELLED"]
                            : ["COMPLETED"],
                      }}
                      submit="Update order"
                      onSave={async (b) => {
                        await api.patch("/orders/" + o.id, b);
                        refresh();
                      }}
                    />
                  )}
              </article>
            ))
          ) : (
            <Empty />
          )
        }
      </Load>
    </>
  );
}
export function Design() {
  const [source, set] = useState("OWN_GEM"),
    go = useNavigate();
  return (
    <>
      <small>Bespoke service</small>
      <h1>Custom jewelry</h1>
      <div className="panel">
        <label>
          Gem source
          <select value={source} onChange={(e) => set(e.target.value)}>
            <option value="OWN_GEM">My own gemstone</option>
            <option value="COMPANY_GEM">Company collection</option>
          </select>
        </label>
        <Load url="/gems">
          {(gems) => (
            <Form
              multipart
              fields={
                (source === "OWN_GEM" ? "ownGemDescription" : "gemId") +
                " jewelryType metal metalColour size style engraving designNotes referenceImage"
              }
              optional="engraving designNotes"
              options={{
                gemId: gems.map((g) => ({
                  ...g,
                  name: g.name + " · " + g.sku,
                })),
              }}
              submit="Send design request"
              onSave={async (f) => {
                f.set("gemSource", source);
                await api.post("/custom-jewelry", f);
                go("/designs");
              }}
            />
          )}
        </Load>
      </div>
    </>
  );
}
export function Designs({ admin }) {
  return (
    <>
      <h1>Custom jewelry requests</h1>
      {!admin && (
        <Link className="button" to="/design">
          New request
        </Link>
      )}
      <Load url="/custom-jewelry">
        {(list, refresh) =>
          list.length ? (
            list.map((d) => (
              <article className="panel" key={d.id}>
                <Badge value={d.status} />
                <h3>
                  #{d.id} · {d.jewelryType} · {d.user.name}
                </h3>
                {d.gem?.name} {d.quotationAmount && money(d.quotationAmount)}
                <Facts
                  data={d}
                  fields="gemSource ownGemDescription metal metalColour size style engraving designNotes"
                />
                {d.referenceImage && (
                  <a href={asset(d.referenceImage)}>Open reference image ↗</a>
                )}
                {admin && (
                  <Form
                    fields="status quotationAmount"
                    optional="quotationAmount"
                    initial={d}
                    options={{
                      status:
                        "PENDING_REVIEW DESIGN_APPROVED QUOTATION_SENT QUOTATION_ACCEPTED IN_PRODUCTION QUALITY_CHECK READY COMPLETED CLOSED".split(
                          " ",
                        ),
                    }}
                    submit="Save request"
                    onSave={async (b) => {
                      await api.patch("/custom-jewelry/" + d.id, b);
                      refresh();
                    }}
                  />
                )}
              </article>
            ))
          ) : (
            <Empty />
          )
        }
      </Load>
    </>
  );
}
