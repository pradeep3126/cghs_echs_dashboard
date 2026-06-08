import { useEffect, useMemo, useRef, useState } from 'react';
import api from '../services/api.js';

const toCr = (v) => Number((v / 1e7).toFixed(2));

export default function Custom() {
    const [fromDate, setFromDate] = useState('');
    const [toDate, setToDate] = useState('');
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(false);

    // -- Fetch on mount with default last year --
    useEffect(() => {
        const lastYear = new Date().getFullYear() - 1;
        fetchData({ year: lastYear });
    }, []);

    const fetchData = async ({ year = '', from_date = '', to_date = '' } = {}) => {
        setLoading(true);
        try {
            const form = new URLSearchParams();
            form.append('year', year);
            form.append('from_date', from_date);
            form.append('to_date', to_date);
            form.append('place', '');

            const { data: json } = await api.post('/echs-data', form, {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            });
            setData(json);
        } catch (err) {
            console.error('Fetch failed', err);
            alert('Failed to load data');
        } finally {
            setLoading(false);
        }
    };

    const handleApply = () => {
        if (!fromDate || !toDate) return alert('Please select both dates');
        if (fromDate > toDate) return alert('From date must be before To date');
        fetchData({ year: '', from_date: fromDate, to_date: toDate });
    };

    // Quick range presets
    const applyPreset = (months) => {
        const to = new Date();
        const from = new Date();
        from.setMonth(from.getMonth() - months);
        const f = from.toISOString().slice(0, 10);
        const t = to.toISOString().slice(0, 10);
        setFromDate(f); setToDate(t);
        fetchData({ year: '', from_date: f, to_date: t });
    };

    // Group category_stats by month
    const monthMap = useMemo(() => {
        const map = {};
        (data?.month_category_ipd_opd || []).forEach(row => {
            if (!map[row.month_sort]) map[row.month_sort] = { month_name: row.month_name, rows: [] };
            map[row.month_sort].rows.push(row);
        });
        return map;
    }, [data]);

    const months = useMemo(() => Object.keys(monthMap).sort().reverse(), [monthMap]);
    const [activeMonth, setActiveMonth] = useState(null);

    useEffect(() => {
        if (months.length) setActiveMonth(months[0]);
        else setActiveMonth(null);
    }, [months.join(',')]);

    // Tab scroll
    const wrapperRef = useRef(null);
    const tabRowRef = useRef(null);
    const [tabOffset, setTabOffset] = useState(0);

    const scrollTabs = (dir) => {
        if (!wrapperRef.current || !tabRowRef.current) return;
        const scrollAmount = 80;
        const maxScroll = Math.max(0, tabRowRef.current.scrollWidth - wrapperRef.current.clientWidth);
        setTabOffset(prev => dir === 'next' ? Math.min(prev + scrollAmount, maxScroll) : Math.max(prev - scrollAmount, 0));
    };

    const categories = data?.category_stats || [];
    let totalCount = 0, totalAmount = 0;
    categories.forEach(c => {
        totalCount += parseInt(c.claim_count) || 0;
        totalAmount += parseFloat(c.claim_amount) || 0;
    });

    return (
        <div className="container-fluid mt-4">
            {loading && (
                <div className="loader-overlay">
                    <div className="spinner-border text-primary" role="status" />
                    <div className="fw-bold text-primary ms-2">Loading analytics…</div>
                </div>
            )}

            <div className="container-fluid bg-light p-3">

                {/* Custom date range picker */}
                <div className="bg-white rounded-4 p-3 shadow-sm mb-3">
                    <h5 className="mb-3 fw-bold">Custom Date Range</h5>
                    <div className="d-flex gap-2 align-items-center flex-wrap">
                        <div>
                            <label className="form-label small fw-semibold">From</label>
                            <input type="date" className="form-control" value={fromDate} onChange={e => setFromDate(e.target.value)} />
                        </div>
                        <div>
                            <label className="form-label small fw-semibold">To</label>
                            <input type="date" className="form-control" value={toDate} onChange={e => setToDate(e.target.value)} />
                        </div>
                        <div className="d-flex align-items-end">
                            <button className="btn btn-primary" onClick={handleApply}>Apply</button>
                        </div>
                        <div className="ms-auto d-flex gap-2 align-items-end">
                            <button className="btn btn-outline-secondary btn-sm" onClick={() => applyPreset(3)}>Last 3 Months</button>
                            <button className="btn btn-outline-secondary btn-sm" onClick={() => applyPreset(6)}>Last 6 Months</button>
                            <button className="btn btn-outline-secondary btn-sm" onClick={() => applyPreset(12)}>Last Year</button>
                        </div>
                    </div>
                </div>

                {/* ECHS Overall Specialty Split */}
                <div className="row g-3">
                    <div className="col-lg-12">
                        <div className="card mb-3 shadow-sm">
                            <div className="card-header fw-semibold" style={{ background: '#2F8293', color: '#fff' }}>
                                ECHS Overall Specialty Split
                            </div>
                            <div className="card-body">

                                <div className="month-carousel mb-2">
                                    <button className="month-nav prev" type="button" onClick={() => scrollTabs('prev')}>‹</button>
                                    <div className="month-tabs-wrapper" ref={wrapperRef}>
                                        <ul className="nav nav-pills month-tabs" id="monthTabs" ref={tabRowRef} style={{ transform: `translateX(-${tabOffset}px)` }}>
                                            {months.map(m => (
                                                <li className="nav-item" key={m}>
                                                    <button
                                                        className={'nav-link' + (m === activeMonth ? ' active' : '')}
                                                        type="button"
                                                        onClick={() => setActiveMonth(m)}
                                                    >{monthMap[m].month_name}</button>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                    <button className="month-nav next" type="button" onClick={() => scrollTabs('next')}>›</button>
                                </div>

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

                {/* MOM Collection Efficiency */}
                <div className="row mb-3">
                    <div className="col-md-12">
                        <div className="bg-white rounded-4 p-4 shadow-sm d-flex flex-column" style={{ height: 420 }}>
                            <h3 className="mb-3">MOM Collection Efficiency</h3>
                            <div className="table-responsive flex-grow-1 overflow-auto" style={{ minHeight: 0 }}>
                                <table className="table table-hover mb-0">
                                    <thead className="table-light">
                                        <tr>
                                            <th style={{ position: 'sticky', top: 0, background: '#fff', border: '1px solid', zIndex: 2 }}>Discharge Month</th>
                                            <th className="text-center" style={{ position: 'sticky', top: 0, background: '#fff', border: '1px solid', zIndex: 2 }}>Claims*</th>
                                            <th style={{ position: 'sticky', top: 0, background: '#fff', border: '1px solid', zIndex: 2 }}>Claim Amount</th>
                                            <th style={{ position: 'sticky', top: 0, background: '#fff', border: '1px solid', zIndex: 2 }}>Settled Amount</th>
                                            <th style={{ position: 'sticky', top: 0, background: '#fff', border: '1px solid', zIndex: 2 }}>Under Process Amount</th>
                                            <th style={{ position: 'sticky', top: 0, background: '#fff', border: '1px solid', zIndex: 2 }}>Rejected Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {(data?.month_wise_amount || []).map((row, i) => (
                                            <tr key={i}>
                                                <td>{row.month_name || 'N/A'}</td>
                                                <td className="text-center">{row.total || 0}</td>
                                                <td>{toCr(row.total_amount_claimed || 0)} Cr</td>
                                                <td>{toCr(row.total_amount_approved || 0)} Cr</td>
                                                <td>{toCr(row.under_process || 0)} Cr</td>
                                                <td>{toCr(row.rejected_amount || 0)} Cr</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Claims Processing Stages */}
                <div className="row mb-4 p-4" style={{ minHeight: '60vh' }}>
                    <div className="col-lg-12 mb-3">
                        <div className="bg-white rounded-4 p-3 h-100 d-flex flex-column shadow-sm">
                            <div className="d-flex justify-content-between align-items-center mb-2">
                                <h4 className="mb-0">Claims Processing Stages</h4>
                            </div>
                            <div className="table-responsive flex-grow-1 overflow-auto" style={{ minHeight: 0 }}>
                                <table className="table table-hover mb-0">
                                    <thead className="table-light">
                                        <tr>
                                            <th className="py-3" style={{ position: 'sticky', top: 0, background: '#fff', zIndex: 2 }}>Stage</th>
                                            <th className="py-3 text-end" style={{ position: 'sticky', top: 0, background: '#fff', zIndex: 2 }}>Number of Claims</th>
                                            <th className="py-3 text-end" style={{ position: 'sticky', top: 0, background: '#fff', zIndex: 2 }}>Total Claim Amount (Cr)</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {categories.map((c, i) => {
                                            const cnt = parseInt(c.claim_count) || 0;
                                            const amt = (parseFloat(c.claim_amount) || 0) / 1e7;
                                            return (
                                                <tr key={i}>
                                                    <td className="py-2">{c.category}</td>
                                                    <td className="py-2 text-end">{cnt.toLocaleString()}</td>
                                                    <td className="py-2 text-end">{amt.toFixed(2)}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                    <tfoot className="table-light">
                                        <tr>
                                            <td className="py-3 fw-semibold" style={{ position: 'sticky', bottom: 0, background: '#fff' }}>Total</td>
                                            <td className="py-3 text-end fw-semibold" style={{ position: 'sticky', bottom: 0, background: '#fff' }}>{totalCount.toLocaleString()}</td>
                                            <td className="py-3 text-end fw-semibold" style={{ position: 'sticky', bottom: 0, background: '#fff' }}>?{(totalAmount / 1e7).toFixed(2)} Cr</td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
