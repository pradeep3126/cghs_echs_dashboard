import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api.js';

export default function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const submit = async (e) => {
        e.preventDefault();
        setError(''); setLoading(true);
        try {
            const { data } = await api.post('/login', { email, password });
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            navigate('/');
        } catch (err) {
            setError(err?.response?.data?.message || 'Login failed');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="d-flex align-items-center justify-content-center" style={{ minHeight: '100vh', background: '#f4f7fb' }}>
            <div className="bg-white rounded-4 shadow p-4" style={{ width: 380 }}>
                <h4 className="mb-3 fw-bold text-center">
                    <i className="bi bi-heart-pulse text-danger me-1" /> ECHS Dashboard
                </h4>
                <p className="text-muted text-center small">Sign in to continue</p>
                <form onSubmit={submit}>
                    <div className="mb-3">
                        <label className="form-label small fw-semibold">Email</label>
                        <input type="email" className="form-control" value={email} onChange={e => setEmail(e.target.value)} required />
                    </div>
                    <div className="mb-3">
                        <label className="form-label small fw-semibold">Password</label>
                        <input type="password" className="form-control" value={password} onChange={e => setPassword(e.target.value)} required />
                    </div>
                    {error && <div className="alert alert-danger py-2 small">{error}</div>}
                    <button className="btn btn-primary w-100" disabled={loading}>
                        {loading ? 'Signing in…' : 'Sign in'}
                    </button>
                </form>
            </div>
        </div>
    );
}
