import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useScheme } from "../context/SchemeContext.jsx";
import api from "../services/api.js";

/** Carefi_header.php ka conversion — main header + top bar + tab nav + filters */
export default function Header() {
    const {
        scheme,
        setScheme,
        mode,
        year,
        from,
        to,
        place,
        applyMode,
        changePlace,
    } = useScheme();
    const [customFrom, setCustomFrom] = useState(from);
    const [customTo, setCustomTo] = useState(to);
    const navigate = useNavigate();

    useEffect(() => {
        setCustomFrom(from);
        setCustomTo(to);
    }, [from, to]);

    const fyOptions = [];
    for (let y = 2026; y >= 2014; y--) {
        fyOptions.push({
            value: y,
            label: `FY ${y - 1}-${String(y).slice(2)}`,
        });
    }

    const fyLabel = (y) => `FY ${y - 1}-${String(y).slice(2)}`;
    const cfy = (() => {
        const now = new Date();
        return now.getMonth() >= 3 ? now.getFullYear() + 1 : now.getFullYear();
    })();

    const handleApplyDate = () => {
        if (!customFrom || !customTo)
            return alert("Please select both From and To dates.");
        if (customFrom > customTo)
            return alert("From date must be before To date.");
        applyMode("custom_date", { from: customFrom, to: customTo });
    };

    const logout = async () => {
        try {
            await api.post("/logout");
        } catch (_) {}
        localStorage.removeItem("token");
        navigate("/login");
    };

    return (
        <>
            {/* ① MAIN HEADER */}
            <div className="main-header">
                <div className="header-left">
                    <div className="top-bar-brand">
                        <i className="bi bi-heart-pulse me-1 text-danger" />{" "}
                        ECHS
                    </div>
                    <div className="header-nav">
                        <NavLink
                            to="/"
                            end
                            className={({ isActive }) =>
                                "nav-item" + (isActive ? " active" : "")
                            }
                        >
                            Dashboard
                        </NavLink>
                        <a
                            href="#"
                            className="nav-item"
                            style={{ position: "relative" }}
                        >
                            Cases
                            <span
                                style={{
                                    position: "absolute",
                                    top: -4,
                                    right: -6,
                                    fontSize: 9,
                                    fontWeight: 700,
                                    background: "#f59e0b",
                                    color: "#fff",
                                    padding: "1px 5px",
                                    borderRadius: 8,
                                    lineHeight: 1.4,
                                }}
                            >
                                Soon
                            </span>
                        </a>
                        <NavLink
                            to="/query"
                            className={({ isActive }) =>
                                "nav-item" + (isActive ? " active" : "")
                            }
                        >
                            Task / Query
                        </NavLink>
                        <NavLink
                            to="/reports"
                            className={({ isActive }) =>
                                "nav-item" + (isActive ? " active" : "")
                            }
                        >
                            Reports
                        </NavLink>
                        <NavLink
                            to="/qc"
                            className={({ isActive }) =>
                                "nav-item" + (isActive ? " active" : "")
                            }
                        >
                            QC Check
                        </NavLink>
                        <a
                            href="#"
                            className="nav-item"
                            style={{ position: "relative" }}
                        >
                            Partners
                            <span
                                style={{
                                    position: "absolute",
                                    top: -4,
                                    right: -6,
                                    fontSize: 9,
                                    fontWeight: 700,
                                    background: "#f59e0b",
                                    color: "#fff",
                                    padding: "1px 5px",
                                    borderRadius: 8,
                                    lineHeight: 1.4,
                                }}
                            >
                                Soon
                            </span>
                        </a>
                    </div>
                </div>

                <div className="header-right">
                    <button
                        className="btn btn-light border rounded-pill px-3"
                        style={{ position: "relative" }}
                    >
                        <i className="bi bi-person-plus" /> New Patient
                        <span
                            style={{
                                position: "absolute",
                                top: -6,
                                right: -4,
                                fontSize: 9,
                                fontWeight: 700,
                                background: "#f59e0b",
                                color: "#fff",
                                padding: "1px 5px",
                                borderRadius: 8,
                                lineHeight: 1.4,
                            }}
                        >
                            Soon
                        </span>
                    </button>
                    <div className="user-pill">
                        <i className="bi bi-person-circle" /> Anshu Hospitals
                        Limited
                    </div>
                </div>
            </div>

            {/* ② TOP BAR */}
            <div className="top-bar shadow-sm">
                <div className="scheme-toggle">
                    <button
                        className={
                            "scheme-btn" + (scheme === "echs" ? " active" : "")
                        }
                        onClick={() => setScheme("echs")}
                    >
                        ECHS
                    </button>
                    <button
                        className={
                            "scheme-btn" + (scheme === "cghs" ? " active" : "")
                        }
                        onClick={() => setScheme("cghs")}
                    >
                        CGHS
                    </button>
                </div>

                <div className="top-bar-right">
                    <div className="dash-filter-wrap">
                        <button
                            className={
                                "dash-filter-btn" +
                                (mode === "this_year" ? " active" : "")
                            }
                            onClick={() => applyMode("this_year")}
                        >
                            {fyLabel(cfy)}
                        </button>
                        <button
                            className={
                                "dash-filter-btn" +
                                (mode === "last_year" ? " active" : "")
                            }
                            onClick={() => applyMode("last_year")}
                        >
                            {fyLabel(cfy - 1)}
                        </button>

                        <span
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 4,
                            }}
                        >
                            <button
                                className={
                                    "dash-filter-btn" +
                                    (mode === "custom_year" ? " active" : "")
                                }
                                onClick={() =>
                                    applyMode("custom_year", {
                                        year: year || String(cfy),
                                    })
                                }
                            >
                                Year
                            </button>
                            {mode === "custom_year" && (
                                <select
                                    className="dash-filter-select"
                                    value={year}
                                    onChange={(e) =>
                                        applyMode("custom_year", {
                                            year: e.target.value,
                                        })
                                    }
                                >
                                    {fyOptions.map((o) => (
                                        <option key={o.value} value={o.value}>
                                            {o.label}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </span>

                        <span
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 4,
                            }}
                        >
                            <button
                                className={
                                    "dash-filter-btn" +
                                    (mode === "custom_date" ? " active" : "")
                                }
                                onClick={() =>
                                    applyMode("custom_date", {
                                        from: customFrom,
                                        to: customTo,
                                    })
                                }
                            >
                                Custom Date
                            </button>
                            {mode === "custom_date" && (
                                <>
                                    <input
                                        type="date"
                                        className="dash-date-input"
                                        value={customFrom}
                                        onChange={(e) =>
                                            setCustomFrom(e.target.value)
                                        }
                                    />
                                    <span
                                        style={{
                                            fontSize: 12,
                                            color: "#6b7280",
                                        }}
                                    >
                                        to
                                    </span>
                                    <input
                                        type="date"
                                        className="dash-date-input"
                                        value={customTo}
                                        onChange={(e) =>
                                            setCustomTo(e.target.value)
                                        }
                                    />
                                    <button
                                        className="dash-apply-btn"
                                        onClick={handleApplyDate}
                                    >
                                        Apply
                                    </button>
                                </>
                            )}
                        </span>

                        <button
                            className={
                                "dash-filter-btn" +
                                (mode === "till_date" ? " active" : "")
                            }
                            onClick={() => applyMode("till_date")}
                        >
                            Till Date
                        </button>
                    </div>

                    <button className="cssbuttons-io-button" onClick={logout}>
                        Logout
                        <div className="icon">
                            <svg
                                height="24"
                                width="24"
                                viewBox="0 0 24 24"
                                xmlns="http://www.w3.org/2000/svg"
                            >
                                <path d="M0 0h24v24H0z" fill="none" />
                                <path
                                    d="M16.172 11l-5.364-5.364 1.414-1.414L20 12l-7.778 7.778-1.414-1.414L16.172 13H4v-2z"
                                    fill="currentColor"
                                />
                            </svg>
                        </div>
                    </button>
                </div>
            </div>

            {/* Hospital filter */}
            <div className="hospital-filter" style={{ padding: "6px 16px" }}>
                <label className="hospital-label">Hospital Name</label>
                <select
                    className="form-select hospital-select"
                    value={place}
                    onChange={(e) => changePlace(e.target.value)}
                >
                    <option value="">All Hospitals</option>
                    <option value="sector_8">Sarvodaya Hospital Sec 8</option>
                    <option value="noida">
                        Sarvodaya Hospital Greater Noida
                    </option>
                    <option value="sector_19">Sarvodaya Hospital Sec 19</option>
                </select>
            </div>

            {/* ③ TAB NAV */}
            <div className="tab-nav-bar">
                {[
                    { to: "/", label: "Business Overview" },
                    {
                        to: "/settlement",
                        label: "Settlement & Collection Overview",
                    },
                    { to: "/dept-overview", label: "Department Overview" },
                    { to: "/month", label: "Current Month Overview" },
                    { to: "/query", label: "Query Overview" },
                    { to: "/qc", label: "QC Overview", badge: "Dummy" },
                    { to: "/reports", label: "Reports" },
                    { to: "/deduction", label: "Deductions" },
                ].map((t) => (
                    <NavLink
                        key={t.to}
                        to={t.to}
                        end={t.to === "/"}
                        className={({ isActive }) =>
                            "tab-nav-item" + (isActive ? " active" : "")
                        }
                        style={{ position: "relative" }}
                    >
                        {t.label}
                        {t.badge && (
                            <span
                                style={{
                                    position: "absolute",
                                    top: 6,
                                    right: 2,
                                    fontSize: 9,
                                    fontWeight: 700,
                                    background: "#f59e0b",
                                    color: "#fff",
                                    padding: "1px 5px",
                                    borderRadius: 8,
                                    lineHeight: 1.4,
                                }}
                            >
                                {t.badge}
                            </span>
                        )}
                    </NavLink>
                ))}
            </div>
        </>
    );
}
