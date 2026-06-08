import { useState } from 'react';

/**
 * QC Overview — DUMMY DATA page (purane code mein bhi dummy data hardcoded tha)
 */
const CASES = [
    { sno: 1, claim: '41060686', patient: 'Bedhark Singh', type: 'IPD', procedure: 'Appendectomy', hospital: 'Sarvodaya Hospital Sec 8', insurance: 'ECHS', date: '28 Nov 2025', time: '04:04 PM', present: 10, total: 11 },
    { sno: 2, claim: '41060687', patient: 'Ramesh Kumar', type: 'IPD', procedure: 'Knee Replacement', hospital: 'Sarvodaya Hospital Faridabad', insurance: 'CGHS', date: '29 Nov 2025', time: '10:15 AM', present: 11, total: 11 },
    { sno: 3, claim: '41060688', patient: 'Suresh Verma', type: 'IPD', procedure: 'Cataract Surgery', hospital: 'Sarvodaya Hospital Sec 19', insurance: 'Ayushman Bharat', date: '29 Nov 2025', time: '12:30 PM', present: 9, total: 11 },
    { sno: 4, claim: '41060689', patient: 'Anita Sharma', type: 'IPD', procedure: 'Hysterectomy', hospital: 'Sarvodaya Hospital Gurugram', insurance: 'ECHS', date: '30 Nov 2025', time: '09:45 AM', present: 11, total: 11 },
    { sno: 5, claim: '41060690', patient: 'Mohit Jain', type: 'IPD', procedure: 'Angioplasty', hospital: 'Sarvodaya Hospital Sec 8', insurance: 'Star Health', date: '30 Nov 2025', time: '02:10 PM', present: 8, total: 11 },
    { sno: 6, claim: '41060691', patient: 'Pooja Gupta', type: 'IPD', procedure: 'Gall Bladder Surgery', hospital: 'Sarvodaya Hospital Faridabad', insurance: 'ICICI Lombard', date: '01 Dec 2025', time: '11:00 AM', present: 10, total: 11 },
    { sno: 7, claim: '41060692', patient: 'Rajiv Mehta', type: 'IPD', procedure: 'Spine Surgery', hospital: 'Sarvodaya Hospital Sec 19', insurance: 'HDFC ERGO', date: '01 Dec 2025', time: '03:40 PM', present: 11, total: 11 },
    { sno: 8, claim: '41060693', patient: 'Sunita Devi', type: 'IPD', procedure: 'C-Section', hospital: 'Sarvodaya Hospital Gurugram', insurance: 'Ayushman Bharat', date: '02 Dec 2025', time: '08:20 AM', present: 9, total: 11 },
    { sno: 9, claim: '41060694', patient: 'Arjun Singh', type: 'IPD', procedure: 'Fracture Fixation', hospital: 'Sarvodaya Hospital Sec 8', insurance: 'ECHS', date: '02 Dec 2025', time: '01:55 PM', present: 11, total: 11 },
    { sno: 10, claim: '41060695', patient: 'Neha Kapoor', type: 'IPD', procedure: 'Thyroid Surgery', hospital: 'Sarvodaya Hospital Faridabad', insurance: 'Max Bupa', date: '03 Dec 2025', time: '10:35 AM', present: 10, total: 11 },
    { sno: 11, claim: '41060696', patient: 'Vikram Malhotra', type: 'IPD', procedure: 'Hernia Repair', hospital: 'Sarvodaya Hospital Sec 19', insurance: 'CGHS', date: '03 Dec 2025', time: '04:05 PM', present: 11, total: 11 },
    { sno: 12, claim: '41060697', patient: 'Rekha Yadav', type: 'IPD', procedure: 'Mastectomy', hospital: 'Sarvodaya Hospital Gurugram', insurance: 'ECHS', date: '04 Dec 2025', time: '09:10 AM', present: 8, total: 11 },
    { sno: 13, claim: '41060698', patient: 'Amit Chauhan', type: 'IPD', procedure: 'Bypass Surgery', hospital: 'Sarvodaya Hospital Sec 8', insurance: 'Religare Health', date: '04 Dec 2025', time: '01:30 PM', present: 11, total: 11 },
    { sno: 14, claim: '41060699', patient: 'Kavita Singh', type: 'IPD', procedure: 'Ovarian Cyst Removal', hospital: 'Sarvodaya Hospital Faridabad', insurance: 'Ayushman Bharat', date: '05 Dec 2025', time: '11:50 AM', present: 9, total: 11 },
];

