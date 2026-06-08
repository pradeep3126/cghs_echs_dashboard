// ════════════════════════════════════════════
//  ECHS DATA LAYER — fetches /api/echs-data only
// ════════════════════════════════════════════
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import api from '../services/api.js';
import { useScheme } from './SchemeContext.jsx';

const CACHE_VERSION = 'v1';  // change after any change to the caching like v1,v2 etc
const CACHE = { DATA: `echs_data_cache_${CACHE_VERSION}`, TS: `echs_data_ts_${CACHE_VERSION}` };
const CACHE_DURATION = 320 * 60 * 1000;

const EchsContext = createContext(null);

export function EchsProvider({ children }) {
    const { scheme, year, from, to, place } = useScheme();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const inFlight = useRef(false);

    const fetchData = useCallback(async (force = false) => {
        if (scheme !== 'echs') return;       // only fetch when ECHS active
        if (!year && !from) return;

        if (!force) {
            try {
                const cached = localStorage.getItem(CACHE.DATA);
                const ts = localStorage.getItem(CACHE.TS);
                if (cached && ts) {
                    const p = JSON.parse(cached);
                    if (p._year === year && p._from === from && p._to === to && p._place === place
                        && (Date.now() - parseInt(ts)) < CACHE_DURATION) {
                        setData(p); return;
                    }
                }
            } catch (_) { }
        }
        if (inFlight.current) return;
        inFlight.current = true;
        setLoading(true); setError(null);
        try {
            const form = new URLSearchParams();
            form.append('year', year);
            form.append('from_date', from);
            form.append('to_date', to);
            form.append('place', place);
            const { data: json } = await api.post('/echs-data', form, {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            });
            json._year = year; json._from = from; json._to = to; json._place = place;
            setData(json);
            try {
                localStorage.setItem(CACHE.DATA, JSON.stringify(json));
                localStorage.setItem(CACHE.TS, String(Date.now()));
            } catch (_) { }
        } catch (e) {
            setError(e?.response?.data?.message || e.message);
        } finally {
            setLoading(false);
            inFlight.current = false;
        }
    }, [scheme, year, from, to, place]);

    useEffect(() => { fetchData(false); }, [fetchData]);

    return (
        <EchsContext.Provider value={{ data, loading, error, refresh: () => fetchData(true) }}>
            {children}
        </EchsContext.Provider>
    );
}

export function useEchs() {
    const ctx = useContext(EchsContext);
    if (!ctx) throw new Error('useEchs must be used inside <EchsProvider>');
    return ctx;
}