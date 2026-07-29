import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import PageTitle from "../components/shared/PageTitle";
import { attendanceService } from "../services/attendanceService";
import {
  fetchAttendanceByDateThunk,
  fetchAttendanceByOneDateThunk,
  fetchMonthlyAttendanceThunk
} from "../store/slices/attendanceSlice";
import { FiDownload } from "react-icons/fi";
import { FaFilter, FaTimes } from "react-icons/fa";

const HEADER_BLUE = "#1547bd";

const EXPORT = [
  { key: "employeeid", label: "Employee ID" },
  { key: "name", label: "Employee Name" },
  { key: "employee_role", label: "Designation" },
  { key: "officeid", label: "Office ID" },
  { key: "entry_date", label: "Entry Date" },
  { key: "entry_time", label: "Entry Time" },
  { key: "exit_date", label: "Exit Date" },
  { key: "exit_time", label: "Exit Time" },
  { key: "working_hours", label: "Working Hours" },
  // Add more columns as needed
];

const MONTHLY_EXPORT = [
  { key: "employeeid", label: "Employee ID" },
  { key: "name", label: "Employee Name" },
  { key: "employee_role", label: "Designation" },
  { key: "officeid", label: "Office ID" },
  { key: "total_days", label: "Total Days" },
  { key: "present", label: "Present" },
  { key: "absent", label: "Absent" },
];

const calculateHours = (entry, exit) => {
  if (!entry || !exit) return "00:00";

  const start = new Date(`2024-01-01T${entry}`);
  const end = new Date(`2024-01-01T${exit}`);

  let diffMs = end - start;

  // Overnight shift support
  if (diffMs < 0) {
    diffMs += 24 * 60 * 60 * 1000;
  }

  const totalMinutes = Math.floor(diffMs / 1000 / 60);

  const hours = Math.floor(totalMinutes / 60)
    .toString()
    .padStart(2, "0");

  const minutes = (totalMinutes % 60).toString().padStart(2, "0");

  return `${hours}:${minutes}`;
};

function exportCsv(rows, suffix = "employees") {
  if (!rows.length) return;
  const keys = [...EXPORT.map((c) => c.key)];
  const uniqueKeys = [...new Set(keys)];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = uniqueKeys.join(",");
  const body = rows
    .map((r) =>
      uniqueKeys
        .map((k) => {
          let value = r[k];

          if (k === "working_hours") {
            value =
              r.working_hours &&
                r.working_hours !== "00:00" &&
                r.working_hours !== "00:00:00"
                ? r.working_hours
                : calculateHours(r.entry_time, r.exit_time);
          }

          if (k === "entry_date" || k === "exit_date") {
            value = value ? formatDate(value) : "";
          }

          return esc(value);
        })
        .join(","),
    )
    .join("\n");
  const blob = new Blob([`${header}\n${body}`], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${suffix}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}



function exportMonthlyCsv(rows, month) {
  if (!rows.length) return;

  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

  const header = MONTHLY_EXPORT.map(col => col.label).join(",");

  const body = rows
    .map(row =>
      MONTHLY_EXPORT.map(col => esc(row[col.key])).join(",")
    )
    .join("\n");

  const blob = new Blob([header + "\n" + body], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = `Monthly_Attendance_${month}.csv`;
  link.click();

  URL.revokeObjectURL(url);
}

const formatDate = (dateStr) => {
  if (!dateStr) return "—";

  const d = new Date(dateStr);

  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();

  return `${day}/${month}/${year}`;
};




function AttendancePage() {
  const dispatch = useDispatch();
  const { items, range,loading, error } = useSelector(
    (state) => state.attendance,
  );

  const { token, user } = useSelector((state) => state.auth);

  const [searchName, setSearchName] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split("T")[0],
  );
   const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7)
  );
  // const [toDate, setToDate] = useState(new Date().toISOString().split("T")[0]);
  const [appliedName, setAppliedName] = useState("");
  // Kaunsa filter open hai uska state
  const [activeFilter, setActiveFilter] = useState(null);
  // Filter values store karne ke liye
  const [filters, setFilters] = useState({
    employeeid: "",
    name: "",
    officeid: "",
    entry_time: "",
    exit_time: "",
    employee_role: "",
  });

 
  useEffect(() => {
    dispatch(fetchAttendanceByOneDateThunk({ date: selectedDate }));
  }, [dispatch, selectedDate]);

 
  // Filter data by name on frontend
  // Filter data by multiple fields on frontend
  const filteredData = useMemo(() => {
    return items.filter((record) => {
      const matchesSearch =
        !appliedName ||
        String(record.name || "")
          .toLowerCase()
          .includes(appliedName.toLowerCase());

      const matchesFilters = Object.keys(filters).every((key) => {
        if (!filters[key]) return true;

        const recordValue = String(record[key] || "").toLowerCase();
        const filterValue = String(filters[key]).toLowerCase();

        return recordValue.includes(filterValue);
      });

      return matchesSearch && matchesFilters;
    });
  }, [items, filters, appliedName]);

  const filteredRows = useMemo(() => {
    return filteredData.map((record) => ({
      ...record,
      id: `${record.employeeid}-${record.entry_date}-${record.entry_time}`,
    }));
  }, [filteredData]);

  const toggleFilter = (field) => {
    setActiveFilter(activeFilter === field ? null : field);
  };

  const handleInputChange = (field, value) => {
    setFilters({ ...filters, [field]: value });
    // Yahan aap API call ya frontend filtering logic add kar sakte hain
  };

  const handleSearch = () => {
    setAppliedName(searchName);
    setPage(1); // ✅ reset page
  };

  const handleReset = () => {
    const today = new Date().toISOString().split("T")[0];

    setSearchName("");
    setAppliedName("");
    setSelectedDate(today);
    setexportFromDate(today);
    setexportToDate(today);

    setFilters({
      employeeid: "",
      name: "",
      officeid: "",
      entry_time: "",
      exit_time: "",
      employee_role: "",
    });
    setExportModalOpen(false);

    setPage(1);
  };

  const handleDateChange = (e) => {
    setSelectedDate(e.target.value);
    
  };
  //export modal state
 
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportfromDate, setexportFromDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [exportToDate, setexportToDate] = useState(
    new Date().toISOString().split("T")[0],
  );


