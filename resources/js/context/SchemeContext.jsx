import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react";

const STORAGE = {
    SCHEME: "dashboard_scheme",
    MODE: "dash_filter_mode",
    YEAR: "dash_year",
    FROM: "dash_from",
    TO: "dash_to",
    PLACE: "dash_place",
};

function currentFY() {
    const now = new Date();
    return now.getMonth() >= 3 ? now.getFullYear() + 1 : now.getFullYear();
}
function todayStr() {
    return new Date().toISOString().slice(0, 10);
}

const SchemeContext = createContext(null);

export function SchemeProvider({ children }) {
    const [scheme, setSchemeState] = useState(
        () => localStorage.getItem(STORAGE.SCHEME) || "echs",
    );
    const [mode, setMode] = useState(
        () => localStorage.getItem(STORAGE.MODE) || "this_year",
    );
    const [year, setYear] = useState(
        () => localStorage.getItem(STORAGE.YEAR) || String(currentFY()),
    );
    const [from, setFrom] = useState(
        () => localStorage.getItem(STORAGE.FROM) || `${currentFY() - 1}-04-01`,
    );
    const [to, setTo] = useState(
        () => localStorage.getItem(STORAGE.TO) || `${currentFY()}-03-31`,
    );
    const [place, setPlace] = useState(
        () => localStorage.getItem(STORAGE.PLACE) || "",
    );

    const setScheme = useCallback((s) => {
        if (s !== "echs" && s !== "cghs") return;
        setSchemeState(s);
        localStorage.setItem(STORAGE.SCHEME, s);
    }, []);

    const applyMode = useCallback((newMode, opts = {}) => {
        const fy = currentFY();
        let y = "",
            f = "",
            t = "";
        if (newMode === "this_year") {
            y = String(fy);
            f = `${fy - 1}-04-01`;
            t = `${fy}-03-31`;
        } else if (newMode === "last_year") {
            y = String(fy - 1);
            f = `${fy - 2}-04-01`;
            t = `${fy - 1}-03-31`;
        } else if (newMode === "custom_year") {
            const cy = parseInt(opts.year || String(fy));
            y = String(cy);
            f = `${cy - 1}-04-01`;
            t = `${cy}-03-31`;
        } else if (newMode === "custom_date") {
            f = opts.from || "";
            t = opts.to || "";
        } else if (newMode === "till_date") {
            f = "2000-04-01";
            t = todayStr();
        }
        setMode(newMode);
        setYear(y);
        setFrom(f);
        setTo(t);
        localStorage.setItem(STORAGE.MODE, newMode);
        localStorage.setItem(STORAGE.YEAR, y);
        localStorage.setItem(STORAGE.FROM, f);
        localStorage.setItem(STORAGE.TO, t);
    }, []);

    const changePlace = useCallback((p) => {
        setPlace(p);
        localStorage.setItem(STORAGE.PLACE, p);
    }, []);

    // Dynamic page title based on scheme
    useEffect(() => {
        document.title =
            scheme === "cghs" ? "CGHS Dashboard" : "ECHS Dashboard";
    }, [scheme]);

    const value = useMemo(
        () => ({
            scheme,
            setScheme,
            mode,
            year,
            from,
            to,
            place,
            applyMode,
            changePlace,
        }),
        [
            scheme,
            setScheme,
            mode,
            year,
            from,
            to,
            place,
            applyMode,
            changePlace,
        ],
    );

    return (
        <SchemeContext.Provider value={value}>
            {children}
        </SchemeContext.Provider>
    );
}

export function useScheme() {
    const ctx = useContext(SchemeContext);
    if (!ctx) throw new Error("useScheme must be used inside <SchemeProvider>");
    return ctx;
}
