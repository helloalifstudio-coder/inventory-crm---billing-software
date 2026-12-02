// ============================================================================
// AGM SHOWROOM SUITE v5.1 — CFO FINANCIAL ENGINE, SMART STAFF CALENDAR,
// DUAL EXECUTIVE BI STUDIO & ORGANIZED BUSINESS DOCUMENT VAULT CONTROLLER
// ============================================================================

let _biSalesChart = null;
let _biProfitChart = null;
let _biDataCache = null;
let _profitPanOffset = 0;
const _profitWindowSize = 10;

let _selectedStaffId = null;
let _selectedCalMonth = new Date().toISOString().slice(0, 7);

// Add view titles for new views
if (typeof VIEW_TITLES !== "undefined") {
    VIEW_TITLES["view-finance"] = "Expenses, Staff Smart Calendar & Wholesale Payables";
    VIEW_TITLES["view-vault"] = "Business Document Vault & File Storage";
}

// Hook into switchView cleanly so switching to Finance or Vault auto-loads data
const _origSwitchView = typeof switchView === "function" ? switchView : null;
if (_origSwitchView) {
    window.switchView = function (viewId) {
        _origSwitchView(viewId);
        if (viewId === "view-finance") {
            initFinanceView();
        } else if (viewId === "view-vault") {
            loadVaultFiles();
        } else if (viewId === "view-dashboard") {
            renderLiveProfitKpis();
            loadExecutiveBiCharts();
        }
    };
}

// ============================================================================
// 1. LIVE DUAL-PROFIT (GROSS MARGIN + NET AFTER ALL EXPENSES) & PAYABLES KPIs
// ============================================================================
async function renderLiveProfitKpis() {
    if (!window.appAPI || !window.appAPI.getFinanceSummary) return;
    try {
        const res = await window.appAPI.getFinanceSummary();
        if (!res || !res.ok || !res.summary) return;
        const f = res.summary;
        STATE.finance = f;

        const grossShare = Number(f.gross_profit_share ?? f.gross_profit_total ?? 0);
        const allExp = Number(f.expenses_all_total ?? f.expenses_paid_total ?? 0);
        const netAfterAll = Number(f.net_profit_after_all_expenses ?? f.net_profit_total ?? (grossShare - allExp));

        // Card 2: Gross Profit Share (Selling Price - Cost Price)
        const grossEl = document.getElementById("kpi-gross-profit");
        const grossSubEl = document.getElementById("kpi-gross-breakdown");
        if (grossEl) {
            grossEl.textContent = fmtINR(grossShare);
            grossEl.style.color = grossShare >= 0 ? "#2563EB" : "#DC2626";
        }
        if (grossSubEl) {
            const gMargin = Number(f.gross_margin_pct || 0);
            grossSubEl.textContent = `Rev ${fmtINR(f.total_sales_lines || 0)} − Cost ${fmtINR(f.total_cost_lines || 0)} (${gMargin}%)`;
        }

        // Card 3: Net Profit (Gross Profit - All Expenses)
        const profitEl = document.getElementById("kpi-live-profit");
        const breakEl = document.getElementById("kpi-profit-breakdown");
        if (profitEl) {
            profitEl.textContent = fmtINR(netAfterAll);
            profitEl.style.color = netAfterAll >= 0 ? "#16A34A" : "#DC2626";
        }
        if (breakEl) {
            breakEl.textContent = `Profit ${fmtINR(grossShare)} − All Exp ${fmtINR(allExp)}`;
        }

        // Card 5: Remaining Expenses & Payables
        const remCountEl = document.getElementById("kpi-remaining-exp-count");
        const remSubEl = document.getElementById("kpi-remaining-exp-sub");
        if (remCountEl) {
            remCountEl.textContent = `${f.total_remaining_count} Pending`;
            remCountEl.style.color = f.total_remaining_count > 0 ? "#DC2626" : "#16A34A";
        }
        if (remSubEl) {
            remSubEl.textContent = `Exp: ${f.pending_expenses_count} (${fmtINR(f.pending_expenses_amount)}) • Wholesale: ${f.pending_wholesale_count} (${fmtINR(f.pending_wholesale_amount)})`;
        }

        const navBadge = document.getElementById("nav-pending-exp-badge");
        if (navBadge) {
            if (f.total_remaining_count > 0) {
                navBadge.textContent = String(f.total_remaining_count);
                navBadge.style.display = "inline-block";
            } else {
                navBadge.style.display = "none";
            }
        }
    } catch (_) {}
}

// ============================================================================
// 1B. SWIPEABLE LEFT-SIDE DUAL-CHART DECK CONTROLLER
// ============================================================================
let _crmBiSlideIdx = 0;

function switchCrmBiSlide(idx) {
    _crmBiSlideIdx = idx === 1 ? 1 : 0;
    const track = document.getElementById("crm-bi-swipe-track");
    if (track) {
        track.classList.remove("dragging");
        track.style.transform = `translateX(-${_crmBiSlideIdx * 50}%)`;
    }
    [0, 1].forEach((i) => {
        const tab = document.getElementById(`crm-bi-tab-${i}`);
        const dot = document.getElementById(`crm-bi-dot-${i}`);
        if (tab) tab.classList.toggle("active", i === _crmBiSlideIdx);
        if (dot) dot.classList.toggle("active", i === _crmBiSlideIdx);
    });
    setTimeout(() => {
        try { if (_biSalesChart) _biSalesChart.resize(); } catch (_) {}
        try { if (_biProfitChart) _biProfitChart.resize(); } catch (_) {}
    }, 340);
}

(function initCrmBiSwipeDeck() {
    const setup = () => {
        const vp = document.getElementById("crm-bi-swipe-viewport");
        const track = document.getElementById("crm-bi-swipe-track");
        if (!vp || !track || vp.dataset.swipeReady === "1") return;
        vp.dataset.swipeReady = "1";

        let startX = 0;
        let startY = 0;
        let dragging = false;
        let deltaX = 0;

        const isInteractiveControl = (el) => {
            if (!el) return false;
            return Boolean(el.closest("input, select, button, option, label"));
        };

        const begin = (x, y, target) => {
            if (isInteractiveControl(target)) return;
            dragging = true;
            startX = x;
            startY = y;
            deltaX = 0;
            track.classList.add("dragging");
        };

        const move = (x, y) => {
            if (!dragging) return;
            deltaX = x - startX;
            const dy = Math.abs(y - startY);
            if (dy > Math.abs(deltaX) && Math.abs(deltaX) < 12) return;
            const basePct = -_crmBiSlideIdx * 50;
            const width = vp.clientWidth || 400;
            const dragPct = (deltaX / width) * 50;
            const clamped = Math.max(-54, Math.min(4, basePct + dragPct));
            track.style.transform = `translateX(${clamped}%)`;
        };

        const end = () => {
            if (!dragging) return;
            dragging = false;
            track.classList.remove("dragging");
            if (deltaX < -42 && _crmBiSlideIdx === 0) {
                switchCrmBiSlide(1);
            } else if (deltaX > 42 && _crmBiSlideIdx === 1) {
                switchCrmBiSlide(0);
            } else {
                switchCrmBiSlide(_crmBiSlideIdx);
            }
        };

        // Touch swipe
        vp.addEventListener("touchstart", (e) => {
            if (e.touches && e.touches[0]) begin(e.touches[0].clientX, e.touches[0].clientY, e.target);
        }, { passive: true });
        vp.addEventListener("touchmove", (e) => {
            if (e.touches && e.touches[0]) move(e.touches[0].clientX, e.touches[0].clientY);
        }, { passive: true });
        vp.addEventListener("touchend", end);

        // Mouse click-and-drag swipe
        vp.addEventListener("mousedown", (e) => {
            if (e.button === 0) begin(e.clientX, e.clientY, e.target);
        });
        window.addEventListener("mousemove", (e) => move(e.clientX, e.clientY));
        window.addEventListener("mouseup", end);

        // Horizontal trackpad wheel swipe
        let wheelLock = false;
        vp.addEventListener("wheel", (e) => {
            if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 28 && !wheelLock) {
                wheelLock = true;
                if (e.deltaX > 0) switchCrmBiSlide(1);
                else switchCrmBiSlide(0);
                setTimeout(() => { wheelLock = false; }, 420);
            }
        }, { passive: true });
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", setup);
    } else {
        setup();
    }
})();

