
/**
 * ============================================================================
 * UTILS.JS — RENDERING DENAH YARD, TABEL MUTASI, FILTER & EKSPOR PDF
 * PT. MITRA DUNIA BARU PERKASA
 * ============================================================================
 */

function formatNumber(num) {
  return new Intl.NumberFormat("id-ID").format(Number(num) || 0);
}

function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDateID(isoStr) {
  if (!isoStr) return "-";
  const parts = String(isoStr).split("-");
  if (parts.length !== 3) return isoStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function buildO5Timestamp(isoDateStr) {
  const now = new Date();
  let d = String(now.getDate()).padStart(2, "0");
  let m = String(now.getMonth() + 1).padStart(2, "0");
  let y = now.getFullYear();

  if (isoDateStr && isoDateStr.includes("-")) {
    const parts = isoDateStr.split("-");
    y = parts[0];
    m = parts[1];
    d = parts[2];
  }

  const hh = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  return `${d} ${m}, ${y} , ${hh}:${min} WIB`;
}

function getTypeTitleCase(type) {
  const t = String(type || "").toLowerCase();
  if (t.includes("andalas")) return "Andalas";
  if (t.includes("dynamic")) return "Dynamic";
  if (t.includes("padang")) return "Padang";
  if (t.includes("chipping")) return "Chipping";
  return "Kosong";
}

function updateDynamicTableHeader() {
  const thList = document.querySelectorAll("#reportTable thead th");
  const targetTh = thList.length >= 9 ? thList : document.querySelectorAll("table thead th");
  if (!targetTh || targetTh.length < 9) return;

  const tpl = (window.TEMPLATE_MODUL && TEMPLATE_MODUL.tableHeaders) || {};
  const activeBtn = document.querySelector(".tab-btn.active, [data-tab].active");
  const tabKey = activeBtn ? (activeBtn.dataset.tab || activeBtn.getAttribute("data-filter") || "") : "";

  let cfg = tpl.OUT;
  if (tabKey.includes("IN") || tabKey.includes("MASUK") || (activeBtn && activeBtn.textContent.includes("Masuk"))) {
    cfg = tpl.IN_DAMAGE;
  } else if (tabKey.includes("ALL") || tabKey.includes("SEMUA") || (activeBtn && activeBtn.textContent.includes("Semua"))) {
    cfg = tpl.ALL;
  }

  if (!cfg) return;
  targetTh[4].textContent = cfg.col5;
  targetTh[5].textContent = cfg.col6;
  targetTh[8].textContent = cfg.col9;
}


// RENDER KESELURUHAN UI
function renderAll() {
  renderSummaryPills();
  renderMasterTokoDatalist();
  renderEkorPills();
  renderEkorGrid();
  renderTrukBiasaList();
  renderChippingCard();
  renderReportTable();
}

// 0. DATALIST MASTER TOKO
function renderMasterTokoDatalist() {
  const dl = document.getElementById("masterTokoDatalist");
  if (!dl || !Array.isArray(state.masterToko)) return;
  dl.innerHTML = state.masterToko
    .map((item) => {
      const nama = typeof item === "string" ? item : item.toko || item.TOKO || "";
      return nama ? `<option value="${nama}"></option>` : "";
    })
    .join("");
}

// 1. HEADER SUMMARY PILLS (#summaryPills)
function renderSummaryPills() {
  const container = document.getElementById("summaryPills");
  if (!container) return;

  const totals = { Andalas: 0, Dynamic: 0, Padang: 0 };

  state.ekorList.forEach((e) => {
    if (e.stok > 0 && totals[e.semen] !== undefined) totals[e.semen] += e.stok;
  });
  state.trukBiasaList.forEach((t) => {
    if (t.stok > 0 && totals[t.semen] !== undefined) totals[t.semen] += t.stok;
  });

  const totalGood = totals.Andalas + totals.Dynamic + totals.Padang;

  container.innerHTML = `
    <div class="sum-pill"><span>Total Good:</span><strong>${formatNumber(totalGood)} Zak</strong></div>
    <div class="sum-pill"><span class="dot dot-andalas"></span><span>Andalas:</span><strong>${formatNumber(totals.Andalas)}</strong></div>
    <div class="sum-pill"><span class="dot dot-dynamic"></span><span>Dynamic:</span><strong>${formatNumber(totals.Dynamic)}</strong></div>
    <div class="sum-pill"><span class="dot dot-padang"></span><span>Padang:</span><strong>${formatNumber(totals.Padang)}</strong></div>
    <div class="sum-pill"><span class="dot dot-chipping"></span><span>Chipping:</span><strong>${formatNumber(state.chippingStok)}</strong></div>
  `;
}

// 2. SWITCHER PILLS AK-001..AK-010 (#ekorPills & #slotCounter)
function renderEkorPills() {
  const container = document.getElementById("ekorPills");
  const counter = document.getElementById("slotCounter");
  if (!container) return;

  if (counter) {
    counter.textContent = `${state.activeSlots.length} / 4 Slot Aktif`;
  }

  container.innerHTML = state.ekorList
    .map((ekor) => {
      const isSelected = state.activeSlots.includes(ekor.id);
      const dotHtml =
        ekor.stok > 0
          ? `<span class="dot dot-${getTypeTitleCase(ekor.semen).toLowerCase()}"></span>`
          : "";
      return `
        <button type="button"
          class="ekor-pill ${isSelected ? "active" : ""}"
          onclick="toggleActiveSlot('${ekor.id}')">
          ${dotHtml}${ekor.id} (${formatNumber(ekor.stok)})
        </button>
      `;
    })
    .join("");
}

// 3. ZONA A: GRID 4 SLOT AKTIF (#ekorGrid)
// 3. ZONA A: GRID 4 SLOT AKTIF (#ekorGrid)
function renderEkorGrid() {
  const grid = document.getElementById("ekorGrid");
  if (!grid) return;

  if (state.activeSlots.length === 0) {
    grid.innerHTML = `<div class="hint" style="grid-column:1/-1;padding:18px;text-align:center;">Pilih minimal 1 unit.</div>`;
    return;
  }

  grid.innerHTML = state.activeSlots
    .map((slotId) => {
      const ekor = state.ekorList.find((e) => e.id === slotId);
      if (!ekor) return "";
      const isEmpty = ekor.stok <= 0;
      const merkTitle = isEmpty ? "Kosong" : getTypeTitleCase(ekor.semen);
      const cardTypeClass = isEmpty ? "empty" : `type-${merkTitle}`;
      const headLabel =
        ekor.kepalaTruk && ekor.kepalaTruk !== "Standby"
          ? `🚛 ${ekor.kepalaTruk}`
          : "Standby Yard";

      return `
        <div class="unit-card ${cardTypeClass}" onclick="openModalUnit('EKOR', '${ekor.id}')">
          <div class="unit-top">
            <span class="unit-code">${ekor.id}</span>
            <div style="display:flex; align-items:center; gap:5px;">
              <span class="kepala-badge">${headLabel}</span>
              <button 
                type="button" class="btn-history-icon" style="padding:2px 6px;" title="Riwayat ${ekor.id}" onclick="event.stopPropagation(); openHistorySlot('${ekor.id}')">
                <i class="bi bi-clock-history"></i>
              </button>
            </div>
          </div>
          <div class="unit-bottom">
            <span class="type-badge badge-${merkTitle}">${isEmpty ? "KOSONG" : ekor.semen}</span>
            <span class="qty-circle">${formatNumber(ekor.stok)} zak</span>
          </div>
        </div>
      `;
    })
    .join("");
}

// 4. ZONA B: TRUK BIASA / TRANSIT FLOOR (#trukBiasaList)
function renderTrukBiasaList() {
  const listEl = document.getElementById("trukBiasaList");
  if (!listEl) return;

  const activeTruks = state.trukBiasaList.filter((t) => t.stok > 0);
  if (activeTruks.length === 0) {
    listEl.innerHTML = `<div class="hint" style="padding:8px 0;">Tidak ada truk biasa aktif (0 zak). Klik "+ Truk Biasa" untuk input.</div>`;
    return;
  }

  listEl.innerHTML = activeTruks
    .map((truk) => {
      const merkTitle = getTypeTitleCase(truk.semen);
      return `
        <div class="truk-item" onclick="openModalUnit('TRUK_BIASA', '${truk.id}')">
          <div>
            <strong style="font-size:0.88rem;">${truk.noPol}</strong>
            <div style="margin-top:3px;"><span class="type-badge badge-${merkTitle}">${truk.semen}</span></div>
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            <span class="qty-circle" style="font-size:0.8rem;padding:4px 10px;">${formatNumber(truk.stok)} zak</span>
            <button 
              type="button" class="btn-history-icon" style="padding:3px 7px;" title="Riwayat ${truk.noPol}" onclick="event.stopPropagation(); openHistorySlot('${truk.id}')">
              <i class="bi bi-clock-history"></i>
            </button>
          </div>
        </div>
      `;
    })
    .join("");
}

// 5. ZONA C: PALET SEMEN RUSAK / CHIPPING (#chippingCard) — MURNI INDIKATOR STOK
function renderChippingCard() {
  const card = document.getElementById("chippingCard");
  if (!card) return;

  card.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;width:100%;cursor:default;">
      <div>
        <strong style="font-size:0.9rem;color:#fcd34d;">PALET CHIPPING</strong>
        <div class="hint" style="margin-top:2px;">Total stok semen rusak siap jual</div>
      </div>
      <div style="display:flex; align-items:center; gap:6px;">
        <span class="qty-circle" style="background:#d97706;">${formatNumber(state.chippingStok)} zak</span>
        <button 
          type="button" class="btn-history-icon" style="padding:3px 7px;" title="Riwayat Chipping" onclick="openHistorySlot('CHIPPING')">
          <i class="bi bi-clock-history"></i>
        </button>
      </div>
    </div>
  `;
}

// 6. FILTER TRANSAKSI
function getFilteredTransactions() {
  const activeTab =
    document.querySelector(".tab-btn.active")?.getAttribute("data-tab") || "pembelian";
  const dari = formatKeIso(document.getElementById("filterDari")?.value || "");
  const sampai = formatKeIso(document.getElementById("filterSampai")?.value || "");
  const typeSemen = document.getElementById("filterType")?.value || "ALL";
  const list = Array.isArray(state && state.transactions) ? state.transactions : [];

  return list.filter(function (tx) {
    // 1. Filter berdasarkan Tab aktif
    if (activeTab === "pembelian" && tx.tipe !== "OUT") return false;
    if (activeTab === "masuk" && tx.tipe === "OUT") return false; // Khusus selain OUT (IN, DAMAGE, dll.)

    // 2. Filter berdasarkan Rentang Tanggal
    if (dari && tx.tanggal < dari) return false;
    if (sampai && tx.tanggal > sampai) return false;

    // 3. Filter berdasarkan Type Semen (anti huruf besar/kecil)
    if (typeSemen !== "ALL" && String(tx.semen || "").trim().toUpperCase() !== String(typeSemen).trim().toUpperCase()) {
      return false;
    }
    return true;
  });
}

// 7. RENDER TABEL LAPORAN
function renderReportTable() {
  const thead = document.getElementById("reportTableHead");
  const tbody = document.getElementById("reportTableBody");
  const statsEl = document.getElementById("reportStats");
  const showSumber = document.getElementById("toggleSumberEkor")?.checked ?? true;
  if (!thead || !tbody) return;

  // Ambil header dinamis dari TEMPLATE_MODUL sesuai tab aktif
  const tplHeaders = (window.TEMPLATE_MODUL && TEMPLATE_MODUL.tableHeaders) || {};
  const activeBtn = document.querySelector(".tab-btn.active, [data-tab].active, .report-tabs .active");
  const tabInfo = activeBtn
    ? (activeBtn.dataset.tab || activeBtn.getAttribute("data-filter") || activeBtn.textContent || "").toUpperCase()
    : "";

  let hdr = tplHeaders.OUT || { col5: "Nama Toko", col6: "Alamat", col9: "Sumber Ekor" };
  if (tabInfo.includes("IN") || tabInfo.includes("MASUK") || tabInfo.includes("RUSAK")) {
    hdr = tplHeaders.IN_DAMAGE || { col5: "Keterangan", col6: "Zona", col9: "Unit Ekor/Truk" };
  } else if (tabInfo.includes("ALL") || tabInfo.includes("SEMUA")) {
    hdr = tplHeaders.ALL || { col5: "Keterangan", col6: "Lokasi", col9: "Sumber Ekor" };
  }

  thead.innerHTML =
    "<tr>" +
    "<th class='col-no'>No</th>" +
    "<th class='col-tgl'>Tanggal</th>" +
    "<th class='col-tipe'>Tipe</th>" +
    "<th class='col-nopol'>No. Pol</th>" +
    "<th class='col-toko'>" + hdr.col5 + "</th>" +
    "<th class='col-alamat'>" + hdr.col6 + "</th>" +
    "<th class='col-type'>Type</th>" +
    "<th class='col-qty' style='text-align:right;'>Qty (Zak)</th>" +
    (showSumber ? "<th class='col-sumber'>" + hdr.col9 + "</th>" : "") +
    "<th class='col-input'>Input By</th>" +
    "</tr>";

  const rows = getFilteredTransactions();
  let totalZak = 0;

  if (rows.length === 0) {
    tbody.innerHTML =
      "<tr><td colspan='" +
      (showSumber ? 10 : 9) +
      "' style='text-align:center;color:#94a3b8;padding:18px;'>Belum ada transaksi sesuai filter.</td></tr>";
    if (statsEl) {
      statsEl.innerHTML =
        "<div class='stat-box'>Total Nota: <strong>0</strong></div>" +
        "<div class='stat-box'>Total Kuantitas: <strong>0 Zak</strong></div>";
    }
    updateToolbarButtons();
    return;
  }

  tbody.innerHTML = rows
    .map(function (tx, idx) {
      totalZak += Number(tx.qty) || 0;
      const isSelected = window.selectedTxId === tx.id ? "selected-row" : "";
      const sumberVal = tx.sumberText || "-";
      const inputVal = tx.inputBy || "-";

      return (
        "<tr class='" + isSelected + "' onclick=\"selectReportRow('" + tx.id + "')\">" +
        "<td class='col-no'>" + String(idx + 1).padStart(2, "0") + "</td>" +
        "<td class='col-tgl'>" + formatDateID(tx.tanggal) + "</td>" +
        "<td class='col-tipe'><span class='badge-tx " + tx.tipe.toLowerCase() + "'>" + (tx.tipe === "DAMAGE" ? "CHP" : tx.tipe) + "</span></td>" +
        "<td class='col-nopol'><strong>" + (tx.noPol || "-") + "</strong></td>" +
        "<td class='col-toko'>" + (tx.namaToko || "-") + "</td>" +
        "<td class='col-alamat' title='" + (tx.alamat || "-") + "'>" + (tx.alamat || "-") + "</td>" +
        "<td class='col-type'>" + (tx.semen || "-") + "</td>" +
        "<td class='col-qty' style='text-align:right;'><strong>" + formatNumber(tx.qty) + "</strong></td>" +
        (showSumber
          ? "<td class='col-sumber'><span class='sumber-chip' title='" + sumberVal + "'>" + sumberVal + "</span></td>"
          : "") +
        "<td class='col-input' title='" + inputVal + "'><small>" + inputVal + "</small></td>" +
        "</tr>"
      );
    })
    .join("");

  if (statsEl) {
    statsEl.innerHTML =
      "<div class='stat-box'>Total Nota: <strong>" + rows.length + "</strong></div>" +
      "<div class='stat-box'>Total Kuantitas: <strong>" + formatNumber(totalZak) + " Zak</strong></div>";
  }

  updateToolbarButtons();
}


function updateToolbarButtons() {
  const btnEdit = document.getElementById("btnToolbarEdit");
  const btnDel = document.getElementById("btnToolbarDelete");
  const hasSelection = Boolean(
    window.selectedTxId && state.transactions.some(function (t) { return t.id === window.selectedTxId; })
  );
  if (btnEdit) btnEdit.disabled = !hasSelection;
  if (btnDel) btnDel.disabled = !hasSelection;
}

// 8. FORMAT 9 KOLOM MASTER_INPUT (KOLOM D s/d L)
function buildSheetRowsFromTransactions(txList) {
  return txList.map(function (tx) {
    const draftNoPol = String(tx.noPol || "").replace(/\s+/g, "").toUpperCase();
    const namaToko =
      tx.tipe === "IN"
        ? "STOK MASUK (IN)"
        : tx.tipe === "DAMAGE"
        ? "MUTASI RUSAK"
        : tx.namaToko || "-";

    return [
      draftNoPol,
      namaToko,
      tx.alamat || "-",
      tx.semen || "-",
      Number(tx.qty) || 0,
      tx.noFaktur || "",
      tx.sumberText || "-",
      tx.keterangan || "",
      tx.inputBy || "-"
    ];
  });
}

// ============================================================================
// FUNGSI PESAN MELAYANG TERPADU (VERSION 9.7)
// ============================================================================
let _timerPesanMelayang = null;

function hapusPesan() {
  if (_timerPesanMelayang) {
    clearTimeout(_timerPesanMelayang);
    _timerPesanMelayang = null;
  }
  const infoDiv = document.getElementById("loadingTabelMelayang");
  if (infoDiv) {
    infoDiv.classList.remove("aktif");
  }
}

function tampilkanPesan(teks, tipe = "loading", opsiTombol = null, autoCloseMs = 0) {
  if (_timerPesanMelayang) {
    clearTimeout(_timerPesanMelayang);
    _timerPesanMelayang = null;
  }

  let infoDiv = document.getElementById("loadingTabelMelayang");
  if (!infoDiv) {
    infoDiv = document.createElement("div");
    infoDiv.id = "loadingTabelMelayang";
    document.body.appendChild(infoDiv);
  }

  infoDiv.className = "";
  let komponenIcon = "";
  let komponenTombol = "";

  switch (tipe) {
    case "exclamation":
      infoDiv.classList.add("warna-error");
      komponenIcon = `
        <svg width="16" height="16" fill="currentColor" class="icon-neon-svg icon-svg-error" viewBox="0 0 16 16">
          <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/>
          <path d="M7.002 11a1 1 0 1 1 2 0 1 1 0 0 1-2 0M7.1 4.995a.905.905 0 1 1 1.8 0l-.35 3.507a.552.552 0 0 1-1.1 0z"/>
        </svg>`;
      break;

    case "information":
      infoDiv.classList.add("warna-kosong");
      komponenIcon = `
        <svg width="16" height="16" fill="currentColor" class="icon-neon-svg icon-svg-kosong" viewBox="0 0 16 16">
          <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/>
          <path d="m8.93 6.588-2.29.287-.082.38.45.083c.294.07.352.176.288.469l-.738 3.468c-.194.897.105 1.319.808 1.319.545 0 1.178-.252 1.465-.598l.088-.416c-.2.176-.492.246-.686.246-.275 0-.375-.193-.304-.533zM9 4.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0"/>
        </svg>`;
      break;

    case "sukses":
      infoDiv.classList.add("warna-sukses");
      komponenIcon = `
        <div class="success-icon-custom" style="display: block; margin: 0;">
          <div class="success-icon-circle"></div>
          <div class="success-icon-check"></div>
        </div>`;
      break;

    default:
      infoDiv.classList.add("warna-loading");
      komponenIcon = `<div class="custom-spinner" style="display: block; margin: 0;"></div>`;
      break;
  }

  if (opsiTombol && typeof opsiTombol === "object") {
    komponenTombol = `<div class="pesan-grup-tombol" style="display: flex; flex-direction: column; gap: 6px; width: auto;">`;
    if (opsiTombol.yes) {
      komponenTombol += `<button type="button" id="btnPesanYes" class="btn-pesan btn-pesan-yes" style="width: 100%; min-width: 82px; box-sizing: border-box;">${opsiTombol.textYes || "Ya"}</button>`;
    }
    if (opsiTombol.no) {
      komponenTombol += `<button type="button" id="btnPesanNo" class="btn-pesan btn-pesan-no" style="width: 100%; min-width: 82px; box-sizing: border-box;">${opsiTombol.textNo || "Tidak"}</button>`;
    }
    if (opsiTombol.cancel) {
      komponenTombol += `<button type="button" id="btnPesanCancel" class="btn-pesan btn-pesan-cancel" style="width: 100%; min-width: 82px; box-sizing: border-box;">${opsiTombol.textCancel || "Batal"}</button>`;
    }
    komponenTombol += `</div>`;
  }

  infoDiv.style.setProperty("display", "flex", "important");
  infoDiv.style.setProperty("flex-direction", "row", "important");
  infoDiv.style.setProperty("align-items", "center", "important");
  infoDiv.style.setProperty("justify-content", "space-between", "important");
  infoDiv.style.setProperty("gap", "14px", "important");
  infoDiv.style.setProperty("width", "max-content", "important");
  infoDiv.style.setProperty("max-width", "min(620px, 92vw)", "important");
  infoDiv.style.setProperty("box-sizing", "border-box", "important");

  infoDiv.innerHTML = `
    <div class="pesan-kolom-kiri" style="flex: 0 0 auto !important; display: flex !important; align-items: center !important; justify-content: center !important;">${komponenIcon}</div>
    <div class="pesan-kolom-tengah" style="display: block !important; flex: 1 1 auto !important; min-width: 0 !important; white-space: normal !important; word-break: normal !important; overflow-wrap: break-word !important; line-height: 1.45 !important; text-align: left !important;">
      <span style="display: inline !important;">${teks}</span>
    </div>
    ${komponenTombol ? `<div class="pesan-kolom-kanan" style="flex: 0 0 auto !important; display: flex !important; align-items: center !important; padding-left: 8px !important;">${komponenTombol}</div>` : ""}
  `;

  if (opsiTombol && typeof opsiTombol === "object") {
    setTimeout(() => {
      const btnYes = document.getElementById("btnPesanYes");
      const btnNo = document.getElementById("btnPesanNo");
      const btnCancel = document.getElementById("btnPesanCancel");

      if (btnYes) {
        btnYes.onclick = () => {
          hapusPesan();
          if (typeof opsiTombol.onYes === "function") setTimeout(() => opsiTombol.onYes(), 320);
        };
      }
      if (btnNo) {
        btnNo.onclick = () => {
          hapusPesan();
          if (typeof opsiTombol.onNo === "function") setTimeout(() => opsiTombol.onNo(), 320);
        };
      }
      if (btnCancel) {
        btnCancel.onclick = () => {
          hapusPesan();
          if (typeof opsiTombol.onCancel === "function") setTimeout(() => opsiTombol.onCancel(), 320);
        };
      }
    }, 40);
  }

  setTimeout(() => infoDiv.classList.add("aktif"), 10);

  if (autoCloseMs > 0 && !opsiTombol) {
    _timerPesanMelayang = setTimeout(() => hapusPesan(), autoCloseMs);
  }
}


/* ================================================================================
    ⭐ MENGAKTIFKAN TANGGAL DAN JAM ⭐
===================================================================================*/
function aktifkan_Kalender_Masking(iconCalId, elID, posisi = "below left") {
    const iconCal = document.getElementById(iconCalId);
    const dateInput = document.getElementById(elID);

    if (iconCal && dateInput) {
        const fpCal = flatpickr(`#${iconCalId}`, {
            clickOpens: false,
            disableMobile: true, // 👈 TAMBAHKAN INI: Cegah munculnya "dd, 📅" di HP/WebView
            dateFormat: "d-m-Y",
            positionElement: dateInput,
            position: posisi,
            onChange: function(selectedDates, dateStr) {
                if (dateInput) {
                    dateInput.value = dateStr;
                    dateInput.dispatchEvent(new Event("change"));
                }
            }
        });

        iconCal.addEventListener("click", function(e) {
            e.stopPropagation();
            fpCal.toggle();
        });
    }

    if (dateInput) {
        Inputmask({
            mask: "99-99-9999",
            placeholder: "dd-mm-yyyy",
            insertMode: false,
            clearIncomplete: true
        }).mask(dateInput);
    }
}

