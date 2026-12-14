/**
 * ============================================================================
 * TEMPLATES.JS — MODUL INJEKSI HTML DINAMIS (KARTU STOK SLOT & ARSIP)
 * PT. MITRA DUNIA BARU PERKASA
 * ============================================================================
 */

const TEMPLATE_MODUL = {
  historySlot: `
    <div class="modal-card modal-lg" style="width:95vw; max-width:960px; max-height:90vh; display:flex; flex-direction:column; overflow:hidden;">
      <div class="modal-header" style="flex-shrink:0;">
        <div>
          <h3 id="dynHistoryTitle">Kartu Stok Slot</h3>
          <p class="modal-sub" id="dynHistorySub">Riwayat pergerakan masuk, keluar &amp; mutasi rusak per slot</p>
        </div>
        <button type="button" class="modal-close" data-close="modalDynamic">&times;</button>
      </div>

      <div class="modal-body" style="flex:1; min-height:0; display:flex; flex-direction:column; overflow:hidden; padding-bottom:8px;">
        <div class="form-row-2" style="flex-shrink:0; margin-bottom:10px;">
          <div class="form-group" style="margin-bottom:0;">
            <label for="dynSelectSlot">Pilih Unit / Slot</label>
            <select id="dynSelectSlot"></select>
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label for="dynFilterTipe">Filter Tipe Mutasi</label>
            <select id="dynFilterTipe">
              <option value="ALL">Semua Mutasi (IN, OUT, DAMAGE)</option>
              <option value="IN">Stok Masuk (IN)</option>
              <option value="OUT">Pembelian / Keluar (OUT)</option>
              <option value="DAMAGE">Mutasi Rusak (DAMAGE)</option>
            </select>
          </div>
        </div>

        <div class="report-stats" id="dynHistoryStats" style="flex-shrink:0; margin-bottom:10px;"></div>

        <div id="dynHistoryTableWrap" class="table-wrap" style="flex:1; min-height:0; overflow-y:auto; overflow-x:auto; border:1px solid #334155; border-radius:8px;">
          <table class="data-table" style="width:100%; min-width:100%; table-layout:fixed; border-collapse:collapse;">
            <thead style="position:sticky; top:0; z-index:5; background:#0f172a;">
              <tr>
                <th style="width:44px;">No</th>
                <th style="width:96px;">Tanggal</th>
                <th style="width:84px;">Tipe</th>
                <th style="width:115px; white-space:nowrap;">No. Pol</th>
                <th>Keterangan / Toko</th>
                <th style="width:88px; text-align:right;">Mutasi</th>
                <th style="width:94px; text-align:right;">Saldo</th>
              </tr>
            </thead>
            <tbody id="dynHistoryBody"></tbody>
          </table>
        </div>

      <div class="modal-footer" style="flex-shrink:0;">
        <button type="button" class="btn btn-outline" data-close="modalDynamic">Tutup</button>
      </div>
    </div>
  `,
  modalTrukBiasa: `
    <div class="modal-box">
      <div class="modal-header">
        <div>
          <h3>Tambah Truk Biasa (Transit Floor)</h3>
          <p class="modal-subtitle">Zona B — Input stok semen masuk dari truk biasa</p>
        </div>
        <button type="button" class="modal-close" data-close="modalDynamic">✕</button>
      </div>
      <form id="formTrukBiasa" class="modal-body">
        <div class="form-grid-2">
          <div class="form-group">
            <label for="tbTanggal">Tanggal Masuk</label>
            <div class="unified-datetime-picker">
              <input type="text" id="tbTanggal" class="form-control-custom text-date" placeholder="dd-mm-yyyy" required />
              <div class="right-picker-group-transparent">
                <i id="iconCalTb" class="bi bi-calendar4-event" title="Pilih Tanggal"></i>
              </div>
            </div>

          </div>
          <div class="form-group">
            <label for="tbTypeSemen">Type Semen</label>
            <select id="tbTypeSemen" required>
              <option value="Andalas">Andalas</option>
              <option value="Dynamic">Dynamic</option>
              <option value="Padang">Padang</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label for="tbNoPol">No. Polisi Truk</label>
          <input type="text" id="tbNoPol" placeholder="Contoh: BK 8123 AB" required style="text-transform:uppercase;" />
        </div>
        <div class="form-group">
          <label for="tbQty">Jumlah Zak</label>
          <input type="number" id="tbQty" min="1" placeholder="Masukkan jumlah zak..." required />
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-ghost" data-close="modalDynamic">Batal</button>
          <button type="submit" class="btn btn-primary">Simpan Truk Biasa</button>
        </div>
      </form>
    </div>
  `,

    arsipViewer: `
    <div class="modal-box" style="max-width: 1120px; width: 96%; display: flex; flex-direction: column; max-height: 92vh; padding: 0; overflow: hidden;">
      <div style="padding: 14px 20px; background: #0f172a; border-bottom: 1px solid #334155; display: flex; justify-content: space-between; align-items: center;">
        <div>
          <h3 style="margin: 0; font-size: 16px; color: #f8fafc;">
            Arsip Laporan Harian (<span id="arsipHeaderCode" style="color:#38bdf8;">Stock_DDMMYY</span>)
          </h3>
          <p id="arsipModeSub" style="margin: 3px 0 0; font-size: 12px; color: #94a3b8;">Mode Baca Saja (Read-Only) dari arsip Google Drive PT. MDBP</p>
        </div>
        <button type="button" data-close="modalDynamic" class="btn-chip" style="background:#ef4444; color:#fff; border:none; padding:6px 12px; font-weight:600; cursor:pointer;">X Tutup</button>
      </div>

      <div style="padding: 10px 20px; background: #1e293b; border-bottom: 1px solid #334155; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between;">
        <div style="display: flex; align-items: center; gap: 8px; flex: 1; min-width: 240px;">
          <label for="selectArsipFile" style="font-size: 12px; color: #cbd5e1; white-space: nowrap; font-weight: 600;">Pilih File Arsip:</label>
          <select id="selectArsipFile" style="flex: 1; background: #0f172a; color: #f8fafc; border: 1px solid #475569; border-radius: 6px; padding: 7px 10px; font-size: 13px;">
            <option value="">-- Memuat daftar arsip... --</option>
          </select>
        </div>

        <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 6px;">
          <button type="button" id="btnArsipToggleEdit" class="btn-chip" style="background:#f59e0b; color:#0f172a; border:none; padding:7px 12px; font-weight:700; cursor:pointer;" disabled>Edit Arsip</button>
          <button type="button" id="btnArsipAddRow" class="btn-chip hidden" style="background:#0284c7; color:#fff; border:none; padding:7px 12px; font-weight:600; cursor:pointer;">+ Baris</button>
          <button type="button" id="btnArsipSaveMaster" class="btn-chip hidden" style="background:#10b981; color:#0f172a; border:none; padding:7px 12px; font-weight:700; cursor:pointer;">Simpan Edit_Master -> Drive</button>
          <button type="button" id="btnArsipPrintPDF" class="btn-chip" style="background:#2563eb; color:#fff; border:none; padding:7px 12px; font-weight:600; cursor:pointer;" disabled>PDF</button>
          <button type="button" id="btnArsipExportExcel" class="btn-chip" style="background:#16a34a; color:#fff; border:none; padding:7px 12px; font-weight:600; cursor:pointer;" disabled>Excel</button>
        </div>
      </div>

      <div id="arsipSummaryBar" style="padding: 9px 20px; background: #0f172a; border-bottom: 1px solid #334155; display: flex; flex-wrap: wrap; gap: 14px; font-size: 12px; color: #cbd5e1;">
        <span>Status: <strong style="color:#fbbf24;">Silakan pilih file arsip di atas</strong></span>
      </div>

      <div style="flex: 1; overflow-y: auto; padding: 0;">
        <table style="width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 12px;">
          <thead style="position: sticky; top: 0; background: #1e293b; color: #94a3b8; z-index: 2; border-bottom: 1px solid #334155;">
            <tr>
              <th style="width: 38px; padding: 9px 4px; text-align: center;">No</th>
              <th style="width: 82px; padding: 9px 4px; text-align: center;">Tanggal</th>
              <th style="width: 68px; padding: 9px 4px; text-align: center;">Tipe</th>
              <th style="width: 95px; padding: 9px 6px; text-align: left;">No. Pol</th>
              <th style="width: 145px; padding: 9px 6px; text-align: left;">Nama Toko</th>
              <th style="width: 120px; padding: 9px 6px; text-align: left;">Alamat</th>
              <th style="width: 82px; padding: 9px 4px; text-align: center;">Semen</th>
              <th style="width: 72px; padding: 9px 6px; text-align: right;">Qty</th>
              <th style="width: 135px; padding: 9px 6px; text-align: left;">Sumber / Ket</th>
              <th id="thArsipAksi" class="hidden" style="width: 56px; padding: 9px 4px; text-align: center;">Hapus</th>
            </tr>
          </thead>
          <tbody id="arsipTableBody">
            <tr><td colspan="10" style="padding: 28px; text-align: center; color: #64748b;">Belum ada data arsip dimuat.</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `,
    tableHeaders: {
    OUT: {
      col5: "Nama Toko",
      col6: "Alamat",
      col9: "Sumber Ekor",
    },
    IN_DAMAGE: {
      col5: "Keterangan / Tujuan",
      col6: "Lokasi / Zona",
      col9: "Unit Ekor / Truk",
    },
    ALL: {
      col5: "Keterangan",
      col6: "Lokasi",
      col9: "Sumber Ekor",
    },
  }

};

