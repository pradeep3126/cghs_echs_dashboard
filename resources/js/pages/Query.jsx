import { useEffect, useMemo, useState } from "react";
import { useDashboard } from "../context/useDashboard.js";

/** carefi_query.php ka conversion */
export default function Query() {
    const { data } = useDashboard();
    const originalRows = data?.need_more_info_rows || [];

    const [filters, setFilters] = useState({
        patientName: "",
        caseNo: "",
        claimId: "",
        type: "",
        showOnly: "pending",
    });

    const totalCases = originalRows.length;
    const pendingCount = originalRows.filter((r) => r.has_query == 1).length;
    const resolvedCount = originalRows.filter((r) => r.has_query == 2).length;

    useEffect(() => {
        setFilters((f) => ({ ...f, showOnly: "pending" }));
    }, [data]);

    const rows = useMemo(() => {
        let base = originalRows;
        if (filters.showOnly === "pending")
            base = base.filter((r) => r.has_query == 1);
        if (filters.showOnly === "resolved")
            base = base.filter((r) => r.has_query == 2);

        return base.filter((r) => {
            if (
                filters.patientName &&
                !r.patient_name
                    ?.toLowerCase()
                    .includes(filters.patientName.toLowerCase())
            )
                return false;
            if (
                filters.caseNo &&
                !r.card_id?.toLowerCase().includes(filters.caseNo.toLowerCase())
            )
                return false;
            if (
                filters.claimId &&
                !r.claim_no
                    ?.toLowerCase()
                    .includes(filters.claimId.toLowerCase())
            )
                return false;
            if (filters.type && r.patient_type !== filters.type) return false;
            return true;
        });
    }, [originalRows, filters]);

    const updateFilter = (key) => (e) =>
        setFilters((f) => ({ ...f, [key]: e.target.value }));

    const reset = () =>
        setFilters({
            patientName: "",
            caseNo: "",
            claimId: "",
            type: "",
            showOnly: "pending",
        });

    return (
        <div className="container-fluid p-4">
            <h4 className="fw-bold mb-1">Query / Task Dashboard</h4>
            <p className="text-muted small mb-4">
                Need More Information — Live Case Feed
            </p>

            {/* STAT CARDS */}
            <div className="row g-3 mb-4">
                <div className="col-md-4">
                    <div
                        className="bg-white rounded-4 p-3 shadow-sm d-flex align-items-center gap-3"
                        style={{ cursor: "pointer" }}
                        onClick={() =>
                            setFilters((f) => ({ ...f, showOnly: "all" }))
                        }
                    >
                        <div
                            className="d-flex align-items-center justify-content-center rounded-3"
                            style={{
                                width: 52,
                                height: 52,
                                background: "#e0f2fe",
                                color: "#0369a1",
                                fontSize: 22,
                            }}
                        >
                            <i className="bi bi-folder2-open" />
                        </div>
                        <div>
                            <div
                                className="fw-bold fs-3"
                                style={{ color: "#0369a1" }}
                            >
                                {totalCases}
                            </div>
                            <div className="text-muted small fw-semibold text-uppercase">
                                Total Count
                            </div>
                        </div>
                    </div>
                </div>
                <div className="col-md-4">
                    <div
                        className="bg-white rounded-4 p-3 shadow-sm d-flex align-items-center gap-3"
                        style={{ cursor: "pointer" }}
                        onClick={() =>
                            setFilters((f) => ({ ...f, showOnly: "pending" }))
                        }
                    >
                        <div
                            className="d-flex align-items-center justify-content-center rounded-3"
                            style={{
                                width: 52,
                                height: 52,
                                background: "#fee2e2",
                                color: "#dc2626",
                                fontSize: 22,
                            }}
                        >
                            <i className="bi bi-clock-history" />
                        </div>
                        <div>
                            <div className="fw-bold fs-3 text-danger">
                                {pendingCount}
                            </div>
                            <div className="text-muted small fw-semibold text-uppercase">
                                Pending Query
                            </div>
                        </div>
                    </div>
                </div>
                <div className="col-md-4">
                    <div
                        className="bg-white rounded-4 p-3 shadow-sm d-flex align-items-center gap-3"
                        style={{ cursor: "pointer" }}
                        onClick={() =>
                            setFilters((f) => ({ ...f, showOnly: "resolved" }))
                        }
                    >
                        <div
                            className="d-flex align-items-center justify-content-center rounded-3"
                            style={{
                                width: 52,
                                height: 52,
                                background: "#dcfce7",
                                color: "#16a34a",
                                fontSize: 22,
                            }}
                        >
                            <i className="bi bi-check2-circle" />
                        </div>
                        <div>
                            <div className="fw-bold fs-3 text-success">
                                {resolvedCount}
                            </div>
                            <div className="text-muted small fw-semibold text-uppercase">
                                Resolved Query
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* FILTERS */}
            <div className="bg-white rounded-4 shadow-sm mb-4 overflow-hidden">
                <div className="d-flex justify-content-between align-items-center p-3 border-bottom">
                    <div className="fw-semibold small">
                        <i className="bi bi-funnel" /> Filter Cases
                    </div>
                    <button
                        className="btn btn-sm btn-outline-secondary"
                        onClick={reset}
                    >
                        Reset
                    </button>
                </div>
                <div className="row g-3 p-3">
                    <div className="col-md-3">
                        <label className="form-label small fw-semibold text-uppercase text-muted">
                            Patient Name
                        </label>
                        <input
                            type="text"
                            className="form-control"
                            value={filters.patientName}
                            onChange={updateFilter("patientName")}
                        />
                    </div>
                    <div className="col-md-3">
                        <label className="form-label small fw-semibold text-uppercase text-muted">
                            Case No
                        </label>
                        <input
                            type="text"
                            className="form-control"
                            value={filters.caseNo}
                            onChange={updateFilter("caseNo")}
                        />
                    </div>
                    <div className="col-md-3">
                        <label className="form-label small fw-semibold text-uppercase text-muted">
                            Claim ID
                        </label>
                        <input
                            type="text"
                            className="form-control"
                            value={filters.claimId}
                            onChange={updateFilter("claimId")}
                        />
                    </div>
                    <div className="col-md-3">
                        <label className="form-label small fw-semibold text-uppercase text-muted">
                            Patient Type
                        </label>
                        <select
                            className="form-select"
                            value={filters.type}
                            onChange={updateFilter("type")}
                        >
                            <option value="">All</option>
                            <option value="I">IPD</option>
                            <option value="O">OPD</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* TABLE */}
            <div className="bg-white rounded-4 shadow-sm overflow-hidden">
                <div className="d-flex justify-content-between align-items-center p-3 border-bottom">
                    <div className="fw-bold small">
                        <i className="bi bi-table" /> Case Details
                        <span className="badge bg-info-subtle text-info ms-2">
                            {rows.length} rows
                        </span>
                    </div>
                </div>
                <div className="table-responsive">
                    <table className="table mb-0">
                        <thead className="table-light">
                            <tr>
                                <th>#</th>
                                <th>Type</th>
                                <th>Case No.</th>
                                <th>Claim No.</th>
                                <th>Patient Name</th>
                                <th>Query Date</th>
                                <th>Task</th>
                                <th>Remarks</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.length === 0 ? (
                                <tr>
                                    <td colSpan="8">
                                        <div className="empty-state">
                                            <i className="bi bi-inbox" />
                                            <p>No cases found</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                rows.map((row, i) => (
                                    <tr key={i}>
                                        <td>{i + 1}</td>
                                        <td>
                                            {row.patient_type === "I" ? (
                                                <span className="badge-ipd">
                                                    IPD
                                                </span>
                                            ) : (
                                                <span className="badge-opd">
                                                    OPD
                                                </span>
                                            )}
                                        </td>
                                        <td>{row.card_id ?? "-"}</td>
                                        <td>{row.claim_no ?? "-"}</td>
                                        <td>{row.patient_name ?? "-"}</td>
                                        <td>{row.nmi_date ?? "-"}</td>
                                        <td>{row.category ?? "-"}</td>
                                        <td>{row.nmi_remarks ?? "-"}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
