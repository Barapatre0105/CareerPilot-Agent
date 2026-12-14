import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Check, ChevronDown, Plus, Search, X } from "lucide-react";

function useClickOutside(ref, onClose) {
  useEffect(() => {
    const handleMouseDown = (event) => {
      if (ref.current && !ref.current.contains(event.target)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [ref, onClose]);
}

export function SearchableSelect({
  id,
  value = "",
  onChange,
  options = [],
  placeholder = "Select an option",
  searchPlaceholder = "Search...",
  emptyMessage = "No matching options found.",
  allowCustom = false,
  error = false,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  useClickOutside(containerRef, () => setOpen(false));

  useEffect(() => {
    if (open) {
      setQuery("");
      setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.toLowerCase().includes(q));
  }, [options, query]);

  const trimmedQuery = query.trim();
  const canAddCustom =
    allowCustom &&
    trimmedQuery.length > 0 &&
    !options.some((opt) => opt.toLowerCase() === trimmedQuery.toLowerCase());

  const selectOption = (opt) => {
    onChange(opt);
    setOpen(false);
    setQuery("");
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        aria-expanded={open}
        className={`w-full h-[38px] rounded-lg border bg-white px-3 text-left text-sm flex items-center justify-between gap-2 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
          error
            ? "border-rose-400 focus:border-rose-500"
            : open
            ? "border-blue-500 ring-2 ring-blue-500/20"
            : "border-slate-300 hover:border-slate-400"
        } ${disabled ? "bg-slate-50 text-slate-400 cursor-not-allowed" : ""}`}
      >
        <span className={`truncate ${value ? "text-slate-900" : "text-slate-400"}`}>
          {value || placeholder}
        </span>
        <span className="flex items-center gap-1 shrink-0">
          {value && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
              }}
              className="p-0.5 rounded text-slate-400 hover:text-slate-600"
              aria-label="Clear selection"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 text-slate-400 transition-transform ${
              open ? "rotate-180 text-blue-600" : ""
            }`}
          />
        </span>
      </button>

      {open && (
        <div className="absolute z-30 mt-1.5 w-full rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden">
          <div className="p-2 border-b border-slate-100 bg-slate-50/70">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setOpen(false);
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    if (filtered.length > 0) {
                      selectOption(filtered[0]);
                    } else if (canAddCustom) {
                      selectOption(trimmedQuery);
                    }
                  }
                }}
                placeholder={searchPlaceholder}
                className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <ul className="max-h-52 overflow-y-auto py-1">
            {filtered.map((opt) => {
              const selected = value === opt;
              return (
                <li key={opt}>
                  <button
                    type="button"
                    onClick={() => selectOption(opt)}
                    className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                      selected
                        ? "bg-blue-50 text-blue-700 font-semibold"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span className="truncate">{opt}</span>
                    {selected && <Check className="h-3.5 w-3.5 text-blue-600 shrink-0" />}
                  </button>
                </li>
              );
            })}

            {canAddCustom && (
              <li>
                <button
                  type="button"
                  onClick={() => selectOption(trimmedQuery)}
                  className="w-full px-3 py-2 text-left text-xs font-semibold text-blue-600 hover:bg-blue-50 flex items-center gap-1.5 border-t border-slate-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Use "{trimmedQuery}"</span>
                </button>
              </li>
            )}

            {filtered.length === 0 && !canAddCustom && (
              <li className="px-3 py-3 text-xs text-slate-400 text-center">
                {emptyMessage}
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

export function SearchableMultiSelect({
  id,
  values = [],
  onChange,
  options = [],
  maxItems,
  itemLabel = "items",
  placeholder = "Search and select",
  searchPlaceholder = "Type to search...",
  allowCustom = false,
  error = false,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  useClickOutside(containerRef, () => setOpen(false));

  const limitReached = values.length >= maxItems;
  const selectedLower = useMemo(
    () => new Set(values.map((v) => v.toLowerCase())),
    [values]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.toLowerCase().includes(q));
  }, [options, query]);

  const trimmedQuery = query.trim();
  const canAddCustom =
    allowCustom &&
    !limitReached &&
    trimmedQuery.length > 0 &&
    !selectedLower.has(trimmedQuery.toLowerCase()) &&
    !options.some((opt) => opt.toLowerCase() === trimmedQuery.toLowerCase());

  const addItem = (item) => {
    if (limitReached) return;
    if (selectedLower.has(item.toLowerCase())) return;
    onChange([...values, item]);
    setQuery("");
  };

  const removeItem = (item) => {
    onChange(values.filter((v) => v.toLowerCase() !== item.toLowerCase()));
  };

  const toggleItem = (item) => {
    if (selectedLower.has(item.toLowerCase())) {
      removeItem(item);
    } else if (!limitReached) {
      addItem(item);
    }
  };

  return (
    <div ref={containerRef} className="space-y-2">
      <div className="relative">
        <button
          id={id}
          type="button"
          onClick={() => {
            setOpen((prev) => {
              const next = !prev;
              if (next) setTimeout(() => searchInputRef.current?.focus(), 0);
              return next;
            });
          }}
          aria-expanded={open}
          className={`w-full min-h-[38px] rounded-lg border bg-white px-3 py-1.5 text-left text-sm flex items-center justify-between gap-2 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
            error
              ? "border-rose-400 focus:border-rose-500"
              : open
              ? "border-blue-500 ring-2 ring-blue-500/20"
              : "border-slate-300 hover:border-slate-400"
          }`}
        >
          <span
            className={`truncate ${
              values.length > 0 ? "text-slate-700" : "text-slate-400"
            }`}
          >
            {limitReached
              ? `Maximum ${maxItems} ${itemLabel} selected`
              : placeholder}
          </span>
          <span className="flex items-center gap-2 shrink-0">
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                limitReached
                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                  : "bg-blue-50 text-blue-700 border border-blue-200"
              }`}
            >
              {values.length}/{maxItems} selected
            </span>
            <ChevronDown
              className={`h-4 w-4 text-slate-400 transition-transform ${
                open ? "rotate-180 text-blue-600" : ""
              }`}
            />
          </span>
        </button>

        {open && (
          <div className="absolute z-30 mt-1.5 w-full rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden">
            <div className="p-2 border-b border-slate-100 bg-slate-50/70 space-y-1.5">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setOpen(false);
                    } else if (e.key === "Enter") {
                      e.preventDefault();
                      if (canAddCustom) {
                        addItem(trimmedQuery);
                      } else if (filtered.length > 0 && !limitReached) {
                        const firstUnselected = filtered.find(
                          (opt) => !selectedLower.has(opt.toLowerCase())
                        );
                        if (firstUnselected) addItem(firstUnselected);
                      }
                    }
                  }}
                  placeholder={searchPlaceholder}
                  className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              {limitReached && (
                <div className="flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <span>
                    Maximum {maxItems} {itemLabel} reached. Remove one to select another.
                  </span>
                </div>
              )}
            </div>

            <ul className="max-h-52 overflow-y-auto py-1">
              {filtered.map((opt) => {
                const isSelected = selectedLower.has(opt.toLowerCase());
                const isDisabled = !isSelected && limitReached;
                return (
                  <li key={opt}>
                    <button
                      type="button"
                      disabled={isDisabled}
                      onClick={() => toggleItem(opt)}
                      className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                        isSelected
                          ? "bg-blue-50 text-blue-700 font-semibold"
                          : isDisabled
                          ? "text-slate-400 cursor-not-allowed opacity-60"
                          : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="truncate">{opt}</span>
                      {isSelected && (
                        <Check className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                      )}
                    </button>
                  </li>
                );
              })}

              {canAddCustom && (
                <li>
                  <button
                    type="button"
                    onClick={() => addItem(trimmedQuery)}
                    className="w-full px-3 py-2 text-left text-xs font-semibold text-blue-600 hover:bg-blue-50 flex items-center gap-1.5 border-t border-slate-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add "{trimmedQuery}"</span>
                  </button>
                </li>
              )}

              {filtered.length === 0 && !canAddCustom && (
                <li className="px-3 py-3 text-xs text-slate-400 text-center">
                  {allowCustom
                    ? "Type a city or location name to add it."
                    : "No matching options found."}
                </li>
              )}
            </ul>
          </div>
        )}
      </div>

      {values.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {values.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-medium"
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={() => removeItem(item)}
                className="text-blue-500 hover:text-blue-800"
                aria-label={`Remove ${item}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {limitReached && (
        <p className="text-[11px] font-medium text-amber-700">
          Limit reached ({maxItems}/{maxItems}). Remove a selected item to add another.
        </p>
      )}
    </div>
  );
}
