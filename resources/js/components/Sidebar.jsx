import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

/**
 * Carefi_sidebar.php ka React conversion.
 * - Fixed left icon rail
 * - Grid icon → expanded sub-sidebar panel
 * - Click-outside closes panel
 */
export default function Sidebar() {
    const [open, setOpen] = useState(false);
    const panelRef = useRef(null);
    const toggleRef = useRef(null);

    useEffect(() => {
        const onClick = (e) => {
            if (!open) return;
            if (panelRef.current?.contains(e.target)) return;
            if (toggleRef.current?.contains(e.target)) return;
            setOpen(false);
        };
        document.addEventListener('click', onClick);
        return () => document.removeEventListener('click', onClick);
    }, [open]);

    return (
        <>
            {/* MAIN ICON RAIL */}
            <div className="sidebar d-flex flex-column align-items-center py-3" style={{ width: 50 }}>
                <div className="mt-3" />

                <button
                    ref={toggleRef}
                    onClick={(e) => { e.stopPropagation(); setOpen(o => !o); }}
                    className="sidebar-icon text-white text-decoration-none w-100 py-2 my-1 text-center btn p-0 border-0"
                    style={{ background: 'transparent' }}
                >
                    <i className="bi bi-grid fs-4" />
                </button>

                <Link to="/query" className="sidebar-icon text-white text-decoration-none w-100 py-2 my-1 text-center has-hover" data-label="Task / Query">
                    <i className="bi bi-folder fs-4" />
                </Link>
                <Link to="/reports" className="sidebar-icon text-white text-decoration-none w-100 py-2 my-1 text-center has-hover" data-label="Reports">
                    <i className="bi bi-graph-up fs-4" />
                </Link>
                <Link to="/qc" className="sidebar-icon text-white text-decoration-none w-100 py-2 my-1 text-center has-hover" data-label="QC">
                    <i className="bi bi-calendar-check fs-4" />
                </Link>

                <div className="mt-auto position-relative">
                    <Link to="/custom" className="sidebar-icon text-white text-decoration-none w-100 py-2 my-1 text-center has-hover" data-label="Custom">
                        <i className="bi bi-chat-dots fs-4" />
                        <span className="notification-dot position-absolute top-0 end-0 me-3" />
                    </Link>
                </div>
            </div>

            {/* EXPANDED PANEL */}
            <div
                ref={panelRef}
                className="bg-white border-end shadow position-fixed top-0"
                style={{
                    width: 260,
                    height: '100vh',
                    left: 70,
                    transform: open ? 'translateX(0)' : 'translateX(-380px)',
                    transition: '.3s',
                    zIndex: 1050,
                }}
            >
                <div className="px-3 py-3 border-bottom">
                    <h6 className="fw-bold mb-0">ADMIN</h6>
                    <small className="text-muted">DASHBOARD</small>
                </div>
                <ul className="nav flex-column px-2 py-2 gap-1">
                    <li className="nav-item">
                        <Link className="nav-link text-dark rounded px-3 py-2" to="/" onClick={() => setOpen(false)}>Business Overview</Link>
                    </li>
                    <li className="nav-item">
                        <Link className="nav-link text-dark rounded px-3 py-2" to="/settlement" onClick={() => setOpen(false)}>Settlement &amp; Collection</Link>
                    </li>
                    <li className="nav-item">
                        <Link className="nav-link text-dark rounded px-3 py-2" to="/dept-overview" onClick={() => setOpen(false)}>Department Overview</Link>
                    </li>
                    <li className="nav-item">
                        <Link className="nav-link text-dark rounded px-3 py-2" to="/month" onClick={() => setOpen(false)}>Month Overview</Link>
                    </li>
                </ul>
            </div>
        </>
    );
}