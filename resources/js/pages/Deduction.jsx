import { useEffect, useMemo, useRef } from 'react';
import { Chart } from 'chart.js';
import { useDashboard } from '../context/useDashboard.js';

const toCr = (v) => Number((v / 1e7).toFixed(2));
const toLakh = (v) => Number((v / 1e5).toFixed(2));
const fmt = (v) => Number(v).toLocaleString('en-IN');

// ─── Color palette (12 distinct colors used for any category) ───
const COLOR_PALETTE = [
    '#0990BF', '#22c55e', '#f97316', '#ef4444', '#8b5cf6',
    '#06b6d4', '#eab308', '#ec4899', '#14b8a6', '#f59e0b',
    '#6366f1', '#84cc16',
];

// Stable color for a category name (hash-based, same name → same color)
function colorFor(name) {
    if (!name) return '#94a3b8';
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = (hash * 31 + name.charCodeAt(i)) & 0xffffffff;
    }
    return COLOR_PALETTE[Math.abs(hash) % COLOR_PALETTE.length];
}

// Smart group classification by keyword (works for both ECHS & CGHS)
function groupFor(name) {
    if (!name) return 'pending';
    const n = name.toLowerCase();
    if (n.includes('settled') || n.includes('paid by bank') || n.includes('claims paid')) return 'settled';
    if (n.includes('approved') || n.includes('recommended for approval')) return 'approved';
    if (n.includes('rejected claims processed') || n.includes('processed after')) return 'processed';
    if (n.includes('reject')) return 'rejected';
    return 'pending';
}

// ECHS-specific overrides (preferred colors for known categories)
const ECHS_OVERRIDES = {
    'claim settled':                       '#0990BF',
    'approved [rc. dir]':                  '#22c55e',
    'recommended for approval [rc]':       '#22c55e',
    'recommended for approval [corg]':     '#22c55e',
    'approved for payment [dy.md]':        '#22c55e',
    'approved for payment [md]':           '#22c55e',
    'approved for payment [mod]':          '#22c55e',
    'recommended for rejection [bpa]':     '#f97316',
    'recommended for rejection [rc]':      '#f97316',
    'recommended for rejection [corg]':    '#f97316',
    'rejected [rc. dir]':                  '#ef4444',
    'rejected (dy.md)':                    '#ef4444',
    'rejected [mod]':                      '#ef4444',
    'rejected claims processed':           '#8b5cf6',
};

function metaFor(name) {
    const key = (name || '').toLowerCase();
    const color = ECHS_OVERRIDES[key] || colorFor(name);
    return { name, color, group: groupFor(name) };
}

const GROUP_META = {
    settled:   { label: 'Settled',                     icon: 'bi-check-circle-fill',  color: '#0990BF' },
    approved:  { label: 'Approved / Recommended',      icon: 'bi-patch-check-fill',   color: '#22c55e' },
    pending:   { label: 'Pending Rejection (At Risk)', icon: 'bi-exclamation-triangle-fill', color: '#f97316' },
    rejected:  { label: 'Rejected',                    icon: 'bi-x-octagon-fill',     color: '#ef4444' },
    processed: { label: 'Processed After Rejection',   icon: 'bi-arrow-repeat',       color: '#8b5cf6' },
};

