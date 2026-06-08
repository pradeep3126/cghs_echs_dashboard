/**
 * Helpers from old carefi.php — gauge needle plugin + calc functions
 */

/** Custom Chart.js plugin for gauge needle */
export const gaugeNeedle = {
    id: 'gaugeNeedle',
    afterDatasetDraw(chart, args, options) {
        const { ctx } = chart;
        const meta = chart.getDatasetMeta(0);
        if (!meta || !meta.data[0]) return;

        const arc = meta.data[0];
        const cx = arc.x;
        const cy = arc.y;
        const radius = arc.outerRadius;

        const value = options?.value ?? 0;

        // 0–100 scale mapping (180° arc)
        const angle = Math.PI + (value / 100) * Math.PI;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);

        ctx.beginPath();
        ctx.moveTo(0, -3);
        ctx.lineTo(radius - 10, 0);
        ctx.lineTo(0, 3);
        ctx.fillStyle = '#333';
        ctx.fill();

        ctx.restore();

        // Hub circle (center par)
        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#333';
        ctx.fill();

        // Percentage text (gauge ke neeche)
        ctx.font = '700 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#111';
        ctx.fillText(value.toFixed(2) + '%', cx, cy + 25);
    },
};

/** Rejection % over total claims */
export function calculateRejectionPercentage(data) {
    const cats = data?.category_stats || [];
    if (!cats.length) return 0;
    let rejected = 0,
        total = 0;
    cats.forEach((row) => {
        const c = parseInt(row.claim_count) || 0;
        total += c;
        if (row.category === "Rejected Claims Processed") rejected += c;
    });
    return total === 0 ? 0 : (rejected / total) * 100;
}

/** Settlement loss % */
export function calculateSettlementLossPercentage(data) {
    const cats = data?.category_stats || [];
    if (!cats.length) return { pct: 0, shortfall: 0 };
    let claimAmt = 0,
        under = 0;
    cats.forEach((row) => {
        if (row.category === "Claim Settled") {
            claimAmt = parseFloat(row.claim_amount) || 0;
            under = parseFloat(row.under_process_amount) || 0;
        }
    });
    if (claimAmt === 0) return { pct: 0, shortfall: under };
    return { pct: (under / claimAmt) * 100, shortfall: under };
}

/** ₹ formatters */
export const formatCr = (n) => "₹" + (Number(n) / 1e7).toFixed(2) + " Cr";
export const formatLak = (n) => "₹" + (Number(n) / 1e5).toFixed(2) + " L";