// ============================================================================
// 2. DUAL EXECUTIVE BI STUDIO (SALES VELOCITY + MOVABLE PROFIT VS EXPENSES)
// ============================================================================
function onBiRangeChange() {
    const range = document.getElementById("bi-range-select")?.value || "daily";
    const sEl = document.getElementById("bi-start-date");
    const eEl = document.getElementById("bi-end-date");
    const isCustom = range === "custom";
    if (sEl) sEl.style.display = isCustom ? "inline-block" : "none";
    if (eEl) eEl.style.display = isCustom ? "inline-block" : "none";
    if (isCustom && sEl && !sEl.value) {
        const d = new Date();
        d.setDate(d.getDate() - 14);
        sEl.value = d.toISOString().slice(0, 10);
        if (eEl) eEl.value = new Date().toISOString().slice(0, 10);
    }
    loadExecutiveBiCharts();
}

async function loadExecutiveBiCharts() {
    if (!window.appAPI || !window.appAPI.getBiAnalytics) return;
    if (!document.getElementById("chart-sales-forecast")) return;
    const range = document.getElementById("bi-range-select")?.value || "daily";
    const startDate = document.getElementById("bi-start-date")?.value || "";
    const endDate = document.getElementById("bi-end-date")?.value || "";
    try {
        const res = await window.appAPI.getBiAnalytics({ range, startDate, endDate });
        if (!res || !res.ok) return;
        _biDataCache = res;
        const maxPan = Math.max(0, (res.labels || []).length - _profitWindowSize);
        _profitPanOffset = maxPan; // Default to latest window
        const slider = document.getElementById("bi-profit-pan-slider");
        if (slider) {
            slider.max = String(maxPan);
            slider.value = String(maxPan);
        }
        renderExecutiveBiCharts();
    } catch (_) {}
}

function panProfitChart(delta) {
    if (!_biDataCache) return;
    const maxPan = Math.max(0, (_biDataCache.labels || []).length - _profitWindowSize);
    _profitPanOffset = Math.max(0, Math.min(maxPan, _profitPanOffset + delta));
    const slider = document.getElementById("bi-profit-pan-slider");
    if (slider) slider.value = String(_profitPanOffset);
    renderExecutiveBiCharts();
}

function onProfitSliderInput(val) {
    _profitPanOffset = Number(val || 0);
    renderExecutiveBiCharts();
}

function renderExecutiveBiCharts() {
    if (!_biDataCache || typeof Chart === "undefined") return;
    const d = _biDataCache;
    const palette = ["#0A0A0A", "#2563EB", "#16A34A", "#F59E0B", "#DC2626", "#7C3AED", "#0891B2", "#EA580C", "#4F46E5", "#64748B"];

    // 1. SALES VELOCITY MULTI-CHART
    const salesCanvas = document.getElementById("chart-sales-forecast");
    if (salesCanvas) {
        const existingSales = Chart.getChart(salesCanvas);
        if (existingSales) existingSales.destroy();
        if (_biSalesChart) { try { _biSalesChart.destroy(); } catch (_) {} _biSalesChart = null; }
        // Also clear legacy chart instance if any
        if (typeof salesForecastChart !== "undefined" && salesForecastChart) {
            try { salesForecastChart.destroy(); } catch (_) {}
            salesForecastChart = null;
        }
        const chartType = document.getElementById("bi-chart-type")?.value || "line";
        if (chartType === "pie" || chartType === "doughnut") {
            const src = chartType === "pie" ? (d.categoryBreakdown || []) : (d.paymentBreakdown || []);
            const lbls = src.length ? src.map((x) => x.label) : ["No Sales Yet"];
            const vals = src.length ? src.map((x) => x.total) : [1];
            _biSalesChart = new Chart(salesCanvas, {
                type: chartType,
                data: {
                    labels: lbls,
                    datasets: [{ data: vals, backgroundColor: palette.slice(0, lbls.length), borderWidth: 1, borderColor: "#FFF" }],
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: "right", labels: { boxWidth: 10, font: { size: 10 } } } },
                },
            });
        } else {
            const lbls = d.labels.length ? d.labels : ["No Data"];
            const vals = d.sales.length ? d.sales : [0];
            _biSalesChart = new Chart(salesCanvas, {
                type: chartType,
                data: {
                    labels: lbls,
                    datasets: [{
                        label: "Sales Revenue (₹)",
                        data: vals,
                        borderColor: "#0A0A0A",
                        backgroundColor: chartType === "bar" ? "#0A0A0A" : "rgba(10,10,10,0.08)",
                        borderWidth: 2,
                        tension: 0.3,
                        fill: chartType === "line",
                        borderRadius: chartType === "bar" ? 4 : 0,
                    }],
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        y: { beginAtZero: true, ticks: { font: { size: 10 } } },
                        x: { ticks: { font: { size: 10 } } },
                    },
                },
            });
        }
    }

    // 2. MOVABLE PROFIT VS EXPENSES CHART
    const profCanvas = document.getElementById("chart-profit-vs-expenses");
    if (profCanvas) {
        if (_biProfitChart) { _biProfitChart.destroy(); _biProfitChart = null; }
        const pType = document.getElementById("bi-profit-chart-type")?.value || "bar";
        const totalPts = d.labels.length;
        const start = Math.max(0, Math.min(_profitPanOffset, Math.max(0, totalPts - _profitWindowSize)));
        const end = Math.min(totalPts, start + _profitWindowSize);

        const sliceLabels = totalPts ? d.labels.slice(start, end) : ["No Data"];
        const sliceGross = totalPts ? d.grossProfit.slice(start, end) : [0];
        const sliceExp = totalPts ? d.expenses.slice(start, end) : [0];
        const sliceNet = totalPts ? d.netProfit.slice(start, end) : [0];

        _biProfitChart = new Chart(profCanvas, {
            type: pType,
            data: {
                labels: sliceLabels,
                datasets: [
                    {
                        label: "Gross Profit (₹)",
                        data: sliceGross,
                        backgroundColor: pType === "bar" ? "rgba(22, 163, 74, 0.85)" : "rgba(22, 163, 74, 0.14)",
                        borderColor: "#16A34A",
                        borderWidth: 2,
                        tension: 0.3,
                        fill: pType === "line",
                        borderRadius: 3,
                    },
                    {
                        label: "Expenses (₹)",
                        data: sliceExp,
                        backgroundColor: pType === "bar" ? "rgba(220, 38, 38, 0.82)" : "rgba(220, 38, 38, 0.12)",
                        borderColor: "#DC2626",
                        borderWidth: 2,
                        tension: 0.3,
                        fill: pType === "line",
                        borderRadius: 3,
                    },
                    {
                        label: "Net Profit (₹)",
                        data: sliceNet,
                        type: "line",
                        borderColor: "#2563EB",
                        backgroundColor: "transparent",
                        borderWidth: 2.5,
                        tension: 0.3,
                        pointRadius: 3,
                    },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: "top", labels: { boxWidth: 10, font: { size: 10 } } } },
                scales: {
                    y: { ticks: { font: { size: 10 } } },
                    x: { ticks: { font: { size: 10 } } },
                },
            },
        });
    }
}

// ============================================================================
// 3. EXPENSES, STAFF SMART CALENDAR & WHOLESALE PAYABLES HUB
// ============================================================================
function switchFinanceTab(tabId) {
    document.querySelectorAll("#view-finance .settings-tab").forEach((b) => {
        b.classList.toggle("active", b.getAttribute("data-ftab") === tabId);
    });
    document.querySelectorAll(".finance-tab-pane").forEach((p) => {
        p.style.display = p.id === tabId ? "block" : "none";
    });
    if (tabId === "ftab-expenses") loadExpensesList();
    else if (tabId === "ftab-staff") loadStaffRoster();
    else if (tabId === "ftab-payables") loadPayablesList();
}

function initFinanceView() {
    const expDate = document.getElementById("exp-date");
    if (expDate && !expDate.value) expDate.value = new Date().toISOString().slice(0, 10);
    const calMonth = document.getElementById("cal-month-picker");
    if (calMonth && !calMonth.value) calMonth.value = _selectedCalMonth;
    loadExpensesList();
    loadStaffRoster();
    loadPayablesList();
}