export default function Deduction() {
    const { data } = useDashboard();
    const donutRef = useRef(null);
    const chartInstance = useRef(null);

    const rows = data?.deductions || [];

    // KPI calculations
    const kpis = useMemo(() => {
        let totalClaims = 0, totalLoss = 0;
        let maxLossPct = 0, maxCat = '';
        let pendingClaims = 0;

        rows.forEach(r => {
            const claims = parseInt(r.total_claims) || 0;
            const loss = parseFloat(r.total_loss) || 0;
            const pct = parseFloat(r.loss_percent) || 0;
            totalClaims += claims;
            totalLoss += loss;
            if (pct > maxLossPct) { maxLossPct = pct; maxCat = r.category; }
            if (metaFor(r.category).group === 'pending') pendingClaims += claims;
        });

        let portfolioBilled = 0;
        (data?.category_stats || []).forEach(cat => {
            portfolioBilled += parseFloat(cat.claim_amount) || 0;
        });

        const overallPct = portfolioBilled > 0 ? +((totalLoss / portfolioBilled) * 100).toFixed(1) : 0;
        const netColl = portfolioBilled - totalLoss;
        const portfolioTotal = parseInt(data?.count?.total) || 0;
        const deductionRate = portfolioTotal > 0 ? ((totalClaims / portfolioTotal) * 100).toFixed(1) : '—';

        return { totalClaims, totalLoss, maxLossPct, maxCat, pendingClaims, portfolioBilled, overallPct, netColl, portfolioTotal, deductionRate };
    }, [rows, data]);

    // Donut chart
    useEffect(() => {
        if (!donutRef.current) return;
        chartInstance.current?.destroy();

        const active = rows.filter(r => parseFloat(r.total_loss) > 0);
        if (!active.length) return;

        const colors = active.map(r => metaFor(r.category).color);

        chartInstance.current = new Chart(donutRef.current, {
            type: 'doughnut',
            data: {
                labels: active.map(r => r.category),
                datasets: [{
                    data: active.map(r => parseFloat(r.total_loss)),
                    backgroundColor: colors, borderWidth: 2, borderColor: '#fff',
                }],
            },
            options: {
                cutout: '62%',
                plugins: {
                    legend: { position: 'bottom', labels: { boxWidth: 11, font: { size: 11 }, padding: 10 } },
                    tooltip: {
                        callbacks: {
                            label: ctx => {
                                const val = ctx.raw;
                                const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
                                const pct = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
                                return ` ₹ ${fmt(Math.round(val))}  (${pct}%)`;
                            },
                        },
                    },
                },
            },
        });

        return () => { chartInstance.current?.destroy(); };
    }, [rows]);

    // Top losers sorted
    const topLossRows = useMemo(() => [...rows].filter(r => parseFloat(r.total_loss) > 0)
        .sort((a, b) => parseFloat(b.total_loss) - parseFloat(a.total_loss)), [rows]);

    let tTotClaims = 0, tTotBilled = 0, tTotLoss = 0;
    topLossRows.forEach(r => {
        tTotClaims += parseInt(r.total_claims) || 0;
        tTotBilled += parseFloat(r.total_claim_amount) || 0;
        tTotLoss += parseFloat(r.total_loss) || 0;
    });
    const tOverallPct = tTotBilled > 0 ? ((tTotLoss / tTotBilled) * 100).toFixed(2) : '0.00';

    // Group cards (smart classification based on category name)
    const groupedRows = useMemo(() => {
        const groups = {};
        rows.forEach(r => {
            if (!r.category || parseInt(r.total_claims) === 0) return;
            const meta = metaFor(r.category);
            if (!groups[meta.group]) groups[meta.group] = [];
            groups[meta.group].push({ ...meta, row: r });
        });
        return groups;
    }, [rows]);

    const exportCSV = () => {
        const active = rows.filter(r => parseInt(r.total_claims) > 0);
        if (!active.length) return;
        let csv = 'Category,Total Claims,Claim Amount (Cr),Loss (₹),Loss %\n';
        active.forEach(r => {
            csv += `"${r.category}",${r.total_claims},${toCr(r.total_claim_amount)},${Math.round(r.total_loss)},${r.loss_percent}\n`;
        });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        a.download = 'deductions.csv';
        a.click();
    };

    const pctColor = kpis.overallPct > 30 ? '#ef4444' : kpis.overallPct > 15 ? '#f97316' : '#22c55e';
    const pctIcon = kpis.overallPct > 30 ? 'bi-exclamation-triangle-fill' : kpis.overallPct > 15 ? 'bi-dash-circle-fill' : 'bi-check-circle-fill';
    const showBanner = kpis.pendingClaims > 0 || kpis.overallPct > 20;

    if (!data) return <div className="p-4 text-muted">Loading…</div>;

    return (
        <div className="container-fluid px-5 py-3 mt-2">
            {/* Page heading */}
            <div className="d-flex align-items-center justify-content-between mb-3">
                <div>
                    <h5 className="fw-bold mb-0">Deductions &amp; Loss Analysis</h5>
                    <span className="text-muted" style={{ fontSize: 13, position: 'relative' }}>
                        Claim-wise deduction breakdown · Financial Year view
                        <span style={{ position: 'absolute', top: -4, right: -6, fontSize: 9, fontWeight: 700, background: '#f59e0b', color: '#fff', padding: '1px 5px', borderRadius: 8 }}>Soon</span>
                    </span>
                </div>
                <button className="btn btn-sm btn-outline-secondary" onClick={exportCSV}>
                    <i className="bi bi-download me-1" />Export CSV
                </button>
            </div>

            {/* KPI Row */}
            {rows.length === 0 ? (
                <div className="text-center text-muted py-3">No data available</div>
            ) : (
                <div className="row g-3 mb-4">
                    <KpiCard icon="bi-file-earmark-medical" bg="#eff6ff" color="#2563eb"
                        value={<>{fmt(kpis.totalClaims)} <span style={{ fontSize: 14, color: '#6b7280' }}>/ {fmt(kpis.portfolioTotal)}</span></>}
                        label="Claims with Deductions" sub={`${kpis.deductionRate}% of total portfolio affected`} subColor="#f97316" />
                    <KpiCard icon="bi-currency-rupee" bg="#f0fdf4" color="#16a34a"
                        value={`${toCr(kpis.portfolioBilled)} Cr`}
                        label="Total Billed Amount" sub={`₹ ${fmt(Math.round(kpis.portfolioBilled))}`} subColor="#6b7280" />
                    <KpiCard icon="bi-graph-down-arrow" bg="#fef2f2" color="#ef4444"
                        value={<span className="text-danger">{toCr(kpis.totalLoss)} Cr</span>}
                        label="Total Loss (Deductions)" sub={`₹ ${fmt(Math.round(kpis.totalLoss))}`} subColor="#6b7280" />
                    <KpiCard icon="bi-percent" bg="#fff7ed" color="#f97316"
                        value={<span style={{ color: pctColor }}>{kpis.overallPct}%</span>}
                        label="Overall Loss Rate"
                        sub={<><i className={`bi ${pctIcon} me-1`} />{kpis.overallPct > 30 ? 'High Risk' : kpis.overallPct > 15 ? 'Moderate' : 'Healthy'}</>}
                        subColor={pctColor} />
                    <KpiCard icon="bi-wallet2" bg="#faf5ff" color="#7c3aed"
                        value={<span className="text-success">{toCr(kpis.netColl)} Cr</span>}
                        label="Net Collectible (Total - Loss)" sub="After deductions" subColor="#6b7280" />
                    <KpiCard icon="bi-hourglass-split" bg="#fff7ed" color="#ea580c"
                        value={<span style={{ color: '#ea580c' }}>{fmt(kpis.pendingClaims)}</span>}
                        label="At-Risk (Pending Rejection)" sub="Needs urgent action" subColor="#ea580c" />
                </div>
            )}

            {/* Risk banner */}
            {showBanner && (
                <div className="mb-4">
                    <div className="risk-banner" style={{ background: '#fff7ed', border: '1px solid #fed7aa' }}>
                        <i className="bi bi-exclamation-triangle-fill text-warning fs-5" />
                        <div>
                            {kpis.pendingClaims > 0 && <><strong>{fmt(kpis.pendingClaims)} claims</strong> are pending rejection and need urgent follow-up. </>}
                            {kpis.overallPct > 20 && <>&middot; Overall loss rate is <strong>{kpis.overallPct}%</strong> — exceeds the 20% threshold. </>}
                            {kpis.maxCat && <>&middot; Highest loss category: <strong>{kpis.maxCat}</strong> ({kpis.maxLossPct}% loss).</>}
                        </div>
                    </div>
                </div>
            )}

            {/* Chart + Top Losers */}
            <div className="row g-3 mb-4">
                <div className="col-lg-5">
                    <div className="card border-0 shadow-sm h-100" style={{ borderRadius: 14 }}>
                        <div className="card-body">
                            <div className="fw-semibold mb-1" style={{ fontSize: 14 }}>Loss Distribution by Category</div>
                            <div className="text-muted mb-3" style={{ fontSize: 12 }}>Share of total deducted amount</div>
                            <div style={{ position: 'relative', height: 260 }}>
                                <canvas ref={donutRef} />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="col-lg-7">
                    <div className="card border-0 shadow-sm h-100" style={{ borderRadius: 14 }}>
                        <div className="card-body p-0">
                            <div className="px-3 pt-3 pb-2 fw-semibold" style={{ fontSize: 14 }}>
                                <i className="bi bi-sort-down me-1 text-danger" />Top Loss Categories
                            </div>
                            <div className="table-responsive">
                                <table className="table table-hover mb-0">
                                    <thead className="table-light">
                                        <tr>
                                            <th style={{ fontSize: 12 }}>Category</th>
                                            <th className="text-end" style={{ fontSize: 12 }}>Claims</th>
                                            <th className="text-end" style={{ fontSize: 12 }}>Billed (Cr)</th>
                                            <th className="text-end" style={{ fontSize: 12 }}>Loss (₹)</th>
                                            <th className="text-end" style={{ fontSize: 12 }}>Loss %</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {topLossRows.length === 0 ? (
                                            <tr><td colSpan="5" className="text-center text-muted py-4">No data</td></tr>
                                        ) : topLossRows.map((row, idx) => {
                                            const claims = parseInt(row.total_claims) || 0;
                                            const billed = parseFloat(row.total_claim_amount) || 0;
                                            const loss = parseFloat(row.total_loss) || 0;
                                            const pct = parseFloat(row.loss_percent) || 0;
                                            const badgeCls = pct > 50 ? 'bg-danger text-white' : pct > 20 ? 'bg-warning text-dark' : 'bg-success text-white';
                                            const meta = metaFor(row.category);
                                            return (
                                                <tr key={idx}>
                                                    <td style={{ fontSize: 12 }}>
                                                        <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: meta.color, marginRight: 6 }} />
                                                        {row.category}
                                                    </td>
                                                    <td className="text-end" style={{ fontSize: 12 }}>{fmt(claims)}</td>
                                                    <td className="text-end" style={{ fontSize: 12 }}>{toCr(billed)}</td>
                                                    <td className="text-end" style={{ fontSize: 12, fontWeight: 600, color: '#ef4444' }}>₹ {fmt(Math.round(loss))}</td>
                                                    <td className="text-end"><span className={'loss-badge ' + badgeCls}>{pct}%</span></td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                    {topLossRows.length > 0 && (
                                        <tfoot>
                                            <tr className="table-secondary fw-bold">
                                                <td style={{ fontSize: 12 }}>Total</td>
                                                <td className="text-end" style={{ fontSize: 12 }}>{fmt(tTotClaims)}</td>
                                                <td className="text-end" style={{ fontSize: 12 }}>{toCr(tTotBilled)} Cr</td>
                                                <td className="text-end" style={{ fontSize: 12, color: '#ef4444' }}>₹ {fmt(Math.round(tTotLoss))}</td>
                                                <td className="text-end"><span className="loss-badge bg-danger text-white">{tOverallPct}%</span></td>
                                            </tr>
                                        </tfoot>
                                    )}
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Status Group Cards */}
            <div className="mb-4">
                {['settled', 'approved', 'pending', 'rejected', 'processed'].map(gKey => {
                    const items = groupedRows[gKey];
                    if (!items || !items.length) return null;
                    const gMeta = GROUP_META[gKey];
                    return (
                        <div className="mb-3" key={gKey}>
                            <div className="group-label">
                                <i className={`bi ${gMeta.icon} me-1`} style={{ color: gMeta.color }} />{gMeta.label}
                            </div>
                            <div className="row g-2">
                                {items.map((item, i) => {
                                    const r = item.row;
                                    const claims = parseInt(r.total_claims) || 0;
                                    const loss = parseFloat(r.total_loss) || 0;
                                    const lossLakh = toLakh(loss);
                                    const pct = parseFloat(r.loss_percent) || 0;
                                    const badgeCls = pct > 50 ? 'bg-danger text-white' : pct > 20 ? 'bg-warning text-dark' : 'bg-success text-white';
                                    return (
                                        <div className="col-xl-3 col-lg-4 col-md-6" key={i}>
                                            <div className="cat-card card mb-0">
                                                <div className="cat-bar-wrap">
                                                    <div className="cat-bar" style={{ background: item.color, width: Math.min(pct, 100) + '%' }} />
                                                </div>
                                                <div className="cat-body">
                                                    <div className="cat-dot" style={{ background: item.color }} />
                                                    <div style={{ flex: 1, minWidth: 0 }}>
                                                        <div className="cat-name">{item.name}</div>
                                                        <div className="cat-loss">
                                                            Loss ₹ {lossLakh} L &nbsp;
                                                            <span className={'loss-badge ' + badgeCls} style={{ fontSize: 10 }}>{pct}%</span>
                                                        </div>
                                                    </div>
                                                    <div className="text-end">
                                                        <div className="cat-count">{fmt(claims)}</div>
                                                        <div style={{ fontSize: 10, color: '#6b7280' }}>claims</div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function KpiCard({ icon, bg, color, value, label, sub, subColor }) {
    return (
        <div className="col-xl col-md-4 col-sm-6">
            <div className="card kpi-card p-3">
                <div className="d-flex align-items-start gap-3">
                    <div className="kpi-icon" style={{ background: bg, color }}>
                        <i className={`bi ${icon}`} />
                    </div>
                    <div>
                        <div className="kpi-value">{value}</div>
                        <div className="kpi-label">{label}</div>
                        {sub && <div className="kpi-sub" style={{ color: subColor || '#6b7280' }}>{sub}</div>}
                    </div>
                </div>
            </div>
        </div>
    );
}