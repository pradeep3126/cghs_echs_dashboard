import { useEffect, useRef } from "react";
import { Chart } from "chart.js";
import { useDashboard } from "../context/useDashboard.js";
import {
    gaugeNeedle,
    calculateRejectionPercentage,
    calculateSettlementLossPercentage,
    formatCr,
} from "../utils/charts.js";

/** Doughnut center text plugin */
const doughnutWithCenterText = {
    id: "centerText",
    afterDraw(chart) {
        const meta = chart.getDatasetMeta(0);
        if (!meta || !meta.data[0]) return;
        const { ctx } = chart;
        const { x, y } = meta.data[0];
        const opts = chart.options.centerText || {};
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "700 22px sans-serif";
        ctx.fillText(opts.value || "", x, y - 8);
        ctx.font = "500 14px sans-serif";
        ctx.fillText(opts.label || "", x, y + 14);
        ctx.restore();
    },
};

function calculateClaimsDistribution(data, mode = "amount") {
    const cats = data?.category_stats || [];
    if (!cats.length) return null;

    let moneyInBank = 0,
        underProcess = 0,
        rejected = 0;
    let totalCount = 0,
        totalAmount = 0;

    cats.forEach((row) => {
        const count = +row.claim_count || 0;
        const amount = +row.claim_amount || 0;
        totalCount += count;
        totalAmount += amount;

        if (row.category === "Claim Settled") {
            moneyInBank += mode === "amount" ? amount : count;
        } else if (row.category === "Rejected Claims Processed") {
            rejected += mode === "amount" ? amount : count;
        } else {
            underProcess += mode === "amount" ? amount : count;
        }
    });

    const total = moneyInBank + underProcess + rejected;
    if (total <= 0) return null;

    const values = [moneyInBank, underProcess, rejected];
    return {
        labels: ["Money in the bank", "Under Process", "Rejected Claims"],
        data: values.map((v) => (v / total) * 100),
        totalInCr: (totalAmount / 1e7).toFixed(2),
        totalClaims: totalCount,
        rawValues: { moneyInBank, underProcess, rejected, total },
        valueKeys: ["moneyInBank", "underProcess", "rejected"],
    };
}

