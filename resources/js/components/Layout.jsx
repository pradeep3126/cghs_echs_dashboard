    import { Outlet } from 'react-router-dom';
    import Header from './Header.jsx';
    import Loader from './Loader.jsx';
    import { useDashboard } from '../context/useDashboard.js';

    export default function Layout() {
        const { loading } = useDashboard();

        return (
            <>
                <div className="main-content" style={{ marginLeft: 0 }}>
                    <Header />
                    <Outlet />
                </div>
                {loading && <Loader />}
            </>
        );
    }