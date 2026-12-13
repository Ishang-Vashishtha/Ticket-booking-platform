import React, { useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { EventSearchParams } from '../../types';

interface EventSearchBarProps {
  onSearch: (params: EventSearchParams) => void;
  onReset: () => void;
  isLoading?: boolean;
}

const INITIAL_FILTERS: EventSearchParams = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

export function EventSearchBar({
  onSearch,
  onReset,
  isLoading = false,
}: EventSearchBarProps): React.ReactElement {
  const [filters, setFilters] = useState<EventSearchParams>(INITIAL_FILTERS);

  const handleChange =
    (field: keyof EventSearchParams) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setFilters((prev) => ({ ...prev, [field]: e.target.value }));
    };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch({
      ...filters,
      startDate: filters.startDate
        ? new Date(filters.startDate).toISOString()
        : undefined,
      endDate: filters.endDate
        ? new Date(filters.endDate).toISOString()
        : undefined,
    });
  };

  const handleReset = () => {
    setFilters(INITIAL_FILTERS);
    onReset();
  };

  const inputClass =
    'mt-1 w-full rounded-xl border border-white/10 bg-[#0B0D14] px-3 py-2 text-sm text-[#F6F4EE] placeholder-[#F6F4EE]/35 focus:border-[#FF5A3C] focus:outline-none';

  return (
    <form
      onSubmit={handleSubmit}
      className="ticket-surface rounded-2xl p-5"
      aria-label="Search events"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="search-name"
            className="block text-xs font-medium uppercase tracking-wider text-[#F6F4EE]/60"
          >
            Event Name
          </label>
          <input
            id="search-name"
            type="text"
            value={filters.name ?? ''}
            onChange={handleChange('name')}
            placeholder="e.g. Midnight Pulse"
            className={inputClass}
          />
        </div>

        <div>
          <label
            htmlFor="search-venue"
            className="block text-xs font-medium uppercase tracking-wider text-[#F6F4EE]/60"
          >
            Venue
          </label>
          <input
            id="search-venue"
            type="text"
            value={filters.venue ?? ''}
            onChange={handleChange('venue')}
            placeholder="e.g. Obsidian Dome"
            className={inputClass}
          />
        </div>

        <div>
          <label
            htmlFor="search-category"
            className="block text-xs font-medium uppercase tracking-wider text-[#F6F4EE]/60"
          >
            Category
          </label>
          <select
            id="search-category"
            value={filters.category ?? ''}
            onChange={handleChange('category')}
            className={inputClass}
          >
            <option value="">All Categories</option>
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="search-min-price"
              className="block text-xs font-medium uppercase tracking-wider text-[#F6F4EE]/60"
            >
              Min Price
            </label>
            <input
              id="search-min-price"
              type="number"
              min="0"
              step="0.01"
              value={filters.minPrice ?? ''}
              onChange={handleChange('minPrice')}
              placeholder="0"
              className={inputClass}
            />
          </div>
          <div>
            <label
              htmlFor="search-max-price"
              className="block text-xs font-medium uppercase tracking-wider text-[#F6F4EE]/60"
            >
              Max Price
            </label>
            <input
              id="search-max-price"
              type="number"
              min="0"
              step="0.01"
              value={filters.maxPrice ?? ''}
              onChange={handleChange('maxPrice')}
              placeholder="500"
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="search-start-date"
            className="block text-xs font-medium uppercase tracking-wider text-[#F6F4EE]/60"
          >
            Start Date
          </label>
          <input
            id="search-start-date"
            type="datetime-local"
            value={filters.startDate ?? ''}
            onChange={handleChange('startDate')}
            className={inputClass}
          />
        </div>

        <div>
          <label
            htmlFor="search-end-date"
            className="block text-xs font-medium uppercase tracking-wider text-[#F6F4EE]/60"
          >
            End Date
          </label>
          <input
            id="search-end-date"
            type="datetime-local"
            value={filters.endDate ?? ''}
            onChange={handleChange('endDate')}
            className={inputClass}
          />
        </div>

        <div className="flex items-end gap-2 sm:col-span-2">
          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#FF5A3C] px-4 py-2 text-sm font-semibold text-[#0B0D14] transition hover:bg-[#ff7157] disabled:opacity-50"
          >
            <Search className="h-4 w-4" />
            <span>Search</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#1B2131] px-4 py-2 text-sm font-medium text-[#F6F4EE] transition hover:border-white/30"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </form>
  );
}
