import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  api,
  Form,
  Load,
  Badge,
  Facts,
  Empty,
  label,
  time,
  money,
  asset,
} from "./ui";
const url = "/purchase-submissions";
export function Sell({ record = {}, done }) {
  const go = useNavigate();
  return (
    <div className="panel">
      <h2>{record.id ? "Update declaration" : "Sell your gem"}</h2>
      <p>
        Your declaration is preliminary. An assigned gemologist will record
        independent findings at inspection.
      </p>
      <p>
        Up to six photos, one MP4 or WebM and one PDF or image certificate.
        Maximum 20 MB each.
      </p>
      <Form
        multipart
        initial={record}
        fields="gemType declaredWeight dimensions colour shape cut treatment origin certificateAvailable certificateLab certificateNumber askingPrice preferredLocation preferredDate notes photos video certificate ownership"
        optional="certificateAvailable certificateLab certificateNumber askingPrice notes"
        submit="Submit for review"
        onSave={async (f) => {
          const { data } = await api.post(
            record.id ? url + "/" + record.id + "/resubmit" : url,
            f,
          );
          if (done) done();
          else go("/cases/" + data.id);
        }}
      />
    </div>
  );
}
export function Cases({ role }) {
  const [params, set] = useSearchParams(),
    filter = params.get("status") || "";
  return (
    <>
      <small>{label(role)}</small>
      <h1>{role === "CUSTOMER" ? "My selling requests" : "Purchase cases"}</h1>
      {role === "CUSTOMER" && (
        <Link className="button" to="/sell">
          Sell your gem
        </Link>
      )}
      <Load url={url}>
        {(list) => {
          const rows = list.filter(
            (c) => !filter || filter.split(",").includes(c.status),
          );
          return (
            <>
              <select
                aria-label="Filter cases"
                className="my-5"
                value={filter}
                onChange={(e) => set({ status: e.target.value })}
              >
                <option value="">All statuses</option>
                {[...new Set([...list.map((c) => c.status), filter])]
                  .filter(Boolean)
                  .map((s) => (
                    <option key={s} value={s}>
                      {label(s)}
                    </option>
                  ))}
              </select>
              {!rows.length && <Empty />}
              {rows.map((c) => (
                <Link className="panel row" key={c.id} to={"/cases/" + c.id}>
                  <div>
                    <h3>
                      #{c.id} · {c.gemType}
                    </h3>
                    {c.user.name} · {c.declaredWeight} ct · {time(c.createdAt)}
                  </div>
                  <Badge value={c.status} /> →
                </Link>
              ))}
            </>
          );
        }}
      </Load>
    </>
  );
}
const tasks = {
  review: ["Start preliminary review"],
  requestInfo: ["Request information", "notes"],
  decline: ["Decline with reason", "notes"],
  prequalify: ["Prequalify"],
  identity: [
    "Submit identity for KYC",
    "fullName identityType identityNumber address phone",
  ],
  verify: ["Verify identity", "notes"],
  rejectIdentity: ["Reject identity", "notes"],
  manualReview: ["Flag for manual review", "notes"],
  schedule: ["Schedule inspection", "date location assignedGemologistId notes"],
  receive: ["Confirm item received"],
  inspect: ["Start inspection"],
  report: [
    "Save verified report",
    "verifiedGemType verifiedWeight verifiedDimensions verifiedColour clarity transparency verifiedShape cutQuality treatmentConclusion originConclusion comments",
  ],
  certificate: [
    "Record certificate result",
    "laboratory reportNumber result notes",
  ],
  custody: [
    "Add custody event",
    "action fromPerson toPerson location condition notes",
  ],
  valuation: [
    "Save valuation",
    "referenceValue recommendedPurchaseValue comments",
  ],
  offer: ["Issue offer", "amount expiryDate terms"],
  accept: ["Accept offer"],
  reject: ["Reject offer"],
  requestReview: ["Request offer review", "notes"],
  expire: ["Record expired offer"],
  returnGem: ["Arrange return"],
  close: ["Close case", "notes"],
  agreement: ["Prepare sale agreement", "notes"],
  sign: ["Sign agreement", "paymentMethod"],
  approve: ["Approve payout"],
  pay: ["Mark paid", "reference"],
  inventory: ["Add to company inventory", "priceLKR"],
  complete: ["Complete acquisition"],
};
function Actions({ c, refresh, role }) {
  const go = useNavigate();
  function task(k, staff = []) {
    if (k === "resubmit") return <Sell key={k} record={c} done={refresh} />;
    const [title, fields] = tasks[k];
    return (
      <details key={k}>
        <summary>{title}</summary>
        <Form
          fields={fields}
          optional={
            [
              "requestInfo",
              "decline",
              "requestReview",
              "agreement",
              "rejectIdentity",
            ].includes(k)
              ? ""
              : "comments notes"
          }
          options={{
            assignedGemologistId: staff,
            result: ["PENDING", "VERIFIED", "MISMATCH", "UNABLE_TO_VERIFY"],
            paymentMethod: ["Bank transfer", "Cheque"],
          }}
          submit={title}
          onSave={async (b) => {
            for (const key of ["date", "expiryDate"])
              if (b[key]) b[key] = new Date(b[key]).toISOString();
            await api.post(url + "/" + c.id + "/" + k, b);
            if (role === "COMPLIANCE" && k !== "manualReview") go("/cases");
            else refresh();
          }}
        />
      </details>
    );
  }
  return (
    <div className="panel actions">
      <h3>Next steps</h3>
      {!c.actions.length && (
        <p>
          {{
            COMPLETED: "Acquisition completed.",
            SUBMITTED: "Awaiting preliminary review.",
            OFFER_ACCEPTED:
              "Your offer is accepted. Awaiting the sale agreement.",
            PREQUALIFIED: "Awaiting identity verification or scheduling.",
            PAYOUT_PENDING: "Finance is processing your payment.",
            CLOSED: "Case closed.",
          }[c.status] || "No action required from you."}
        </p>
      )}
      {c.actions.map((k) =>
        k === "schedule" ? (
          <Load key={k} url="/admin/gemologists">
            {(staff) => task(k, staff)}
          </Load>
        ) : (
          task(k)
        ),
      )}
    </div>
  );
}
function Comparison({ c }) {
  const keys = [
    "gemType",
    "declaredWeight",
    "dimensions",
    "colour",
    "shape",
    "cut",
    "treatment",
    "origin",
  ];
  return (
    <div className="panel">
      <h3>Gemstone comparison</h3>
      <table>
        <thead>
          <tr>
            <th>Property</th>
            <th>Seller declared</th>
            <th>Gemologist verified</th>
          </tr>
        </thead>
        <tbody>
          {tasks.report[1]
            .split(" ")
            .filter((k) => !["clarity", "transparency", "comments"].includes(k))
            .map((k, i) => {
              const v = c.report?.[k],
                s = c[keys[i]];
              return (
                <tr key={k} className={v && v !== s ? "difference" : ""}>
                  <td>{i === 1 ? "Weight (ct)" : label(keys[i])}</td>
                  <td>{s}</td>
                  <td>{v ?? "—"}</td>
                </tr>
              );
            })}
        </tbody>
      </table>
      <Facts data={c.report} fields="clarity transparency comments" />
    </div>
  );
}
export function CaseDetail({ role }) {
  const { id } = useParams();
  return (
    <Load url={url + "/" + id}>
      {(c, refresh) => (
        <>
          <Link to="/cases">← All cases</Link>
          <h1>
            #{id} · {c.gemType}
          </h1>
          <Badge value={c.status} /> {c.user.name} · {c.user.email}
          <div className="grid lg:grid-cols-[1.6fr_1fr] gap-6">
            <div className="min-w-0">
              {c.offers.map((o) => (
                <div className="panel" key={o.id}>
                  <Badge value={o.status} />
                  <h3>Offer · {money(o.amount)}</h3>
                  {o.terms}
                  <p>Expires {time(o.expiryDate)}</p>
                </div>
              ))}
              {Object.entries({
                agreement: "status notes acceptedAt",
                payment: "amount status paymentMethod reference paidAt",
                inspection: "date location status notes",
                kyc:
                  role === "COMPLIANCE"
                    ? "fullName identityType identityNumber address phone status notes"
                    : "status",
                valuation: "referenceValue recommendedPurchaseValue comments",
                certificate: "laboratory reportNumber result verifiedAt notes",
              }).map(
                ([k, fields]) =>
                  c[k] && (
                    <div className="panel" key={k}>
                      <h3>
                        {label(k)}{" "}
                        {k === "inspection" && c.inspection.user.name}
                      </h3>
                      <Facts fields={fields} data={c[k]} />
                    </div>
                  ),
              )}
              <Comparison c={c} />
              <div className="panel">
                <h3>Seller details</h3>
                <Facts
                  data={c}
                  fields="ownership certificateAvailable certificateLab certificateNumber askingPrice preferredLocation preferredDate notes"
                />
                {c.media.map((m, i) => (
                  <a
                    className="mr-4 underline"
                    key={m.id}
                    href={asset(m.url)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {label(m.kind)} {i + 1} ↗
                  </a>
                ))}
              </div>
              <div className="panel">
                <h3>Chain of custody</h3>
                {!c.custody.length && <p>No transfers recorded.</p>}
                {c.custody.map((r) => (
                  <div className="event" key={r.id}>
                    <b>
                      {r.action} · {r.fromPerson} → {r.toPerson}
                    </b>
                    <p>
                      {time(r.createdAt)} · {r.location} · {r.condition}
                    </p>
                    {r.notes}
                  </div>
                ))}
              </div>
            </div>
            <aside>
              <Actions {...{ c, refresh, role }} />
              <div className="panel">
                <h3>
                  {role === "ADMIN" ? "Audit history" : "Status timeline"}
                </h3>
                {c.logs.map((l, i) => (
                  <div className="event" key={i}>
                    <b>{label(l.newStatus)}</b>
                    <p>{time(l.createdAt)}</p>
                    {l.user && (
                      <p>
                        {l.user.name} · {label(l.action)}{" "}
                        {l.previousStatus && "from " + label(l.previousStatus)}
                      </p>
                    )}
                    {l.details}
                  </div>
                ))}
              </div>
            </aside>
          </div>
        </>
      )}
    </Load>
  );
}
