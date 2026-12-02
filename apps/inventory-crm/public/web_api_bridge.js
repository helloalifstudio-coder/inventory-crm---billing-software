// ============================================================================
// AGM SHOWROOM SUITE v8.7 — ONLINE DUAL-DB WEB API BRIDGE (window.appAPI)
// Bridges 100% of finance_vault_ui.js & Executive BI features cleanly onto
// Vercel Serverless REST APIs (/api/finance, /api/bills, /api/customers, /api/settings)
// ============================================================================
(function () {
    if (window.appAPI && window.appAPI.__isDesktopElectron) return;

    async function jsonFetch(url, opts = {}) {
        const res = await fetch(url, {
            credentials: "same-origin",
            headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
            ...opts,
        });
        const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
        if (!res.ok && data.ok !== false) data.ok = false;
        return data;
    }

    function readFileAsBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                const raw = String(reader.result || "");
                const idx = raw.indexOf(",");
                resolve(idx >= 0 ? raw.slice(idx + 1) : raw);
            };
            reader.onerror = () => reject(new Error("Could not read selected file"));
            reader.readAsDataURL(file);
        });
    }

    function openBase64InBrowser(fileObj, forceDownload = false) {
        const b64 = fileObj.file_data_base64 || "";
        if (!b64) {
            return { ok: false, error: "File binary was uploaded from desktop local disk and is not stored in cloud vault." };
        }
        const byteChars = atob(b64);
        const bytes = new Uint8Array(byteChars.length);
        for (let i = 0; i < byteChars.length; i++) bytes[i] = byteChars.charCodeAt(i);
        const blob = new Blob([bytes], { type: fileObj.mime_type || "application/octet-stream" });
        const blobUrl = URL.createObjectURL(blob);
        if (forceDownload) {
            const a = document.createElement("a");
            a.href = blobUrl;
            a.download = fileObj.original_name || "document";
            document.body.appendChild(a);
            a.click();
            a.remove();
        } else {
            window.open(blobUrl, "_blank", "noopener,noreferrer");
        }
        setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
        return { ok: true };
    }

    window.appAPI = Object.assign(window.appAPI || {}, {
        __isWebBridge: true,

        // 1. Finance Summary & Executive BI Charts
        async getFinanceSummary(opts = {}) {
            const qs = new URLSearchParams({ action: "summary" });
            if (opts.period) qs.set("period", opts.period);
            if (opts.startDate) qs.set("startDate", opts.startDate);
            if (opts.endDate) qs.set("endDate", opts.endDate);
            return jsonFetch(`/api/finance?${qs.toString()}`);
        },

        async getBiAnalytics({ range = "daily", startDate = "", endDate = "" } = {}) {
            const qs = new URLSearchParams({ action: "biAnalytics", range });
            if (startDate) qs.set("startDate", startDate);
            if (endDate) qs.set("endDate", endDate);
            const res = await jsonFetch(`/api/finance?${qs.toString()}`);
            if (!res || !res.ok) return res;
            // Normalize into both formats used by finance_vault_ui.js
            const labels = res.labels || [];
            const rev = res.revenueSeries || [];
            const gross = res.grossSeries || [];
            const exp = res.expenseSeries || [];
            const net = res.netSeries || [];
            res.series = labels.map((label, i) => ({
                label,
                revenue: Number(rev[i] || 0),
                gross_profit: Number(gross[i] || 0),
                expenses: Number(exp[i] || 0),
                net_profit: Number(net[i] || 0),
            }));
            return res;
        },

        // 2. Shop Expenses CRUD
        async listExpenses({ status = "ALL", search = "" } = {}) {
            const qs = new URLSearchParams({ action: "expenses", status });
            if (search) qs.set("search", search);
            return jsonFetch(`/api/finance?${qs.toString()}`);
        },
        async saveExpense(payload = {}) {
            const action = payload.id ? "editExpense" : "addExpense";
            return jsonFetch(`/api/finance?action=${action}`, { method: "POST", body: JSON.stringify(payload) });
        },
        async markExpensePaid({ id, payment_mode = "Cash" } = {}) {
            return jsonFetch("/api/finance?action=markExpensePaid", {
                method: "POST",
                body: JSON.stringify({ id, payment_mode }),
            });
        },
        async deleteExpense(id) {
            return jsonFetch("/api/finance?action=deleteExpense", {
                method: "POST",
                body: JSON.stringify({ id }),
            });
        },

        // 3. Staff Roster, Smart Calendar & Salary Payouts
        async listStaff() {
            return jsonFetch("/api/finance?action=staff");
        },
        async saveStaff(payload = {}) {
            const action = payload.id ? "editStaff" : "addStaff";
            return jsonFetch(`/api/finance?action=${action}`, { method: "POST", body: JSON.stringify(payload) });
        },
        async deleteStaff(id) {
            return jsonFetch("/api/finance?action=deleteStaff", {
                method: "POST",
                body: JSON.stringify({ id }),
            });
        },
        async getStaffCalendar({ staffId, month } = {}) {
            const qs = new URLSearchParams({ action: "staffCalendar", staffId: String(staffId || "") });
            if (month) qs.set("month", month);
            return jsonFetch(`/api/finance?${qs.toString()}`);
        },
        async setStaffAttendance({ staffId, attDate, status, advanceTaken = 0, notes = "" } = {}) {
            return jsonFetch("/api/finance?action=markAttendance", {
                method: "POST",
                body: JSON.stringify({
                    staff_id: Number(staffId),
                    att_date: attDate,
                    status,
                    advance_amount: Number(advanceTaken || 0),
                    notes,
                }),
            });
        },
        async payStaffMonthlySalary({ staffId, month, amount, paymentMode = "Cash" } = {}) {
            return jsonFetch("/api/finance?action=paySalary", {
                method: "POST",
                body: JSON.stringify({
                    staff_id: Number(staffId),
                    salary_month: month,
                    amount: Number(amount || 0),
                    payment_mode: paymentMode,
                }),
            });
        },

        // 4. Wholesale / Supplier Payables
        async listPayables() {
            return jsonFetch("/api/finance?action=payables");
        },
        async savePayable(payload = {}) {
            const action = payload.id ? "editPayable" : "addPayable";
            return jsonFetch(`/api/finance?action=${action}`, { method: "POST", body: JSON.stringify(payload) });
        },
        async recordPayablePayment({ id, amount, payment_mode = "Cash" } = {}) {
            return jsonFetch("/api/finance?action=recordPayablePayment", {
                method: "POST",
                body: JSON.stringify({ id, amount: Number(amount || 0), payment_mode }),
            });
        },
        async deletePayable(id) {
            return jsonFetch("/api/finance?action=deletePayable", {
                method: "POST",
                body: JSON.stringify({ id }),
            });
        },

        // 5. Business Document Vault (Cloud Base64 Storage in Dual-DB)
        async listVaultFiles({ category = "all", search = "" } = {}) {
            const qs = new URLSearchParams({ action: "vaultFiles", category });
            if (search) qs.set("search", search);
            return jsonFetch(`/api/finance?${qs.toString()}`);
        },
        async uploadVaultFiles(meta = {}) {
            return new Promise((resolve) => {
                const input = document.createElement("input");
                input.type = "file";
                input.multiple = true;
                input.onchange = async () => {
                    const files = Array.from(input.files || []);
                    if (!files.length) return resolve({ ok: false, canceled: true });
                    let uploaded = 0;
                    const errors = [];
                    for (const f of files) {
                        try {
                            if (f.size > 4 * 1024 * 1024) {
                                errors.push(`${f.name}: exceeds 4 MB online vault limit`);
                                continue;
                            }
                            const b64 = await readFileAsBase64(f);
                            const r = await jsonFetch("/api/finance?action=uploadVaultFile", {
                                method: "POST",
                                body: JSON.stringify({
                                    title: meta.title || f.name.replace(/\.[^.]+$/, ""),
                                    category: meta.category || "legal_other",
                                    original_name: f.name,
                                    mime_type: f.type || "application/octet-stream",
                                    file_size_bytes: f.size,
                                    tags: meta.tags || "",
                                    linked_ref: meta.linked_ref || "",
                                    notes: meta.notes || "",
                                    file_data_base64: b64,
                                }),
                            });
                            if (r && r.ok) uploaded++;
                            else errors.push(`${f.name}: ${r?.error || "upload failed"}`);
                        } catch (e) {
                            errors.push(`${f.name}: ${e.message}`);
                        }
                    }
                    resolve({ ok: uploaded > 0, count: uploaded, errors, error: errors[0] });
                };
                input.click();
            });
        },
        async openVaultFile(relPathOrId) {
            const param = typeof relPathOrId === "number" || /^\d+$/.test(String(relPathOrId))
                ? `id=${encodeURIComponent(relPathOrId)}`
                : `relPath=${encodeURIComponent(relPathOrId)}`;
            const res = await jsonFetch(`/api/finance?action=downloadVaultFile&${param}`);
            if (!res || !res.ok || !res.file) return res || { ok: false, error: "File not found" };
            return openBase64InBrowser(res.file, false);
        },
        async showVaultFileInFolder(relPathOrId) {
            const param = typeof relPathOrId === "number" || /^\d+$/.test(String(relPathOrId))
                ? `id=${encodeURIComponent(relPathOrId)}`
                : `relPath=${encodeURIComponent(relPathOrId)}`;
            const res = await jsonFetch(`/api/finance?action=downloadVaultFile&${param}`);
            if (!res || !res.ok || !res.file) return res || { ok: false, error: "File not found" };
            return openBase64InBrowser(res.file, true);
        },
        async deleteVaultFile(id) {
            return jsonFetch("/api/finance?action=deleteVaultFile", {
                method: "POST",
                body: JSON.stringify({ id }),
            });
        },

        // 6. Receipts, Customers, Audit Trail & Business Rules
        async getBillDetail(billId) {
            return jsonFetch(`/api/bills?id=${encodeURIComponent(billId)}`);
        },
        async updateBillMeta(payload = {}) {
            return jsonFetch("/api/bills", { method: "PUT", body: JSON.stringify(payload) });
        },
        async deleteCustomer(arg) {
            if (arg && typeof arg === "object") {
                const qs = new URLSearchParams({ id: String(arg.id || ""), mode: arg.mode || "keep_bills" });
                return jsonFetch(`/api/customers?${qs.toString()}`, { method: "DELETE" });
            }
            const isId = typeof arg === "number" || (!isNaN(Number(arg)) && String(arg).length < 8);
            return jsonFetch(
                isId ? `/api/customers?id=${encodeURIComponent(arg)}` : `/api/customers?phone=${encodeURIComponent(arg)}`,
                { method: "DELETE" }
            );
        },
        async saveBusinessRules(rules = {}) {
            return jsonFetch("/api/finance?action=saveBusinessRules", {
                method: "POST",
                body: JSON.stringify({ rules }),
            });
        },
        async getAuditLogs(limit = 100) {
            return jsonFetch(`/api/finance?action=auditLogs&limit=${encodeURIComponent(limit)}`);
        },
        async forceFullCloudSync() {
            return jsonFetch("/api/settings", {
                method: "POST",
                body: JSON.stringify({ action: "syncSecondary" }),
            });
        },
        async applyUpdatePatch() {
            return { ok: true, message: "Online Vercel edition updates automatically on deploy." };
        },
    });
})();