function aktifkan_Time_Masking(iconClkId, elID, noScn = true, posisi = "below left") {
    const iconClk = document.getElementById(iconClkId);
    const timeInput = document.getElementById(elID);
    const timeFormat = noScn ? "H:i:S" : "H:i";

    if (iconClk && timeInput) {
        const fpClk = flatpickr(`#${iconClkId}`, {
            clickOpens: false,
            disableMobile: true, // 👈 TAMBAHKAN INI JUGA UNTUK INPUT JAM
            enableTime: true,
            noCalendar: true,
            dateFormat: timeFormat,
            time_24hr: true,
            allowInput: true,
            enableSeconds: noScn,
            positionElement: timeInput,
            position: posisi,
            onChange: function(selectedDates, timeStr) {
                if (timeInput) {
                    timeInput.value = timeStr;
                    timeInput.dispatchEvent(new Event("change"));
                }
            }
        });

        iconClk.addEventListener("click", function(e) {
            e.stopPropagation();
            fpClk.toggle();
        });
    }

    if (timeInput) {
        Inputmask({
            mask: noScn ? "99:99:99" : "99:99",
            placeholder: noScn ? "hh:mm:ss" : "hh:mm",
            insertMode: false,
            clearIncomplete: true
        }).mask(timeInput);
    }
}
