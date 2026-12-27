import axios from "axios";
import { useState, useEffect } from "react";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
});
api.interceptors.request.use((c) => {
  if (localStorage.token)
    c.headers.Authorization = "Bearer " + localStorage.token;
  return c;
});
export const asset = (url) =>
  url?.startsWith("/uploads/")
    ? api.defaults.baseURL.replace(/\/api\/?$/, "") + url
    : url;
export const label = (s) =>
  s
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (x) => x.toUpperCase())
    .replace("lkr", "LKR")
    .replace("Kyc", "KYC");
export const money = (n) =>
  "LKR " + Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
export const time = (d) => new Date(d).toLocaleString("en-GB");
export const error = (e) =>
  e.response?.data?.error || "Unable to connect to the API.";
export function Load({ url, children }) {
  const [data, set] = useState(null),
    [msg, warn] = useState(""),
    [version, bump] = useState(0);
  const refresh = () => bump((x) => x + 1);
  useEffect(() => {
    let live = true;
    warn("");
    set(null);
    api
      .get(url)
      .then((r) => live && set(r.data))
      .catch((e) => live && warn(error(e)));
    return () => {
      live = false;
    };
  }, [url, version]);
  return msg ? (
    <p role="alert">
      {msg} <button onClick={refresh}>Retry</button>
    </p>
  ) : data === null ? (
    <p>Loading…</p>
  ) : (
    children(data, refresh)
  );
}
export function Picture({ src }) {
  if (src?.startsWith("tile:")) {
    const i = Number(src.slice(5));
    return (
      <div
        className="picture"
        style={{
          backgroundImage: "url(/gems.png)",
          backgroundSize: "300% 200%",
          backgroundPosition: (i % 3) * 50 + "% " + (i >= 3 ? 100 : 0) + "%",
        }}
      />
    );
  }
  return <img className="picture" alt="" src={asset(src) || "/hero.png"} />;
}
export const Badge = ({ value }) => (
  <span className="badge">{label(value)}</span>
);
export const Empty = () => <p className="panel">No records to show.</p>;
export function Facts({ data, fields }) {
  return data ? (
    <dl>
      {fields.split(" ").map((k) => (
        <div key={k}>
          <dt>{label(k)}</dt>
          <dd>
            {typeof data[k] === "boolean"
              ? data[k]
                ? "Yes"
                : "No"
              : data[k] && /Date$|At$|^date$/.test(k)
                ? time(data[k])
                : (data[k] ?? "—")}
          </dd>
        </div>
      ))}
    </dl>
  ) : null;
}
const numbers =
  "declaredWeight askingPrice verifiedWeight referenceValue recommendedPurchaseValue amount priceLKR caratWeight quotationAmount".split(
    " ",
  );
export function Form({
  fields = "",
  options = {},
  initial = {},
  submit,
  onSave,
  children,
  optional = "",
  multipart = false,
}) {
  const [msg, warn] = useState(""),
    [busy, set] = useState(false);
  async function save(e) {
    e.preventDefault();
    set(true);
    warn("");
    const f = new FormData(e.currentTarget);
    try {
      await onSave(multipart ? f : Object.fromEntries(f));
    } catch (e) {
      warn(error(e));
    } finally {
      set(false);
    }
  }
  return (
    <form onSubmit={save}>
      <div className="fields">
        {fields
          .split(" ")
          .filter(Boolean)
          .map((k) => {
            const choices = options[k],
              numeric = numbers.includes(k),
              file = [
                "photos",
                "video",
                "certificate",
                "referenceImage",
              ].includes(k),
              check = ["ownership", "certificateAvailable"].includes(k);
            const type = file
              ? "file"
              : check
                ? "checkbox"
                : numeric
                  ? "number"
                  : k === "preferredDate"
                    ? "date"
                    : ["date", "expiryDate"].includes(k)
                      ? "datetime-local"
                      : ["password", "email"].includes(k)
                        ? k
                        : "text";
            const props = {
              name: k,
              required: !file && !optional.split(" ").includes(k),
              defaultValue:
                check || file
                  ? undefined
                  : type === "date"
                    ? initial[k]?.slice(0, 10)
                    : (initial[k] ?? ""),
            };
            return (
              <label key={k}>
                {k === "ownership" ? "I confirm I own this gemstone" : label(k)}
                {numeric
                  ? /Weight/.test(k)
                    ? " (ct)"
                    : k === "priceLKR"
                      ? ""
                      : " (LKR)"
                  : ""}
                {props.required ? " *" : ""}
                {choices ? (
                  <select {...props}>
                    <option value="">Select…</option>
                    {choices.map((o) => (
                      <option key={o.id ?? o} value={o.id ?? o}>
                        {o.name ?? label(o)}
                      </option>
                    ))}
                  </select>
                ) : /notes|comments|description|terms/i.test(k) ? (
                  <textarea {...props} />
                ) : (
                  <input
                    {...props}
                    type={type}
                    min={numeric ? "0.001" : undefined}
                    step={numeric ? "any" : undefined}
                    minLength={k === "password" ? 8 : undefined}
                    defaultChecked={check ? !!initial[k] : undefined}
                    multiple={k === "photos"}
                    accept={
                      file
                        ? k === "video"
                          ? "video/mp4,video/webm"
                          : "image/png,image/jpeg,image/webp" +
                            (k === "certificate" ? ",application/pdf" : "")
                        : undefined
                    }
                  />
                )}
              </label>
            );
          })}
        {children}
      </div>
      {msg && <p role="alert">{msg}</p>}
      <button disabled={busy}>{busy ? "Saving…" : submit}</button>
    </form>
  );
}
