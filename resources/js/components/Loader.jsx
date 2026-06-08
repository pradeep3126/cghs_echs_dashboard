export default function Loader() {
    return (
        <div className="loader-overlay">
            <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Loading…</span>
            </div>
            <div className="fw-bold text-primary ms-2">Loading analytics…</div>
        </div>
    );
}