async function submitShopExpense() {
    const payload = {
        title: document.getElementById("exp-title")?.value || "",
        category: document.getElementById("exp-category")?.value || "Shop Maintenance",
        expense_type: (document.getElementById("exp-category")?.value || "").includes("Maintenance") || (document.getElementById("exp-category")?.value || "").includes("Rent") ? "MAINTENANCE" : "DAILY",
        amount: Number(document.getElementById("exp-amount")?.value || 0),
        expense_date: document.getElementById("exp-date")?.value || new Date().toISOString().slice(0, 10),
        status: document.getElementById("exp-status")?.value || "PAID",
        payment_mode: document.getElementById("exp-mode")?.value || "Cash",
        due_date: document.getElementById("exp-due")?.value || null,
        notes: document.getElementById("exp-notes")?.value || "",
    };
    const res = await window.appAPI.saveExpense(payload);
    if (!res || !res.ok) return alert(res?.error || "Could not save expense.");
    document.getElementById("exp-title").value = "";
    document.getElementById("exp-amount").value = "";
    document.getElementById("exp-notes").value = "";
    await loadExpensesList();
    await renderLiveProfitKpis();
}

async function loadExpensesList() {
    const tbody = document.getElementById("exp-list-tbody");
    if (!tbody || !window.appAPI.listExpenses) return;
    const status = document.getElementById("exp-filter-status")?.value || "ALL";
    const res = await window.appAPI.listExpenses({ status });
    const rows = (res && res.expenses) || [];
    if (!rows.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center" style="padding:20px;color:var(--text-muted);">No expenses recorded yet.</td></tr>`;
        return;
    }
    tbody.innerHTML = rows.map((e) => `
        <tr>
            <td class="mono" style="font-size:0.8rem;">${String(e.expense_date || "").slice(0, 10)}</td>
            <td><strong>${escapeHtml(e.title)}</strong><div style="font-size:0.75rem;color:#64748B;">${escapeHtml(e.category)}${e.notes ? " • " + escapeHtml(e.notes) : ""}</div></td>
            <td><span class="badge badge-blue">${escapeHtml(e.payment_mode || "Cash")}</span></td>
            <td class="text-right mono"><strong>${fmtINR(e.amount)}</strong></td>
            <td class="text-center"><span class="badge ${e.status === "PAID" ? "badge-green" : "badge-red"}">${e.status}</span></td>
            <td class="text-right" style="white-space:nowrap;">
                ${e.status === "PENDING" ? `<button type="button" class="btn btn-xs btn-primary" onclick="markExpensePaidUI(${e.id})">&#10003; Mark Paid</button>` : ""}
                <button type="button" class="btn btn-xs btn-danger" onclick="deleteExpenseUI(${e.id})">&times;</button>
            </td>
        </tr>
    `).join("");
}

async function markExpensePaidUI(id) {
    const mode = confirm("Click OK for Cash, or Cancel for Online (UPI/Bank)") ? "Cash" : "Online";
    await window.appAPI.markExpensePaid({ id, payment_mode: mode });
    await loadExpensesList();
    await renderLiveProfitKpis();
}

async function deleteExpenseUI(id) {
    if (!confirm("Delete this expense record?")) return;
    await window.appAPI.deleteExpense(id);
    await loadExpensesList();
    await renderLiveProfitKpis();
}

// ============================================================================
// 4. STAFF ROSTER, SMART CALENDAR & 1-CLICK TICK-MARK SALARY PDF + WHATSAPP
// ============================================================================
async function submitStaffMember() {
    const payload = {
        full_name: document.getElementById("stf-name")?.value || "",
        role: document.getElementById("stf-role")?.value || "Sales Executive",
        phone: document.getElementById("stf-phone")?.value || "",
        monthly_salary: Number(document.getElementById("stf-salary")?.value || 0),
    };
    const res = await window.appAPI.saveStaff(payload);
    if (!res || !res.ok) return alert(res?.error || "Could not add staff.");
    ["stf-name", "stf-role", "stf-phone", "stf-salary"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = "";
    });
    await loadStaffRoster();
}

let _staffRosterCache = [];
let _staffActiveSubTab = "profile";
let _staffEditingProfile = false;

async function loadStaffRoster() {
    const host = document.getElementById("staff-roster-list");
    if (!host || !window.appAPI.listStaff) return;
    const res = await window.appAPI.listStaff();
    _staffRosterCache = (res && res.staff) || [];
    renderStaffRosterFromCache();
}

function renderStaffRosterFromCache() {
    const host = document.getElementById("staff-roster-list");
    if (!host) return;
    const list = _staffRosterCache || [];
    if (!list.length) {
        host.innerHTML = `<div style="text-align:center;padding:24px;color:var(--text-muted);font-size:0.84rem;">No staff members added yet.</div>`;
        return;
    }
    const presentCnt = list.filter((s) => s.today_status === "PRESENT" || s.today_status === "HALF_DAY").length;
    const pillStyle = (cur, target, color) => cur === target
        ? `background:${color};color:#FFF;border:1.5px solid ${color};font-weight:800;`
        : `background:#FFFFFF;color:#475569;border:1px solid #CBD5E1;font-weight:700;`;

    host.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:8px 10px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:8px;margin-bottom:4px;">
            <span style="font-size:0.78rem;font-weight:800;color:#0F172A;">Present Today: <span style="color:#16A34A;">${presentCnt} / ${list.length}</span></span>
            <button type="button" class="btn btn-xs btn-dark" onclick="markAllStaffPresentToday()" title="Mark every staff member Present for today">All Present</button>
        </div>
    ` + list.map((s) => {
        const isSel = Number(_selectedStaffId) === Number(s.id);
        const isPaid = s.cur_month_status === "PAID";
        const tst = s.today_status || "UNMARKED";
        return `
        <div onclick="openStaffCalendar(${s.id})" style="cursor:pointer;padding:10px;border:1.5px solid ${isSel ? "#2563EB" : "#E2E8F0"};border-radius:8px;background:${isSel ? "#EFF6FF" : "#FFF"};">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <strong style="font-size:0.9rem;color:#0F172A;">${escapeHtml(s.full_name)}</strong>
                <span class="badge ${isPaid ? "badge-green" : "badge-amber"}">${isPaid ? "✓ PAID" : "PENDING"}</span>
            </div>
            <div style="font-size:0.76rem;color:#64748B;margin-top:2px;">${escapeHtml(s.role)} &bull; ${escapeHtml(s.phone || "No phone")}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;gap:6px;">
                <div style="display:inline-flex;align-items:center;gap:4px;" onclick="event.stopPropagation()">
                    <span style="font-size:0.68rem;font-weight:700;color:#64748B;margin-right:2px;">Today:</span>
                    <button type="button" onclick="quickMarkStaffToday(${s.id}, 'PRESENT')" title="Mark Present Today" style="width:26px;height:24px;border-radius:5px;cursor:pointer;font-size:0.72rem;${pillStyle(tst, "PRESENT", "#16A34A")}">P</button>
                    <button type="button" onclick="quickMarkStaffToday(${s.id}, 'HALF_DAY')" title="Mark Half Day Today" style="width:26px;height:24px;border-radius:5px;cursor:pointer;font-size:0.72rem;${pillStyle(tst, "HALF_DAY", "#D97706")}">H</button>
                    <button type="button" onclick="quickMarkStaffToday(${s.id}, 'ABSENT')" title="Mark Absent Today" style="width:26px;height:24px;border-radius:5px;cursor:pointer;font-size:0.72rem;${pillStyle(tst, "ABSENT", "#DC2626")}">A</button>
                </div>
                <span class="mono" style="font-weight:800;font-size:0.82rem;color:#0F172A;">${fmtINR(s.monthly_salary)}</span>
            </div>
        </div>`;
    }).join("");
}

async function quickMarkStaffToday(staffId, status) {
    const todayStr = new Date().toISOString().slice(0, 10);
    // 0ms optimistic UI update — ZERO lag!
    const target = _staffRosterCache.find((s) => Number(s.id) === Number(staffId));
    if (target) target.today_status = status;
    renderStaffRosterFromCache();

    await window.appAPI.setStaffAttendance({ staffId: Number(staffId), attDate: todayStr, status, advanceTaken: 0 });
    if (Number(_selectedStaffId) === Number(staffId)) {
        openStaffCalendar(staffId);
    }
}

async function markAllStaffPresentToday() {
    const todayStr = new Date().toISOString().slice(0, 10);
    for (const s of _staffRosterCache) {
        s.today_status = "PRESENT";
    }
    renderStaffRosterFromCache();
    await Promise.all(_staffRosterCache.map((s) =>
        window.appAPI.setStaffAttendance({ staffId: Number(s.id), attDate: todayStr, status: "PRESENT", advanceTaken: 0 })
    ));
    if (typeof showToast === "function") showToast(`Marked all ${_staffRosterCache.length} staff Present for today.`, "success");
    if (_selectedStaffId) openStaffCalendar(_selectedStaffId);
}

async function deleteStaffUI(id) {
    if (!confirm("Permanently delete this staff member and their attendance records?")) return;
    const res = await window.appAPI.deleteStaff(id);
    if (!res || !res.ok) return showToast((res && res.error) || "Could not delete staff member.", "error");
    if (Number(_selectedStaffId) === Number(id)) {
        _selectedStaffId = null;
        _staffEditingProfile = false;
        const host = document.getElementById("staff-calendar-host");
        if (host) host.innerHTML = `<div style="text-align:center;padding:42px;color:var(--text-muted);">Select a staff member on the left to view their profile, salary history, or attendance calendar.</div>`;
        const titleEl = document.getElementById("cal-staff-title");
        if (titleEl) titleEl.textContent = "Staff Profile & Attendance Calendar";
    }
    showToast("Staff member deleted & synced.", "success");
    await loadStaffRoster();
    await renderLiveProfitKpis();
}

function shiftStaffCalMonth(delta) {
    const picker = document.getElementById("cal-month-picker");
    const cur = (picker && picker.value) || _selectedCalMonth;
    const [yr, mo] = cur.split("-").map(Number);
    const d = new Date(yr, mo - 1 + delta, 1);
    _selectedCalMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    if (picker) picker.value = _selectedCalMonth;
    reloadSelectedStaffCalendar();
}

function reloadSelectedStaffCalendar() {
    const picker = document.getElementById("cal-month-picker");
    if (picker && picker.value) _selectedCalMonth = picker.value;
    if (_selectedStaffId) openStaffCalendar(_selectedStaffId);
}

let _selectedCalDate = new Date().toISOString().slice(0, 10);
let _calAttMapCache = {};

async function openStaffCalendar(staffId) {
    const prevId = _selectedStaffId;
    _selectedStaffId = Number(staffId);
    if (prevId !== _selectedStaffId) _staffEditingProfile = false;
    renderStaffRosterFromCache();

    const picker = document.getElementById("cal-month-picker");
    if (picker && picker.value) _selectedCalMonth = picker.value;

    const res = await window.appAPI.getStaffCalendar({ staffId: _selectedStaffId, month: _selectedCalMonth });
    if (!res || !res.ok) return;
    const { staff, month, daysInMonth, attMap, summary, salaryRecord, salaryHistory } = res;
    _calAttMapCache = attMap || {};

    const todayKey = new Date().toISOString().slice(0, 10);
    if (!_selectedCalDate || !_selectedCalDate.startsWith(month)) {
        _selectedCalDate = todayKey.startsWith(month) ? todayKey : `${month}-01`;
    }

    const titleEl = document.getElementById("cal-staff-title");
    if (titleEl) titleEl.textContent = `${staff.full_name} — Staff Profile & Payroll (${month})`;

    const selRec = _calAttMapCache[_selectedCalDate] || { status: "UNMARKED", advance_taken: 0 };
    const selStatus = selRec.status || "UNMARKED";
    const selAdv = Number(selRec.advance_taken || 0);
    const selDateLabel = new Date(_selectedCalDate + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

    const [yr, mo] = month.split("-").map(Number);
    const firstDow = new Date(yr, mo - 1, 1).getDay();
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    let gridCells = dayNames.map((dn) => `<div style="text-align:center;font-weight:800;font-size:0.72rem;color:#64748B;padding:4px;">${dn}</div>`).join("");
    for (let i = 0; i < firstDow; i++) gridCells += `<div></div>`;

    for (let d = 1; d <= daysInMonth; d++) {
        const key = `${month}-${String(d).padStart(2, "0")}`;
        const isFuture = key > todayKey;
        const rec = _calAttMapCache[key] || { status: "UNMARKED", advance_taken: 0 };
        const st = rec.status || "UNMARKED";
        const isToday = key === todayKey;
        const isSelected = key === _selectedCalDate;
        const colors = {
            PRESENT: { bg: "#ECFDF5", border: "#86EFAC", txt: "#15803D", tag: "Present" },
            HALF_DAY: { bg: "#FFFBEB", border: "#FDE68A", txt: "#B45309", tag: "Half" },
            ABSENT: { bg: "#FEF2F2", border: "#FCA5A5", txt: "#B91C1C", tag: "Absent" },
            HOLIDAY: { bg: "#EFF6FF", border: "#BFDBFE", txt: "#1D4ED8", tag: "Off" },
            UNMARKED: { bg: isFuture ? "#F8FAFC" : "#FFFFFF", border: "#E2E8F0", txt: "#94A3B8", tag: "—" },
        };
        const c = colors[st] || colors.UNMARKED;
        const borderStyle = isSelected
            ? "2px solid #2563EB;box-shadow:0 0 0 2px rgba(37,99,235,0.22);"
            : isToday
                ? "2px solid #0F172A;"
                : `1px solid ${c.border};`;
        gridCells += `
        <div onclick="selectStaffCalDate('${key}')"
             style="cursor:pointer;background:${c.bg};border:${borderStyle};border-radius:7px;padding:6px 4px;text-align:center;user-select:none;position:relative;opacity:${isFuture && st === "UNMARKED" ? "0.6" : "1"};">
            ${isToday ? `<span style="position:absolute;top:2px;right:3px;font-size:0.55rem;font-weight:900;background:#2563EB;color:#FFF;padding:1px 4px;border-radius:3px;">TODAY</span>` : ""}
            <div style="font-weight:800;font-size:0.84rem;color:#0F172A;">${d}</div>
            <div style="font-size:0.68rem;font-weight:700;color:${c.txt};margin-top:1px;">${c.tag}</div>
            ${Number(rec.advance_taken) > 0 ? `<div style="font-size:0.64rem;color:#DC2626;font-weight:700;">-₹${rec.advance_taken}</div>` : ""}
        </div>`;
    }

    const isPaid = salaryRecord && salaryRecord.status === "PAID";
    const curMode = (salaryRecord && salaryRecord.payment_mode) || "Cash";
    const btnActive = (st, bg) => selStatus === st
        ? `background:${bg};color:#FFF;border:2px solid ${bg};font-weight:800;`
        : `background:#FFFFFF;color:#334155;border:1px solid #CBD5E1;font-weight:600;`;
    const subTabBtn = (id, label) => {
        const active = _staffActiveSubTab === id;
        return `<button type="button" onclick="_staffActiveSubTab='${id}';openStaffCalendar(${staff.id})" style="height:30px;padding:0 12px;border-radius:6px;border:1px solid ${active ? "#0F172A" : "#CBD5E1"};background:${active ? "#0F172A" : "#FFF"};color:${active ? "#FFF" : "#334155"};font-weight:700;font-size:0.78rem;cursor:pointer;">${label}</button>`;
    };

    const histRows = (salaryHistory || []).length
        ? (salaryHistory || []).map((h) => `
            <tr>
                <td class="mono"><strong>${escapeHtml(h.salary_month || "")}</strong></td>
                <td class="mono" style="font-weight:800;">${fmtINR(h.amount)}</td>
                <td><span class="badge badge-blue">${escapeHtml(h.payment_mode || "Cash")}</span></td>
                <td><span class="badge ${h.status === "PAID" ? "badge-green" : "badge-amber"}">${escapeHtml(h.status)}</span></td>
                <td class="text-right">${h.pdf_path ? `<button type="button" class="btn btn-xs" onclick="openVaultFileUI('${escapeHtml(h.pdf_path)}')">Open PDF</button>` : "—"}</td>
            </tr>`).join("")
        : `<tr><td colspan="5" class="text-center" style="padding:14px;color:#64748B;">No past salary slips recorded yet.</td></tr>`;

    const profileEditHtml = _staffEditingProfile ? `
        <div style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:8px;padding:12px;margin-bottom:12px;">
            <div style="font-weight:800;font-size:0.84rem;margin-bottom:8px;">Edit Staff Profile Details</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <div class="field"><label>Full Name</label><input type="text" id="edit-staff-name" class="input" value="${escapeHtml(staff.full_name || "")}" /></div>
                <div class="field"><label>Role / Designation</label><input type="text" id="edit-staff-role" class="input" value="${escapeHtml(staff.role || "")}" /></div>
                <div class="field"><label>Mobile Number (WhatsApp)</label><input type="text" id="edit-staff-phone" class="input mono" value="${escapeHtml(staff.phone || "")}" /></div>
                <div class="field"><label>Monthly Salary (₹)</label><input type="number" id="edit-staff-salary" class="input mono" value="${Number(staff.monthly_salary || 0)}" /></div>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:6px;margin-top:10px;">
                <button type="button" class="btn btn-xs" onclick="_staffEditingProfile=false;openStaffCalendar(${staff.id})">Cancel</button>
                <button type="button" class="btn btn-xs btn-dark" onclick="saveEditedStaffProfile(${staff.id})">Save Profile</button>
            </div>
        </div>` : "";

    document.getElementById("staff-calendar-host").innerHTML = `
        <!-- STAFF PROFILE HEADER + EDIT BUTTON + SUB-TABS -->
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:10px;padding:12px 14px;margin-bottom:10px;">
            <div>
                <div style="font-size:1.05rem;font-weight:900;color:#0F172A;">${escapeHtml(staff.full_name)} <span style="font-size:0.78rem;font-weight:600;color:#64748B;">(${escapeHtml(staff.role)})</span></div>
                <div style="font-size:0.8rem;color:#475569;margin-top:2px;">Phone: <strong class="mono">${escapeHtml(staff.phone || "Not set")}</strong> &bull; Salary: <strong class="mono">${fmtINR(staff.monthly_salary)}/mo</strong> &bull; Lifetime Paid: <strong class="mono" style="color:#16A34A;">${fmtINR(summary.lifetimePaid || 0)}</strong></div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn btn-xs" onclick="_staffEditingProfile=!_staffEditingProfile;openStaffCalendar(${staff.id})">${_staffEditingProfile ? "Close Edit" : "Edit Profile"}</button>
                <button type="button" class="btn btn-xs btn-danger" onclick="deleteStaffUI(${staff.id})">Remove</button>
            </div>
        </div>
        ${profileEditHtml}

        <div style="display:flex;gap:6px;margin-bottom:10px;">
            ${subTabBtn("profile", "Profile & Salary History")}
            ${subTabBtn("calendar", "Attendance Calendar (Optional)")}
        </div>

        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;background:#F8FAFC;border:1px solid var(--border);border-radius:8px;padding:10px;text-align:center;margin-bottom:12px;">
            <div><div style="font-size:0.7rem;color:#64748B;">Present</div><strong style="color:#16A34A;">${summary.presentDays}</strong></div>
            <div><div style="font-size:0.7rem;color:#64748B;">Half Days</div><strong style="color:#D97706;">${summary.halfDays}</strong></div>
            <div><div style="font-size:0.7rem;color:#64748B;">Absent</div><strong style="color:#DC2626;">${summary.absentDays}</strong></div>
            <div><div style="font-size:0.7rem;color:#64748B;">Advances</div><strong class="mono" style="color:#DC2626;">-${fmtINR(summary.totalAdvances)}</strong></div>
            <div><div style="font-size:0.7rem;color:#64748B;">Net Payable</div><strong class="mono" style="color:#0A0A0A;font-size:0.95rem;">${fmtINR(summary.netPayable)}</strong></div>
        </div>

        ${_staffActiveSubTab === "calendar" ? `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:8px;padding:10px 12px;margin-bottom:10px;">
                <div style="font-size:0.84rem;font-weight:800;color:#0F172A;">
                    Selected: <span style="color:#2563EB;">${selDateLabel}</span>${_selectedCalDate === todayKey ? ` <span style="background:#DBEAFE;color:#1D4ED8;padding:1px 6px;border-radius:4px;font-size:0.7rem;">TODAY</span>` : ""}
                </div>
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <button type="button" onclick="setSelectedStaffDayStatus('PRESENT')" style="height:30px;padding:0 10px;border-radius:6px;cursor:pointer;font-size:0.78rem;${btnActive("PRESENT", "#16A34A")}">✓ Present</button>
                    <button type="button" onclick="setSelectedStaffDayStatus('HALF_DAY')" style="height:30px;padding:0 10px;border-radius:6px;cursor:pointer;font-size:0.78rem;${btnActive("HALF_DAY", "#D97706")}">½ Half Day</button>
                    <button type="button" onclick="setSelectedStaffDayStatus('ABSENT')" style="height:30px;padding:0 10px;border-radius:6px;cursor:pointer;font-size:0.78rem;${btnActive("ABSENT", "#DC2626")}">✕ Absent</button>
                    <button type="button" onclick="setSelectedStaffDayStatus('HOLIDAY')" style="height:30px;padding:0 10px;border-radius:6px;cursor:pointer;font-size:0.78rem;${btnActive("HOLIDAY", "#2563EB")}">○ Paid Off</button>
                    <div style="display:inline-flex;align-items:center;gap:4px;margin-left:6px;padding-left:8px;border-left:1px solid #CBD5E1;">
                        <span style="font-size:0.75rem;font-weight:700;color:#475569;">Adv ₹:</span>
                        <input type="number" id="cal-sel-advance" class="input mono" value="${selAdv}" min="0" style="width:70px;height:30px;font-size:0.8rem;padding:0 6px;" />
                        <button type="button" class="btn btn-xs btn-dark" style="height:30px;" onclick="saveSelectedStaffDayAdvance()">Save</button>
                    </div>
                </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:5px;margin-bottom:12px;">${gridCells}</div>
        ` : `
            <div style="border:1px solid #E2E8F0;border-radius:8px;overflow:hidden;margin-bottom:12px;">
                <div style="padding:8px 12px;background:#F8FAFC;border-bottom:1px solid #E2E8F0;font-weight:800;font-size:0.8rem;color:#0F172A;">Monthly Salary Slips History</div>
                <table class="data-grid">
                    <thead><tr><th>Month</th><th>Paid Amount</th><th>Mode</th><th>Status</th><th class="text-right">Receipt</th></tr></thead>
                    <tbody>${histRows}</tbody>
                </table>
            </div>
        `}

        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;background:#FFFFFF;color:#0F172A;border:1px solid #CBD5E1;box-shadow:0 2px 8px rgba(15,23,42,0.06);border-radius:10px;padding:14px 16px;flex-wrap:wrap;">
            <div>
                <div style="font-size:0.72rem;font-weight:700;color:#64748B;text-transform:uppercase;letter-spacing:0.4px;">Monthly Salary Settlement (${month})</div>
                <div style="font-size:1.2rem;font-weight:900;color:#0F172A;margin-top:2px;" class="mono">${fmtINR(summary.netPayable)}</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <select id="staff-pay-mode" class="select" style="height:36px;width:130px;background:#F8FAFC;color:#0F172A;border:1px solid #CBD5E1;font-weight:700;">
                    <option value="Cash" ${curMode === "Cash" ? "selected" : ""}>Cash</option>
                    <option value="Online" ${curMode === "Online" ? "selected" : ""}>Online (UPI)</option>
                </select>
                <button type="button" id="btn-staff-tick-pay" onclick="tickPayStaffSalary(${staff.id}, '${month}')"
                    style="height:36px;padding:0 16px;border-radius:7px;border:1px solid ${isPaid ? "#16A34A" : "#0F172A"};background:${isPaid ? "#16A34A" : "#0F172A"};color:#FFFFFF;font-weight:700;font-size:0.84rem;cursor:pointer;display:inline-flex;align-items:center;gap:7px;">
                    <span style="font-size:15px;">${isPaid ? "☑" : "☐"}</span>
                    <span>${isPaid ? "Done • Paid (" + curMode + ") — Resend PDF" : "Mark Done & Send PDF on WhatsApp"}</span>
                </button>
                ${salaryRecord && salaryRecord.pdf_path ? `<button type="button" class="btn btn-xs" style="height:36px;padding:0 12px;background:#F1F5F9;color:#0F172A;border:1px solid #CBD5E1;font-weight:700;" onclick="openVaultFileUI('${escapeHtml(salaryRecord.pdf_path)}')">Open PDF Slip</button>` : ""}
            </div>
        </div>
    `;
}

async function saveEditedStaffProfile(staffId) {
    const payload = {
        id: Number(staffId),
        full_name: document.getElementById("edit-staff-name")?.value || "",
        role: document.getElementById("edit-staff-role")?.value || "Sales Executive",
        phone: document.getElementById("edit-staff-phone")?.value || "",
        monthly_salary: Number(document.getElementById("edit-staff-salary")?.value || 0),
    };
    const res = await window.appAPI.saveStaff(payload);
    if (!res || !res.ok) return showToast((res && res.error) || "Failed to update staff profile.", "error");
    _staffEditingProfile = false;
    showToast("Staff profile updated!", "success");
    await loadStaffRoster();
    await openStaffCalendar(staffId);
}

function selectStaffCalDate(dateKey) {
    _selectedCalDate = dateKey;
    if (_selectedStaffId) openStaffCalendar(_selectedStaffId);
}

async function setSelectedStaffDayStatus(newStatus) {
    if (!_selectedStaffId || !_selectedCalDate) return;
    const curAdv = Number(document.getElementById("cal-sel-advance")?.value || (_calAttMapCache[_selectedCalDate]?.advance_taken) || 0);
    await window.appAPI.setStaffAttendance({ staffId: _selectedStaffId, attDate: _selectedCalDate, status: newStatus, advanceTaken: curAdv });
    await openStaffCalendar(_selectedStaffId);
}

async function saveSelectedStaffDayAdvance() {
    if (!_selectedStaffId || !_selectedCalDate) return;
    const curSt = (_calAttMapCache[_selectedCalDate] && _calAttMapCache[_selectedCalDate].status) || "PRESENT";
    const adv = Math.max(0, Number(document.getElementById("cal-sel-advance")?.value || 0));
    await window.appAPI.setStaffAttendance({ staffId: _selectedStaffId, attDate: _selectedCalDate, status: curSt, advanceTaken: adv });
    if (typeof showToast === "function") showToast(`Saved ₹${adv} advance for ${_selectedCalDate}.`, "success");
    await openStaffCalendar(_selectedStaffId);
}

async function cycleStaffDay(attDate, currentStatus, currentAdv) {
    const order = ["PRESENT", "HALF_DAY", "ABSENT", "HOLIDAY"];
    const next = order[(order.indexOf(currentStatus) + 1) % order.length];
    await window.appAPI.setStaffAttendance({ staffId: _selectedStaffId, attDate, status: next, advanceTaken: currentAdv });
    await openStaffCalendar(_selectedStaffId);
}

async function promptStaffAdvance(attDate, currentStatus, currentAdv) {
    const raw = prompt(`Enter Salary Advance taken on ${attDate} (₹):`, String(currentAdv || 0));
    if (raw === null) return;
    await window.appAPI.setStaffAttendance({ staffId: _selectedStaffId, attDate, status: currentStatus, advanceTaken: Number(raw || 0) });
    await openStaffCalendar(_selectedStaffId);
}

async function tickPayStaffSalary(staffId, month) {
    const mode = document.getElementById("staff-pay-mode")?.value || "Cash";
    const btn = document.getElementById("btn-staff-tick-pay");
    if (btn) { btn.disabled = true; btn.innerHTML = "Generating PDF & Sending WhatsApp..."; }
    const pill = typeof showBgJobPill === "function" ? showBgJobPill(`Paying ${month} salary (${mode}) & sending PDF slip on WhatsApp...`) : null;
    try {
        const res = await window.appAPI.payStaffMonthlySalary({ staffId, month, paymentMode: mode });
        if (pill) pill.remove();
        if (!res || !res.ok) {
            alert("Salary payment error: " + (res?.error || "Unknown error"));
        } else {
            const waMsg = res.waResult && res.waResult.message ? res.waResult.message : "Sent";
            alert(`✓ Salary Paid (${fmtINR(res.netPaid)} via ${mode})\n• Deducted from Live Net Profit\n• Monthly PDF Slip saved in Document Vault\n• WhatsApp: ${waMsg}`);
        }
        await openStaffCalendar(staffId);
        await renderLiveProfitKpis();
        await loadExecutiveBiCharts();
    } finally {
        if (pill) pill.remove();
        if (btn) btn.disabled = false;
    }
}

// ============================================================================
// 5. WHOLESALE SHOP PENDING BILLS (ACCOUNTS PAYABLE)
// ============================================================================
async function submitWholesaleBill() {
    const payload = {
        supplier_name: document.getElementById("pay-vendor")?.value || "",
        invoice_no: document.getElementById("pay-inv")?.value || "",
        due_date: document.getElementById("pay-due")?.value || null,
        garment_summary: document.getElementById("pay-summary")?.value || "",
        total_amount: Number(document.getElementById("pay-total")?.value || 0),
        amount_paid: Number(document.getElementById("pay-paid")?.value || 0),
        payment_mode: document.getElementById("pay-mode")?.value || "Cash",
    };
    const res = await window.appAPI.savePayable(payload);
    if (!res || !res.ok) return alert(res?.error || "Could not add wholesale bill.");
    ["pay-vendor", "pay-inv", "pay-summary", "pay-total"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = "";
    });
    if (document.getElementById("pay-paid")) document.getElementById("pay-paid").value = "0";
    await loadPayablesList();
    await renderLiveProfitKpis();
}

