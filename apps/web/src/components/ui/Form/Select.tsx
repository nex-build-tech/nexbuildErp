// Import Dependencies
import React, {
  ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
  RefObject,
  HTMLAttributes,
  ComponentPropsWithoutRef,
  Children,
  isValidElement,
} from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import {
  ChevronDownIcon,
  MagnifyingGlassIcon,
  CheckIcon,
} from "@heroicons/react/20/solid";

// Local Imports
import { useId } from "@/hooks";
import { InputErrorMsg } from "@/components/ui/Form/InputErrorMsg";

// Types
export type SelectOption = {
  label: ReactNode;
  value: string | number;
  disabled?: boolean;
};

type SelectClassNames = {
  root?: string;
  label?: string;
  labelText?: string;
  wrapper?: string;
  select?: string;
  prefix?: string;
  suffix?: string;
  error?: string;
  description?: string;
};

export type SelectProps = {
  label?: ReactNode;
  prefix?: ReactNode;
  suffix?: ReactNode;
  description?: string;
  classNames?: SelectClassNames;
  error?: boolean | ReactNode;
  unstyled?: boolean;
  rootProps?: HTMLAttributes<HTMLDivElement>;
  labelProps?: HTMLAttributes<HTMLLabelElement>;
  data?: (SelectOption | string | number)[];
  ref?: RefObject<HTMLSelectElement>;
  multiple?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
} & Omit<ComponentPropsWithoutRef<"select">, "prefix">;

// ----------------------------------------------------------------------

function extractText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") {
    return "";
  }
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractText).join("");
  }
  if (isValidElement(node)) {
    const props = node.props as { children?: ReactNode };
    return extractText(props.children);
  }
  return "";
}

function parseOptionsFromChildren(children: ReactNode): SelectOption[] {
  const result: SelectOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    if (child.type === "option") {
      const props = child.props as {
        value?: string | number;
        disabled?: boolean;
        children?: ReactNode;
      };
      const label = props.children ?? props.value ?? "";
      const value =
        props.value !== undefined ? props.value : extractText(label);
      result.push({
        label,
        value,
        disabled: props.disabled,
      });
    } else if (child.type === "optgroup") {
      const props = child.props as { children?: ReactNode };
      result.push(...parseOptionsFromChildren(props.children));
    } else if (child.type === React.Fragment) {
      const props = child.props as { children?: ReactNode };
      result.push(...parseOptionsFromChildren(props.children));
    }
  });
  return result;
}

