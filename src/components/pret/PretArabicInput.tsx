import React, { useEffect, useRef, useState } from 'react';
import { sanitizeArabicText } from './pretInputUtils';

interface ArabicInputProps {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    disabled?: boolean;
    required?: boolean;
    maxLength?: number;
}

export const PretArabicInput: React.FC<ArabicInputProps> = ({
    value,
    onChange,
    placeholder = 'أدخل النص بالعربية فقط…',
    disabled,
    required,
    maxLength,
}) => {
    const [warned, setWarned] = useState(false);
    const timerRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (timerRef.current) window.clearTimeout(timerRef.current);
        };
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { value: cleaned, rejected } = sanitizeArabicText(e.target.value);
        if (rejected) {
            setWarned(true);
            if (timerRef.current) window.clearTimeout(timerRef.current);
            timerRef.current = window.setTimeout(() => setWarned(false), 2600);
        }
        onChange(cleaned);
    };

    return (
        <>
            <input
                dir="rtl"
                lang="ar"
                value={value}
                disabled={disabled}
                required={required}
                maxLength={maxLength}
                placeholder={placeholder}
                onChange={handleChange}
            />
            {warned && (
                <small style={{ color: 'var(--danger)', fontSize: 11.5 }}>
                    Lettres arabes uniquement (الحروف العربية فقط)
                </small>
            )}
        </>
    );
};

export const PretArabicTextArea: React.FC<ArabicInputProps> = ({
    value,
    onChange,
    placeholder = 'أدخل الوصف بالعربية فقط…',
    disabled,
    required,
    maxLength,
}) => {
    const [warned, setWarned] = useState(false);
    const timerRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (timerRef.current) window.clearTimeout(timerRef.current);
        };
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const { value: cleaned, rejected } = sanitizeArabicText(e.target.value);
        if (rejected) {
            setWarned(true);
            if (timerRef.current) window.clearTimeout(timerRef.current);
            timerRef.current = window.setTimeout(() => setWarned(false), 2600);
        }
        onChange(cleaned);
    };

    return (
        <>
            <textarea
                dir="rtl"
                lang="ar"
                value={value}
                disabled={disabled}
                required={required}
                maxLength={maxLength}
                placeholder={placeholder}
                onChange={handleChange}
            />
            {warned && (
                <small style={{ color: 'var(--danger)', fontSize: 11.5 }}>
                    Lettres arabes uniquement (الحروف العربية فقط)
                </small>
            )}
        </>
    );
};