async function loadPayablesList() {
    const tbody = document.getElementById("payables-list-tbody");
    if (!tbody || !window.appAPI.listPayables) return;
    const res = await window.appAPI.listPayables();
    const rows = (res && res.payables) || [];
    if (!rows.length) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center" style="padding:20px;color:var(--text-muted);">No wholesale shop bills recorded yet.</td></tr>`;
        return;
    }
    tbody.innerHTML = rows.map((p) => {
        const bal = Number(p.balance_pending ?? (Number(p.total_amount || 0) - Number(p.amount_paid || 0)));
        const st = p.payment_status || (bal <= 0 ? "PAID" : "PENDING");
        return `
        <tr>
            <td><strong>${escapeHtml(p.vendor_name)}</strong><div class="mono" style="font-size:0.74rem;color:#64748B;">Inv: ${escapeHtml(p.invoice_no || p.grn_no)}${p.due_date ? " • Due: " + String(p.due_date).slice(0, 10) : ""}</div></td>
            <td style="font-size:0.8rem;">${escapeHtml(p.garment_summary || p.remarks || "—")}</td>
            <td class="text-right mono">${fmtINR(p.total_amount)}</td>
            <td class="text-right mono" style="color:#16A34A;">${fmtINR(p.amount_paid || 0)}</td>
            <td class="text-right mono" style="color:${bal > 0 ? "#DC2626" : "#16A34A"};font-weight:800;">${fmtINR(bal)}</td>
            <td class="text-center"><span class="badge ${st === "PAID" ? "badge-green" : st === "PARTIAL" ? "badge-amber" : "badge-red"}">${st}</span></td>
            <td class="text-right" style="white-space:nowrap;">
                ${bal > 0 ? `<button type="button" class="btn btn-xs btn-primary" onclick="payWholesaleBalanceUI(${p.id}, ${bal})">Pay Balance</button>` : `<span style="color:#16A34A;font-weight:700;font-size:0.78rem;margin-right:4px;">✓ Settled</span>`}
                <button type="button" class="btn btn-xs btn-danger" onclick="deletePayableUI(${p.id})">Delete</button>
            </td>
        </tr>`;
    }).join("");
}

