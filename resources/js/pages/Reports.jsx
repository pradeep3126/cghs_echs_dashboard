import { useEffect, useMemo, useRef, useState } from 'react';
import { Chart } from 'chart.js';
import { useDashboard } from '../context/useDashboard.js';

const toCr = (v) => Number((v / 1e7).toFixed(2));
const toLakh = (v) => Number((v / 1e5).toFixed(2));

export default function Reports() {
    const { data } = useDashboard();

    const riskChartRef = useRef(null);
    const momChartRef = useRef(null);
    const instances = useRef({});

    const [riskUnit, setRiskUnit] = useState('cr');

    const originalRows = data?.need_more_info_rows || [];
    const pendingRows = useMemo(() => originalRows.filter(r => r.has_query == 1 && r.query_status === 'Open'), [originalRows]);
    const resolvedRows = useMemo(() => originalRows.filter(r => r.has_query == 2 && r.query_status === 'Resolved'), [originalRows]);

    const openAmount = pendingRows.reduce((s, r) => s + parseFloat(r.net_claim_amount || 0), 0);

    let totalTat = 0, validTatCount = 0;
    resolvedRows.forEach(r => {
        if (r.tat && r.tat.trim() !== '') {
            const n = parseInt(r.tat);
            if (!isNaN(n)) { totalTat += n; validTatCount++; }
        }
    });
    const avgTat = validTatCount > 0 ? (totalTat / validTatCount).toFixed(1) : '—';
    const totalQueries = pendingRows.length + resolvedRows.length;
    const resRate = totalQueries > 0 ? ((resolvedRows.length / totalQueries) * 100).toFixed(1) : '0';

    // IPD/OPD split
    const ipdRows = pendingRows.filter(r => r.patient_type === 'I');
    const opdRows = pendingRows.filter(r => r.patient_type === 'O');
    const ipdAmt = ipdRows.reduce((s, r) => s + parseFloat(r.net_claim_amount || 0), 0);
    const opdAmt = opdRows.reduce((s, r) => s + parseFloat(r.net_claim_amount || 0), 0);
    const totalSplit = pendingRows.length || 1;

    // Risk buckets (open queries by age)
    const riskBuckets = useMemo(() => {
        const today = new Date();
        const buckets = [
            { label: '0–7 Days', min: 0, max: 7 },
            { label: '8–15 Days', min: 8, max: 15 },
            { label: '16–21 Days', min: 16, max: 21 },
            { label: '22–30 Days', min: 22, max: 30 },
        ];
        const amounts = buckets.map(() => 0);
        const counts = buckets.map(() => 0);

        pendingRows.forEach(r => {
            if (!r.nmi_date) return;
            const d = new Date(r.nmi_date);
            if (isNaN(d)) return;
            const ageDays = Math.floor((today - d) / (1000 * 60 * 60 * 24));
            if (ageDays > 30) return;
            const amt = parseFloat(r.net_claim_amount || 0);
            for (let i = 0; i < buckets.length; i++) {
                if (ageDays >= buckets[i].min && ageDays <= buckets[i].max) {
                    amounts[i] += amt; counts[i]++; break;
                }
            }
        });

        return { labels: buckets.map(b => b.label), amounts, counts };
    }, [pendingRows]);

    // Top pending claims
    const topPending = useMemo(() => {
        const today = new Date();
        return pendingRows
            .map(r => {
                const amt = parseFloat(r.net_claim_amount || 0);
                const d = r.nmi_date ? new Date(r.nmi_date) : null;
                const age = d && !isNaN(d) ? Math.floor((today - d) / (1000 * 60 * 60 * 24)) : null;
                return { ...r, _amt: amt, _age: age };
            })
            .sort((a, b) => b._amt - a._amt)
            .slice(0, 15);
    }, [pendingRows]);

    // Overdue claims (10+ days)
    const overdueClaims = useMemo(() => {
        const today = new Date();
        return pendingRows
            .map(r => {
                const amt = parseFloat(r.net_claim_amount || 0);
                const d = r.nmi_date ? new Date(r.nmi_date) : null;
                const age = d && !isNaN(d) ? Math.floor((today - d) / (1000 * 60 * 60 * 24)) : null;
                return { ...r, _amt: amt, _age: age };
            })
            .filter(r => r._age !== null && r._age >= 10)
            .sort((a, b) => b._age - a._age);
    }, [pendingRows]);

    // Pending ageing from bucket data
    const bucketData = data?.pending_nmi_query_bucket || [];

    // -- Charts --
    useEffect(() => {
        if (!data) return;
        Object.values(instances.current).forEach(c => c?.destroy());
        instances.current = {};

        // Risk Age Chart
        if (riskChartRef.current) {
            const isCr = riskUnit === 'cr';
            const chartData = riskBuckets.amounts.map(v => isCr ? toCr(v) : toLakh(v));
            const suffix = isCr ? ' Cr' : ' L';
            const colors = ['#22c55e', '#84cc16', '#f59e0b', '#ef4444'];

            instances.current.risk = new Chart(riskChartRef.current, {
                type: 'bar',
                data: {
                    labels: riskBuckets.labels,
                    datasets: [{
                        label: 'Amount at Risk', data: chartData,
                        backgroundColor: colors, borderRadius: 6, barThickness: 20,
                    }],
                },
                options: {
                    indexAxis: 'y', responsive: true, maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: { callbacks: { label: ctx => ` ? ${ctx.raw}${suffix}  (${riskBuckets.counts[ctx.dataIndex]} claims)` } },
                    },
                    scales: {
                        x: { beginAtZero: true, ticks: { callback: v => '?' + v + suffix }, title: { display: true, text: 'Claim Amount (' + (isCr ? 'Cr' : 'Lakh') + ')' }, grid: { color: '#f1f5f9' } },
                        y: { grid: { display: false } },
                    },
                },
            });
        }

        // MOM Trend
        const monthMap = {};
        originalRows.forEach(r => {
            if (!r.nmi_date) return;
            const d = new Date(r.nmi_date);
            if (isNaN(d)) return;
            const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
            const label = d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
            if (!monthMap[key]) monthMap[key] = { label, open: 0, resolved: 0 };
            if (r.has_query == 1 && r.query_status === 'Open') monthMap[key].open++;
            else if (r.has_query == 2 && r.query_status === 'Resolved') monthMap[key].resolved++;
        });
        const sortedKeys = Object.keys(monthMap).sort();

        if (momChartRef.current && sortedKeys.length) {
            instances.current.mom = new Chart(momChartRef.current, {
                type: 'line',
                data: {
                    labels: sortedKeys.map(k => monthMap[k].label),
                    datasets: [
                        { label: 'Open', data: sortedKeys.map(k => monthMap[k].open), borderColor: '#e9272fb0', backgroundColor: 'rgba(233,39,47,0.08)', tension: 0.4, fill: true, pointRadius: 4, borderWidth: 2 },
                        { label: 'Resolved', data: sortedKeys.map(k => monthMap[k].resolved), borderColor: 'rgba(111,163,65,.8)', backgroundColor: 'rgba(111,163,65,0.08)', tension: 0.4, fill: true, pointRadius: 4, borderWidth: 2 },
                    ],
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, pointStyle: 'circle', boxWidth: 10, padding: 16 } } },
                    scales: {
                        y: { beginAtZero: true, ticks: { precision: 0 }, title: { display: true, text: 'No. of Queries' } },
                        x: { grid: { display: false }, title: { display: true, text: 'Query Month' }, ticks: { maxRotation: 45, minRotation: 45 } },
                    },
                },
            });
        }

        return () => { Object.values(instances.current).forEach(c => c?.destroy()); };
    }, [data, riskBuckets, riskUnit, originalRows]);

    const tatClass = (b) => {
        if (b?.includes('10+')) return 'tat-red';
        if (b?.includes('4')) return 'tat-orange';
        return 'tat-green';
    };

    const typeBadge = (type) => type === 'I'
        ? <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '3px 8px', borderRadius: 6, fontSize: 11, fontWeight: 700 }}>IPD</span>
        : <span style={{ background: '#fff7ed', color: '#ea580c', padding: '3px 8px', borderRadius: 6, fontSize: 11, fontWeight: 700 }}>OPD</span>;

    if (!data) return <div className="p-4 text-muted">Loading…</div>;

    return (
        <div className="reports-page" style={{ padding: '2rem', maxWidth: 1400, margin: '0 auto' }}>
            <div className="page-title">Reports</div>
            <div className="page-sub">Query Analytics &amp; Ageing Summary</div>

            {/* STAT CARDS */}
            <div className="stats-grid">
                <StatCard icon="bi-exclamation-circle" iconBg="rgba(232,28,37,.1)" iconColor="#E81C25" value={pendingRows.length} color="#e9272fb0" label="Open Queries" />
                <StatCard icon="bi-currency-rupee" iconBg="rgba(9,144,191,.1)" iconColor="#0990BF" value={toCr(openAmount) + ' Cr'} color="#0990BF" label="Claim Value (Open)" />
                <StatCard icon="bi-check2-circle" iconBg="rgba(111,163,65,.1)" iconColor="#6FA341" value={resolvedRows.length} color="#6FA341" label="Queries Resolved" />
                <StatCard icon="bi-stopwatch" iconBg="rgba(124,58,237,.1)" iconColor="#7c3aed" value={avgTat + (avgTat !== '—' ? ' d' : '')} color="#7c3aed" label="Avg Query TAT (Days)" />
                <StatCard icon="bi-pie-chart" iconBg="rgba(16,185,129,.1)" iconColor="#10b981" value={resRate + '%'} color="#10b981" label="Resolution Rate" />
            </div>

            {/* IPD / OPD SPLIT */}
            <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginBottom: '1.5rem' }}>
                <div className="section-card">
                    <div className="section-card-body" style={{ padding: '1rem 1.25rem' }}>
                        <div className="d-flex align-items-center justify-content-between">
                            <div>
                                <div style={{ fontSize: '.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '.06em' }}>IPD Queries</div>
                                <div className="d-flex align-items-baseline gap-2 mt-1">
                                    <span style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0369a1' }}>{ipdRows.length}</span>
                                    <span style={{ fontSize: '.8rem', color: '#64748b' }}>? {toCr(ipdAmt)} Cr</span>
                                </div>
                            </div>
                            <div style={{ width: 44, height: 44, borderRadius: 12, background: '#e0f2fe', color: '#0369a1', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem' }}>
                                <i className="bi bi-hospital" />
                            </div>
                        </div>
                        <div className="progress mt-2" style={{ height: 5, borderRadius: 4 }}>
                            <div className="progress-bar" style={{ width: ((ipdRows.length / totalSplit) * 100) + '%', background: '#0369a1', borderRadius: 4 }} />
                        </div>
                    </div>
                </div>
                <div className="section-card">
                    <div className="section-card-body" style={{ padding: '1rem 1.25rem' }}>
                        <div className="d-flex align-items-center justify-content-between">
                            <div>
                                <div style={{ fontSize: '.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '.06em' }}>OPD Queries</div>
                                <div className="d-flex align-items-baseline gap-2 mt-1">
                                    <span style={{ fontSize: '1.6rem', fontWeight: 800, color: '#ea580c' }}>{opdRows.length}</span>
                                    <span style={{ fontSize: '.8rem', color: '#64748b' }}>? {toCr(opdAmt)} Cr</span>
                                </div>
                            </div>
                            <div style={{ width: 44, height: 44, borderRadius: 12, background: '#fff7ed', color: '#ea580c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem' }}>
                                <i className="bi bi-clipboard2-pulse" />
                            </div>
                        </div>
                        <div className="progress mt-2" style={{ height: 5, borderRadius: 4 }}>
                            <div className="progress-bar" style={{ width: ((opdRows.length / totalSplit) * 100) + '%', background: '#ea580c', borderRadius: 4 }} />
                        </div>
                    </div>
                </div>
            </div>

            {/* ROW 1: Ageing Table + Risk Chart */}
            <div className="content-grid">
                <div className="section-card">
                    <div className="section-card-header">
                        <span className="section-card-title"><i className="bi bi-hourglass-split" style={{ color: '#FF9008' }} /> Pending Ageing Table</span>
                    </div>
                    <div className="section-card-body" style={{ padding: 0 }}>
                        <table className="data-table">
                            <thead>
                                <tr><th>TAT Bucket</th><th>Pending Queries</th><th>Claim Amount</th></tr>
                            </thead>
                            <tbody>
                                {bucketData.length === 0 ? (
                                    <tr><td colSpan="3"><div className="empty-state"><i className="bi bi-inbox" /><p>No data available</p></div></td></tr>
                                ) : bucketData.map((row, i) => (
                                    <tr key={i}>
                                        <td><span className={'tat-badge ' + tatClass(row.tat_bucket)}>{row.tat_bucket}</span></td>
                                        <td><strong>{row.pending_queries}</strong></td>
                                        <td>? {parseFloat(row.claim_amount_cr).toFixed(2)} Cr</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="section-card">
                    <div className="section-card-header">
                        <span className="section-card-title"><i className="bi bi-exclamation-diamond" style={{ color: '#E81C25' }} /> Claim Amount at Risk by Age</span>
                        <div className="d-flex align-items-center gap-2">
                            <div style={{ display: 'inline-flex', border: '1px solid #e2e8f0', borderRadius: 6, overflow: 'hidden', fontSize: 11, fontWeight: 600 }}>
                                <button onClick={() => setRiskUnit('cr')} style={{ padding: '4px 10px', border: 'none', cursor: 'pointer', background: riskUnit === 'cr' ? '#2563eb' : '#fff', color: riskUnit === 'cr' ? '#fff' : '#374151' }}>Cr</button>
                                <button onClick={() => setRiskUnit('lakh')} style={{ padding: '4px 10px', border: 'none', cursor: 'pointer', background: riskUnit === 'lakh' ? '#2563eb' : '#fff', color: riskUnit === 'lakh' ? '#fff' : '#374151' }}>Lakh</button>
                            </div>
                            <span style={{ fontSize: '.7rem', color: '#64748b' }}>Open queries only</span>
                        </div>
                    </div>
                    <div className="section-card-body">
                        <div className="chart-wrap"><canvas ref={riskChartRef} /></div>
                    </div>
                </div>
            </div>

            {/* ROW 2: Top Pending + MOM Trend */}
            <div className="content-grid" style={{ marginTop: '1.25rem' }}>
                <div className="section-card">
                    <div className="section-card-header">
                        <span className="section-card-title"><i className="bi bi-arrow-up-circle" style={{ color: '#E81C25' }} /> Top Pending Claims by Value</span>
                        <span style={{ fontSize: '.7rem', color: '#64748b' }}>Highest open query amounts</span>
                    </div>
                    <div className="section-card-body" style={{ padding: 0, maxHeight: 350, overflowY: 'auto' }}>
                        <table className="data-table">
                            <thead>
                                <tr><th>#</th><th style={{ textAlign: 'left' }}>Patient</th><th>Claim No.</th><th>Type</th><th>Claim Amount (L)</th><th>Age (Days)</th></tr>
                            </thead>
                            <tbody>
                                {topPending.length === 0 ? (
                                    <tr><td colSpan="6"><div className="empty-state"><i className="bi bi-inbox" /><p>No open queries</p></div></td></tr>
                                ) : topPending.map((r, idx) => {
                                    let ageColor = '#22c55e';
                                    if (r._age > 30) ageColor = '#ef4444';
                                    else if (r._age > 15) ageColor = '#f97316';
                                    else if (r._age > 7) ageColor = '#f59e0b';
                                    return (
                                        <tr key={idx}>
                                            <td>{idx + 1}</td>
                                            <td style={{ textAlign: 'left', fontWeight: 600 }}>{r.patient_name || '—'}</td>
                                            <td>{r.claim_no || '—'}</td>
                                            <td>{typeBadge(r.patient_type)}</td>
                                            <td style={{ fontWeight: 700, color: '#E81C25' }}>? {toLakh(r._amt)} L</td>
                                            <td>{r._age !== null ? <span style={{ color: ageColor, fontWeight: 700 }}>{r._age}d</span> : '—'}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="section-card">
                    <div className="section-card-header">
                        <span className="section-card-title"><i className="bi bi-graph-up" style={{ color: '#6FA341' }} /> MOM Query Trend</span>
                    </div>
                    <div className="section-card-body">
                        <div className="chart-wrap"><canvas ref={momChartRef} /></div>
                    </div>
                </div>
            </div>

            {/* ROW 3: Overdue Queries */}
            <div style={{ marginTop: '1.25rem' }}>
                <div className="section-card">
                    <div className="section-card-header">
                        <span className="section-card-title"><i className="bi bi-alarm" style={{ color: '#E81C25' }} /> Overdue Queries (10+ Days)</span>
                        <span style={{ fontSize: '.7rem', color: '#64748b' }}>Open queries pending beyond 10 days</span>
                    </div>
                    <div className="section-card-body" style={{ padding: 0, maxHeight: 400, overflowY: 'auto' }}>
                        <table className="data-table">
                            <thead>
                                <tr><th>#</th><th style={{ textAlign: 'left' }}>Patient</th><th>Claim No.</th><th>Type</th><th>Claim Amount (L)</th><th>Query Date</th><th>Age (Days)</th></tr>
                            </thead>
                            <tbody>
                                {overdueClaims.length === 0 ? (
                                    <tr><td colSpan="7"><div className="empty-state"><i className="bi bi-check-circle" style={{ color: '#6FA341' }} /><p>No overdue queries</p></div></td></tr>
                                ) : overdueClaims.map((r, idx) => {
                                    let ageColor = '#f97316';
                                    if (r._age > 30) ageColor = '#dc2626';
                                    else if (r._age > 20) ageColor = '#ef4444';
                                    return (
                                        <tr key={idx}>
                                            <td>{idx + 1}</td>
                                            <td style={{ textAlign: 'left', fontWeight: 600 }}>{r.patient_name || '—'}</td>
                                            <td>{r.claim_no || '—'}</td>
                                            <td>{typeBadge(r.patient_type)}</td>
                                            <td style={{ fontWeight: 700, color: '#E81C25' }}>? {toLakh(r._amt)} L</td>
                                            <td>{r.nmi_date || '—'}</td>
                                            <td><span style={{ color: ageColor, fontWeight: 700 }}>{r._age}d</span></td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}

function StatCard({ icon, iconBg, iconColor, value, color, label }) {
    return (
        <div className="stat-card">
            <div className="stat-icon" style={{ background: iconBg, color: iconColor }}>
                <i className={`bi ${icon}`} />
            </div>
            <div className="stat-info">
                <div className="stat-value" style={{ color }}>{value}</div>
                <div className="stat-label">{label}</div>
            </div>
        </div>
    );
}