export default function BusinessOverview() {
    const { data } = useDashboard();

    const claimRef = useRef(null);
    const pieRef = useRef(null);
    const distRef = useRef(null);
    const rejGaugeRef = useRef(null);
    const setGaugeRef = useRef(null);
    const portfolioRef = useRef(null);
    const avgBillRef = useRef(null);

    const instances = useRef({});

    useEffect(() => {
        if (!data) return;

        Object.values(instances.current).forEach((c) => c?.destroy());
        instances.current = {};

        const monthly = (data.month_wise_amount || [])
            .slice()
            .sort((a, b) => new Date(a.month_name) - new Date(b.month_name));
        const labels = monthly.map((r) => r.month_name);
        const claimAmounts = monthly.map(
            (r) => (parseFloat(r.total_amount_claimed) || 0) / 1e7,
        );
        const claimCounts = monthly.map((r) => parseInt(r.total) || 0);
        const maxAmount = Math.max(0, ...claimAmounts);
        const maxCount = Math.max(0, ...claimCounts);

        // 1) Claim Analysis (bar + line)
        if (claimRef.current) {
            instances.current.claim = new Chart(claimRef.current, {
                type: "bar",
                data: {
                    labels,
                    datasets: [
                        {
                            type: "line",
                            label: "Claim Amount(₹ Cr)",
                            data: claimAmounts,
                            borderColor: "#7450b0",
                            backgroundColor: "#7450b0",
                            borderWidth: 3,
                            tension: 0.4,
                            yAxisID: "y1",
                            pointRadius: 4,
                            pointBackgroundColor: "#fff",
                        },
                        {
                            type: "bar",
                            label: "# Claims",
                            data: claimCounts,
                            backgroundColor: "#97C16C",
                            borderRadius: 5,
                            yAxisID: "y2",
                        },
                    ],
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true,
                    interaction: { mode: "index", intersect: false },
                    plugins: {
                        tooltip: {
                            callbacks: {
                                label: (ctx) => {
                                    const l = ctx.dataset.label || "";
                                    return l.includes("Amount")
                                        ? `${l}: ₹${ctx.parsed.y.toFixed(2)} Cr`
                                        : `${l}: ${ctx.parsed.y.toLocaleString()}`;
                                },
                            },
                        },
                    },
                    scales: {
                        y1: {
                            type: "linear",
                            position: "left",
                            beginAtZero: true,
                            max: Math.ceil(maxAmount / 2) * 2,
                            title: { display: true, text: "Amount (₹ Cr)" },
                            ticks: {
                                callback: (v) => "₹" + v.toFixed(1) + " Cr",
                            },
                        },
                        y2: {
                            type: "linear",
                            position: "right",
                            beginAtZero: true,
                            max: Math.ceil(maxCount / 500) * 500,
                            title: { display: true, text: "Number of Claims" },
                            ticks: { callback: (v) => v.toLocaleString() },
                            grid: { drawOnChartArea: false },
                        },
                        x: {
                            grid: { display: false },
                            ticks: { maxRotation: 45, minRotation: 45 },
                            title: { display: true, text: "Discharge Month" },
                        },
                    },
                },
            });
        }

        // 2) Claims pie (count)
        const piData = calculateClaimsDistribution(data, "count");
        if (piData && piData.rawValues.total > 0 && pieRef.current) {
            instances.current.pie = new Chart(pieRef.current, {
                type: "doughnut",
                data: {
                    labels: piData.labels,
                    datasets: [
                        {
                            data: piData.data,
                            backgroundColor: ["#97C16C", "#7FAAD0", "#facc15"],
                            borderWidth: 0,
                        },
                    ],
                },
                options: {
                    cutout: "70%",
                    plugins: {
                        legend: {
                            position: "bottom",
                            labels: {
                                padding: 20,
                                usePointStyle: true,
                                pointStyle: "circle",
                            },
                        },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => {
                                    const k = piData.valueKeys[ctx.dataIndex];
                                    return `${ctx.label}: ${ctx.raw.toFixed(1)}% (${piData.rawValues[k].toLocaleString("en-IN")} claims)`;
                                },
                            },
                        },
                    },
                    centerText: {
                        value: piData.totalClaims.toLocaleString("en-IN"),
                        label: "Total Claims",
                    },
                },
                plugins: [doughnutWithCenterText],
            });
        }

        // 3) Distribution (amount)
        const amtData = calculateClaimsDistribution(data, "amount");
        if (amtData && distRef.current) {
            instances.current.dist = new Chart(distRef.current, {
                type: "doughnut",
                data: {
                    labels: amtData.labels,
                    datasets: [
                        {
                            data: amtData.data,
                            backgroundColor: ["#97C16C", "#7FAAD0", "#facc15"],
                            borderWidth: 0,
                        },
                    ],
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: "70%",
                    layout: { padding: { bottom: 40, top: 10 } },
                    plugins: {
                        legend: {
                            position: "bottom",
                            labels: {
                                padding: 12,
                                usePointStyle: true,
                                pointStyle: "circle",
                                font: { size: 11 },
                            },
                        },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => {
                                    const k = amtData.valueKeys[ctx.dataIndex];
                                    const cr = (
                                        amtData.rawValues[k] / 1e7
                                    ).toFixed(2);
                                    return `${ctx.label}: ${ctx.raw.toFixed(1)}% (₹${cr} Cr)`;
                                },
                            },
                        },
                    },
                    centerText: {
                        value: `₹${amtData.totalInCr}`,
                        label: "Cr (Total)",
                    },
                },
                plugins: [doughnutWithCenterText],
            });
        }

        // 4) Rejection gauge
        const rejPct = calculateRejectionPercentage(data);
        if (rejGaugeRef.current) {
            instances.current.rej = new Chart(rejGaugeRef.current, {
                type: "doughnut",
                data: {
                    datasets: [
                        {
                            data: [1, 3, 6],
                            backgroundColor: ["#97C16C", "#facc15", "#ef4444"],
                            borderWidth: 0,
                        },
                    ],
                },
                options: {
                    rotation: 270,
                    circumference: 180,
                    cutout: "75%",
                    plugins: {
                        legend: { display: false },
                        gaugeNeedle: { value: rejPct },
                    },
                },
                plugins: [gaugeNeedle],
            });
        }

        // 5) Settlement gauge
        const { pct: setPct, shortfall } =
            calculateSettlementLossPercentage(data);
        const shortEl = document.getElementById("total_short_amount");
        if (shortEl) shortEl.textContent = `Shortfall: ${formatCr(shortfall)}`;
        if (setGaugeRef.current) {
            const greenLimit = 5,
                yellowLimit = 15;
            instances.current.set = new Chart(setGaugeRef.current, {
                type: "doughnut",
                data: {
                    datasets: [
                        {
                            data: [
                                greenLimit,
                                yellowLimit - greenLimit,
                                100 - yellowLimit,
                            ],
                            backgroundColor: ["#97C16C", "#facc15", "#ef4444"],
                            borderWidth: 0,
                        },
                    ],
                },
                options: {
                    rotation: 270,
                    circumference: 180,
                    cutout: "75%",
                    plugins: {
                        legend: { display: false },
                        gaugeNeedle: { value: setPct },
                    },
                },
                plugins: [gaugeNeedle],
            });
        }

        // 6) Portfolio (IPD/OPD stacked)
        const ipd = monthly.map((r) => parseInt(r.ipd_count) || 0);
        const opd = monthly.map((r) => parseInt(r.opd_count) || 0);
        if (portfolioRef.current) {
            instances.current.port = new Chart(portfolioRef.current, {
                type: "bar",
                data: {
                    labels,
                    datasets: [
                        {
                            label: "IPD",
                            data: ipd,
                            backgroundColor: "#97C16C",
                            borderRadius: 4,
                            barPercentage: 0.6,
                        },
                        {
                            label: "OPD",
                            data: opd,
                            backgroundColor: "#B7A6C9",
                            borderRadius: 4,
                            barPercentage: 0.6,
                        },
                    ],
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: true, position: "top" },
                        tooltip: {
                            callbacks: {
                                label: (c) =>
                                    `${c.dataset.label}: ${c.parsed.y.toLocaleString()} claims`,
                            },
                        },
                    },
                    scales: {
                        x: {
                            stacked: true,
                            grid: { display: false },
                            ticks: { maxRotation: 45, minRotation: 45 },
                        },
                        y: {
                            stacked: true,
                            beginAtZero: true,
                            title: { display: true, text: "Number of Claims" },
                            ticks: { callback: (v) => v.toLocaleString() },
                            grid: { color: "#f0f0f0" },
                        },
                    },
                },
            });
        }

        // 7) Average bill chart
        const avgValues = monthly.map((r) => {
            const claimed = parseFloat(r.total_amount_claimed) || 0;
            const total = parseInt(r.total) || 0;
            return total > 0 ? +(claimed / total / 1e5).toFixed(2) : 0;
        });
        if (avgBillRef.current) {
            instances.current.avg = new Chart(avgBillRef.current, {
                type: "line",
                data: {
                    labels,
                    datasets: [
                        {
                            label: "Average Bill Value",
                            data: avgValues,
                            tension: 0.4,
                            borderWidth: 2,
                            pointRadius: 4,
                            fill: false,
                            borderColor: "#0990BF",
                            backgroundColor: "#0990BF",
                        },
                    ],
                },
                options: {
                    responsive: true,
                    plugins: {
                        tooltip: {
                            callbacks: {
                                label: (c) =>
                                    "₹" + Number(c.raw).toFixed(2) + " L",
                            },
                        },
                        legend: { display: false },
                    },
                    scales: {
                        y: {
                            beginAtZero: false,
                            ticks: {
                                callback: (v) =>
                                    "₹" + Number(v).toFixed(2) + " L",
                            },
                            title: { display: true, text: "Amount" },
                        },
                        x: {
                            title: { display: true, text: "Discharge Month" },
                        },
                    },
                },
            });
        }

        return () => {
            Object.values(instances.current).forEach((c) => c?.destroy());
            instances.current = {};
        };
    }, [data]);

    const totalClaims = data?.count?.total ?? 0;
    const totalOpd = data?.opd_count?.total ?? 0;
    const totalIpd = data?.ipd_count?.total ?? 0;
    const categories = data?.category_stats ?? [];

    let totalCount = 0,
        totalAmount = 0;
    categories.forEach((c) => {
        totalCount += parseInt(c.claim_count) || 0;
        totalAmount += parseFloat(c.claim_amount) || 0;
    });

    return (
        <div className="row g-4 p-3">
            <div className="col-12 mt-3">

                {/* Total Claims big card */}
                <div className="text-center rounded-4 p-3 m-2 bg-white shadow-sm">
                    <h3 className="mb-3 text-dark text-start" style={{ fontSize: 'large' }}>Total No of Claims</h3>
                    <div className="stats-number text-dark">{totalClaims.toLocaleString('en-IN')}</div>
                </div>

                {/* OPD / IPD row */}
                <div className="row g-4 p-1">
                    <div className="col-md-6">
                        <div className="bg-white rounded-4 p-3 h-100 text-center shadow-sm d-flex flex-column justify-content-center">
                            <h4 className="mb-3 text-start" style={{ fontSize: 'large' }}>OPD Records</h4>
                            <div className="white-card-number text-dark">{totalOpd.toLocaleString('en-IN')}</div>
                        </div>
                    </div>
                    <div className="col-md-6">
                        <div className="bg-white rounded-4 p-3 h-100 text-center shadow-sm d-flex flex-column justify-content-center">
                            <h4 className="mb-3 text-start" style={{ fontSize: 'large' }}>IPD Records</h4>
                            <div className="white-card-number text-dark">{totalIpd.toLocaleString('en-IN')}</div>
                        </div>
                    </div>
                </div>

                {/* Claim Analysis */}
                <div className="mt-2">
                    <div className="bg-white rounded-4 p-3 shadow-sm">
                        <h4 className="mb-md-0">Claim Analysis</h4>
                        <div style={{ height: 300, position: 'relative' }}>
                            <canvas ref={claimRef} />
                        </div>
                    </div>
                </div>

                {/* 4 gauge row */}
                <div className="row g-4 mt-1">
                    <div className="col-md-6 col-lg-3">
                        <div className="bg-white rounded-4 p-2 text-center h-100 shadow-sm d-flex flex-column">
                            <h5 className="mb-2">#Claims</h5>
                            <div className="flex-grow-1 d-flex align-items-center justify-content-center mb-3">
                                <canvas ref={pieRef} />
                            </div>
                        </div>
                    </div>

                    <div className="col-md-6 col-lg-3">
                        <div className="bg-white rounded-4 p-4 text-center h-100 shadow-sm d-flex flex-column">
                            <h5 className="mb-2">Claims Distribution</h5>
                            <div className="flex-grow-1 d-flex align-items-center justify-content-center mb-3">
                                <canvas ref={distRef} />
                            </div>
                        </div>
                    </div>

                    <div className="col-md-6 col-lg-3">
                        <div className="bg-white rounded-4 p-4 text-center h-100 shadow-sm d-flex flex-column">
                            <h5 className="mb-2">Rejection Loss(%) for Termination Cases</h5>
                            <div className="flex-grow-1 d-flex align-items-center justify-content-center mb-3">
                                <canvas ref={rejGaugeRef} />
                            </div>
                            <div className="fw-bold">*The above needles represent rejection</div>
                        </div>
                    </div>

                    <div className="col-md-6 col-lg-3">
                        <div className="bg-white rounded-4 p-4 text-center h-100 shadow-sm d-flex flex-column">
                            <h5>Short Settlement Loss(%)</h5>
                            <b id="total_short_amount" />
                            <div className="flex-grow-1 d-flex align-items-center justify-content-center mb-3">
                                <canvas ref={setGaugeRef} />
                            </div>
                            <div className="fw-bold">Short Settlement Loss(%) for Termination Cases *The above needles represent rejection and shortfall</div>
                        </div>
                    </div>
                </div>

                {/* Claims processing table */}
                <div className="mt-3">
                    <div className="bg-white rounded-4 p-3 shadow-sm d-flex flex-column">
                        <div className="d-flex justify-content-between align-items-center mb-1">
                            <h4 className="mb-0">Claims Processing Stages</h4>
                        </div>
                        <div className="table-responsive flex-grow-1 overflow-auto" style={{ maxHeight: 320 }}>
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
                                        <td className="py-3 text-end fw-semibold" style={{ position: 'sticky', bottom: 0, background: '#fff' }}>₹{(totalAmount / 1e7).toFixed(2)} Cr</td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </div>
                </div>

                {/* Portfolio chart */}
                <div className="mt-2">
                    <div className="bg-white rounded-4 p-2 shadow-sm h-100 d-flex flex-column">
                        <div className="d-flex justify-content-between align-items-center">
                            <h4 className="mb-0">Portfolio Assessment</h4>
                        </div>
                        <div className="position-relative flex-grow-1" style={{ minHeight: 320 }}>
                            <canvas ref={portfolioRef} className="w-100 h-100" />
                        </div>
                    </div>
                </div>

                {/* Avg Bill chart */}
                <div className="mt-2">
                    <div className="bg-white rounded-4 p-4 shadow-sm h-100">
                        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center">
                            <h4 className="mb-md-0">MOM Average Bill Value</h4>
                        </div>
                        <div style={{ height: 300, position: 'relative' }}>
                            <canvas ref={avgBillRef} />
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
}