async function deletePayableUI(id) {
    if (!confirm("Permanently delete this wholesale shop bill?")) return;
    const res = await window.appAPI.deletePayable(id);
    if (!res || !res.ok) return showToast((res && res.error) || "Could not delete wholesale bill.", "error");
    showToast("Wholesale bill deleted & synced.", "success");
    await loadPayablesList();
    await renderLiveProfitKpis();
}

async function payWholesaleBalanceUI(id, remainingBal) {
    const amtStr = prompt(`Enter payment amount to wholesaler (Pending: ${fmtINR(remainingBal)}):`, String(remainingBal));
    if (!amtStr) return;
    const amount = Number(amtStr);
    if (!amount || amount <= 0) return alert("Enter a valid positive amount.");
    const mode = confirm("Click OK for Cash, or Cancel for Online (UPI/Bank)") ? "Cash" : "Online";
    const res = await window.appAPI.recordPayablePayment({ id, amount, payment_mode: mode });
    if (!res || !res.ok) return alert(res?.error || "Payment failed.");
    await loadPayablesList();
    await renderLiveProfitKpis();
}

// ============================================================================
// 6. ORGANIZED BUSINESS DOCUMENT VAULT & FILE STORAGE
// ============================================================================
function fmtFileSize(bytes) {
    const b = Number(bytes || 0);
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

async function loadVaultFiles() {
    const tbody = document.getElementById("vault-files-tbody");
    if (!tbody || !window.appAPI.listVaultFiles) return;
    const category = document.getElementById("vault-cat-filter")?.value || "ALL";
    const query = document.getElementById("vault-search")?.value || "";
    const res = await window.appAPI.listVaultFiles({ category, query });
    if (!res || !res.ok) return;

    const badge = document.getElementById("vault-stats-badge");
    if (badge && res.stats) {
        badge.textContent = `${res.stats.total_files} Files • ${fmtFileSize(res.stats.total_bytes)}`;
    }
    const rows = res.files || [];
    if (!rows.length) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center" style="padding:32px;color:var(--text-muted);">No files stored in this folder yet. Click <strong>+ Upload PDFs / Images</strong> to store business documents safely.</td></tr>`;
        return;
    }
    const catLabels = {
        customer_bills: "Customer Bill PDFs",
        staff_slips: "Staff Salary Slips",
        wholesale_bills: "Wholesale Bills",
        garment_photos: "Garment Photos",
        shop_expenses: "Shop Expense Bills",
        legal_other: "Legal & Other Docs",
    };
    tbody.innerHTML = rows.map((f) => `
        <tr>
            <td><strong>${escapeHtml(f.title)}</strong><div class="mono" style="font-size:0.74rem;color:#64748B;">${escapeHtml(f.original_name)}</div></td>
            <td><span class="badge badge-blue">${escapeHtml(catLabels[f.category] || f.category)}</span></td>
            <td style="font-size:0.78rem;color:#475569;">${escapeHtml(f.linked_ref || f.tags || "—")}</td>
            <td class="text-center"><span class="badge badge-mono-solid mono">${escapeHtml((f.file_ext || "FILE").toUpperCase())}</span></td>
            <td class="text-right mono">${fmtFileSize(f.file_size_bytes)}</td>
            <td class="mono" style="font-size:0.78rem;">${fmtDate(f.created_at)}</td>
            <td class="text-right" style="white-space:nowrap;">
                <button type="button" class="btn btn-xs btn-dark" onclick="openVaultFileUI('${escapeHtml(f.stored_rel_path)}')">Open</button>
                <button type="button" class="btn btn-xs" onclick="showVaultFolderUI('${escapeHtml(f.stored_rel_path)}')">Folder</button>
                <button type="button" class="btn btn-xs btn-danger" onclick="deleteVaultFileUI(${f.id})">&times;</button>
            </td>
        </tr>
    `).join("");
}

