import React, { useState, useEffect, useRef, useCallback, memo } from 'react';
import { NONE_FILTER_TOKEN } from '../../services/dashboardService';

export const MultiSelectDropdown = memo(
  ({ label, options = [], selectedValues = [], onChange }) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);

    useEffect(() => {
      const handleClickOutside = (event) => {
        if (
          dropdownRef.current &&
          !dropdownRef.current.contains(event.target)
        ) {
          setIsOpen(false);
        }
      };
      document.addEventListener('mousedown', handleClickOutside);
      return () =>
        document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const isAllSelected =
      selectedValues.length === 0 || selectedValues.length === options.length;

    const handleToggleAll = useCallback(() => {
      onChange(isAllSelected ? [NONE_FILTER_TOKEN] : []);
    }, [isAllSelected, onChange]);

    const handleToggleOption = useCallback(
      (id) => {
        let current = selectedValues;
        if (current.length === 0 || current.length === options.length) {
          current = options.map((o) => o.id);
        } else if (current.includes(NONE_FILTER_TOKEN)) {
          current = [];
        }

        const updated = current.includes(id)
          ? current.filter((v) => v !== id)
          : [...current, id];

        if (updated.length === options.length) {
          onChange([]);
        } else if (updated.length === 0) {
          onChange([NONE_FILTER_TOKEN]);
        } else {
          onChange(updated);
        }
      },
      [selectedValues, options, onChange]
    );

    const displayText = (() => {
      if (
        selectedValues.includes(NONE_FILTER_TOKEN) ||
        (selectedValues.length > 0 &&
          !options.some((o) => selectedValues.includes(o.id)))
      ) {
        return 'Ninguno';
      }
      if (
        selectedValues.length === 0 ||
        selectedValues.length === options.length
      ) {
        return 'Todos';
      }
      if (selectedValues.length === 1) {
        const found = options.find((o) => o.id === selectedValues[0]);
        return found ? found.nombre : selectedValues[0];
      }
      return `${selectedValues.length} sel.`;
    })();

    return (
      <div className="msd-group" ref={dropdownRef}>
        <label className="msd-label">{label}</label>
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="msd-btn"
        >
          <span className="msd-text">{displayText}</span>
          <span className="msd-arrow">▼</span>
        </button>

        {isOpen && (
          <div className="msd-menu">
            <label className="msd-option msd-select-all">
              <input
                type="checkbox"
                checked={isAllSelected}
                onChange={handleToggleAll}
              />
              <span>(Seleccionar Todos)</span>
            </label>

            {options.map((opt) => (
              <label key={opt.id} className="msd-option">
                <input
                  type="checkbox"
                  checked={isAllSelected || selectedValues.includes(opt.id)}
                  onChange={() => handleToggleOption(opt.id)}
                />
                <span className="msd-text">{opt.nombre}</span>
              </label>
            ))}
          </div>
        )}
      </div>
    );
  }
);

MultiSelectDropdown.displayName = 'MultiSelectDropdown';
