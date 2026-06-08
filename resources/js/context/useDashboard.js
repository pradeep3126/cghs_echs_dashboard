// ════════════════════════════════════════════
//  BRIDGE — pages call useDashboard(); it returns
//  the ACTIVE scheme's data (ECHS or CGHS).
//  Pages never need to know which scheme is live.
// ════════════════════════════════════════════
import { useScheme } from './SchemeContext.jsx';
import { useEchs } from './DashboardContext.jsx';
import { useCghs } from './CghsContext.jsx';

export function useDashboard() {
    const { scheme } = useScheme();
    const echs = useEchs();
    const cghs = useCghs();
    return scheme === 'cghs' ? cghs : echs;
}