const confirmMonthlyExport = async () => {
  try {
   const response = await attendanceService.getMonthlyAttendance({
      token,
      month: selectedMonth,
    });

     const rows = response.data;

    if (!rows || rows.length === 0) {
      alert("No monthly attendance found.");
      return;
    }

    exportMonthlyCsv(rows, selectedMonth);

  } catch (err) {
    console.error(err);
    alert("Failed to export monthly attendance.");
  }
};

  // Execute distinct independent API endpoint execution matrix for CSV ranges dumps
  const confirmExport = async () => {
    try {
      // Dispatch the thunk to fetch data for the date range
      // const response = await dispatch(
      //   fetchAttendanceByDateThunk({
      //     fromdate: exportfromDate,
      //     todate: exportToDate,
      //   }),
      // ).unwrap();

      const response = await attendanceService.getAttendanceByDate({
        token,
        user,
        from: exportfromDate,
        to: exportToDate,
      });

      console.log("Checking attendance data", response);

      // Response is directly the data array from the thunk
      const exportData = Array.isArray(response) ? response : response?.data || [];
      // console.log("Exporting data:", exportData);

      if (!exportData || exportData.length === 0) {
        alert("No attendance data found for the selected date range.");
        return;
      }

      exportCsv(exportData, "attendance_report");
      setExportModalOpen(false);
    } catch (err) {
      console.error("Export error:", err);
      alert("Failed to export attendance data. Please try again.");
    }
  };

  const totalPages = Math.max(1, Math.ceil(filteredData.length / pageSize));

  const currentPage = Math.min(Math.max(1, page), totalPages);

  const pageRows = filteredData.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const renderHeader = (label, field, inputType = "text") => (
    <th className="px-4 py-3 font-semibold text-white relative">
      <div className="flex items-center justify-between gap-2">
        <span>{label}</span>
        <button
          onClick={() => toggleFilter(field)}
          className="hover:text-gray-300 transition-colors"
        >
          {activeFilter === field ? (
            <FaTimes size={12} />
          ) : (
            <FaFilter size={12} />
          )}
        </button>
      </div>

      {/* Input box jo toggle hoga */}
      {activeFilter === field && (
        <div className="absolute top-full left-0 mt-1 w-full px-2 z-10">
          <input
            type={inputType}
            className="w-full p-1 text-sm text-black rounded border border-gray-300 shadow-lg outline-none focus:ring-2 focus:ring-blue-500"
            placeholder={`Search ${label}...`}
            value={filters[field]}
            onChange={(e) => handleInputChange(field, e.target.value)}
            autoFocus
          />
        </div>
      )}
    </th>
  );


  const isFilterApplied = useMemo(() => {
    const today = new Date().toISOString().split("T")[0];
    const hasDateChanged = selectedDate !== today;
    const hasSearchInput = searchName.trim() !== "";
    const hasAppliedSearch = appliedName.trim() !== "";
    const hasColumnFilters = Object.values(filters).some(
      (val) => val !== undefined && val !== null && String(val).trim() !== ""
    );
    return hasDateChanged || hasSearchInput || hasAppliedSearch || hasColumnFilters;
  }, [selectedDate, searchName, appliedName, filters]);



  return (
    <section className="flex flex-col gap-0 overflow-hidden">
      <div className="flex items-center justify-between">
        <PageTitle
          title="Attendance"
          subtitle="View attendance records with entry and exit photos."
        />

      <div className="flex justify-center mb-2">
     <div className="w-[500px] rounded-xl border border-blue-100 bg-gradient-to-r from-blue-200 via-blue-100 to-gray px-6 py-2 shadow-sm">
    <h4 className="mb-2 text-center text-base font-semibold text-slate-800">
      Monthly Report    
    </h4>

    <div className="flex items-end justify-center gap-2">
      <div>
        <label className="mb-1 pl-1 block  text-[11px] font-medium uppercase tracking-wide text-slate-500">
          Month
        </label>

        <input
          type="month"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="w-36 rounded-lg border border-slate-300 px-4 py-2 text-sm outline-none transition hover:border-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 mr-5"
        />
      </div>

      <button
        type="button"
        onClick={confirmMonthlyExport}
        title={`Export ${selectedMonth} Attendance`}
        className="flex h-10 w-10 items-center justify-center rounded-lg border border-blue-200 bg-white text-blue-600 shadow-sm transition-all duration-200 hover:bg-blue-50"
      >
        <FiDownload size={18} />
      </button>
    </div>
  </div>
</div>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 px-4 py-2 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div
        className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
        style={{ minHeight: "70vh" }}
      >
        {/* Toolbar with Filters */}
        <div className="border-b border-slate-200 px-4 py-3">
          <div className="flex items-end justify-between gap-4 flex-wrap">
            <div className="w-64">
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Employee Name
              </label>
              <input
                type="text"
                placeholder="Search employee..."
                value={searchName}
                onChange={(e) => setSearchName(e.target.value)}
                className="w-full rounded-lg border-[1.5px] border-slate-300 px-3 py-2 text-sm outline-none transition hover:border-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25"
              />
            </div>


            <div className="flex items-end gap-3 flex-wrap">

              <div className="w-40">
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  {/* FROM */}
                  DATE
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={handleDateChange}
                  className="w-full rounded-lg border-[1.5px] border-slate-300 px-3 py-2 text-sm outline-none transition hover:border-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25"
                />
              </div>


              <button
                onClick={handleSearch}
                className="rounded-lg px-4 py-2 text-sm font-bold text-white transition hover:brightness-110"
                style={{ backgroundColor: HEADER_BLUE }}
              >
                Search
              </button>



              <button
                onClick={handleReset}
                className="rounded-lg border-[1.5px] px-4 py-2 text-sm font-bold transition-all duration-200 shadow-sm hover:brightness-95"
                style={
                  isFilterApplied
                    ? { backgroundColor: "#fef2f2", borderColor: "#f43f5e", color: "#e11d48" } // 🔴 Active Red State
                    : { backgroundColor: "#ffffff", borderColor: "#94a3b8", color: "#1e293b" } // ⚪ Default Gray State
                }
              >
                Reset
              </button>

              <button
                type="button"
                className="h-10 w-10 rounded-lg border border-slate-300 bg-white  hover:bg-slate-50 transition-all duration-200 flex items-center justify-center"
                style={{ color: HEADER_BLUE }}
                onClick={() => setExportModalOpen(true)}
                title="Export CSV"
              >
                <FiDownload size={16} />

              </button>

            </div>

          </div>
        </div>

        {/* Table Section */}
       <div className="flex-1 overflow-auto">
  {loading ? (
    <div className="flex items-center justify-center py-8">
      <p className="text-sm text-slate-500">Loading attendance...</p>
    </div>
  ) : (
    <table className="w-full text-left text-sm">
      <thead
        className="sticky top-0 bg-white"
        style={{ backgroundColor: HEADER_BLUE }}
      >
        <tr>
          {renderHeader("Employee ID", "employeeid")}
          {renderHeader("Employee", "name")}
          {renderHeader("Designation", "employee_role")}
          {renderHeader("Office ID", "officeid")}
          {renderHeader("Entry Time", "entry_time", "time")}
          {renderHeader("Exit Time", "exit_time", "time")}
          <th className="px-4 py-3 font-semibold text-white">Hours</th>
          <th className="px-4 py-3 font-semibold text-white">Photos</th>
        </tr>
      </thead>

      <tbody>
        {pageRows.length === 0 ? (
          <tr>
            <td
              colSpan="8"
              className="py-8 text-center text-sm text-slate-500"
            >
              No attendance records found.
            </td>
          </tr>
        ) : (
          pageRows.map((record, idx) => {
            const displayHours =
              record.working_hours &&
              record.working_hours !== "00:00" &&
              record.working_hours !== "00:00:00"
                ? record.working_hours
                : calculateHours(record.entry_time, record.exit_time);

            return (
              <tr
                key={record.id}
                className={`border-t border-slate-100 hover:bg-slate-50 transition ${
                  idx % 2 === 0 ? "bg-white" : "bg-slate-50/50"
                }`}
              >
                <td className="px-4 py-3 text-slate-700">
                  {record.employeeid}
                </td>

                <td className="px-4 py-3 font-medium text-slate-900">
                  {record.name}
                </td>

                <td className="px-4 py-3 font-medium text-slate-900">
                  {record.employee_role || "—"}
                </td>

                <td className="px-4 py-3 font-medium text-slate-900">
                  {record.officeid}
                </td>

                <td className="px-4 py-3 text-slate-700">
                  {formatDate(record.entry_date)} {record.entry_time}
                </td>

                <td className="px-4 py-3 text-slate-700">
                  {record.exit_date
                    ? `${formatDate(record.exit_date)} ${record.exit_time || ""}`
                    : "N/A"}
                </td>

                <td className="px-4 py-3">
                  <span className="inline-block rounded-md bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                    {displayHours || "00:00"} hrs
                  </span>
                </td>

                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    {record.entry_photo && (
                      <a
                        href={record.entry_photo}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Entry Photo"
                      >
                        <img
                          src={record.entry_photo}
                          alt="Entry"
                          className="h-10 w-10 object-cover rounded-md border border-gray-200 hover:scale-105 transition"
                        />
                      </a>
                    )}

                    {record.exit_photo && (
                      <a
                        href={record.exit_photo}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Exit Photo"
                      >
                        <img
                          src={record.exit_photo}
                          alt="Exit"
                          className="h-10 w-10 object-cover rounded-md border border-gray-200 hover:scale-105 transition"
                        />
                      </a>
                    )}
                  </div>
                </td>
              </tr>
            );
          })
        )}
      </tbody>
    </table>
  )}
</div>

        {/* Footer */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 text-sm"
          style={{ backgroundColor: HEADER_BLUE, color: "#fff" }}
        >
          <span>
            {filteredData.length === 0
              ? "No rows"
              : `Showing ${(currentPage - 1) * pageSize + 1}–${Math.min(
                currentPage * pageSize,
                filteredData.length,
              )} of ${filteredData.length}`}
          </span>

          <div className="flex items-center gap-2">
            <select
              value={currentPage}
              onChange={(e) => setPage(Number(e.target.value))}
              className="rounded-md border border-white/30
                bg-white/10
                px-3 py-1.5
                text-xs font-medium
                text-white
                outline-none
                backdrop-blur-sm
                transition-all
                hover:bg-white/20
                focus:border-white
                focus:ring-2
                focus:ring-white/30
                cursor-pointer
                "
            >
              {Array.from({ length: totalPages }, (_, i) => (
                <option key={i + 1} value={i + 1} className="text-black">
                  Page {i + 1}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-white/40 px-3 py-1 text-xs disabled:opacity-40"
            >
              Prev
            </button>

            <span className="text-xs">
              Page {currentPage} / {totalPages}
            </span>

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded border border-white/40 px-3 py-1 text-xs disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
      {/* export model */}
      {exportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
            <h2 className="text-lg font-bold mb-4">Export Attendance Data</h2>

            <input
              type="date"
              value={exportfromDate}
              onChange={(e) => setexportFromDate(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 mb-5"
            />
            <input
              type="date"
              value={exportToDate}
              onChange={(e) => setexportToDate(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 mb-5"
            />

            <div className="flex justify-end gap-3">
              <button
                onClick={() => handleReset()}
                className="px-4 py-2 border rounded-lg"
              >
                Cancel
              </button>

              <button
                onClick={confirmExport}
                className="px-4 py-2 bg-green-600 text-white rounded-lg"
              >
                export
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default AttendancePage;
