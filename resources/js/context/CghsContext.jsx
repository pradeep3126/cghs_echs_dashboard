// ════════════════════════════════════════════
//  CGHS DATA LAYER — fetches /api/cghs-data only
// ════════════════════════════════════════════
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import api from '../services/api.js';
import { useScheme } from './SchemeContext.jsx';

const CACHE_VERSION = 'v1';  // change after any change to the caching like v1,v2 etc 
const CACHE = { DATA: `cghs_data_cache_${CACHE_VERSION}`, TS: `cghs_data_ts_${CACHE_VERSION}` };
const CACHE_DURATION = 320 * 60 * 1000;

const CghsContext = createContext(null);

export function CghsProvider({ children }) {
    const { scheme, year, from, to, place } = useScheme();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const inFlight = useRef(false);

    const fetchData = useCallback(async (force = false) => {
        if (scheme !== 'cghs') return;       // only fetch when CGHS active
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
            const { data: json } = await api.post('/cghs-data', form, {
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
        <CghsContext.Provider value={{ data, loading, error, refresh: () => fetchData(true) }}>
            {children}
        </CghsContext.Provider>
    );
}

export function useCghs() {
    const ctx = useContext(CghsContext);
    if (!ctx) throw new Error('useCghs must be used inside <CghsProvider>');
    return ctx;
}