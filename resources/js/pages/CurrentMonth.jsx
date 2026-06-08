import { useEffect, useMemo, useRef, useState } from 'react';
import { Chart } from 'chart.js';
import { useDashboard } from '../context/useDashboard.js';

const toCr = (v) => Number((v / 1e7).toFixed(2));

export default function CurrentMonth() {
    const { data } = useDashboard();
    const businessCountRef = useRef(null);
    const businessAmountRef = useRef(null);
    const instances = useRef({});

    // Group category_stats by month
    const monthMap = useMemo(() => {
        const map = {};
        (data?.month_category_ipd_opd || []).forEach(row => {
            if (!map[row.month_sort]) {
                map[row.month_sort] = { month_name: row.month_name, rows: [] };
            }
            map[row.month_sort].rows.push(row);
        });
        return map;
    }, [data]);

    const months = useMemo(() => Object.keys(monthMap).sort().reverse(), [monthMap]);
    const [activeMonth, setActiveMonth] = useState(null);
    const [tabOffset, setTabOffset] = useState(0);

    useEffect(() => {
        if (months.length && !activeMonth) setActiveMonth(months[0]);
    }, [months, activeMonth]);

    // -- Business charts --
    useEffect(() => {
        if (!data?.business_performance_3_vs_9_months) return;

        Object.values(instances.current).forEach(c => c?.destroy());
        instances.current = {};

        const rawData = data.business_performance_3_vs_9_months;
        const last3 = rawData.filter(r => r.period === 'Last 3 Months');
        const last9 = rawData.filter(r => r.period === 'Last 9 Months');

        // Sort last3 by date
        last3.sort((a, b) => new Date(a.month_name) - new Date(b.month_name));

        const avg9Count = last9.length > 0 ? last9.reduce((s, r) => s + Number(r.claim_count), 0) / last9.length : 0;
        const avg9Amt = last9.length > 0 ? last9.reduce((s, r) => s + Number(r.total_net_claim_amount), 0) / last9.length : 0;

        // Count chart
        if (businessCountRef.current) {
            instances.current.count = new Chart(businessCountRef.current, {
                type: 'line',
                data: {
                    labels: last3.map(r => r.month_name),
                    datasets: [
                        { label: '9_Months_Average', data: last3.map(() => Math.round(avg9Count)), borderDash: [6, 6], tension: 0.4, fill: false, borderWidth: 2, borderColor: '#94a3b8' },
                        { label: '3_moths_count', data: last3.map(r => Number(r.claim_count)), tension: 0.4, fill: false, borderWidth: 3, pointRadius: 4, borderColor: '#2563eb', backgroundColor: '#2563eb' },
                    ],
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { position: 'top', align: 'center', labels: { usePointStyle: true, pointStyle: 'circle' } } },
                    scales: {
                        y: { beginAtZero: true, title: { display: true, text: 'Number of Cases' } },
                        x: { title: { display: true, text: 'Month' } },
                    },
                },
            });
        }

        // Amount chart
        if (businessAmountRef.current) {
            instances.current.amount = new Chart(businessAmountRef.current, {
                type: 'line',
                data: {
                    labels: last3.map(r => r.month_name),
                    datasets: [
                        { label: '9_Months_Average_Amount', data: last3.map(() => Math.round(avg9Amt)), borderDash: [6, 6], tension: 0.4, fill: false, borderWidth: 2, borderColor: '#94a3b8' },
                        { label: '3_months_Amount', data: last3.map(r => Number(r.total_net_claim_amount)), tension: 0.4, fill: false, borderWidth: 3, pointRadius: 4, borderColor: '#16a34a', backgroundColor: '#16a34a' },
                    ],
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    plugins: {
                        tooltip: { callbacks: { label: ctx => ctx.dataset.label + ': ?' + ctx.raw.toLocaleString() } },
                        legend: { position: 'top', align: 'center', labels: { usePointStyle: true, pointStyle: 'circle' } },
                    },
                    scales: {
                        y: { beginAtZero: true, ticks: { callback: v => '?' + v.toLocaleString() }, title: { display: true, text: 'Claim Amount (?)' } },
                        x: { title: { display: true, text: 'Month' } },
                    },
                },
            });
        }

        return () => { Object.values(instances.current).forEach(c => c?.destroy()); };
    }, [data]);

    // -- Projected claims --
    const projection = useMemo(() => {
        if (!data?.business_performance_3_vs_9_months) return null;
        const last3 = data.business_performance_3_vs_9_months
            .filter(r => r.period === 'Last 3 Months')
            .map(r => ({ month: r.month_name, count: Number(r.claim_count), amount: Number(r.total_net_claim_amount) }))
            .sort((a, b) => new Date(a.month) - new Date(b.month));

        if (last3.length < 3) return null;

        const weights = [0.2, 0.3, 0.5];
        let pCount = 0, pAmount = 0;
        last3.forEach((row, i) => { pCount += row.count * weights[i]; pAmount += row.amount * weights[i]; });

        const lastM = last3[last3.length - 1];
        const cChange = lastM.count ? +(((pCount - lastM.count) / lastM.count) * 100).toFixed(1) : 0;
        const aChange = lastM.amount ? +(((pAmount - lastM.amount) / lastM.amount) * 100).toFixed(1) : 0;

        return {
            predictedCount: Math.round(pCount),
            predictedAmount: Math.round(pAmount),
            cChange, aChange,
            lastCount: lastM.count,
            lastAmount: lastM.amount,
        };
    }, [data]);

    // Tab scroll handlers
    const wrapperRef = useRef(null);
    const tabRowRef = useRef(null);

    const scrollTabs = (dir) => {
        if (!wrapperRef.current || !tabRowRef.current) return;
        const scrollAmount = 80;
        const maxScroll = Math.max(0, tabRowRef.current.scrollWidth - wrapperRef.current.clientWidth);
        setTabOffset(prev => {
            if (dir === 'next') return Math.min(prev + scrollAmount, maxScroll);
            return Math.max(prev - scrollAmount, 0);
        });
    };

    if (!data) return <div className="p-4 text-muted">Loading…</div>;

    const totalClaims = data.count?.total || 0;
    const totalAmount = data.count?.total_net_claim_amount || 0;

    return (
        <div className="container-fluid mt-4">
            <div className="container-fluid bg-light p-3">

                {/* Top cards */}
                <div className="col-12 mb-3">
                    <div className="row g-4">
                        <div className="col-md-6">
                            <div className="bg-white rounded-4 p-3 h-100 text-center shadow-sm d-flex flex-column justify-content-center">
                                <h4 className="mb-3" style={{ display: 'flex', fontSize: 'large' }}>Number of Claims till Date</h4>
                                <div className="white-card-number text-dark">{totalClaims.toLocaleString('en-IN')}</div>
                            </div>
                        </div>
                        <div className="col-md-6">
                            <div className="bg-white rounded-4 p-3 h-100 text-center shadow-sm d-flex flex-column justify-content-center">
                                <h4 className="mb-3" style={{ display: 'flex', fontSize: 'large' }}>Claim value till date</h4>
                                <div className="white-card-number text-dark">{toCr(totalAmount)} Cr</div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Stage-Wise Analysis with month tabs */}
                <div className="col-lg-12 bg-white">
                    <div className="card mb-3">
                        <div className="card-header fw-semibold">Stage-Wise Analysis</div>
                        <div className="card-body align-items-center justify-content-center">

                            <div className="month-carousel mb-2">
                                <button className="month-nav prev" type="button" onClick={() => scrollTabs('prev')}>‹</button>
                                <div className="month-tabs-wrapper" ref={wrapperRef}>
                                    <ul className="nav nav-pills month-tabs" id="monthTabs" ref={tabRowRef} style={{ transform: `translateX(-${tabOffset}px)` }}>
                                        {months.map((m) => (
                                            <li className="nav-item" key={m} role="presentation">
                                                <button
                                                    className={'nav-link' + (m === activeMonth ? ' active' : '')}
                                                    type="button"
                                                    onClick={() => setActiveMonth(m)}
                                                >
                                                    {monthMap[m].month_name}
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                                <button className="month-nav next" type="button" onClick={() => scrollTabs('next')}>›</button>
                            </div>

                            {/* Active month table */}
                            {activeMonth && monthMap[activeMonth] && (
                                <div className="table-responsive table-scroll">
                                    <table className="table table-bordered table-sm align-middle core-table">
                                        <thead>
                                            <tr>
                                                <th>#</th>
                                                <th>Category</th>
                                                <th className="num">IPD Count</th>
                                                <th className="num">IPD Amount</th>
                                                <th className="num">OPD Count</th>
                                                <th className="num">OPD Amount</th>
                                                <th className="num">Total Count</th>
                                                <th className="num">Total Amount</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {monthMap[activeMonth].rows.map((r, i) => (
                                                <tr key={i}>
                                                    <td>{i + 1}</td>
                                                    <td>{r.category}</td>
                                                    <td>{r.ipd_claim_count}</td>
                                                    <td>{toCr(r.ipd_claim_amount)} Cr</td>
                                                    <td>{r.opd_claim_count}</td>
                                                    <td>{toCr(r.opd_claim_amount)} Cr</td>
                                                    <td>{r.total_claim_count}</td>
                                                    <td>{toCr(r.total_claim_amount)} Cr</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Business Performance Charts */}
            <div className="container-fluid bg-light p-3">
                <div className="row g-2">
                    <div className="col-lg-6">
                        <div className="card shadow-sm mb-3">
                            <div className="card-header fw-semibold">Business Performance Last 3 Months</div>
                            <div className="card-body" style={{ height: 280, position: 'relative' }}>
                                <canvas ref={businessCountRef} />
                            </div>
                        </div>
                        <div className="card shadow-sm">
                            <div className="card-header fw-semibold">Projected Claims</div>
                            <div className="card-body">
                                {projection ? (
                                    <>
                                        <h5 className="text-center mb-3">Projected Claims for Next Month</h5>
                                        <h4 className="text-center">{projection.predictedCount}</h4>
                                        <span className="text-center d-block mt-2">
                                            {projection.cChange >= 0 ? '+' : ''}
                                            <b style={{ color: projection.cChange > 0 ? '#13c53e' : '#ff0000' }}>{projection.cChange}%</b>
                                            {' '}vs Last Month: {projection.lastCount}
                                        </span>
                                    </>
                                ) : <div className="text-muted text-center">Not enough data</div>}
                            </div>
                        </div>
                    </div>
                    <div className="col-lg-6">
                        <div className="card shadow-sm mb-3">
                            <div className="card-header fw-semibold">Business Performance Last 3 Months (in value)</div>
                            <div className="card-body" style={{ height: 280, position: 'relative' }}>
                                <canvas ref={businessAmountRef} />
                            </div>
                        </div>
                        <div className="card shadow-sm">
                            <div className="card-header fw-semibold">Claim Run Rate</div>
                            <div className="card-body">
                                {projection ? (
                                    <>
                                        <h5 className="text-center mb-3">Projected Claim Amount for Next Month</h5>
                                        <h4 className="text-center">? {toCr(projection.predictedAmount).toLocaleString()} Cr</h4>
                                        <span className="text-center d-block mt-2">
                                            {projection.aChange >= 0 ? '+' : ''}
                                            <b style={{ color: projection.aChange > 0 ? '#13c53e' : '#ff0000' }}>{projection.aChange}%</b>
                                            {' '}vs Last Month: {toCr(projection.lastAmount)} Cr
                                        </span>
                                    </>
                                ) : <div className="text-muted text-center">Not enough data</div>}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
