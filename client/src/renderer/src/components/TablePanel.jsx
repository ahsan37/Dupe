import { FiChevronRight, FiTrash2, FiFilter, FiX } from 'react-icons/fi'
import { useState, useMemo } from 'react'

export default function TablePanel({ 
  title,
  columns = [],
  data = [],
  onRowClick,
  onRowDelete
}) {
  const [showFilter, setShowFilter] = useState(false)
  const [filters, setFilters] = useState({
    spaces: [],
    dateSynced: []
  })

  // Get unique values for filter options
  const filterOptions = useMemo(() => {
    const spaces = [...new Set(data.map(row => row.space).filter(Boolean))]
    const dateSynced = [...new Set(data.map(row => row.dateSynced).filter(Boolean))]
    return { spaces, dateSynced }
  }, [data])

  // Filter data based on selected filters
  const filteredData = useMemo(() => {
    return data.filter(row => {
      const spaceMatch = filters.spaces.length === 0 || filters.spaces.includes(row.space)
      const dateMatch = filters.dateSynced.length === 0 || filters.dateSynced.includes(row.dateSynced)
      return spaceMatch && dateMatch
    })
  }, [data, filters])

  const handleFilterChange = (filterType, value) => {
    setFilters(prev => ({
      ...prev,
      [filterType]: prev[filterType].includes(value) 
        ? prev[filterType].filter(item => item !== value)
        : [...prev[filterType], value]
    }))
  }

  const clearFilters = () => {
    setFilters({ spaces: [], dateSynced: [] })
  }

  const hasActiveFilters = filters.spaces.length > 0 || filters.dateSynced.length > 0

  return (
    <div className="w-full bg-white border border-stone-800 rounded-lg relative" style={{ borderWidth: '1px' }}>
      {/* Header */}
      <div className="px-6 py-4 border-b border-stone-800 flex items-center justify-between">
        <h2 className="text-lg font-medium text-stone-900">{title}</h2>
        <div className="relative">
          <button
            onClick={() => setShowFilter(!showFilter)}
            className={`p-2 rounded-lg transition-colors ${
              hasActiveFilters 
                ? 'bg-stone-100 text-stone-900' 
                : 'text-stone-600 hover:text-stone-900 hover:bg-stone-50'
            }`}
          >
            <FiFilter size={18} />
          </button>

          {/* Filter Dropdown */}
          {showFilter && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-stone-200 rounded-lg shadow-lg z-10">
              <div className="p-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-medium text-stone-900">Filter</h3>
                  <button
                    onClick={() => setShowFilter(false)}
                    className="text-stone-500 hover:text-stone-700"
                  >
                    <FiX size={16} />
                  </button>
                </div>

                {/* Spaces Filter */}
                <div className="mb-4">
                  <h4 className="text-sm font-medium text-stone-700 mb-2">Spaces</h4>
                  <div className="space-y-2">
                    {filterOptions.spaces.map((space) => (
                      <label key={space} className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          checked={filters.spaces.includes(space)}
                          onChange={() => handleFilterChange('spaces', space)}
                          className="rounded border-stone-300 text-stone-600 focus:ring-stone-500"
                        />
                        <span className="text-sm text-stone-700">{space}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Date Synced Filter */}
                <div className="mb-4">
                  <h4 className="text-sm font-medium text-stone-700 mb-2">Date Synced</h4>
                  <div className="space-y-2">
                    {filterOptions.dateSynced.map((date) => (
                      <label key={date} className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          checked={filters.dateSynced.includes(date)}
                          onChange={() => handleFilterChange('dateSynced', date)}
                          className="rounded border-stone-300 text-stone-600 focus:ring-stone-500"
                        />
                        <span className="text-sm text-stone-700">{date}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Clear Filters */}
                {hasActiveFilters && (
                  <button
                    onClick={clearFilters}
                    className="w-full text-sm text-stone-600 hover:text-stone-900 py-2 border-t border-stone-200"
                  >
                    Clear all filters
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Column Headers */}
      <div className="px-6 py-3 border-b border-stone-200">
        <div className="flex items-center">
          {columns.map((column, index) => (
            <div 
              key={index} 
              className={`text-sm font-semibold text-stone-500 ${column.className || 'flex-1'}`}
            >
              {column.header}
            </div>
          ))}
          {/* Action column header */}
          <div className="w-20 flex-shrink-0"></div>
        </div>
      </div>

      {/* Data Rows */}
      <div>
        {filteredData.map((row, rowIndex) => {
          const isLast = rowIndex === filteredData.length - 1

          return (
            <div key={rowIndex}>
              <div className="px-6 py-4 flex items-center hover:bg-stone-50 transition-colors">
                {columns.map((column, colIndex) => (
                  <div 
                    key={colIndex} 
                    className={`text-sm text-stone-700 ${column.className || 'flex-1'}`}
                  >
                    {row[column.key] || '—'}
                  </div>
                ))}
                
                {/* Action Buttons */}
                <div className="w-20 flex-shrink-0 flex items-center justify-end space-x-2">
                  <button
                    onClick={() => onRowClick && onRowClick(row, rowIndex)}
                    className="text-stone-500 hover:text-stone-700 transition-colors"
                  >
                    <FiChevronRight size={16} />
                  </button>
                  <button
                    onClick={() => onRowDelete && onRowDelete(row, rowIndex)}
                    className="text-stone-500 hover:text-stone-700 transition-colors"
                  >
                    <FiTrash2 size={16} />
                  </button>
                </div>
              </div>
              
              {/* Separator line */}
              {!isLast && (
                <div className="border-b border-stone-200 mx-6"></div>
              )}
            </div>
          )
        })}
        
        {/* No results message */}
        {filteredData.length === 0 && (
          <div className="px-6 py-8 text-center text-stone-500">
            No items match the current filters
          </div>
        )}
      </div>
    </div>
  )
} 