const Select = ({
  label,
  prefix,
  suffix = <ChevronDownIcon className="size-4" />,
  description,
  classNames = {},
  className,
  error,
  multiple = false,
  unstyled,
  disabled,
  rootProps,
  labelProps,
  id,
  data = [],
  children,
  ref,
  value,
  defaultValue,
  onChange,
  name,
  searchable,
  searchPlaceholder = "Search...",
  ...rest
}: SelectProps) => {
  const inputId = useId(id, "select");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [internalValue, setInternalValue] = useState<string | number>(
    defaultValue !== undefined ? String(defaultValue) : "",
  );
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});

  const parsedOptions = useMemo<SelectOption[]>(() => {
    const fromData: SelectOption[] = data.map((item) =>
      typeof item !== "object"
        ? { label: item, value: item }
        : (item as SelectOption),
    );
    const fromChildren = parseOptionsFromChildren(children);
    return [...fromData, ...fromChildren];
  }, [data, children]);

  const isSearchable = searchable ?? parsedOptions.length > 6;

  const isControlled = value !== undefined;
  const currentValue = isControlled
    ? value === null
      ? ""
      : String(value)
    : String(internalValue);

  const selectedOption = useMemo(
    () => parsedOptions.find((opt) => String(opt.value) === currentValue),
    [parsedOptions, currentValue],
  );

  const filteredOptions = useMemo(() => {
    if (!isSearchable || !searchQuery.trim()) return parsedOptions;
    const q = searchQuery.toLowerCase().trim();
    return parsedOptions.filter((opt) =>
      extractText(opt.label).toLowerCase().includes(q),
    );
  }, [parsedOptions, searchQuery, isSearchable]);

  // Position dropdown when opened
  useEffect(() => {
    if (!isOpen || !triggerRef.current) return;

    const updatePosition = () => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const dropdownMaxHeight = 280;
      const openUpward =
        spaceBelow < dropdownMaxHeight && spaceAbove > spaceBelow;

      setDropdownStyle({
        position: "fixed",
        left: `${rect.left}px`,
        width: `${Math.max(rect.width, 180)}px`,
        zIndex: 9999,
        ...(openUpward
          ? { bottom: `${window.innerHeight - rect.top + 4}px` }
          : { top: `${rect.bottom + 4}px` }),
      });
    };

    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);

    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [isOpen]);

  // Focus search input on open
  useEffect(() => {
    if (isOpen) {
      setSearchQuery("");
      const idx = parsedOptions.findIndex(
        (opt) => String(opt.value) === currentValue,
      );
      setHighlightedIndex(idx >= 0 ? idx : 0);
      if (isSearchable) {
        requestAnimationFrame(() => {
          searchInputRef.current?.focus();
        });
      }
    }
  }, [isOpen, isSearchable]);

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        dropdownRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const handleSelect = (opt: SelectOption) => {
    if (opt.disabled) return;
    const nextVal = String(opt.value);
    if (!isControlled) {
      setInternalValue(nextVal);
    }
    if (onChange) {
      const syntheticEvent = {
        target: { value: nextVal, name: name || "" },
        currentTarget: { value: nextVal, name: name || "" },
      } as React.ChangeEvent<HTMLSelectElement>;
      onChange(syntheticEvent);
    }
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        if (!disabled) setIsOpen(true);
      }
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      setIsOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filteredOptions.length > 0 ? (prev + 1) % filteredOptions.length : 0,
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filteredOptions.length > 0
          ? (prev - 1 + filteredOptions.length) % filteredOptions.length
          : 0,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const opt = filteredOptions[highlightedIndex];
      if (opt && !opt.disabled) {
        handleSelect(opt);
      }
    }
  };

  // Fallback for multiple select
  if (multiple) {
    return (
      <div className={clsx("input-root", classNames.root)} {...rootProps}>
        {label && (
          <label
            htmlFor={inputId}
            className={clsx("input-label", classNames.label)}
            {...labelProps}
          >
            <span className={clsx("input-label-text", classNames.labelText)}>
              {label}
            </span>
          </label>
        )}
        <select
          ref={ref}
          id={inputId}
          name={name}
          multiple
          disabled={disabled}
          value={value}
          defaultValue={defaultValue}
          onChange={onChange}
          className={clsx("form-select", className, classNames.select)}
          {...rest}
        >
          {children}
        </select>
      </div>
    );
  }

  return (
    <div className={clsx("input-root", classNames.root)} {...rootProps}>
      {label && (
        <label
          htmlFor={inputId}
          className={clsx("input-label", classNames.label)}
          {...labelProps}
        >
          <span className={clsx("input-label-text", classNames.labelText)}>
            {label}
          </span>
        </label>
      )}

      <div
        className={clsx(
          "input-wrapper relative",
          label && "mt-1.5",
          classNames.wrapper,
        )}
      >
        {/* Hidden native select for form submission compatibility */}
        {name && (
          <input type="hidden" name={name} value={currentValue} />
        )}

        <button
          ref={triggerRef}
          type="button"
          id={inputId}
          disabled={disabled}
          onClick={() => !disabled && setIsOpen((prev) => !prev)}
          onKeyDown={handleKeyDown}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          className={clsx(
            "flex w-full items-center justify-between gap-2 text-left transition-colors",
            !unstyled && [
              "form-select-base form-select rounded-lg border px-3 py-2 text-sm",
              error
                ? "border-error dark:border-error-lighter"
                : isOpen
                  ? "border-primary-600 dark:border-primary-500 ring-1 ring-primary-600/20"
                  : "border-gray-300 hover:border-gray-400 dark:border-dark-450 dark:hover:border-dark-400",
              disabled
                ? "cursor-not-allowed bg-gray-150 opacity-60 dark:bg-dark-600"
                : "cursor-pointer bg-white dark:bg-dark-700",
            ],
            className,
            classNames.select,
          )}
        >
          <span className="flex min-w-0 flex-1 items-center gap-2 truncate">
            {prefix && (
              <span className={clsx("shrink-0 text-gray-400", classNames.prefix)}>
                {prefix}
              </span>
            )}
            <span
              className={clsx(
                "truncate",
                !selectedOption && "text-gray-400 dark:text-dark-300",
              )}
            >
              {selectedOption
                ? selectedOption.label
                : parsedOptions[0]?.label ?? "Select..."}
            </span>
          </span>
          {!unstyled && (
            <span
              className={clsx(
                "shrink-0 text-gray-400 transition-transform duration-150 dark:text-dark-300",
                isOpen && "rotate-180",
                classNames.suffix,
              )}
            >
              {suffix}
            </span>
          )}
        </button>

        {isOpen &&
          createPortal(
            <div
              ref={dropdownRef}
              style={dropdownStyle}
              onKeyDown={handleKeyDown}
              className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg dark:border-dark-500 dark:bg-dark-750"
            >
              {isSearchable && (
                <div className="flex items-center gap-2 border-b border-gray-200 px-3 py-2 dark:border-dark-500">
                  <MagnifyingGlassIcon className="size-4 shrink-0 text-gray-400 dark:text-dark-300" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setHighlightedIndex(0);
                    }}
                    placeholder={searchPlaceholder}
                    className="w-full bg-transparent text-sm text-gray-800 placeholder-gray-400 outline-none dark:text-dark-100 dark:placeholder-dark-300"
                  />
                </div>
              )}

              <ul
                role="listbox"
                className="max-h-60 overflow-y-auto py-1"
              >
                {filteredOptions.length === 0 ? (
                  <li className="px-3 py-2 text-center text-sm text-gray-400 dark:text-dark-300">
                    No results found
                  </li>
                ) : (
                  filteredOptions.map((opt, idx) => {
                    const isSelected = String(opt.value) === currentValue;
                    const isHighlighted = idx === highlightedIndex;
                    return (
                      <li
                        key={`${String(opt.value)}-${idx}`}
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => setHighlightedIndex(idx)}
                        onClick={() => handleSelect(opt)}
                        className={clsx(
                          "flex cursor-pointer items-center gap-2 px-3 py-2 text-sm transition-colors",
                          opt.disabled && "cursor-not-allowed opacity-50",
                          isSelected
                            ? "bg-primary-600 font-medium text-white dark:bg-primary-500"
                            : isHighlighted
                              ? "bg-gray-100 text-gray-900 dark:bg-dark-600 dark:text-dark-50"
                              : "text-gray-700 dark:text-dark-100",
                        )}
                      >
                        <span className="flex size-4 shrink-0 items-center justify-center">
                          {isSelected && <CheckIcon className="size-4" />}
                        </span>
                        <span className="truncate">{opt.label}</span>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>,
            document.body,
          )}
      </div>

      <InputErrorMsg
        when={!!(error && typeof error !== "boolean")}
        className={classNames.error}
      >
        {error}
      </InputErrorMsg>
      {description && (
        <span
          className={clsx(
            "input-description dark:text-dark-300 mt-1 text-xs text-gray-400",
            classNames.description,
          )}
        >
          {description}
        </span>
      )}
    </div>
  );
};

Select.displayName = "Select";

export { Select };
