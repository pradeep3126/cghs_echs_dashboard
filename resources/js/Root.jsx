import { Routes, Route, Navigate } from "react-router-dom";
import { SchemeProvider } from './context/SchemeContext.jsx';
import { EchsProvider } from './context/DashboardContext.jsx';
import { CghsProvider } from './context/CghsContext.jsx';
import Layout from "./components/Layout.jsx";
import RequireAuth from "./components/RequireAuth.jsx";

import Login from "./pages/Login.jsx";
import BusinessOverview from "./pages/BusinessOverview.jsx";
import Settlement from "./pages/Settlement.jsx";
import DeptOverview from "./pages/DeptOverview.jsx";
import CurrentMonth from "./pages/CurrentMonth.jsx";
import Query from "./pages/Query.jsx";
import Reports from "./pages/Reports.jsx";
import QC from "./pages/QC.jsx";
import Custom from "./pages/Custom.jsx";
import Deduction from "./pages/Deduction.jsx";

export default function Root() {
    return (
        <SchemeProvider>
            <EchsProvider>
                <CghsProvider>
                    <Routes>
                        <Route path="/login" element={<Login />} />

                        <Route
                            element={
                                <RequireAuth>
                                    <Layout />
                                </RequireAuth>
                            }
                        >
                            <Route path="/" element={<BusinessOverview />} />
                            <Route path="/settlement" element={<Settlement />} />
                            <Route path="/dept-overview" element={<DeptOverview />} />
                            <Route path="/month" element={<CurrentMonth />} />
                            <Route path="/query" element={<Query />} />
                            <Route path="/reports" element={<Reports />} />
                            <Route path="/qc" element={<QC />} />
                            <Route path="/custom" element={<Custom />} />
                            <Route path="/deduction" element={<Deduction />} />
                        </Route>

                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                </CghsProvider>
            </EchsProvider>
        </SchemeProvider>
    );
}