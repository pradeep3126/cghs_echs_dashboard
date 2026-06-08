import { useEffect, useRef } from 'react';
import { Chart } from 'chart.js';
import { useDashboard } from '../context/useDashboard.js';

const toCr = (v) => Number((v / 10000000).toFixed(2));

export default function Settlement() {
    const { data } = useDashboard();

    const settlementRef = useRef(null);
    const approvedAgingRef = useRef(null);
    const avgSettlementDaysRef = useRef(null);

    const instances = useRef({});

    useEffect(() => {
        if (!data) return;

        Object.values(instances.current).forEach(c => c?.destroy());
        instances.current = {};

        // -- 1) MOM Settlement Analysis --
        const monthly = data.month_wise_amount || [];
        const labels = monthly.map(m => m.month_name?.split(' ')[0] || '');
        const settled = monthly.map(m => Number(m.total_amount_approved || 0) / 1e7);
        const underProc = monthly.map(m => Number(m.under_process || 0) / 1e7);
        const shortLoss = monthly.map(m => Number(m.short_settlement_loss || 0) / 1e7);
        const rejection = monthly.map(m => Number(m.rejected_amount || 0) / 1e7);

        if (settlementRef.current) {
            instances.current.settle = new Chart(settlementRef.current, {
                type: 'line',
                data: {
                    labels,
                    datasets: [
                        { label: 'Settlement Amount', data: settled, borderColor: '#6366f1', backgroundColor: 'rgba(99,102,241,0.2)', tension: 0.4, fill: true, pointRadius: 5 },
                        { label: 'Under Process Amount', data: underProc, borderColor: '#f87171', backgroundColor: 'rgba(248,113,113,0.2)', tension: 0.4, fill: true, pointRadius: 5 },
                        { label: 'Short Settlement Loss', data: shortLoss, borderColor: '#22c55e', backgroundColor: '#22c55e', tension: 0.4, fill: false, pointRadius: 4 },
                        { label: 'Rejection Loss', data: rejection, borderColor: '#f59e0b', backgroundColor: '#f59e0b', tension: 0.4, fill: false, pointRadius: 4 },
                    ],
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom' } },
                    scales: { y: { beginAtZero: true, ticks: { callback: v => v + ' Cr' } } },
                },
            });
        }

        // -- 2) Approved Aging (horizontal bar) --
        const approvedAging = data.approved_aging || [];
        if (approvedAgingRef.current) {
            instances.current.aging = new Chart(approvedAgingRef.current, {
                type: 'bar',
                data: {
                    labels: approvedAging.map(item => item.bucket + ' Days'),
                    datasets: [{
                        label: 'Approved Amount %',
                        data: approvedAging.map(item => parseFloat(item.approved_amount_percentage) || 0),
                        backgroundColor: '#7fd1cf', borderRadius: 6, barThickness: 22,
                    }],
                },
                options: {
                    indexAxis: 'y', responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => ctx.raw + '%' } } },
                    scales: {
                        x: { beginAtZero: true, ticks: { callback: v => v + '%' }, grid: { color: '#e5e7eb' }, title: { display: true, text: 'Collection Amount %' } },
                        y: { grid: { display: false }, title: { display: true, text: 'Collection Buckets' } },
                    },
                },
            });
        }

        // -- 3) Avg Settlement Days (line) --
        const monthMap = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
        const agingDays = (data.monthwise_settlement_aging_DAYS || []).map(item => {
            const [mon, year] = (item.month_name || '').split(' ');
            return { ...item, sortDate: new Date(year, monthMap[mon], 1) };
        }).sort((a, b) => a.sortDate - b.sortDate);

        if (avgSettlementDaysRef.current) {
            instances.current.avgDays = new Chart(avgSettlementDaysRef.current, {
                type: 'line',
                data: {
                    labels: agingDays.map(item => {
                        const parts = item.month_name.split(' ');
                        return `${parts[0].substring(0, 3)} ${parts[1]}`;
                    }),
                    datasets: [{
                        data: agingDays.map(item => parseFloat(item.avg_aging_days) || 0),
                        borderWidth: 2, tension: 0.35, pointRadius: 4, pointHoverRadius: 6,
                        borderColor: '#7b7cff', pointBackgroundColor: '#fff', pointBorderColor: '#7b7cff',
                    }],
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => ctx.raw + ' Days' } } },
                    scales: {
                        x: { grid: { display: false }, title: { display: true, text: 'Discharge Month' }, ticks: { maxRotation: 45, minRotation: 45 } },
                        y: { beginAtZero: true, ticks: { callback: v => v + ' Days' }, title: { display: true, text: 'Average Settlement days' } },
                    },
                },
            });
        }

        return () => {
            Object.values(instances.current).forEach(c => c?.destroy());
            instances.current = {};
        };
    }, [data]);

    if (!data) return <div className="p-4 text-muted">Loading…</div>;

    // -- Data prep --
    const momSorted = [...(data.month_wise_amount || [])].sort((a, b) => new Date(b.month_name) - new Date(a.month_name));
    const pendingAging = data.pending_aging || [];
    const totalAgingClaims = pendingAging.reduce((s, r) => s + Number(r.claim_count || 0), 0);
    const totalAgingAmount = pendingAging.reduce((s, r) => s + Number(r.pending_amount || 0), 0);
    const portfolioRows = data.mom_portfolio_collection || [];
    const catStats = data.category_stats || [];
    const deductions = data.deductions || [];

    const grand = catStats.reduce((acc, r) => ({
        claims: acc.claims + Number(r.claim_count || 0),
        claimAmt: acc.claimAmt + Number(r.claim_amount || 0),
        approved: acc.approved + Number(r.approved_amount || 0),
        rejected: acc.rejected + Number(r.rejected_amount || 0),
        underProc: acc.underProc + Number(r.under_process_amount || 0),
    }), { claims: 0, claimAmt: 0, approved: 0, rejected: 0, underProc: 0 });

    const dedGrand = deductions.reduce((acc, r) => ({
        claims: acc.claims + Number(r.total_claims || 0),
        claimAmt: acc.claimAmt + Number(r.total_claim_amount || 0),
        loss: acc.loss + Number(r.total_loss || 0),
    }), { claims: 0, claimAmt: 0, loss: 0 });
    const dedGrandLossPct = dedGrand.claimAmt > 0 ? ((dedGrand.loss / dedGrand.claimAmt) * 100).toFixed(2) : 0;

    return (
        <div className="container-fluid mb-3 p-3">
            <div className="row mb-3">
                <div className="col-md-12">
                    {/* Avg Settlement Days */}
                    <div className="col-md-12 m-1">
                        <div className="p-3 bg-white rounded-4 shadow-sm">
                            <h3>Working Average Settlement Days</h3>
                            <div style={{ position: 'relative', height: 250, width: '100%' }}>
                                <canvas ref={avgSettlementDaysRef} />
                            </div>
                        </div>
                    </div>

                    {/* MOM Settlement chart */}
                    <div className="col-md-12 m-1">
                        <div className="bg-white rounded-4 p-3 shadow-sm">
                            <h3>MOM Settlement Analysis</h3>
                            <b>Settlement Analysis</b>
                            <div style={{ height: 320, width: '100%' }}>
                                <canvas ref={settlementRef} />
                            </div>
                        </div>
                    </div>

                    {/* Aging Table */}
                    <div className="col-md-12 m-1">
                        <div className="bg-white rounded-4 p-3 shadow-sm">
                            <h3>Under Process Portfolio Aging</h3>
                            <table className="pro-table mb-2">
                                <thead>
                                    <tr>
                                        <th>Pending Age</th>
                                        <th className="text-num">No. of Claims</th>
                                        <th className="text-num">Pending Amount (?)</th>
                                        <th className="text-num">Pending Claim %</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {pendingAging.map((row, i) => {
                                        const claimCount = Number(row.claim_count);
                                        const percent = totalAgingClaims > 0 ? ((claimCount / totalAgingClaims) * 100).toFixed(1) : 0;
                                        return (
                                            <tr key={i}>
                                                <td>{row.bucket}</td>
                                                <td className="text-num">{claimCount.toLocaleString()}</td>
                                                <td className="text-num">{(row.pending_amount / 1e7).toFixed(2)} Cr</td>
                                                <td className="text-num">{percent}%</td>
                                            </tr>
                                        );
                                    })}
                                    <tr className="total-row">
                                        <td>Total</td>
                                        <td className="text-num">{totalAgingClaims.toLocaleString()}</td>
                                        <td className="text-num">{(totalAgingAmount / 1e7).toFixed(2)} Cr</td>
                                        <td className="text-num">100%</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Collection Efficiency / Approved Aging Chart */}
                    <div className="col-md-12 m-1">
                        <div className="p-3 bg-white rounded-4 shadow-sm">
                            <h2>Collection Efficiency</h2>
                            <h3>Average Portfolio Collection Days</h3>
                            <div style={{ position: 'relative', height: 320, width: '100%' }}>
                                <canvas ref={approvedAgingRef} />
                            </div>
                        </div>
                    </div>

                    {/* MOM Collection Efficiency Table */}
                    <div className="col-md-12 m-1">
                        <div className="bg-white rounded-4 p-3 shadow-sm d-flex flex-column" style={{ height: 420 }}>
                            <h3 className="mb-3">MOM Collection Efficiency</h3>
                            <div className="table-responsive flex-grow-1 overflow-auto" style={{ minHeight: 0 }}>
                                <table className="pro-table mb-0">
                                    <thead>
                                        <tr>
                                            <th style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Discharge Month</th>
                                            <th className="text-center" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Claims*</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Claim Amount</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Settled Amount</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Under Process Amount</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Rejected Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {momSorted.map((row, i) => (
                                            <tr key={i}>
                                                <td>{row.month_name || 'N/A'}</td>
                                                <td className="text-center">{row.total || 0}</td>
                                                <td className="text-num">{toCr(row.total_amount_claimed || 0)} Cr</td>
                                                <td className="text-num">{toCr(row.total_amount_approved || 0)} Cr</td>
                                                <td className="text-num">{toCr(row.under_process || 0)} Cr</td>
                                                <td className="text-num">{toCr(row.rejected_amount || 0)} Cr</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* MOM Portfolio Collection Table */}
                    <div className="col-md-12 m-1">
                        <div className="bg-white rounded-4 p-3 shadow-sm d-flex flex-column" style={{ height: 420 }}>
                            <h3 className="mb-3">MOM Portfolio Collection</h3>
                            <div className="table-responsive flex-grow-1 overflow-auto" style={{ minHeight: 0 }}>
                                <table className="pro-table">
                                    <thead>
                                        <tr>
                                            <th style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Discharge Month</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Claim Amount</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Settled Amount</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Collection %</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>0-60 Days</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>60-90 Days</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>90-120 Days</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>120-150 Days</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>150-365 Days</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>365+ Days</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {portfolioRows.map((row, i) => (
                                            <tr key={i}>
                                                <td>{row.discharge_month}</td>
                                                <td className="text-num">?{row.claim_amount_cr} Cr</td>
                                                <td className="text-num">?{row.settled_amount_cr} Cr</td>
                                                <td className="text-num">{row['0_60_days'] || '0.00'}%</td>
                                                <td className="text-num">{row['60_90_days'] || '0.00'}%</td>
                                                <td className="text-num">{row['90_120_days'] || '0.00'}%</td>
                                                <td className="text-num">{row['120_150_days'] || '0.00'}%</td>
                                                <td className="text-num">{row['150_365_days'] || '0.00'}%</td>
                                                <td className="text-num">{row['365_plus_days'] || '0.00'}%</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* Category Table */}
                    <div className="col-md-12 m-1">
                        <div className="bg-white rounded-4 p-3 shadow-sm d-flex flex-column" style={{ height: 420 }}>
                            <h3 className="mb-3">Category-wise Claim Status</h3>
                            <div className="table-responsive flex-grow-1 overflow-auto" style={{ minHeight: 0 }}>
                                <table className="pro-table mb-0">
                                    <thead>
                                        <tr>
                                            <th style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Category</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Claims</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Claim Amount</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Approved Amount</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Rejected Amount</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Under Process</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {catStats.map((row, i) => (
                                            <tr key={i}>
                                                <td>{row.category}</td>
                                                <td className="text-num">{Number(row.claim_count || 0).toLocaleString()}</td>
                                                <td className="text-num">{toCr(row.claim_amount || 0)} Cr</td>
                                                <td className="text-num">{toCr(row.approved_amount || 0)} Cr</td>
                                                <td className="text-num">{toCr(row.rejected_amount || 0)} Cr</td>
                                                <td className="text-num">{toCr(row.under_process_amount || 0)} Cr</td>
                                            </tr>
                                        ))}
                                        <tr className="total-row">
                                            <td>Total</td>
                                            <td className="text-num">{grand.claims.toLocaleString()}</td>
                                            <td className="text-num">{toCr(grand.claimAmt)} Cr</td>
                                            <td className="text-num">{toCr(grand.approved)} Cr</td>
                                            <td className="text-num">{toCr(grand.rejected)} Cr</td>
                                            <td className="text-num">{toCr(grand.underProc)} Cr</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* Deduction Table */}
                    <div className="col-md-12 m-1">
                        <div className="bg-white rounded-4 p-3 shadow-sm d-flex flex-column" style={{ height: 420 }}>
                            <h3 className="mb-3">Deduction Leakage Analysis</h3>
                            <div className="table-responsive flex-grow-1 overflow-auto" style={{ minHeight: 0 }}>
                                <table className="pro-table mb-0">
                                    <thead>
                                        <tr>
                                            <th style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Category</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Claims</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Claim Amount</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Deduction Loss</th>
                                            <th className="text-num" style={{ position: 'sticky', top: 0, background: '#f8f9fc', zIndex: 2 }}>Loss %</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {deductions.length === 0 ? (
                                            <tr><td colSpan="5" style={{ textAlign: 'center', color: '#9ca3af' }}>No deduction data available</td></tr>
                                        ) : deductions.map((row, i) => {
                                            const lossPct = Number(row.loss_percent || 0);
                                            const lossColor = lossPct > 20 ? '#dc2626' : lossPct > 10 ? '#d97706' : '#374151';
                                            return (
                                                <tr key={i}>
                                                    <td>{row.category}</td>
                                                    <td className="text-num">{Number(row.total_claims || 0).toLocaleString()}</td>
                                                    <td className="text-num">{toCr(row.total_claim_amount || 0)} Cr</td>
                                                    <td className="text-num" style={{ color: lossColor, fontWeight: 600 }}>{toCr(row.total_loss || 0)} Cr</td>
                                                    <td className="text-num" style={{ color: lossColor, fontWeight: 600 }}>{lossPct}%</td>
                                                </tr>
                                            );
                                        })}
                                        {deductions.length > 0 && (
                                            <tr className="total-row">
                                                <td>Total</td>
                                                <td className="text-num">{dedGrand.claims.toLocaleString()}</td>
                                                <td className="text-num">{toCr(dedGrand.claimAmt)} Cr</td>
                                                <td className="text-num">{toCr(dedGrand.loss)} Cr</td>
                                                <td className="text-num">{dedGrandLossPct}%</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