const MISSING_DOCS = [
    { name: 'Films', desc: 'An implant (mesh) was billed, which makes pre-operative and post-operative films mandatory. However, no medical imaging films (like X-rays) are present in the document.' },
    { name: 'Implant Invoice', desc: 'Implant invoice is mandatory but missing from the submitted documents.' },
    { name: 'Implant Sticker', desc: 'Implant sticker not found. Please upload manufacturer sticker.' },
];

export default function QC() {
    const [selectedCase, setSelectedCase] = useState(null);

    const stats = {
        all: 143,
        inProgress: 0,
        complete: CASES.filter(c => c.present === c.total).length,
        incomplete: CASES.filter(c => c.present < c.total).length,
        dispatched: 1,
    };

    const openModal = (c) => setSelectedCase(c);
    const closeModal = () => setSelectedCase(null);

    return (
        <div className="container-fluid mt-4">
            <div className="mb-4">
                <h3>Dispatch Document Check (Dummy Data)</h3>
            </div>

            {/* Summary cards */}
            <div className="row g-3 mb-4">
                <SummaryCard col={2} bg="#0990BF" value={stats.all} label="All" />
                <SummaryCard col={2} bg="#FF9008" value={stats.inProgress} label="In Progress" />
                <SummaryCard col={3} bg="#6FA341" value={stats.complete} label="Document Complete" />
                <SummaryCard col={3} bg="#E81C25" value={stats.incomplete} label="Document Incomplete" />
                <SummaryCard col={2} bg="#A65852" value={stats.dispatched} label="Dispatched" />
            </div>

            {/* Cases Table */}
            <div className="card shadow-sm mb-4">
                <div className="table-responsive">
                    <table className="table table-striped table-hover mb-0">
                        <thead className="table-light">
                            <tr>
                                <th>S.No</th>
                                <th>Claim</th>
                                <th>Patient Name</th>
                                <th>Procedure</th>
                                <th>Hospital</th>
                                <th>Insurance</th>
                                <th>Date-Time</th>
                                <th>Files Pending</th>
                            </tr>
                        </thead>
                        <tbody>
                            {CASES.map(c => {
                                const pct = Math.round((c.present / c.total) * 100);
                                const complete = c.present === c.total;
                                return (
                                    <tr key={c.sno}>
                                        <td>{c.sno}</td>
                                        <td>{c.claim}</td>
                                        <td>{c.patient} <span className="patient-type"><br />({c.type})</span></td>
                                        <td>{c.procedure}</td>
                                        <td>{c.hospital}</td>
                                        <td>{c.insurance}</td>
                                        <td>{c.date} | <br />{c.time}</td>
                                        <td className="files-pending" style={{ cursor: complete ? 'default' : 'pointer' }} onClick={() => !complete && openModal(c)}>
                                            <div className="progress mb-1">
                                                <div className={'progress-bar ' + (complete ? 'bg-success' : 'bg-info')} style={{ width: pct + '%' }} />
                                            </div>
                                            <small>{c.present} of {c.total} documents</small><br />
                                            {complete
                                                ? <span className="status-complete">Complete</span>
                                                : <span className="status-incomplete">Incomplete ?</span>}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal */}
            {selectedCase && (
                <>
                    <div className="modal-backdrop fade show" onClick={closeModal} />
                    <div className="modal fade show d-block" tabIndex="-1" style={{ zIndex: 1055 }}>
                        <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
                            <div className="modal-content">
                                <div className="modal-header">
                                    <h5 className="modal-title">QC Check – Claim Details</h5>
                                    <button type="button" className="btn-close" onClick={closeModal} />
                                </div>
                                <div className="modal-body">
                                    {/* Claim Summary */}
                                    <div className="row mb-3 align-items-center">
                                        <div className="col-md-2">
                                            <strong>Claim ID</strong>
                                            <div>{selectedCase.claim}</div>
                                        </div>
                                        <div className="col-md-2">
                                            <strong>Procedure</strong>
                                            <div>{selectedCase.procedure}</div>
                                        </div>
                                        <div className="col-md-2">
                                            <strong>Hospital</strong>
                                            <div>{selectedCase.hospital}</div>
                                        </div>
                                        <div className="col-md-2">
                                            <strong>Insurance</strong>
                                            <div>{selectedCase.insurance}</div>
                                        </div>
                                        <div className="col-md-4">
                                            <div className="progress mb-1">
                                                <div className="progress-bar bg-info" style={{ width: Math.round((selectedCase.present / selectedCase.total) * 100) + '%' }} />
                                            </div>
                                            <small>{selectedCase.present} of {selectedCase.total} documents</small><br />
                                            <span className="status-incomplete">Incomplete ?</span>
                                        </div>
                                    </div>

                                    {/* Body */}
                                    <div className="row">
                                        <div className="col-md-7 border-end">
                                            <div className="d-flex justify-content-between align-items-center mb-2">
                                                <strong>Document Preview</strong>
                                                <button className="btn btn-sm btn-outline-secondary">Download</button>
                                            </div>
                                            <div className="border rounded p-2" style={{ height: 400, overflow: 'auto' }}>
                                                <iframe
                                                    src="https://www.antennahouse.com/hubfs/xsl-fo-sample/pdf/basic-link-1.pdf"
                                                    style={{ width: '100%', height: '100%', border: 'none' }}
                                                    title="Document Preview"
                                                />
                                            </div>
                                        </div>

                                        <div className="col-md-5">
                                            <div className="row text-center">
                                                <div className="col-4">
                                                    <div className="card">
                                                        <div className="card-body bg-danger-subtle">
                                                            <h4 className="mb-0">{selectedCase.total - selectedCase.present}</h4>
                                                            <small className="text-muted">Not Present</small>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="col-4">
                                                    <div className="card">
                                                        <div className="card-body bg-success-subtle">
                                                            <h4 className="mb-0">{selectedCase.present}</h4>
                                                            <small className="text-muted">Present</small>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="col-4">
                                                    <div className="card">
                                                        <div className="card-body bg-info-subtle">
                                                            <h4 className="mb-0">{selectedCase.total}</h4>
                                                            <small className="text-muted">Total Docs</small>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="mt-3">
                                                <div className="d-flex justify-content-between align-items-center border rounded px-3 py-2">
                                                    <strong className="text-muted">Download Docket</strong>
                                                    <button className="btn btn-sm btn-warning"><i className="bi bi-download" /></button>
                                                </div>
                                            </div>

                                            <div className="mt-3" style={{ maxHeight: 300, overflowY: 'auto' }}>
                                                {MISSING_DOCS.map((doc, i) => (
                                                    <div key={i} className="alert alert-danger d-flex justify-content-between align-items-start mb-2" style={{ borderLeft: '4px solid #dc3545' }}>
                                                        <div>
                                                            <strong><i className="bi bi-info-circle me-1" /> {doc.name}</strong>
                                                            <p className="mb-0 small">{doc.desc}</p>
                                                        </div>
                                                        <button className="btn btn-sm btn-danger">Upload</button>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button className="btn btn-secondary" onClick={closeModal}>Close</button>
                                    <button className="btn btn-primary">Mark as Dispatched</button>
                                </div>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}

function SummaryCard({ col, bg, value, label }) {
    return (
        <div className={'col-md-' + col}>
            <div className="card shadow-sm border-0">
                <div className="card-body" style={{ borderRadius: 15, background: bg, boxShadow: '2px 2px 4px 0 rgba(0,0,0,0.25), 2px 2px 4px 0 rgba(0,0,0,0.25)' }}>
                    <div style={{ color: '#fff', fontSize: 40, fontWeight: 700, lineHeight: 'normal' }}>{value}</div>
                    <div style={{ color: '#fff', fontSize: 17, fontWeight: 700 }}>{label}</div>
                </div>
            </div>
        </div>
    );
}
