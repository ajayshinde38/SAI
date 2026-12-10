import React, { useRef } from 'react';

export function InputField({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  type = 'text',
  maxLength,
  autoCapitalize = 'none',
  disabled = false,
  multiline = false,
  rows = 3,
}) {
  return (
    <div className={`input-field-group ${error ? 'input-field-error' : ''}`}>
      {label && <label className="input-field-label">{label}</label>}
      {multiline ? (
        <textarea
          className="input-field-control"
          value={value}
          onChange={(e) => onChangeText(e.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          disabled={disabled}
          rows={rows}
        />
      ) : (
        <input
          type={type}
          className="input-field-control"
          value={value}
          onChange={(e) => onChangeText(e.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          disabled={disabled}
          autoCapitalize={autoCapitalize}
        />
      )}
      {error && <span className="input-field-error-text">⚠ {error}</span>}
    </div>
  );
}

export function OtpInput({ value = '', onChange, length = 6 }) {
  const inputRefs = useRef([]);

  const handleChange = (e, idx) => {
    const val = e.target.value;
    if (val.length > 1) {
      const sliced = val.slice(0, length);
      onChange(sliced);
      const nextIdx = Math.min(sliced.length, length - 1);
      if (inputRefs.current[nextIdx]) inputRefs.current[nextIdx].focus();
      return;
    }
    const chars = value.split('');
    chars[idx] = val;
    const nextVal = chars.join('');
    onChange(nextVal);
    if (val && idx < length - 1 && inputRefs.current[idx + 1]) {
      inputRefs.current[idx + 1].focus();
    }
  };

  const handleKeyDown = (e, idx) => {
    if (e.key === 'Backspace' && !value[idx] && idx > 0 && inputRefs.current[idx - 1]) {
      inputRefs.current[idx - 1].focus();
    }
  };

  return (
    <div className="otp-container">
      {Array.from({ length }).map((_, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          type="text"
          maxLength={length}
          className={`otp-box ${value[idx] ? 'filled' : ''}`}
          value={value[idx] || ''}
          onChange={(e) => handleChange(e, idx)}
          onKeyDown={(e) => handleKeyDown(e, idx)}
          autoComplete="one-time-code"
        />
      ))}
    </div>
  );
}

const GENDER_OPTIONS = [
  { id: 'Male', label: 'Male', symbol: '♂' },
  { id: 'Female', label: 'Female', symbol: '♀' },
  { id: 'Non-Binary', label: 'Non-Binary', symbol: '⚥' },
  { id: 'Prefer Not to Say', label: 'Other', symbol: '✧' },
];

export function GenderPicker({ value, onChange, error }) {
  return (
    <div className="gender-picker-container">
      <label className="gender-picker-label">⚥ GENDER IDENTITY</label>
      <div className="gender-options-row">
        {GENDER_OPTIONS.map((opt) => {
          const isSelected = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              className={`gender-option-btn ${isSelected ? 'selected' : ''}`}
              onClick={() => onChange(opt.id)}
            >
              <span>{opt.symbol}</span>
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
      {error && <span className="gender-picker-error">⚠ {error}</span>}
    </div>
  );
}

export function StepIndicator({ currentStep = 0, totalSteps = 4 }) {
  return (
    <div className="step-indicator-container">
      {Array.from({ length: totalSteps }).map((_, idx) => {
        const isActive = idx === currentStep;
        const isCompleted = idx < currentStep;
        return (
          <React.Fragment key={idx}>
            <div
              className={`step-indicator-dot ${isActive ? 'active' : ''} ${
                isCompleted ? 'completed' : ''
              }`}
            />
            {idx < totalSteps - 1 && (
              <div className={`step-indicator-line ${isCompleted ? 'active' : ''}`} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}
