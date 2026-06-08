import { useEffect, useMemo, useRef, useState } from 'react';
import { Chart } from 'chart.js';
import { useDashboard } from '../context/useDashboard.js';

const toCr = (v) => Number((v / 1e7).toFixed(2));
const toLakh = (v) => Number((v / 1e5).toFixed(2));
const fmt = (v) => Number(v).toLocaleString('en-IN');

function PctBadge({ pct }) {
    const cls = pct > 30 ? 'pct-red' : pct > 15 ? 'pct-orange' : 'pct-green';
    return <span className={`pct-badge ${cls}`}>{pct}%</span>;
}

export default function DeptOverview() {
    const { data } = useDashboard();
    const [search, setSearch] = useState('');
    const [deptFilter, setDeptFilter] = useState('');
    const [sortKey, setSortKey] = useState('total_claims');
    const [sortAsc, setSortAsc] = useState(false);

    const barRef = useRef(null);
    const donutRef = useRef(null);
    const trendRef = useRef(null);
    const instances = useRef({});

    const doctorData = useMemo(() => (data?.doctor_wise_stats || []).map(r => ({
        ...r,
        total_claims: parseInt(r.total_claims) || 0,
        ipd_count: parseInt(r.ipd_count) || 0,
        opd_count: parseInt(r.opd_count) || 0,
        total_claim_amount: parseFloat(r.total_claim_amount) || 0,
        avg_claim_amount: parseFloat(r.avg_claim_amount) || 0,
        approved_amount: parseFloat(r.approved_amount) || 0,
        rejected_amount: parseFloat(r.rejected_amount) || 0,
        settled_count: parseInt(r.settled_count) || 0,
        rejected_count: parseInt(r.rejected_count) || 0,
        under_process_count: parseInt(r.under_process_count) || 0,
        rejection_pct: (parseInt(r.total_claims) || 0) > 0
            ? +(((parseInt(r.rejected_count) || 0) / parseInt(r.total_claims)) * 100).toFixed(1) : 0,
        settlement_pct: (parseInt(r.total_claims) || 0) > 0
            ? +(((parseInt(r.settled_count) || 0) / parseInt(r.total_claims)) * 100).toFixed(1) : 0,
    })), [data]);

    const deptData = useMemo(() => (data?.department_wise_stats || []).map(r => ({
        ...r,
        total_claims: parseInt(r.total_claims) || 0,
        doctor_count: parseInt(r.doctor_count) || 0,
        ipd_count: parseInt(r.ipd_count) || 0,
        opd_count: parseInt(r.opd_count) || 0,
        total_claim_amount: parseFloat(r.total_claim_amount) || 0,
        approved_amount: parseFloat(r.approved_amount) || 0,
        rejected_amount: parseFloat(r.rejected_amount) || 0,
        settled_count: parseInt(r.settled_count) || 0,
        rejected_count: parseInt(r.rejected_count) || 0,
        under_process_count: parseInt(r.under_process_count) || 0,
    })), [data]);

    const trendData = data?.doctor_monthly_trend || [];
    const totals = data?.doctor_wise_total || {};

    const totalRecords = parseInt(totals.total_records) || 0;
    const withDoctor = parseInt(totals.records_with_doctor) || 0;
    const withoutDoctor = totalRecords - withDoctor;
    const coveragePct = totalRecords > 0 ? ((withDoctor / totalRecords) * 100).toFixed(1) : 0;
    const uniqueDoctors = new Set(doctorData.map(r => r.doctor_name)).size;
    const uniqueDepts = new Set(deptData.map(r => r.department)).size;
    const totalAmt = doctorData.reduce((s, r) => s + r.total_claim_amount, 0);

    const depts = useMemo(() => [...new Set(doctorData.map(r => r.department))].filter(Boolean).sort(), [doctorData]);

    const filtered = useMemo(() => {
        let arr = doctorData.filter(r => {
            if (search && !(r.doctor_name || '').toLowerCase().includes(search.toLowerCase())) return false;
            if (deptFilter && r.department !== deptFilter) return false;
            return true;
        });
        arr.sort((a, b) => {
            let va = a[sortKey], vb = b[sortKey];
            if (typeof va === 'string') { va = va.toLowerCase(); vb = (vb || '').toLowerCase(); }
            if (va < vb) return sortAsc ? -1 : 1;
            if (va > vb) return sortAsc ? 1 : -1;
            return 0;
        });
        return arr;
    }, [doctorData, search, deptFilter, sortKey, sortAsc]);

    const top5ByValue = useMemo(() => [...doctorData].sort((a, b) => b.total_claim_amount - a.total_claim_amount).slice(0, 5), [doctorData]);
    const riskyDoctors = useMemo(() => doctorData.filter(r => r.rejection_pct > 20 && r.total_claims >= 3).sort((a, b) => b.rejection_pct - a.rejection_pct), [doctorData]);

    // -- Charts --
    useEffect(() => {
        if (!data) return;
        Object.values(instances.current).forEach(c => c?.destroy());
        instances.current = {};

        // Dept Bar
        if (barRef.current && deptData.length) {
            const top10 = deptData.slice(0, 10);
            const colors = ['#0990BF','#22c55e','#f97316','#8b5cf6','#ef4444','#06b6d4','#f59e0b','#ec4899','#6366f1','#14b8a6'];
            instances.current.bar = new Chart(barRef.current, {
                type: 'bar',
                data: {
                    labels: top10.map(r => r.department || 'Unknown'),
                    datasets: [{ label: 'Total Claims', data: top10.map(r => r.total_claims), backgroundColor: colors, borderRadius: 6, barThickness: 24 }],
                },
                options: {
                    indexAxis: 'y', responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => 'Claims: ' + fmt(ctx.raw) } } },
                    scales: {
                        x: { beginAtZero: true, grid: { color: '#e5e7eb' }, title: { display: true, text: 'Number of Claims' } },
                        y: { grid: { display: false }, ticks: { font: { size: 11 } } },
                    },
                },
            });
        }

        // Dept Donut
        if (donutRef.current && deptData.length) {
            const top7 = deptData.slice(0, 7);
            const othersAmt = deptData.slice(7).reduce((s, r) => s + r.total_claim_amount, 0);
            const labels = top7.map(r => r.department || 'Unknown');
            const values = top7.map(r => r.total_claim_amount);
            if (othersAmt > 0) { labels.push('Others'); values.push(othersAmt); }
            const colors = ['#0990BF','#22c55e','#f97316','#8b5cf6','#ef4444','#06b6d4','#f59e0b','#94a3b8'];
            instances.current.donut = new Chart(donutRef.current, {
                type: 'doughnut',
                data: { labels, datasets: [{ data: values, backgroundColor: colors.slice(0, labels.length), borderWidth: 2, borderColor: '#fff' }] },
                options: {
                    cutout: '60%', responsive: true, maintainAspectRatio: false,
                    plugins: {
                        legend: { position: 'bottom', labels: { boxWidth: 11, font: { size: 11 }, padding: 8 } },
                        tooltip: { callbacks: { label: ctx => { const t = ctx.dataset.data.reduce((a, b) => a + b, 0); return ` ${toCr(ctx.raw)} Cr (${t > 0 ? ((ctx.raw / t) * 100).toFixed(1) : 0}%)`; } } },
                    },
                },
            });
        }

        // Doctor Trend
        if (trendRef.current && trendData.length) {
            const top5Names = [...doctorData].sort((a, b) => b.total_claims - a.total_claims).slice(0, 5).map(r => r.doctor_name);
            const months = [...new Set(trendData.map(r => r.month_sort))].sort();
            const monthLabels = {};
            trendData.forEach(r => { monthLabels[r.month_sort] = r.month_name; });
            const colors = ['#2563eb','#dc2626','#059669','#ea580c','#7c3aed'];
            const datasets = top5Names.map((name, idx) => {
                const map = {};
                trendData.filter(r => r.doctor_name === name).forEach(r => { map[r.month_sort] = parseInt(r.claim_count) || 0; });
                return {
                    label: name, data: months.map(m => map[m] || 0),
                    borderColor: colors[idx], backgroundColor: colors[idx] + '22',
                    tension: 0.4, fill: false, borderWidth: 2, pointRadius: 3,
                };
            });
            instances.current.trend = new Chart(trendRef.current, {
                type: 'line',
                data: { labels: months.map(m => monthLabels[m] || m), datasets },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, pointStyle: 'circle', font: { size: 11 } } } },
                    scales: {
                        x: { grid: { display: false }, title: { display: true, text: 'Month' }, ticks: { maxRotation: 45, minRotation: 45 } },
                        y: { beginAtZero: true, title: { display: true, text: 'Claims' } },
                    },
                },
            });
        }

        return () => { Object.values(instances.current).forEach(c => c?.destroy()); };
    }, [data, deptData, doctorData, trendData]);

    const toggleSort = (key) => {
        if (sortKey === key) setSortAsc(!sortAsc);
        else { setSortKey(key); setSortAsc(false); }
    };

    const sortHeader = (label, key) => (
        <th className={'text-num' + (sortKey === key ? ' sorted' : '')} onClick={() => toggleSort(key)} style={{ cursor: 'pointer' }}>
            {label} <span className="sort-icon bi bi-chevron-expand" />
        </th>
    );

    // Totals for table footer
    const t = filtered.reduce((acc, r) => ({
        claims: acc.claims + r.total_claims, ipd: acc.ipd + r.ipd_count, opd: acc.opd + r.opd_count,
        amt: acc.amt + r.total_claim_amount, approved: acc.approved + r.approved_amount,
        settled: acc.settled + r.settled_count, rej: acc.rej + r.rejected_count,
        pending: acc.pending + r.under_process_count,
    }), { claims: 0, ipd: 0, opd: 0, amt: 0, approved: 0, settled: 0, rej: 0, pending: 0 });
    const tRejPct = t.claims > 0 ? ((t.rej / t.claims) * 100).toFixed(1) : 0;
    const tSetPct = t.claims > 0 ? ((t.settled / t.claims) * 100).toFixed(1) : 0;

    const exportDoctorCSV = () => {
        if (!doctorData.length) return;
        let csv = 'Doctor,Department,Total Claims,IPD,OPD,Claim Amount,Avg Bill,Approved,Rejected Amount,Settled Count,Rejected Count,Pending,Rejection %,Settlement %\n';
        doctorData.forEach(r => {
            csv += `"${r.doctor_name}","${r.department || ''}",${r.total_claims},${r.ipd_count},${r.opd_count},${r.total_claim_amount},${r.avg_claim_amount},${r.approved_amount},${r.rejected_amount},${r.settled_count},${r.rejected_count},${r.under_process_count},${r.rejection_pct},${r.settlement_pct}\n`;
        });
        downloadCSV(csv, 'doctor_wise_report.csv');
    };
    const exportDeptCSV = () => {
        if (!deptData.length) return;
        let csv = 'Department,Doctors,Total Claims,IPD,OPD,Claim Amount,Approved,Rejected,Settled,Rejected Count,Pending\n';
        deptData.forEach(r => {
            csv += `"${r.department || ''}",${r.doctor_count},${r.total_claims},${r.ipd_count},${r.opd_count},${r.total_claim_amount},${r.approved_amount},${r.rejected_amount},${r.settled_count},${r.rejected_count},${r.under_process_count}\n`;
        });
        downloadCSV(csv, 'department_wise_report.csv');
    };
    const downloadCSV = (csv, filename) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        a.download = filename; a.click();
    };

    if (!data) return <div className="p-4 text-muted">Loading…</div>;

    return (
        <div className="page" style={{ padding: '1.5rem', maxWidth: 1440, margin: '0 auto' }}>
            {/* Header */}
            <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                <div>
                    <h5 className="fw-bold mb-0">Department & Doctor Overview</h5>
                    <span className="text-muted" style={{ fontSize: 13 }}>Doctor-wise claim performance based on ECHS portal data</span>
                </div>
                <div className="d-flex gap-2 align-items-center">
                    <button className="export-btn" onClick={exportDoctorCSV}><i className="bi bi-download me-1" />Export Doctor CSV</button>
                    <button className="export-btn" onClick={exportDeptCSV}><i className="bi bi-download me-1" />Export Dept CSV</button>
                </div>
            </div>

            {/* KPIs */}
            <div className="row g-3 mb-3">
                <KpiCard icon="bi-file-earmark-medical" bg="#eff6ff" color="#2563eb" value={fmt(totalRecords)} label="Total Records" />
                <KpiCard icon="bi-person-check" bg="#f0fdf4" color="#16a34a" value={fmt(withDoctor)} label="With Doctor Data" sub={coveragePct + '% of total'} />
                <KpiCard icon="bi-person-x" bg="#fef2f2" color="#ef4444" value={fmt(withoutDoctor)} label="Without Doctor" sub={(totalRecords > 0 ? ((withoutDoctor / totalRecords) * 100).toFixed(1) : 0) + '% of total'} />
                <KpiCard icon="bi-people" bg="#faf5ff" color="#7c3aed" value={fmt(uniqueDoctors)} label="Unique Doctors" />
                <KpiCard icon="bi-building" bg="#fff7ed" color="#ea580c" value={fmt(uniqueDepts)} label="Departments" />
                <KpiCard icon="bi-currency-rupee" bg="#ecfdf5" color="#059669" value={toCr(totalAmt) + ' Cr'} label="Total Claim Value" sub="Doctor-mapped claims only" />
            </div>

            {/* Coverage bar */}
            <div className="data-coverage mb-3">
                <i className="bi bi-info-circle text-primary" />
                <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                        Doctor Data Coverage: {coveragePct}%
                        <span style={{ fontSize: 11, color: '#64748b', marginLeft: 6 }}>
                            ({fmt(withDoctor)} of {fmt(totalRecords)} records have doctor data — report below is based on {fmt(withDoctor)} records)
                        </span>
                    </div>
                    <div className="coverage-bar-bg"><div className="coverage-bar-fill" style={{ width: coveragePct + '%' }} /></div>
                </div>
            </div>

            {/* Top 5 doctors */}
            <div className="row g-3 mb-3">
                {top5ByValue.map((r, i) => {
                    const colors = ['#2563eb', '#7c3aed', '#059669', '#ea580c', '#dc2626'];
                    return (
                        <div className="col" key={i}>
                            <div className="top-doc-card">
                                <div className="top-doc-rank">#{i + 1} by value</div>
                                <div className="top-doc-name">{r.doctor_name}</div>
                                <div className="top-doc-dept"><span className="badge-dept">{r.department || '-'}</span></div>
                                <div className="top-doc-val" style={{ color: colors[i] }}>{toCr(r.total_claim_amount)} Cr</div>
                                <div style={{ fontSize: 11, color: '#64748b' }}>{fmt(r.total_claims)} claims | Settle: {r.settlement_pct}%</div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Charts row */}
            <div className="row g-3 mb-3">
                <div className="col-lg-7">
                    <div className="section-card">
                        <div className="section-card-header">
                            <span className="section-card-title"><i className="bi bi-bar-chart" style={{ color: '#0990BF' }} /> Top 10 Departments by Claims</span>
                        </div>
                        <div className="section-card-body">
                            <div className="chart-wrap"><canvas ref={barRef} /></div>
                        </div>
                    </div>
                </div>
                <div className="col-lg-5">
                    <div className="section-card">
                        <div className="section-card-header">
                            <span className="section-card-title"><i className="bi bi-pie-chart" style={{ color: '#8b5cf6' }} /> Department Claim Amount Share</span>
                        </div>
                        <div className="section-card-body">
                            <div className="chart-wrap"><canvas ref={donutRef} /></div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Trend chart */}
            {trendData.length > 0 && (
                <div className="section-card mb-3">
                    <div className="section-card-header">
                        <span className="section-card-title"><i className="bi bi-graph-up" style={{ color: '#6FA341' }} /> Monthly Claim Trend (Top 5 Doctors)</span>
                    </div>
                    <div className="section-card-body">
                        <div className="chart-wrap"><canvas ref={trendRef} /></div>
                    </div>
                </div>
            )}

            {/* Risky Doctors */}
            {riskyDoctors.length > 0 && (
                <div className="section-card mb-3">
                    <div className="section-card-header">
                        <span className="section-card-title"><i className="bi bi-exclamation-triangle" style={{ color: '#E81C25' }} /> High Rejection Risk Doctors</span>
                        <span style={{ fontSize: '.7rem', color: '#64748b' }}>Rejection rate &gt; 20% (min 3 claims)</span>
                    </div>
                    <div className="section-card-body">
                        <div className="row g-2">
                            {riskyDoctors.slice(0, 8).map((r, i) => (
                                <div className="col-lg-3 col-md-4 col-sm-6" key={i}>
                                    <div className="risk-doctor-card">
                                        <div className="risk-pct">{r.rejection_pct}%</div>
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{ fontWeight: 700, fontSize: 13 }}>{r.doctor_name}</div>
                                            <div style={{ fontSize: 11, color: '#64748b' }}>{r.department || '-'}</div>
                                            <div style={{ fontSize: 11, color: '#dc2626' }}>{r.rejected_count} rejected of {r.total_claims} claims | {toCr(r.rejected_amount)} Cr at risk</div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Doctor Table */}
            <div className="section-card mb-3">
                <div className="section-card-header">
                    <span className="section-card-title">
                        <i className="bi bi-person-badge" style={{ color: '#0990BF' }} />
                        Doctor-wise Claim Report
                        <span className="badge bg-primary" style={{ fontSize: 11 }}>{filtered.length}</span>
                    </span>
                    <div className="d-flex gap-2 align-items-center">
                        <select className="search-input" value={deptFilter} onChange={e => setDeptFilter(e.target.value)} style={{ width: 180 }}>
                            <option value="">All Departments</option>
                            {depts.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                        <input type="text" className="search-input" placeholder="Search doctor..." value={search} onChange={e => setSearch(e.target.value)} />
                    </div>
                </div>
                <div className="section-card-body" style={{ padding: 0, height: 450, overflowY: 'auto' }}>
                    <table className="pro-table">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => toggleSort('doctor_name')}>Doctor <span className="sort-icon bi bi-chevron-expand" /></th>
                                <th style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => toggleSort('department')}>Department <span className="sort-icon bi bi-chevron-expand" /></th>
                                {sortHeader('Claims', 'total_claims')}
                                {sortHeader('IPD', 'ipd_count')}
                                {sortHeader('OPD', 'opd_count')}
                                {sortHeader('Claim Amt (Cr)', 'total_claim_amount')}
                                {sortHeader('Avg Bill', 'avg_claim_amount')}
                                {sortHeader('Approved (Cr)', 'approved_amount')}
                                {sortHeader('Settled', 'settled_count')}
                                {sortHeader('Rejected', 'rejected_count')}
                                {sortHeader('Pending', 'under_process_count')}
                                {sortHeader('Rej %', 'rejection_pct')}
                                {sortHeader('Settle %', 'settlement_pct')}
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.length === 0 ? (
                                <tr><td colSpan="14"><div className="empty-state"><i className="bi bi-inbox" style={{ fontSize: '2rem', display: 'block' }} /><p>No records found</p></div></td></tr>
                            ) : (
                                <>
                                    {filtered.map((r, i) => (
                                        <tr key={i}>
                                            <td>{i + 1}</td>
                                            <td style={{ textAlign: 'left', fontWeight: 600 }}>{r.doctor_name}</td>
                                            <td style={{ textAlign: 'left' }}><span className="badge-dept">{r.department || '-'}</span></td>
                                            <td className="text-num">{fmt(r.total_claims)}</td>
                                            <td className="text-num">{fmt(r.ipd_count)}</td>
                                            <td className="text-num">{fmt(r.opd_count)}</td>
                                            <td className="text-num">{toCr(r.total_claim_amount)}</td>
                                            <td className="text-num">{toLakh(r.avg_claim_amount)} L</td>
                                            <td className="text-num">{toCr(r.approved_amount)}</td>
                                            <td className="text-num" style={{ color: '#16a34a' }}>{fmt(r.settled_count)}</td>
                                            <td className="text-num" style={{ color: '#ef4444' }}>{fmt(r.rejected_count)}</td>
                                            <td className="text-num" style={{ color: '#ea580c' }}>{fmt(r.under_process_count)}</td>
                                            <td className="text-num"><PctBadge pct={r.rejection_pct} /></td>
                                            <td className="text-num"><PctBadge pct={r.settlement_pct} /></td>
                                        </tr>
                                    ))}
                                    <tr className="total-row">
                                        <td></td>
                                        <td style={{ textAlign: 'left' }}>Total</td>
                                        <td></td>
                                        <td className="text-num">{fmt(t.claims)}</td>
                                        <td className="text-num">{fmt(t.ipd)}</td>
                                        <td className="text-num">{fmt(t.opd)}</td>
                                        <td className="text-num">{toCr(t.amt)}</td>
                                        <td className="text-num">-</td>
                                        <td className="text-num">{toCr(t.approved)}</td>
                                        <td className="text-num" style={{ color: '#16a34a' }}>{fmt(t.settled)}</td>
                                        <td className="text-num" style={{ color: '#ef4444' }}>{fmt(t.rej)}</td>
                                        <td className="text-num" style={{ color: '#ea580c' }}>{fmt(t.pending)}</td>
                                        <td className="text-num"><PctBadge pct={+tRejPct} /></td>
                                        <td className="text-num"><PctBadge pct={+tSetPct} /></td>
                                    </tr>
                                </>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

function KpiCard({ icon, bg, color, value, label, sub }) {
    return (
        <div className="col-xl col-md-4 col-6">
            <div className="card kpi-card p-3">
                <div className="d-flex align-items-start gap-3">
                    <div className="kpi-icon" style={{ background: bg, color }}><i className={`bi ${icon}`} /></div>
                    <div>
                        <div className="kpi-value" style={{ color }}>{value}</div>
                        <div className="kpi-label">{label}</div>
                        {sub && <div className="kpi-sub text-muted">{sub}</div>}
                    </div>
                </div>
            </div>
        </div>
    );
}
