import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PretIcon } from './PretIcon';

interface PretDateTime24InputProps {
    date: string | null | undefined;
    time: string | null | undefined;
    minDate?: string | null;
    defaultTime?: string;
    disabled?: boolean;
    placeholder?: string;
    invalid?: boolean;
    onChange: (nextDate: string | null, nextTime: string | null) => void;
}

const MONTHS_FR = [
    'Janvier',
    'Février',
    'Mars',
    'Avril',
    'Mai',
    'Juin',
    'Juillet',
    'Août',
    'Septembre',
    'Octobre',
    'Novembre',
    'Décembre',
];

const DAYS_FR = ['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'];
const HOURS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

function pad2(n: number): string {
    return String(n).padStart(2, '0');
}

function toIsoDate(y: number, m: number, d: number): string {
    return `${y}-${pad2(m + 1)}-${pad2(d)}`;
}

function todayIso(): string {
    const now = new Date();
    return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

function formatDisplay(date: string | null | undefined, time: string | null | undefined): string {
    if (!date) return '';
    const parts = date.split('-');
    const dateFr = parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : date;
    const cleanTime = time && /^([01]\d|2[0-3]):[0-5]\d/.test(time) ? time.slice(0, 5) : '';
    return cleanTime ? `${dateFr}  ${cleanTime}` : dateFr;
}

export const PretDateTime24Input: React.FC<PretDateTime24InputProps> = ({
    date,
    time,
    minDate,
    defaultTime = '00:00',
    disabled = false,
    placeholder = 'JJ/MM/AAAA  HH:mm',
    invalid = false,
    onChange,
}) => {
    const [open, setOpen] = useState(false);
    const wrapRef = useRef<HTMLDivElement | null>(null);

    const initialRefDate = useMemo(() => {
        const src = date || minDate || todayIso();
        const [y, m] = src.split('-').map(Number);
        if (y && m) return { year: y, month: m - 1 };
        const now = new Date();
        return { year: now.getFullYear(), month: now.getMonth() };
    }, [date, minDate]);

    const [viewYear, setViewYear] = useState(initialRefDate.year);
    const [viewMonth, setViewMonth] = useState(initialRefDate.month);

    useEffect(() => {
        if (!open) return;
        setViewYear(initialRefDate.year);
        setViewMonth(initialRefDate.month);
    }, [open, initialRefDate]);

    useEffect(() => {
        if (!open) return;
        const onPointerDown = (e: MouseEvent) => {
            if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    const currentHour = time && /^([01]\d|2[0-3]):[0-5]\d/.test(time) ? time.slice(0, 2) : defaultTime.slice(0, 2);
    const currentMinute = time && /^([01]\d|2[0-3]):[0-5]\d/.test(time) ? time.slice(3, 5) : defaultTime.slice(3, 5);

    const calendarCells = useMemo(() => {
        const firstDay = new Date(viewYear, viewMonth, 1);
        const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
        const cells: Array<{ iso: string | null; day: number | null }> = [];
        for (let i = 0; i < startOffset; i++) cells.push({ iso: null, day: null });
        for (let d = 1; d <= daysInMonth; d++) {
            cells.push({ iso: toIsoDate(viewYear, viewMonth, d), day: d });
        }
        return cells;
    }, [viewYear, viewMonth]);

    const shiftMonth = (delta: number) => {
        let nextM = viewMonth + delta;
        let nextY = viewYear;
        if (nextM < 0) {
            nextM = 11;
            nextY -= 1;
        } else if (nextM > 11) {
            nextM = 0;
            nextY += 1;
        }
        setViewMonth(nextM);
        setViewYear(nextY);
    };

    const selectDate = (iso: string) => {
        const nextTime = time && /^([01]\d|2[0-3]):[0-5]\d/.test(time) ? time.slice(0, 5) : defaultTime;
        onChange(iso, nextTime);
    };

    const selectTime = (h: string, m: string) => {
        const fallbackDate = date || (minDate && minDate > todayIso() ? minDate : todayIso());
        onChange(fallbackDate, `${h}:${m}`);
    };

    const handleClear = (e: React.MouseEvent) => {
        e.stopPropagation();
        onChange(null, null);
    };

    const displayValue = formatDisplay(date, time);
    const today = todayIso();

    return (
        <div className="pret-dt24" ref={wrapRef}>
            <div
                role="button"
                tabIndex={disabled ? -1 : 0}
                aria-disabled={disabled}
                aria-expanded={open}
                className={`pret-dt24-input${open ? ' open' : ''}${disabled ? ' disabled' : ''}${
                    invalid ? ' invalid' : ''
                }`}
                onClick={() => !disabled && setOpen((v) => !v)}
                onKeyDown={(e) => {
                    if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        setOpen((v) => !v);
                    }
                }}
            >
                <span className={`pret-dt24-value${!displayValue ? ' placeholder' : ''}`}>
                    {displayValue || placeholder}
                </span>
                <span className="pret-dt24-actions">
                    {!disabled && (date || time) && (
                        <button
                            type="button"
                            className="pret-dt24-clear"
                            title="Effacer"
                            aria-label="Effacer"
                            onClick={handleClear}
                        >
                            <PretIcon name="close" size={13} />
                        </button>
                    )}
                    <span className="pret-dt24-badge24" aria-hidden="true">
                        24h
                    </span>
                </span>
            </div>

            {open && !disabled && (
                <div className="pret-dt24-popover" role="dialog" aria-label="Sélectionner date et heure (24h)">
                    <div className="pret-dt24-grid">
                        {/* Left: Calendar */}
                        <div className="pret-dt24-cal">
                            <div className="pret-dt24-cal-head">
                                <button
                                    type="button"
                                    className="pret-dt24-nav"
                                    onClick={() => shiftMonth(-1)}
                                    aria-label="Mois précédent"
                                >
                                    ‹
                                </button>
                                <strong>
                                    {MONTHS_FR[viewMonth]} {viewYear}
                                </strong>
                                <button
                                    type="button"
                                    className="pret-dt24-nav"
                                    onClick={() => shiftMonth(1)}
                                    aria-label="Mois suivant"
                                >
                                    ›
                                </button>
                            </div>
                            <div className="pret-dt24-weekdays">
                                {DAYS_FR.map((d) => (
                                    <span key={d}>{d}</span>
                                ))}
                            </div>
                            <div className="pret-dt24-days">
                                {calendarCells.map((cell, idx) => {
                                    if (!cell.iso) return <span key={`e-${idx}`} />;
                                    const isDisabledDay = Boolean(minDate && cell.iso < minDate);
                                    const isSelected = cell.iso === date;
                                    const isToday = cell.iso === today;
                                    return (
                                        <button
                                            key={cell.iso}
                                            type="button"
                                            disabled={isDisabledDay}
                                            className={`pret-dt24-day${isSelected ? ' selected' : ''}${
                                                isToday ? ' today' : ''
                                            }`}
                                            onClick={() => selectDate(cell.iso!)}
                                        >
                                            {cell.day}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Right: 24h Time Picker */}
                        <div className="pret-dt24-time">
                            <div className="pret-dt24-time-title">Heure (24h)</div>
                            <div className="pret-dt24-time-cols">
                                <div className="pret-dt24-col">
                                    <div className="pret-dt24-col-head">H</div>
                                    <div className="pret-dt24-col-list">
                                        {HOURS_24.map((h) => (
                                            <button
                                                key={h}
                                                type="button"
                                                className={`pret-dt24-time-opt${
                                                    date && currentHour === h ? ' selected' : ''
                                                }`}
                                                onClick={() => selectTime(h, currentMinute)}
                                            >
                                                {h}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div className="pret-dt24-col">
                                    <div className="pret-dt24-col-head">Min</div>
                                    <div className="pret-dt24-col-list">
                                        {MINUTES_60.map((m) => (
                                            <button
                                                key={m}
                                                type="button"
                                                className={`pret-dt24-time-opt${
                                                    date && currentMinute === m ? ' selected' : ''
                                                }`}
                                                onClick={() => selectTime(currentHour, m)}
                                            >
                                                {m}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="pret-dt24-foot">
                        <button
                            type="button"
                            className="pret-btn ghost small"
                            onClick={() => {
                                const target = minDate && minDate > today ? minDate : today;
                                selectDate(target);
                            }}
                        >
                            Aujourd’hui
                        </button>
                        <div style={{ display: 'flex', gap: 6 }}>
                            {(date || time) && (
                                <button
                                    type="button"
                                    className="pret-btn secondary small"
                                    onClick={() => onChange(null, null)}
                                >
                                    Effacer
                                </button>
                            )}
                            <button
                                type="button"
                                className="pret-btn navy small"
                                onClick={() => setOpen(false)}
                            >
                                OK
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