async function triggerVaultUpload() {
    const cat = document.getElementById("vault-cat-filter")?.value;
    const category = cat && cat !== "ALL" ? cat : "legal_other";
    const title = prompt("Optional Document Title / Label (leave blank to use filename):", "") || "";
    const res = await window.appAPI.uploadVaultFiles({ category, title });
    if (res && res.ok) {
        await loadVaultFiles();
    }
}

async function openVaultFileUI(relPath) {
    const res = await window.appAPI.openVaultFile(relPath);
    if (res && !res.ok) alert(res.error || "Could not open file.");
}

async function showVaultFolderUI(relPath) {
    await window.appAPI.showVaultFileInFolder(relPath);
}

async function deleteVaultFileUI(id) {
    if (!confirm("Permanently remove this file from the Business Document Vault?")) return;
    await window.appAPI.deleteVaultFile(id);
    await loadVaultFiles();
}

// Auto-refresh CFO KPIs & BI Charts whenever refreshAll() completes or on initial boot
const _origRefreshAllForCfo = typeof refreshAll === "function" ? refreshAll : null;
if (_origRefreshAllForCfo) {
    window.refreshAll = async function () {
        await _origRefreshAllForCfo();
        renderLiveProfitKpis();
        if (document.getElementById("view-dashboard")?.classList.contains("active")) {
            loadExecutiveBiCharts();
        }
    };
}