function openDynamicModal(modulKey, onReady) {
  const host = document.getElementById("modalDynamic");
  if (!host || !TEMPLATE_MODUL[modulKey]) return;

  host.innerHTML = TEMPLATE_MODUL[modulKey];
  host.querySelectorAll("[data-close]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      hideModal("modalDynamic");
      host.innerHTML = "";
    });
  });

  showModal("modalDynamic");
  if (typeof onReady === "function") onReady(host);
}


/* ================================================================================
    ⭐ KONVERSI FORMAT TANGGAL (dd-mm-yyyy <-> YYYY-MM-DD) ⭐
===================================================================================*/
function formatKeIso(tanggalTeks) {
    if (!tanggalTeks) return "";
    const str = String(tanggalTeks).trim();

    // Jika sudah berformat YYYY-MM-DD, langsung kembalikan apa adanya
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

    // Belah otomatis pakai garis miring (/) ATAU strip (-)
    const bagian = str.includes('/') ? str.split('/') : str.split('-');
    if (bagian.length !== 3) return str;

    // Kembalikan format standar ISO (YYYY-MM-DD)
    return `${bagian[2]}-${bagian[1].padStart(2, '0')}-${bagian[0].padStart(2, '0')}`;
}

function formatDariIso(isoTeks) {
    if (!isoTeks) return "";
    const str = String(isoTeks).trim();

    // Jika berformat YYYY-MM-DD, ubah ke dd-mm-yyyy untuk ditampilkan di input
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        const [yyyy, mm, dd] = str.split('-');
        return `${dd}-${mm}-${yyyy}`;
    }
    return str;
}