// ============================================================================
// v5.5 SMART CUSTOMER DELETE, QUICK EDIT RECEIPT & FLEXIBLE BUSINESS RULES
// ============================================================================
function openDeleteCustomerModal(custId) {
    const cust = STATE.selectedCustomer && Number(STATE.selectedCustomer.id) === Number(custId)
        ? STATE.selectedCustomer
        : (STATE.custRows || []).find((c) => Number(c.id) === Number(custId));
    const name = (cust && cust.full_name) || `Customer #${custId}`;
    const visits = (cust && cust.total_visits) || 0;
    const spent = (cust && cust.total_spent) || 0;
    const idEl = document.getElementById("del-cust-id");
    const sumEl = document.getElementById("del-cust-summary");
    if (idEl) idEl.value = String(custId);
    if (sumEl) {
        sumEl.innerHTML = `Choose how you want to delete <strong>${name}</strong> (${visits} receipt(s), ${fmtINR(spent)} total):<br><span style="font-size:0.8rem;color:#64748B;">Changes sync immediately to Billing Counter &amp; Online Owner Dashboard.</span>`;
    }
    const modal = document.getElementById("modal-delete-customer");
    if (modal) modal.classList.add("open");
}

async function confirmDeleteCustomerMode(mode) {
    const custId = Number(document.getElementById("del-cust-id")?.value || 0);
    if (!custId) return;
    closeModal("modal-delete-customer");
    const res = await window.appAPI.deleteCustomer({ id: custId, mode });
    if (!res || !res.ok) {
        return showToast("Error deleting customer: " + ((res && res.error) || "Unknown error"), "error");
    }
    const msg = mode === "wipe"
        ? `Customer wiped + ${res.deletedBills || 0} receipt(s) deleted & ${res.restockedItems || 0} item(s) restocked. Mirroring to all sites...`
        : "Customer profile deleted (receipts preserved as Walk-in). Mirroring to all sites...";
    showToast(msg, "success");
    if (typeof resetCustomerInspector === "function") resetCustomerInspector();
    await refreshAll();
    if (typeof renderLiveProfitKpis === "function") renderLiveProfitKpis();
    if (typeof loadExecutiveBiCharts === "function") loadExecutiveBiCharts();
    if (typeof searchCustomers === "function") await searchCustomers(1);
}

async function openEditReceiptModal(billId) {
    if (!window.appAPI || !window.appAPI.getBillDetail) return;
    const res = await window.appAPI.getBillDetail(billId);
    if (!res || !res.ok || !res.bill) return showToast("Receipt not found.", "error");
    const b = res.bill;
    document.getElementById("edit-bill-id").value = String(b.id);
    document.getElementById("edit-bill-title").textContent = `Edit Receipt ${b.bill_no}`;
    const modeSel = document.getElementById("edit-bill-mode");
    if (modeSel) {
        const exists = Array.from(modeSel.options).some((o) => o.value === b.payment_mode);
        if (!exists && b.payment_mode) {
            const opt = document.createElement("option");
            opt.value = b.payment_mode;
            opt.textContent = b.payment_mode;
            modeSel.appendChild(opt);
        }
        modeSel.value = b.payment_mode || "Cash";
    }
    document.getElementById("edit-bill-cname").value = b.customer_name || "";
    document.getElementById("edit-bill-cphone").value = b.customer_phone || "";
    document.getElementById("edit-bill-notes").value = b.notes || "";
    document.getElementById("modal-edit-receipt")?.classList.add("open");
}

async function saveEditReceiptModal() {
    const id = Number(document.getElementById("edit-bill-id")?.value || 0);
    if (!id) return;
    const payload = {
        id,
        payment_mode: document.getElementById("edit-bill-mode")?.value || "Cash",
        customer_name: document.getElementById("edit-bill-cname")?.value || "",
        customer_phone: document.getElementById("edit-bill-cphone")?.value || "",
        notes: document.getElementById("edit-bill-notes")?.value || "",
    };
    const res = await window.appAPI.updateBillMeta(payload);
    if (!res || !res.ok) return showToast((res && res.error) || "Failed to update receipt.", "error");
    closeModal("modal-edit-receipt");
    showToast("Receipt updated & synced to all apps!", "success");
    await refreshAll();
    if (typeof renderLiveProfitKpis === "function") renderLiveProfitKpis();
    if (STATE.selectedCustomer && typeof inspectCustomer === "function") await inspectCustomer(STATE.selectedCustomer.id);
}

function getEffectiveBusinessRules() {
    const defaults = {
        sku_prefix: "NV-GG-",
        sku_padding: 5,
        gst_enabled: true,
        gst_threshold: 2500,
        gst_low_rate: 5,
        gst_high_rate: 18,
        categories: ["Handwork Sherwani", "Jodhpuri Suit", "Indo-Western", "Tuxedo & 3-Piece", "Kurta Pajama & Jacket", "Fabric / Thaan", "Accessories (Safa / Mojari / Mala)"],
        payment_modes: ["Cash", "UPI", "Card", "Split", "Bank Transfer"],
        expense_categories: ["Shop Rent", "Electricity & Utilities", "Staff Salary", "Tailoring & Alteration", "Packaging & Bags", "Tea / Hospitality", "Marketing & Ads", "Shop Maintenance", "Other"],
        sizes: ["36", "38", "40", "42", "44", "46", "48", "Free", "Meter"],
    };
    const raw = (STATE && STATE.settings && STATE.settings.business_rules_json) || {};
    return { ...defaults, ...(typeof raw === "object" ? raw : {}) };
}

function applyFlexibleBusinessRules() {
    const rules = getEffectiveBusinessRules();

    // Populate Settings editor inputs if present
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    setVal("rule-sku-prefix", rules.sku_prefix || "NB-GG-");
    setVal("rule-sku-pad", String(rules.sku_padding || 5));
    setVal("rule-gst-enabled", rules.gst_enabled === false ? "false" : "true");
    setVal("rule-gst-threshold", String(rules.gst_threshold ?? 2500));
    setVal("rule-gst-low", String(rules.gst_low_rate ?? 5));
    setVal("rule-gst-high", String(rules.gst_high_rate ?? 18));
    setVal("rule-categories", (rules.categories || []).join(", "));
    setVal("rule-exp-categories", (rules.expense_categories || []).join(", "));
    setVal("rule-payment-modes", (rules.payment_modes || []).join(", "));
    setVal("rule-sizes", (rules.sizes || []).join(", "));

    // Dynamically hydrate all category dropdowns across CRM & POS
    const hydrateSelect = (id, items, includeAllLabel) => {
        const sel = document.getElementById(id);
        if (!sel || !Array.isArray(items) || !items.length) return;
        const prev = sel.value;
        sel.innerHTML = (includeAllLabel ? `<option value="">${includeAllLabel}</option>` : "") +
            items.map((item) => `<option value="${String(item).replace(/"/g, "&quot;")}">${item}</option>`).join("");
        if (prev && Array.from(sel.options).some((o) => o.value === prev)) sel.value = prev;
    };

    hydrateSelect("inv-cat", rules.categories, "All Categories");
    hydrateSelect("garment-category", rules.categories, null);
    hydrateSelect("mat-category", rules.categories, null);
    hydrateSelect("pos-cat-filter", rules.categories, "All Categories");
    hydrateSelect("exp-cat", rules.expense_categories, null);
    hydrateSelect("edit-bill-mode", rules.payment_modes, null);
}

async function saveBusinessRulesEditor() {
    const splitCsv = (id) => String(document.getElementById(id)?.value || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

    const rules = {
        sku_prefix: String(document.getElementById("rule-sku-prefix")?.value || "NB-GG-").trim().toUpperCase() || "NB-GG-",
        sku_padding: Math.max(3, Math.min(8, Number(document.getElementById("rule-sku-pad")?.value || 5))),
        gst_enabled: (document.getElementById("rule-gst-enabled")?.value || "true") === "true",
        gst_threshold: Math.max(0, Number(document.getElementById("rule-gst-threshold")?.value || 2500)),
        gst_low_rate: Math.max(0, Number(document.getElementById("rule-gst-low")?.value || 5)),
        gst_high_rate: Math.max(0, Number(document.getElementById("rule-gst-high")?.value || 18)),
        categories: splitCsv("rule-categories"),
        expense_categories: splitCsv("rule-exp-categories"),
        payment_modes: splitCsv("rule-payment-modes"),
        sizes: splitCsv("rule-sizes"),
    };
    const res = await window.appAPI.saveBusinessRules(rules);
    if (!res || !res.ok) return showToast((res && res.error) || "Failed to save business rules.", "error");
    if (STATE && STATE.settings) STATE.settings.business_rules_json = rules;
    applyFlexibleBusinessRules();
    showToast("Flexible Business Rules saved & synced to all apps!", "success");
}

// Hook into refreshAll so dynamic dropdowns stay hydrated after every sync/load
if (typeof window.refreshAll === "function") {
    const _origRefreshAllForRules = window.refreshAll;
    window.refreshAll = async function (...args) {
        const out = await _origRefreshAllForRules.apply(this, args);
        try { applyFlexibleBusinessRules(); } catch (_) {}
        return out;
    };
}

async function openAuditLogModal() {
    const modal = document.getElementById("modal-audit-log");
    const tbody = document.getElementById("audit-log-tbody");
    if (modal) modal.classList.add("open");
    if (tbody) tbody.innerHTML = `<tr><td colspan="5" class="text-center" style="padding:18px;">Loading audit trail...</td></tr>`;
    const res = await window.appAPI.getAuditLogs(100);
    if (!res || !res.ok) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="5" class="text-center" style="padding:18px;color:#DC2626;">Failed to load audit trail.</td></tr>`;
        return;
    }
    const rows = res.logs || [];
    if (!rows.length) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="5" class="text-center" style="padding:18px;color:#64748B;">No audit events recorded yet.</td></tr>`;
        return;
    }
    if (tbody) {
        tbody.innerHTML = rows.map((r) => `
            <tr>
                <td class="mono" style="font-size:0.74rem;white-space:nowrap;">${new Date(r.created_at).toLocaleString("en-IN")}</td>
                <td><span class="badge badge-blue">${r.actor_role || "OWNER"}</span></td>
                <td><strong>${r.action}</strong></td>
                <td class="mono" style="font-size:0.78rem;">${r.entity_type} ${r.entity_ref ? `#${r.entity_ref}` : ""}</td>
                <td style="font-size:0.75rem;color:#475569;max-width:260px;overflow:hidden;text-overflow:ellipsis;">${JSON.stringify(r.details_json || {})}</td>
            </tr>
        `).join("");
    }
}

async function runForceFullCloudSync() {
    if (!window.appAPI || !window.appAPI.forceFullCloudSync) return;
    showToast("Running full 18-table cloud mirror sync...", "info");
    const res = await window.appAPI.forceFullCloudSync();
    if (!res || !res.ok) return showToast((res && res.error) || "Full sync failed.", "error");
    showToast(res.message || "Full Cloud Mirror Sync complete!", "success");
}

async function installAppUpdatePatch() {
    if (!window.appAPI || !window.appAPI.applyUpdatePatch) {
        return showToast("Updater unavailable in this build.", "error");
    }
    const res = await window.appAPI.applyUpdatePatch();
    if (res && res.canceled) return;
    if (!res || !res.ok) {
        return showToast((res && res.error) || "Failed to launch update installer.", "error");
    }
    showToast(res.message || "Applying update safely...", "success");
}

document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
        if (!STATE || !STATE.finance) renderLiveProfitKpis();
        if (!_biDataCache) loadExecutiveBiCharts();
    }, 900);
});
