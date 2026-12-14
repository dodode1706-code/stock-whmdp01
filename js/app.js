/**
 * ============================================================================
 * APP.JS — STATE UTAMA, AUTENTIKASI LOGIN, SINKRONISASI GAS & MODAL TERPADU
 * PT. MITRA DUNIA BARU PERKASA
 * ============================================================================
 */

const GAS_WEB_APP_URL =
  "https://script.google.com/macros/s/AKfycbwZg0GYGeVoaU53wM5eh6b93h5QKVkUIEAdI1a--sl_G2KlSgK0dPiMTLP05YBXnyY0/exec";
const STORAGE_KEY_USER = "mdbp_yard_user_v1";
const STORAGE_KEY_STATE = "mdbp_yard_state_v1";

function showModal(id) {
  const m = document.getElementById(id);
  if (!m) return;
  m.classList.remove("hidden");
  m.classList.add("open");
}

function hideModal(id) {
  const m = document.getElementById(id);
  if (!m) return;
  m.classList.add("hidden");
  m.classList.remove("open");
}

function getDefaultState() {
  return {
    ekorList: [
      { id: "AK-001", kepalaTruk: "Standby", semen: "", stok: 0 },
      { id: "AK-002", kepalaTruk: "Standby", semen: "", stok: 0 },
      { id: "AK-003", kepalaTruk: "Standby", semen: "", stok: 0 },
      { id: "AK-004", kepalaTruk: "Standby", semen: "", stok: 0 },
      { id: "AK-005", kepalaTruk: "Standby", semen: "", stok: 0 },
      { id: "AK-006", kepalaTruk: "Standby", semen: "", stok: 0 },
      { id: "AK-007", kepalaTruk: "Standby", semen: "", stok: 0 },
      { id: "AK-008", kepalaTruk: "Standby", semen: "", stok: 0 },
      { id: "AK-011", kepalaTruk: "Standby", semen: "", stok: 0 },
      { id: "AK-012", kepalaTruk: "Standby", semen: "", stok: 0 }
    ],
    activeSlots: ["AK-001", "AK-002", "AK-003", "AK-004"],
    trukBiasaList: [],
    chippingStok: 0,
    transactions: []
  };
}


let state = getDefaultState();
let currentUser = null;
let activeUnitContext = { zone: "EKOR", id: "" };
let editingTxId = null;

// ============================================================================
// INISIALISASI HALAMAN (URUTAN AMAN UNTUK ?dl=FILE_ID & MULTI-DEVICE POLLING)
// ============================================================================
document.addEventListener("DOMContentLoaded", function () {
  // === 1. MODE AUTO-DOWNLOAD DARI LINK HP (?dl=FILE_ID) — WAJIB PALING ATAS ===
  const urlParams = new URLSearchParams(window.location.search);
  const dlFileId = urlParams.get("dl");
  if (dlFileId) {
    document.body.innerHTML =
      '<div style="font-family:sans-serif;background:#0f172a;color:#fff;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;">' +
      '<h3 id="dlTitle">⏳ Menyiapkan Unduhan...</h3>' +
      '<p id="dlDesc" style="color:#94a3b8;font-size:14px;">Mohon tunggu sebentar...</p></div>';

    fetch(GAS_WEB_APP_URL, {
      method: "POST",
      body: JSON.stringify({ action: "getTempFileBase64", fileId: dlFileId })
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.status === "success") {
          const bc = atob(data.base64);
          const bn = new Array(bc.length);
          for (let i = 0; i < bc.length; i++) bn[i] = bc.charCodeAt(i);
          const blob = new Blob([new Uint8Array(bn)], { type: data.mimeType });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = data.fileName;
          document.body.appendChild(a);
          a.click();
          document.getElementById("dlTitle").textContent = "✅ File Berhasil Diunduh!";
          document.getElementById("dlDesc").innerHTML =
            "<b>" + data.fileName + "</b><br>Tersimpan di folder <b>Download</b> HP Anda.";
        } else {
          document.getElementById("dlTitle").textContent = "❌ Gagal Mengunduh";
          document.getElementById("dlDesc").textContent = data.message;
        }
      })
      .catch((err) => {
        document.getElementById("dlTitle").textContent = "❌ Error Jaringan";
        document.getElementById("dlDesc").textContent = err.message;
      });
    return; // Berhenti di sini agar tidak memuat aplikasi utama
  }

  // === 2. INISIALISASI APLIKASI UTAMA ===
  loadLocalState();
  bindEvents();
  checkSessionLogin();
  initDynamicReportToolbar();

  // Aktifkan kalender masking untuk modal-modal statis di index.html
  if (typeof aktifkan_Kalender_Masking === "function") {
    aktifkan_Kalender_Masking("iconCalEditArsip", "inpEditArsipDate");
    aktifkan_Kalender_Masking("iconCalFilterDari", "filterDari");
    aktifkan_Kalender_Masking("iconCalFilterSampai", "filterSampai");
    aktifkan_Kalender_Masking("iconCalUnit", "unitTanggal");
    aktifkan_Kalender_Masking("iconCalKeluar", "keluarTanggal");
    aktifkan_Kalender_Masking("iconCalEdit", "editTanggal");
    aktifkan_Kalender_Masking("iconCalEditBasic", "editBasicTanggal");
  }

  // === 3. NAVIGASI TAB KHUSUS SMARTPHONE ===
  (function initMobileViewSwitcher() {
    const btnYard = document.getElementById("btnMobileTabYard");
    const btnReport = document.getElementById("btnMobileTabReport");
    if (!btnYard || !btnReport) return;

    btnYard.addEventListener("click", () => {
      document.body.classList.remove("mobile-tab-report");
      btnYard.classList.add("active");
      btnReport.classList.remove("active");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    btnReport.addEventListener("click", () => {
      document.body.classList.add("mobile-tab-report");
      btnReport.classList.add("active");
      btnYard.classList.remove("active");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  })();

  // === 4. AUTO-SYNC MULTI-PERANGKAT SETIAP 20 DETIK ===
  setInterval(function () {
    if (!currentUser) return;
    if (typeof activeArchiveEditState !== "undefined" && activeArchiveEditState) return;
    if (document.querySelector(".modal.open")) return; // Jangan ganggu saat form modal terbuka

    if (localStorage.getItem(STORAGE_KEY_PENDING) === "1") {
      syncToGoogleSheets(true);
    } else {
      fetchInitialServerData(true); // Tarik update terbaru dari perangkat lain secara diam-diam
    }
  }, 20000);
});

function loadLocalState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_STATE);
    if (saved) {
      state = Object.assign(getDefaultState(), JSON.parse(saved));
    }
  } catch (e) {
    console.warn("Gagal load local state:", e);
  }
}

function saveLocalState() {
  try {
    localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(state));
  } catch (e) {
    console.warn("Gagal save local state:", e);
  }
}

// ============================================================================
// 1. LOGIN & SESSION MANAGEMENT
// ============================================================================
function checkSessionLogin() {
  const raw =
    localStorage.getItem(STORAGE_KEY_USER) ||
    sessionStorage.getItem(STORAGE_KEY_USER);
  if (raw) {
    try {
      currentUser = JSON.parse(raw);
      applyLoggedInUI();
      fetchInitialServerData();
      return;
    } catch (e) {
      localStorage.removeItem(STORAGE_KEY_USER);
      sessionStorage.removeItem(STORAGE_KEY_USER);
    }
  }
  showLoginOverlay();
}

function showLoginOverlay() {
  const overlay = document.getElementById("loginOverlay");
  const badgeBox = document.getElementById("userBadgeBox");
  if (overlay) {
    overlay.style.display = "flex";
    overlay.classList.remove("hidden");
  }
  if (badgeBox) badgeBox.classList.add("hidden");
  renderAll();
}

function applyLoggedInUI() {
  const overlay = document.getElementById("loginOverlay");
  const badgeBox = document.getElementById("userBadgeBox");
  const label = document.getElementById("activeUserLabel");

  if (overlay) {
    overlay.style.display = "none";
    overlay.classList.add("hidden");
  }
  if (badgeBox) badgeBox.classList.remove("hidden");
  if (label && currentUser) {
    label.textContent = "👤 " + currentUser.username + " (" + currentUser.level + ")";
  }
  renderAll();
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  const usernameEl = document.getElementById("loginUsername");
  const passwordEl = document.getElementById("loginPassword");
  const rememberEl = document.getElementById("rememberMe");
  const errBox = document.getElementById("loginErrorMsg");
  const submitBtn = document.getElementById("btnLoginSubmit");

  const username = (usernameEl ? usernameEl.value : "").trim();
  const password = (passwordEl ? passwordEl.value : "").trim();
  if (!username || !password) return;
  if (errBox) errBox.classList.add("hidden");

  if (!GAS_WEB_APP_URL || GAS_WEB_APP_URL.indexOf("TEMPEL_URL") !== -1) {
    currentUser = { username: username.toUpperCase(), level: "Admin" };
    localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(currentUser));
    applyLoggedInUI();
    return;
  }

  try {
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Memverifikasi...";
    }
    const res = await fetch(GAS_WEB_APP_URL, {
      method: "POST",
      body: JSON.stringify({ action: "login", username: username, password: password })
    });
    const data = await res.json();

    if (data.status === "success" && data.user) {
      currentUser = data.user;
      const store = rememberEl && rememberEl.checked ? localStorage : sessionStorage;
      store.setItem(STORAGE_KEY_USER, JSON.stringify(currentUser));
      applyLoggedInUI();
      await fetchInitialServerData();
    } else if (errBox) {
      errBox.textContent = data.message || "Username atau Password salah.";
      errBox.classList.remove("hidden");
    }
  } catch (err) {
    if (errBox) {
      errBox.textContent = "Gagal terhubung ke server: " + err.message;
      errBox.classList.remove("hidden");
    }
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Masuk Sistem";
    }
  }
}

function handleLogout() {
  tampilkanPesan("Keluar dari sesi pengguna saat ini?", "information", {
    yes: true,
    textYes: "Ya, Keluar",
    no: true,
    textNo: "Batal",
    onYes: async () => {
      if (localStorage.getItem(STORAGE_KEY_PENDING) === "1") {
        tampilkanPesan("Menyimpan perubahan terakhir sebelum keluar...", "loading");
        await syncToGoogleSheets(true);
        hapusPesan();
      }
      localStorage.removeItem(STORAGE_KEY_USER);
      sessionStorage.removeItem(STORAGE_KEY_USER);
      currentUser = null;
      showLoginOverlay();
    }
  });
}


// ============================================================================
// 2. SINKRONISASI GOOGLE SHEETS (MULTI-DEVICE SAFE + AUTO-MERGE)
// ============================================================================
const STORAGE_KEY_PENDING = "mdbp_pending_sync_v1";
const STORAGE_KEY_LAST_UPDATED = "mdbp_last_updated_v1";
let isSyncingNow = false;

function getClientLastUpdated() {
  return Number(localStorage.getItem(STORAGE_KEY_LAST_UPDATED)) || 0;
}

function setClientLastUpdated(ts) {
  if (ts && Number(ts) > 0) {
    try {
      localStorage.setItem(STORAGE_KEY_LAST_UPDATED, String(ts));
    } catch (e) {}
  }
}

function markPendingSync() {
  try {
    localStorage.setItem(STORAGE_KEY_PENDING, "1");
  } catch (e) {}
}

function clearPendingSync() {
  try {
    localStorage.removeItem(STORAGE_KEY_PENDING);
  } catch (e) {}
}

// Menggabungkan transaksi lokal yang baru saja dibuat ke state server terbaru saat terjadi bentrok
function mergeLocalIntoServerState(serverYardState) {
  if (!serverYardState || typeof serverYardState !== "object") return;

  const serverTxList = Array.isArray(serverYardState.transactions) ? serverYardState.transactions : [];
  const serverTxIds = new Set(serverTxList.map(function (t) { return t.id; }));

  // Cari transaksi lokal yang ID-nya belum ada di server (transaksi baru dari perangkat ini)
  const localNewTxs = (state.transactions || []).filter(function (t) {
    return t && t.id && !serverTxIds.has(t.id);
  });

  // Mulai dari basis state server terbaru
  const mergedState = Object.assign(getDefaultState(), serverYardState);
  mergedState.masterToko = state.masterToko || serverYardState.masterToko || [];
  mergedState.transactions = serverTxList.slice();

  // Terapkan ulang dampak stok dari transaksi lokal yang baru ke atas state server terbaru
  localNewTxs.forEach(function (tx) {
    mergedState.transactions.push(tx);
    const picks = Array.isArray(tx.picks) ? tx.picks : [];

    picks.forEach(function (p) {
      const qty = Number(p.qty) || 0;
      if (qty <= 0) return;

      const ekor = mergedState.ekorList.find(function (e) { return e.id === p.id; });
      const truk = mergedState.trukBiasaList.find(function (t) { return t.id === p.id; });

      if (tx.tipe === "IN") {
        if (ekor) {
          ekor.semen = p.semen || tx.semen;
          ekor.stok += qty;
        } else if (truk) {
          truk.stok += qty;
        } else if (p.id && p.id.indexOf("_") !== -1) {
          mergedState.trukBiasaList.push({
            id: p.id,
            noPol: p.label || tx.noPol,
            semen: p.semen || tx.semen,
            stok: qty
          });
        }
      } else if (tx.tipe === "OUT") {
        if (ekor) {
          ekor.stok = Math.max(0, ekor.stok - qty);
          if (ekor.stok === 0) ekor.semen = "";
        } else if (truk) {
          truk.stok = Math.max(0, truk.stok - qty);
        } else if (p.id === "CHIPPING") {
          mergedState.chippingStok = Math.max(0, mergedState.chippingStok - qty);
        }
      } else if (tx.tipe === "DAMAGE") {
        if (ekor) {
          ekor.stok = Math.max(0, ekor.stok - qty);
          if (ekor.stok === 0) ekor.semen = "";
        } else if (truk) {
          truk.stok = Math.max(0, truk.stok - qty);
        }
        mergedState.chippingStok += qty;
      }
    });
  });

  state = mergedState;
  saveLocalState();
}

async function fetchInitialServerData(isBackgroundPoll) {
  if (!GAS_WEB_APP_URL || GAS_WEB_APP_URL.indexOf("TEMPEL_URL") !== -1) return;

  // Jika ada perubahan lokal yang belum terkirim ke server, dorong dulu ke server!
  if (localStorage.getItem(STORAGE_KEY_PENDING) === "1") {
    await syncToGoogleSheets(true);
    return;
  }

  try {
    const res = await fetch(GAS_WEB_APP_URL + "?action=getInitialData");
    const data = await res.json();
    if (data.status === "success") {
      const serverTs = Number(data.lastUpdated) || 0;
      const localTs = getClientLastUpdated();

      // Jika polling latar belakang & tidak ada perubahan di server, lewati render ulang
      if (isBackgroundPoll && serverTs > 0 && serverTs === localTs) {
        return;
      }

      if (Array.isArray(data.tokoList)) state.masterToko = data.tokoList;
      if (data.yardState && typeof data.yardState === "object") {
        state = Object.assign(getDefaultState(), state, data.yardState);
        if (!Array.isArray(state.transactions)) state.transactions = [];
      }
      if (
        (!state.transactions || state.transactions.length === 0) &&
        Array.isArray(data.sheetTransactions) &&
        data.sheetTransactions.length > 0
      ) {
        state.transactions = data.sheetTransactions;
      }

      if (serverTs > 0) setClientLastUpdated(serverTs);
      saveLocalState();
      renderAll();
    }
  } catch (err) {
    if (!isBackgroundPoll) console.warn("Mode offline aktif:", err);
  }
}

async function syncToGoogleSheets(silent, forceOverwrite) {
  saveLocalState();
  markPendingSync();

  if (!GAS_WEB_APP_URL || GAS_WEB_APP_URL.indexOf("TEMPEL_URL") !== -1) {
    if (!silent) tampilkanPesan("URL Web App Apps Script belum diisi di app.js!", "exclamation", { yes: true, textYes: "OK" });
    return;
  }

  if (isSyncingNow) return;
  isSyncingNow = true;

  const syncBtn = document.getElementById("btnSyncServer");
  if (syncBtn) syncBtn.textContent = "⏳ Syncing...";
  if (!silent) tampilkanPesan("Menyinkronkan data ke Google Sheets...", "loading");

  try {
    const todayStr = getTodayISO();
    const activeDate =
      formatKeIso(document.getElementById("filterDari") && document.getElementById("filterDari").value) || todayStr;
    let targetTx = state.transactions.filter(function (t) {
      return t.tanggal === activeDate;
    });
    if (targetTx.length === 0 && state.transactions.length > 0) {
      const latestDate = state.transactions
        .map(function (t) { return t.tanggal; })
        .sort()
        .pop();
      targetTx = state.transactions.filter(function (t) {
        return t.tanggal === latestDate;
      });
    }

    const sheetRows = buildSheetRowsFromTransactions(targetTx);

    const payload = {
      action: "syncAllTransactions",
      targetTab: "Master_Input",
      o5String: buildO5Timestamp(targetTx.length > 0 ? targetTx[0].tanggal : todayStr),
      forceClear: true,
      clientLastUpdated: getClientLastUpdated(),
      forceOverwrite: Boolean(forceOverwrite),
      rows: sheetRows,
      yardState: {
        ekorList: state.ekorList,
        activeSlots: state.activeSlots,
        trukBiasaList: state.trukBiasaList,
        chippingStok: state.chippingStok,
        transactions: state.transactions
      }
    };

    const res = await fetch(GAS_WEB_APP_URL, {
      method: "POST",
      body: JSON.stringify(payload)
    });
    const result = await res.json();

    // JIKA BENTROK DENGAN PERANGKAT LAIN: Gabungkan data server terbaru + transaksi lokal, lalu kirim ulang!
    if (result.status === "conflict" && result.serverYardState && !forceOverwrite) {
      mergeLocalIntoServerState(result.serverYardState);
      if (result.lastUpdated) setClientLastUpdated(result.lastUpdated);
      renderAll();
      isSyncingNow = false;
      return await syncToGoogleSheets(silent, true);
    }

    if (result.status === "success") {
      clearPendingSync();
      if (result.lastUpdated) setClientLastUpdated(result.lastUpdated);
      if (!silent) tampilkanPesan(result.message, "sukses", null, 2500);
    } else if (!silent) {
      tampilkanPesan(result.message, "exclamation", { yes: true, textYes: "OK" });
    }
  } catch (err) {
    if (!silent) tampilkanPesan("Gagal sync: " + err.message, "exclamation", { yes: true, textYes: "OK" });
  } finally {
    isSyncingNow = false;
    if (syncBtn) syncBtn.textContent = "🔄 Sync";
  }
}


async function handleArchiveDay() {
  if (!GAS_WEB_APP_URL || GAS_WEB_APP_URL.indexOf("TEMPEL_URL") !== -1) {
    tampilkanPesan("URL Web App Apps Script belum diisi di app.js!", "exclamation", { yes: true, textYes: "OK" });
    return;
  }
  const targetDate =
    formatKeIso(document.getElementById("filterDari") && document.getElementById("filterDari").value) ||
    getTodayISO();

  tampilkanPesan(
    "Arsipkan transaksi tanggal <b>" + formatDateID(targetDate) + "</b> menjadi file <b>Stock_DDMMYY</b>?",
    "information",
    {
      yes: true,
      textYes: "Ya, Arsipkan",
      no: true,
      textNo: "Batal",
      onYes: async () => {
        const btn = document.getElementById("btnArchiveDay");
        if (btn) {
          btn.disabled = true;
          btn.textContent = "⏳ Proses...";
        }
        tampilkanPesan("Mengarsipkan data ke folder bulan berjalan...", "loading");
        try {
          await syncToGoogleSheets(true);
          const res = await fetch(GAS_WEB_APP_URL, {
            method: "POST",
            body: JSON.stringify({ action: "archiveDay", o5String: buildO5Timestamp(targetDate) })
          });
          const data = await res.json();
          if (data.status === "success") {
            tampilkanPesan(
              "Arsip tersimpan di folder <b>[" + data.folderName + "]</b>: " + data.fileName,
              "sukses",
              { yes: true, textYes: "OK" }
            );
          } else {
            tampilkanPesan(data.message, "exclamation", { yes: true, textYes: "OK" });
          }
        } catch (err) {
          tampilkanPesan("Error arsip: " + err.message, "exclamation", { yes: true, textYes: "OK" });
        } finally {
          if (btn) {
            btn.disabled = false;
            btn.textContent = "📦 Arsipkan";
          }
        }
      }
    }
  );
}


// ============================================================================
// 3. SMART SWITCHER 4 SLOT
// ============================================================================
function toggleActiveSlot(ekorId) {
  const idx = state.activeSlots.indexOf(ekorId);
  if (idx > -1) {
    state.activeSlots.splice(idx, 1);
  } else {
    if (state.activeSlots.length >= 4) state.activeSlots.shift();
    state.activeSlots.push(ekorId);
  }
  saveLocalState();
  renderEkorPills();
  renderEkorGrid();
}

// ============================================================================
// 4. MODAL 1: AKSI UNIT (STOK MASUK / MUTASI RUSAK / SET KEPALA TRUK)
// ============================================================================
function openModalUnit(zone, unitId) {
  activeUnitContext = { zone: zone, id: unitId };
  const ekor = state.ekorList.find(function (e) { return e.id === unitId; });
  const truk = state.trukBiasaList.find(function (t) { return t.id === unitId; });
  const namaUnit = ekor ? ekor.id : truk ? truk.noPol : unitId;
  const curSemen = ekor ? ekor.semen : truk ? truk.semen : "";
  const curStok = ekor ? ekor.stok : truk ? truk.stok : 0;

  document.getElementById("modalUnitTitle").textContent = "Unit " + namaUnit;
  document.getElementById("modalUnitSub").textContent =
    curStok > 0
      ? "Isi saat ini: " + curSemen + " (" + formatNumber(curStok) + " Zak)"
      : "Status: Kosong (0 Zak)";

  const kepalaGroup = document.getElementById("kepalaTrukGroup");
  const selectKepala = document.getElementById("selectKepalaTruk");
  if (ekor) {
    kepalaGroup.style.display = "flex";
    selectKepala.value = ekor.kepalaTruk || "Standby";
  } else {
    kepalaGroup.style.display = "none";
  }

  document.getElementById("unitTanggal").value = formatDariIso(getTodayISO());
  document.getElementById("unitQty").value = "";
  document.getElementById("unitCatatan").value = "";

  const typeSel = document.getElementById("unitTypeSemen");
  if (curStok > 0 && curSemen) {
    typeSel.value = curSemen;
    typeSel.disabled = true;
  } else {
    typeSel.disabled = false;
  }

  switchUnitMode("IN");
  showModal("modalUnit");
}

function switchUnitMode(mode) {
  document.getElementById("unitActionMode").value = mode;
  document.querySelectorAll("#modalUnit .act-tab").forEach(function (b) {
    b.classList.toggle("active", b.dataset.act === mode);
  });

  const grpSemen = document.getElementById("unitTypeGroup");
  const grpChips = document.getElementById("quickQtyChips");
  if (grpSemen) grpSemen.style.display = mode === "DAMAGE" ? "none" : "flex";
  if (grpChips) grpChips.style.display = mode === "DAMAGE" ? "none" : "flex";
}

function handleUnitFormSubmit(e) {
  e.preventDefault();
  const mode = document.getElementById("unitActionMode").value;
  const tanggal = formatKeIso(document.getElementById("unitTanggal").value) || getTodayISO();
  const qty = parseInt(document.getElementById("unitQty").value, 10);
  const semen = document.getElementById("unitTypeSemen").value;
  const catatan = (document.getElementById("unitCatatan").value || "").trim();

  if (!qty || qty <= 0) {
    tampilkanPesan("Masukkan kuantitas zak yang valid.", "exclamation", { yes: true, textYes: "OK" });
    return;
  }

  const ekor = state.ekorList.find(function (x) { return x.id === activeUnitContext.id; });
  const truk = state.trukBiasaList.find(function (x) { return x.id === activeUnitContext.id; });
  const noPol = ekor
    ? (ekor.kepalaTruk && ekor.kepalaTruk !== "Standby" ? ekor.kepalaTruk : ekor.id)
    : truk
    ? truk.noPol
    : "-";

  if (mode === "IN") {
    if (ekor) {
      if (ekor.stok > 0 && ekor.semen !== semen) {
        tampilkanPesan("Ekor " + ekor.id + " masih berisi " + ekor.semen + ". Habiskan dulu sebelum mengisi " + semen + "!", "exclamation", { yes: true, textYes: "OK" });
        return;
      }
      ekor.semen = semen;
      ekor.stok += qty;
    } else if (truk) {
      truk.stok += qty;
    }

    state.transactions.push({
      id: "TX-" + Date.now(),
      tanggal: tanggal,
      tipe: "IN",
      noPol: noPol,
      namaToko: "STOK MASUK",
      alamat: "YARD MDBP",
      semen: semen,
      qty: qty,
      picks: [{ id: ekor ? ekor.id : truk.id, label: ekor ? ekor.id : truk.noPol, semen: semen, qty: qty }],
      sumberText: (ekor ? ekor.id : truk.noPol) + ": +" + qty,
      keterangan: catatan || "Stok Masuk",
      inputBy: (currentUser && currentUser.username) || "USER"
    });
  } else {
    const curStok = ekor ? ekor.stok : truk ? truk.stok : 0;
    const curSemen = ekor ? ekor.semen : truk ? truk.semen : "Chipping";
    if (qty > curStok) {
      tampilkanPesan("Jumlah rusak melebihi stok tersedia (" + curStok + " zak)!", "exclamation", { yes: true, textYes: "OK" });
      return;
    }

    if (ekor) {
      ekor.stok -= qty;
      if (ekor.stok === 0) ekor.semen = "";
    } else if (truk) {
      truk.stok -= qty;
    }
    state.chippingStok += qty;

    state.transactions.push({
      id: "TX-" + Date.now(),
      tanggal: tanggal,
      tipe: "DAMAGE",
      noPol: noPol,
      namaToko: "PALET CHIPPING",
      alamat: "ZONA C",
      semen: curSemen,
      qty: qty,
      picks: [{ id: ekor ? ekor.id : truk.id, label: ekor ? ekor.id : truk.noPol, semen: curSemen, qty: qty }],
      sumberText: (ekor ? ekor.id : truk.noPol) + ": -" + qty,
      keterangan: catatan || "Mutasi Semen Rusak",
      inputBy: (currentUser && currentUser.username) || "USER"
    });
  }

  hideModal("modalUnit");
  renderAll();
  syncToGoogleSheets(true);
}

// ============================================================================
// 5. MODAL TERPADU TAMBAH & EDIT PEMBELIAN (OUT) — SESUAI DESAIN REFERENSI
// ============================================================================
function parseLegacySumberText(sumberText) {
  const map = {};
  if (!sumberText) return map;
  const regex = /(AK-\d+|CHIPPING|[A-Z]{1,2}\s?\d{3,4}\s?[A-Z]{0,3})\s*:\s*([+-]?\d+)/gi;
  let match;
  while ((match = regex.exec(sumberText)) !== null) {
    const key = match[1].trim().toUpperCase();
    const val = Math.abs(parseInt(match[2], 10)) || 0;
    if (val > 0) map[key] = (map[key] || 0) + val;
  }
  return map;
}

function getPreviousPicksMap(tx) {
  const map = {};
  if (!tx) return map;

  // 1. Jika transaksi punya array picks tersimpan di state
  if (Array.isArray(tx.picks) && tx.picks.length > 0) {
    tx.picks.forEach(function (p) {
      map[p.id] = (map[p.id] || 0) + (Number(p.qty) || 0);
    });
    return map;
  }

  // 2. Coba baca dari teks kolom Sumber Ekor (misal: "AK-002: 800")
  const parsed = parseLegacySumberText(tx.sumberText);
  if (Object.keys(parsed).length > 0) {
    return parsed;
  }

  // 3. Fallback untuk data lama dari Google Sheets yang kolom Sumber-nya masih kosong ("-" / "")
  const totalQty = Number(tx.qty) || 0;
  if (totalQty > 0 && tx.tipe === "OUT") {
    const targetSemen = String(tx.semen || "").split("+")[0].trim().toLowerCase();
    // Cari ekor yang jenis semennya sama, atau ambil ekor pertama yang aktif
    const matchEkor =
      state.ekorList.find(function (e) {
        return String(e.semen || "").toLowerCase() === targetSemen && e.stok > 0;
      }) ||
      state.ekorList.find(function (e) {
        return String(e.semen || "").toLowerCase() === targetSemen;
      }) ||
      state.ekorList[0];

    if (matchEkor) {
      map[matchEkor.id] = totalQty;
    }
  }

  return map;
}

function buildSumberCardsForModal(editTx) {
  const prevMap = getPreviousPicksMap(editTx);
  const items = [];

  // 1. Ekor AK-001 s/d AK-010
  state.ekorList.forEach(function (e) {
    const prevQty = prevMap[e.id] || 0;
    const effectiveAvail = e.stok + prevQty;
    if (effectiveAvail > 0) {
      let merk = e.semen;
      if (!merk && editTx && Array.isArray(editTx.picks)) {
        const found = editTx.picks.find(function (p) { return p.id === e.id; });
        if (found) merk = found.semen;
      }
      if (!merk && editTx) merk = String(editTx.semen || "Andalas").split("+")[0].trim();

      items.push({
        id: e.id,
        label: e.id,
        semen: merk || "Andalas",
        avail: effectiveAvail,
        currentVal: prevQty
      });
    }
  });

  // 2. Truk Biasa (Zona B)
  state.trukBiasaList.forEach(function (t) {
    const prevQty = prevMap[t.id] || prevMap[t.noPol.toUpperCase()] || 0;
    const effectiveAvail = t.stok + prevQty;
    if (effectiveAvail > 0) {
      items.push({
        id: t.id,
        label: t.noPol,
        semen: t.semen || "Andalas",
        avail: effectiveAvail,
        currentVal: prevQty
      });
    }
  });

  // 3. Palet Chipping (Zona C)
  const prevChipping = prevMap["CHIPPING"] || 0;
  const availChipping = state.chippingStok + prevChipping;
  if (availChipping > 0) {
    items.push({
      id: "CHIPPING",
      label: "Chipping",
      semen: "Chipping",
      avail: availChipping,
      currentVal: prevChipping
    });
  }

  return items;
}

function renderSumberCards(items) {
  const container = document.getElementById("sumberList");
  if (!container) return;

  if (items.length === 0) {
    container.innerHTML =
      '<div class="hint" style="padding:16px;text-align:center;">Semua unit stok kosong (0 zak). Silakan input stok masuk terlebih dahulu.</div>';
    updateTotalAmbilBadge();
    return;
  }

  container.innerHTML = items
    .map(function (item) {
      const merkTitle = getTypeTitleCase(item.semen);
      const activeClass = item.currentVal > 0 ? "has-qty" : "";
      return `
        <div class="sumber-item-card ${activeClass}" data-unit-id="${item.id}" data-unit-label="${item.label}" data-semen="${item.semen}" data-avail="${item.avail}">
          <div class="sumber-item-info">
            <div class="sumber-item-top">
              <span class="sumber-item-name">${item.label}</span>
              <span class="type-badge badge-${merkTitle}">${item.semen}</span>
            </div>
            <span class="sumber-item-avail">Tersedia: ${formatNumber(item.avail)} zak</span>
          </div>
          <div class="sumber-item-controls">
            <button type="button" class="btn-chip btn-habiskan">Habiskan</button>
            <input type="number" class="sumber-qty-input" min="0" max="${item.avail}" value="${item.currentVal}" />
          </div>
        </div>
      `;
    })
    .join("");

  container.querySelectorAll(".sumber-item-card").forEach(function (card) {
    const input = card.querySelector(".sumber-qty-input");
    const btnHabiskan = card.querySelector(".btn-habiskan");
    const maxAvail = parseInt(card.getAttribute("data-avail"), 10) || 0;

    btnHabiskan.addEventListener("click", function () {
      input.value = maxAvail;
      card.classList.toggle("has-qty", maxAvail > 0);
      updateTotalAmbilBadge();
    });

    input.addEventListener("input", function () {
      let val = parseInt(input.value, 10) || 0;
      if (val < 0) val = 0;
      card.classList.toggle("has-qty", val > 0);
      updateTotalAmbilBadge();
    });
  });

  updateTotalAmbilBadge();
}

function updateTotalAmbilBadge() {
  const badge = document.getElementById("totalAmbilBadge");
  if (!badge) return;
  let total = 0;
  document.querySelectorAll("#sumberList .sumber-qty-input").forEach(function (inp) {
    total += parseInt(inp.value, 10) || 0;
  });
  badge.textContent = "Total Diambil: " + formatNumber(total) + " zak";
}

function openModalKeluar(editTx) {
  const isEdit = Boolean(editTx && editTx.id);
  editingTxId = isEdit ? editTx.id : null;

  const items = buildSumberCardsForModal(isEdit ? editTx : null);
  if (!isEdit && items.length === 0) {
    tampilkanPesan("Semua unit kosong! Input stok masuk terlebih dahulu.", "information", { yes: true, textYes: "OK" });
    return;
  }

  document.getElementById("editTxId").value = isEdit ? editTx.id : "";
  document.getElementById("modalKeluarTitle").textContent = isEdit
    ? "Edit Pembelian (" + editTx.id + ")"
    : "Tambah Pembelian";
  document.getElementById("btnSubmitKeluar").textContent = isEdit
    ? "Simpan Perubahan"
    : "Simpan Pembelian";

  document.getElementById("keluarTanggal").value = formatDariIso(isEdit ? editTx.tanggal : getTodayISO())
  document.getElementById("keluarToko").value = isEdit ? editTx.namaToko || "" : "";
  document.getElementById("keluarNopol").value = isEdit ? editTx.noPol || "" : "";
  document.getElementById("keluarAlamat").value = isEdit ? editTx.alamat || "" : "";

  renderSumberCards(items);
  showModal("modalKeluar");
}

function handleKeluarFormSubmit(e) {
  e.preventDefault();
  const tanggal = formatKeIso(document.getElementById("keluarTanggal").value) || getTodayISO();
  const namaToko = (document.getElementById("keluarToko").value || "-").trim().toUpperCase();
  const noPol = (document.getElementById("keluarNopol").value || "-").trim().toUpperCase();
  const alamat = (document.getElementById("keluarAlamat").value || "-").trim().toUpperCase();

  const cards = document.querySelectorAll("#sumberList .sumber-item-card");
  const picks = [];

  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    const unitId = card.getAttribute("data-unit-id");
    const unitLabel = card.getAttribute("data-unit-label");
    const semen = card.getAttribute("data-semen") || "Andalas";
    const maxAvail = parseInt(card.getAttribute("data-avail"), 10) || 0;
    const qty = parseInt(card.querySelector(".sumber-qty-input").value, 10) || 0;

    if (qty < 0 || qty > maxAvail) {
      tampilkanPesan("Jumlah ambil pada " + unitLabel + " melebihi stok tersedia (" + maxAvail + " zak)!", "exclamation", { yes: true, textYes: "OK" });
      return;
    }
    if (qty > 0) {
      picks.push({ id: unitId, label: unitLabel, semen: semen, qty: qty });
    }
  }

  if (picks.length === 0) {
    tampilkanPesan("Masukkan jumlah zak minimal pada 1 unit sumber stok!", "exclamation", { yes: true, textYes: "OK" });
    return;
  }

  // Jika mode EDIT, kembalikan dulu stok lama dari transaksi ini sebelum memotong stok baru
  const existingTx = editingTxId
    ? state.transactions.find(function (t) { return t.id === editingTxId; })
    : null;

  if (existingTx) {
    rollbackTransactionStock(existingTx);
  }

  // Potong stok sesuai input baru
  let totalQty = 0;
  const semenSet = [];
  const sumberLabels = [];

  picks.forEach(function (p) {
    totalQty += p.qty;
    if (semenSet.indexOf(p.semen) === -1) semenSet.push(p.semen);

    const ekor = state.ekorList.find(function (x) { return x.id === p.id; });
    const truk = state.trukBiasaList.find(function (x) { return x.id === p.id; });

    if (ekor) {
      ekor.stok = Math.max(0, ekor.stok - p.qty);
      if (ekor.stok === 0) ekor.semen = "";
      sumberLabels.push(ekor.id + ": " + p.qty);
    } else if (truk) {
      truk.stok = Math.max(0, truk.stok - p.qty);
      sumberLabels.push(truk.noPol + ": " + p.qty);
    } else if (p.id === "CHIPPING") {
      state.chippingStok = Math.max(0, state.chippingStok - p.qty);
      sumberLabels.push("CHIPPING: " + p.qty);
    }
  });

  if (existingTx) {
    existingTx.tanggal = tanggal;
    existingTx.noPol = noPol;
    existingTx.namaToko = namaToko;
    existingTx.alamat = alamat;
    existingTx.semen = semenSet.join(" + ");
    existingTx.qty = totalQty;
    existingTx.picks = picks;
    existingTx.sumberText = sumberLabels.join(", ");
    existingTx.inputBy = ((currentUser && currentUser.username) || "USER") + " (Edit)";
  } else {
    state.transactions.push({
      id: "TX-" + Date.now(),
      tanggal: tanggal,
      tipe: "OUT",
      noPol: noPol,
      namaToko: namaToko,
      alamat: alamat,
      semen: semenSet.join(" + "),
      qty: totalQty,
      picks: picks,
      sumberText: sumberLabels.join(", "),
      keterangan: "",
      inputBy: (currentUser && currentUser.username) || "USER"
    });
  }

  editingTxId = null;
  hideModal("modalKeluar");
  renderAll();
  syncToGoogleSheets(true);
}

// ============================================================================
// 6. EDIT & HAPUS BARIS TERPILIH DI TOOLBAR TABEL
// ============================================================================
function rollbackTransactionStock(tx) {
  const prevMap = getPreviousPicksMap(tx);
  Object.keys(prevMap).forEach(function (unitKey) {
    const qtyBack = prevMap[unitKey] || 0;
    if (qtyBack <= 0) return;

    const ekor = state.ekorList.find(function (x) {
      return x.id === unitKey;
    });
    const truk = state.trukBiasaList.find(function (x) {
      return x.id === unitKey || x.noPol.toUpperCase() === unitKey;
    });

    if (tx.tipe === "OUT") {
      if (ekor) {
        if (!ekor.semen) {
          const foundPick = Array.isArray(tx.picks)
            ? tx.picks.find(function (p) {
                return p.id === unitKey;
              })
            : null;
          ekor.semen =
            (foundPick && foundPick.semen) ||
            String(tx.semen || "Andalas").split("+")[0].trim();
        }
        ekor.stok += qtyBack;
      } else if (truk) {
        truk.stok += qtyBack;
      } else if (unitKey === "CHIPPING") {
        state.chippingStok += qtyBack;
      }
    } else if (tx.tipe === "IN") {
      if (ekor) {
        ekor.stok = Math.max(0, ekor.stok - qtyBack);
        if (ekor.stok === 0) ekor.semen = "";
      } else if (truk) {
        truk.stok = Math.max(0, truk.stok - qtyBack);
      }
    } else if (tx.tipe === "DAMAGE") {
      if (ekor) {
        if (!ekor.semen) ekor.semen = tx.semen || "Andalas";
        ekor.stok += qtyBack;
      } else if (truk) {
        truk.stok += qtyBack;
      }
      state.chippingStok = Math.max(0, state.chippingStok - qtyBack);
    }
  });
}

function openEditTx(txId) {
  const tx = state.transactions.find(function (t) {
    return t.id === txId;
  });
  if (!tx) return;

  if (tx.tipe === "OUT") {
    openModalKeluar(tx);
    return;
  }

  editingTxId = tx.id;
  document.getElementById("modalEditBasicTitle").textContent =
    "Edit Mutasi (" + tx.tipe + ")";
  document.getElementById("editBasicTanggal").value = formatDariIso(tx.tanggal);
  document.getElementById("editBasicNoPol").value = tx.noPol || "";
  document.getElementById("editBasicQty").value = tx.qty || 0;

  const grpSemen = document.getElementById("groupEditBasicSemen");
  const selSemen = document.getElementById("editBasicSemen");
  if (grpSemen && selSemen) {
    grpSemen.style.display = tx.tipe === "IN" ? "flex" : "none";
    selSemen.value = tx.typeSemen || tx.semen || "Andalas";
  }

  showModal("modalEditBasic");
}

function handleEditBasicSubmit(e) {
  e.preventDefault();
  const tx = state.transactions.find(function (t) {
    return t.id === editingTxId;
  });
  if (!tx) return;

  const newQty = parseInt(document.getElementById("editBasicQty").value, 10);
  if (!newQty || newQty <= 0) {
    tampilkanPesan("Masukkan kuantitas yang valid.", "exclamation", { yes: true, textYes: "OK" });
    return;
  }

  const selSemen = document.getElementById("editBasicSemen");
  const newSemen =
    tx.tipe === "IN" && selSemen
      ? selSemen.value
      : tx.typeSemen || tx.semen || "Andalas";

  rollbackTransactionStock(tx);
  const diffQty = newQty;
  tx.semen = newSemen;
  tx.typeSemen = newSemen;

  const inputPol = (document.getElementById("editBasicNoPol").value || tx.noPol || "-")
    .trim()
    .toUpperCase();

  const firstPick =
    Array.isArray(tx.picks) && tx.picks[0] ? tx.picks[0] : null;

  if (firstPick) {
    const ekor = state.ekorList.find(function (x) {
      return x.id === firstPick.id;
    });
    const truk = state.trukBiasaList.find(function (x) {
      return x.id === firstPick.id || x.noPol.toUpperCase() === (tx.noPol || "").toUpperCase();
    });

  if (tx.tipe === "IN") {
    if (ekor) {
      ekor.semen = tx.semen;
      ekor.stok += diffQty;
      firstPick.semen = tx.semen;
    } else if (truk) {
      truk.semen = tx.semen;
      truk.stok += diffQty;
      firstPick.semen = tx.semen;
      if (inputPol && inputPol !== "-") {
        truk.id = inputPol + "_" + (truk.semen || tx.semen);
        truk.noPol = inputPol;
        firstPick.id = truk.id;
        firstPick.label = inputPol;
      }
    }
    } else if (tx.tipe === "DAMAGE") {
      if (ekor) {
        ekor.stok = Math.max(0, ekor.stok - diffQty);
        if (ekor.stok === 0) ekor.semen = "";
      } else if (truk) {
        truk.stok = Math.max(0, truk.stok - diffQty);
      }
      state.chippingStok += diffQty;
    }

    firstPick.qty = diffQty;
    tx.sumberText =
      firstPick.label + ": " + (tx.tipe === "IN" ? "+" : "-") + diffQty;
  } else {
    // Fallback jika baris lama dari Google Sheets belum punya array picks
    const sign = tx.tipe === "IN" ? "+" : "-";
    tx.sumberText = inputPol + ": " + sign + diffQty;
  }

  tx.tanggal = formatKeIso(document.getElementById("editBasicTanggal").value) || tx.tanggal;
  tx.noPol = inputPol;
  tx.qty = newQty;
  tx.inputBy = ((currentUser && currentUser.username) || "USER") + " (Edit)";

  editingTxId = null;
  hideModal("modalEditBasic");
  renderAll();
  syncToGoogleSheets(true);
}

function deleteTx(txId) {
  const tx = state.transactions.find(function (t) {
    return t.id === txId;
  });
  if (!tx) return;

  tampilkanPesan(
    "Hapus baris transaksi terpilih ini? Saldo stok di yard akan dikembalikan otomatis.",
    "exclamation",
    {
      yes: true,
      textYes: "Ya, Hapus",
      no: true,
      textNo: "Batal",
      onYes: () => {
        rollbackTransactionStock(tx);
        state.transactions = state.transactions.filter(function (t) {
          return t.id !== txId;
        });
        window.selectedTxId = null;
        renderAll();
        syncToGoogleSheets(true);
        tampilkanPesan("Transaksi berhasil dihapus & saldo stok dikembalikan.", "sukses", null, 2200);
      }
    }
  );
}

function selectReportRow(txId) {
  window.selectedTxId = window.selectedTxId === txId ? null : txId;
  renderReportTable();
}

function openHistorySlot(initialSlotId) {
  openDynamicModal("historySlot", function () {
    const selSlot = document.getElementById("dynSelectSlot");
    const selTipe = document.getElementById("dynFilterTipe");
    const tbody = document.getElementById("dynHistoryBody");
    const statsEl = document.getElementById("dynHistoryStats");
    const titleEl = document.getElementById("dynHistoryTitle");

    const options = [{ id: "ALL", label: "Semua Slot (Gabungan)" }];
    state.ekorList.forEach(function (e) {
      options.push({ id: e.id, label: e.id + " (" + (e.semen || "Kosong") + " — " + formatNumber(e.stok) + " zak)" });
    });
    state.trukBiasaList.forEach(function (t) {
      options.push({ id: t.id, label: "Truk Biasa: " + t.noPol + " (" + formatNumber(t.stok) + " zak)" });
    });
    options.push({ id: "CHIPPING", label: "PALET CHIPPING (" + formatNumber(state.chippingStok) + " zak)" });

    selSlot.innerHTML = options
      .map(function (o) {
        return `<option value="${o.id}">${o.label}</option>`;
      })
      .join("");

    selSlot.value = initialSlotId || "ALL";

    function renderSlotLedger() {
      const targetId = selSlot.value;
      const filterTipe = selTipe.value;
      const trukObj = state.trukBiasaList.find(function (t) { return t.id === targetId; });
      const matchKeyUpper = trukObj ? trukObj.noPol.toUpperCase() : targetId.toUpperCase();

      titleEl.textContent =
        targetId === "ALL"
          ? "Kartu Stok — Semua Slot"
          : "Kartu Stok — " + (trukObj ? trukObj.noPol : targetId);

      // Urutkan transaksi kronologis (lama -> baru) untuk hitung saldo berjalan
      const sorted = state.transactions.slice().sort(function (a, b) {
        if (a.tanggal !== b.tanggal) return a.tanggal.localeCompare(b.tanggal);
        return String(a.id).localeCompare(String(b.id));
      });

      let runningBalance = 0;
      let totalIn = 0;
      let totalOut = 0;
      let totalDamage = 0;
      const ledgerRows = [];

      sorted.forEach(function (tx) {
        const prevMap = getPreviousPicksMap(tx);
        let delta = 0;

        if (targetId === "ALL") {
          delta = Number(tx.qty) || 0;
        } else {
          delta = prevMap[targetId] || prevMap[matchKeyUpper] || 0;
        }

        if (delta <= 0) return;

        let signedChange = 0;
        if (tx.tipe === "IN") {
          signedChange = targetId === "CHIPPING" ? 0 : delta;
          totalIn += signedChange;
        } else if (tx.tipe === "DAMAGE") {
          if (targetId === "CHIPPING") {
            signedChange = delta;
            totalIn += delta;
          } else {
            signedChange = -delta;
            totalDamage += delta;
          }
        } else if (tx.tipe === "OUT") {
          signedChange = -delta;
          totalOut += delta;
        }

        runningBalance += signedChange;

        if (filterTipe !== "ALL" && tx.tipe !== filterTipe) return;

        ledgerRows.push({
          tx: tx,
          signedChange: signedChange,
          saldoAfter: runningBalance
        });
      });

      statsEl.innerHTML =
        `<div class="stat-box">Masuk (+): <strong>${formatNumber(totalIn)} Zak</strong></div>` +
        `<div class="stat-box">Keluar (-): <strong>${formatNumber(totalOut)} Zak</strong></div>` +
        `<div class="stat-box">Rusak (-): <strong>${formatNumber(totalDamage)} Zak</strong></div>` +
        `<div class="stat-box">Saldo Akhir: <strong>${formatNumber(runningBalance)} Zak</strong></div>`;

      if (ledgerRows.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#94a3b8;padding:18px;">Belum ada riwayat mutasi untuk slot ini.</td></tr>`;
        return;
      }

      tbody.innerHTML = ledgerRows
        .map(function (row, idx) {
          const tx = row.tx;
          const signStr = row.signedChange > 0 ? "+" + formatNumber(row.signedChange) : formatNumber(row.signedChange);
          const signColor = row.signedChange > 0 ? "#4ade80" : "#f87171";
          const ket = tx.tipe === "OUT" ? tx.namaToko : (tx.keterangan || tx.namaToko || "-");
          return `
            <tr>
              <td class="col-no">${String(idx + 1).padStart(2, "0")}</td>
              <td class="col-tgl">${formatDateID(tx.tanggal)}</td>
              <td class="col-tipe"><span class="badge-tx ${tx.tipe.toLowerCase()}">${tx.tipe}</span></td>
              <td class="col-nopol"><strong>${tx.noPol || "-"}</strong></td>
              <td class="col-toko">${ket}</td>
              <td class="col-qty" style="text-align:right; color:${signColor}; font-weight:700;">${signStr}</td>
              <td class="col-qty" style="text-align:right;"><strong>${formatNumber(row.saldoAfter)}</strong></td>
            </tr>
          `;
        })
        .join("");
    }

    selSlot.addEventListener("change", renderSlotLedger);
    selTipe.addEventListener("change", renderSlotLedger);
    renderSlotLedger();
  });
}

function updateDateChipActiveState() {
  const btnHariIni = document.getElementById("btnFilterHariIni");
  const btnSemuaTgl = document.getElementById("btnFilterSemuaTanggal");
  const dari = formatKeIso(document.getElementById("filterDari")?.value || "");
  const sampai = formatKeIso(document.getElementById("filterSampai")?.value || "");
  if (!btnHariIni || !btnSemuaTgl) return;

  const today = getTodayISO();
  btnHariIni.classList.remove("active");
  btnSemuaTgl.classList.remove("active");

  if (!dari && !sampai) {
    btnSemuaTgl.classList.add("active");
  } else if (dari === today && sampai === today) {
    btnHariIni.classList.add("active");
  }
}

// ============================================================================
// 7. EVENT LISTENERS LENGKAP
// ============================================================================
function bindEvents() {
  const loginForm = document.getElementById("loginForm");
  if (loginForm) loginForm.addEventListener("submit", handleLoginSubmit);

  const btnLogout = document.getElementById("btnLogout");
  if (btnLogout) btnLogout.addEventListener("click", handleLogout);

  const btnSync = document.getElementById("btnSyncServer");
  if (btnSync) {
    btnSync.addEventListener("click", function () {
      syncToGoogleSheets(false);
    });
  }

  const btnArchive = document.getElementById("btnArchiveDay");
  if (btnArchive) btnArchive.addEventListener("click", handleArchiveDay);

  const btnReset = document.getElementById("btnResetDemo");
  if (btnReset) {
    btnReset.addEventListener("click", function () {
      if (!confirm("Reset data demo ke posisi awal?")) return;
      state = getDefaultState();
      saveLocalState();
      renderAll();
    });
  }

  // Toolbar Edit & Hapus di atas tabel
  const btnToolbarEdit = document.getElementById("btnToolbarEdit");
  if (btnToolbarEdit) {
    btnToolbarEdit.addEventListener("click", function () {
      if (window.selectedTxId) openEditTx(window.selectedTxId);
    });
  }

  const btnToolbarDelete = document.getElementById("btnToolbarDelete");
  if (btnToolbarDelete) {
    btnToolbarDelete.addEventListener("click", function () {
      if (window.selectedTxId) deleteTx(window.selectedTxId);
    });
  }

  // Set Kepala Truk langsung saat dropdown berubah di Modal Unit
  const selectKepala = document.getElementById("selectKepalaTruk");
  if (selectKepala) {
    selectKepala.addEventListener("change", function () {
      const ekor = state.ekorList.find(function (x) {
        return x.id === activeUnitContext.id;
      });
      if (ekor) {
        ekor.kepalaTruk = selectKepala.value || "Standby";
        saveLocalState();
        renderEkorGrid();
      }
    });
  }

  // Modal Unit (#modalUnit)
  document.querySelectorAll("#modalUnit .act-tab").forEach(function (btn) {
    btn.addEventListener("click", function () {
      switchUnitMode(btn.dataset.act);
    });
  });

  document.querySelectorAll("#quickQtyChips .btn-chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
      document.getElementById("unitQty").value = chip.dataset.qty;
    });
  });

  const formUnit = document.getElementById("formUnitAction");
  if (formUnit) formUnit.addEventListener("submit", handleUnitFormSubmit);

  // Modal Truk Biasa (#modalTrukBiasa)
  const btnTambahTruk = document.getElementById("btnTambahTrukBiasa");
  if (btnTambahTruk) {
    btnTambahTruk.addEventListener("click", function () {
      if (typeof openDynamicModal === "function") {
        openDynamicModal("modalTrukBiasa");
      }
      if (typeof aktifkan_Kalender_Masking === "function") {
        aktifkan_Kalender_Masking("iconCalTb", "tbTanggal");
      }

      const elTbTanggal = document.getElementById("tbTanggal");
      const elTbNoPol = document.getElementById("tbNoPol");
      const elTbQty = document.getElementById("tbQty");
      if (elTbTanggal) elTbTanggal.value = formatDariIso(getTodayISO());
      if (elTbNoPol) elTbNoPol.value = "";
      if (elTbQty) elTbQty.value = "";
    });
  }

  // 3. Gunakan event delegation pada document agar submit modal dinamis tertangkap
  document.addEventListener("submit", function (e) {
    if (!e.target || e.target.id !== "formTrukBiasa") return;
    e.preventDefault();

    const tanggal = formatKeIso(document.getElementById("tbTanggal").value) || getTodayISO();
    const noPol = (document.getElementById("tbNoPol").value || "").trim().toUpperCase();
    const semen = document.getElementById("tbTypeSemen").value;
    const qty = parseInt(document.getElementById("tbQty").value, 10);
    if (!noPol || !qty || qty <= 0) return;

    const trukId = noPol + "_" + semen;
    const existing = state.trukBiasaList.find(function (t) {
      return t.id === trukId;
    });
    if (existing) {
      existing.stok += qty;
    } else {
      state.trukBiasaList.push({ id: trukId, noPol: noPol, semen: semen, stok: qty });
    }

    state.transactions.push({
      id: "TX-" + Date.now(),
      tanggal: tanggal,
      tipe: "IN",
      noPol: noPol,
      namaToko: "TRUK BIASA (TRANSIT)",
      alamat: "ZONA B",
      semen: semen,
      qty: qty,
      picks: [{ id: trukId, label: noPol, semen: semen, qty: qty }],
      sumberText: noPol + ": +" + qty,
      keterangan: "Transit Floor",
      inputBy: (currentUser && currentUser.username) || "USER"
    });

    hideModal("modalDynamic");
    renderAll();
    syncToGoogleSheets(true);
  });

  // Auto-isi Alamat saat memilih Nama Toko dari Master_Toko
  const keluarTokoInput = document.getElementById("keluarToko");
  if (keluarTokoInput) {
    keluarTokoInput.addEventListener("input", function () {
      const val = keluarTokoInput.value.trim().toUpperCase();
      if (!val || !Array.isArray(state.masterToko)) return;
      const found = state.masterToko.find(function (item) {
        const nama = (typeof item === "string" ? item : item.toko || item.TOKO || "").toUpperCase();
        return nama === val;
      });
      if (found && typeof found === "object") {
        const kota = found.kota || found.KOTA || "";
        const wilayah = found.wilayah || found.WILAYAH || "";
        const alamatGabung = [kota, wilayah].filter(Boolean).join(" - ");
        if (alamatGabung) document.getElementById("keluarAlamat").value = alamatGabung;
      }
    });
  }

  // Modal Terpadu Pembelian (#modalKeluar)
  const btnKeluar = document.getElementById("btnOpenKeluar");
  if (btnKeluar) {
    btnKeluar.addEventListener("click", function () {
      openModalKeluar(null);
    });
  }

  const formKeluar = document.getElementById("formKeluar");
  if (formKeluar) formKeluar.addEventListener("submit", handleKeluarFormSubmit);

  // Modal Edit Basic (#modalEditBasic)
  const formEditBasic = document.getElementById("formEditBasic");
  if (formEditBasic) formEditBasic.addEventListener("submit", handleEditBasicSubmit);

  // Tab & Filter Laporan
  document.querySelectorAll(".tab-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll(".tab-btn").forEach(function (b) {
        b.classList.remove("active");
      });
      btn.classList.add("active");
      renderReportTable();
    });
  });

  ["filterDari", "filterSampai", "filterType", "toggleSumberEkor"].forEach(function (id) {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("change", function () {
        if (id === "filterDari" || id === "filterSampai") {
          updateDateChipActiveState();
        }
        renderReportTable();
      });
    }
  });

  const btnHariIni = document.getElementById("btnFilterHariIni");
  if (btnHariIni) {
    btnHariIni.addEventListener("click", function () {
      const today = getTodayISO();
      document.getElementById("filterDari").value = formatDariIso(today);
      document.getElementById("filterSampai").value = formatDariIso(today);
      updateDateChipActiveState();
      renderReportTable();
    });
  }

  const btnSemuaTgl = document.getElementById("btnFilterSemuaTanggal");
  if (btnSemuaTgl) {
    btnSemuaTgl.addEventListener("click", function () {
      document.getElementById("filterDari").value = "";
      document.getElementById("filterSampai").value = "";
      updateDateChipActiveState();
      renderReportTable();
    });
  }

  // Set status aktif awal saat aplikasi baru dimuat
  updateDateChipActiveState();


  const btnCetakPdf = document.getElementById("btnCetakPdf");
  if (btnCetakPdf) btnCetakPdf.addEventListener("click", exportPDF);

  const btnExcel = document.getElementById("btnExportExcel");
  if (btnExcel) btnExcel.addEventListener("click", exportExcel);

  // Tutup Semua Modal dengan tombol [data-close]
  document.querySelectorAll("[data-close]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const targetId = btn.getAttribute("data-close");
      hideModal(targetId);
    });
  });

  const btnHistoryAll = document.getElementById("btnOpenHistoryAll");
  if (btnHistoryAll) {
    btnHistoryAll.addEventListener("click", function () {
      openHistorySlot("ALL");
    });
  }

  const btnOpenArsip = document.getElementById("btnOpenArsip");
  if (btnOpenArsip) {
    btnOpenArsip.addEventListener("click", openArsipViewer);
  }
}

// ============================================================================
// MODUL TOOLBAR DINAMIS: LIVE HARI INI | EDIT ARSIP (1 TGL) | CARI (RENTANG)
// ============================================================================
let activeArchiveEditState = null; // Menyimpan info file Stock_DDMMYY saat mode Edit Arsip aktif

function initDynamicReportToolbar() {
  const btnToggleCari = document.getElementById("btnToggleCari");
  const btnToggleEdit = document.getElementById("btnToggleEditArsip");
  const barCari = document.getElementById("barModeCariArsip");
  const barEdit = document.getElementById("barModeEditArsip");
  const badgeMode = document.getElementById("reportModeBadge");

  const btnCloseCari = document.getElementById("btnCloseCariArsip");
  const btnExecCari = document.getElementById("btnExecuteCariArsip");
  const btnCloseEdit = document.getElementById("btnCloseEditArsip");
  const btnLoadEdit = document.getElementById("btnLoadEditArsip");
  const btnSaveEdit = document.getElementById("btnSaveEditArsip");
  const btnAddRowArsip = document.getElementById("btnAddRowArsip");

  // Pastikan saat login / muat awal, indikator "Live: Hari Ini" langsung menyala hijau
  if (badgeMode) {
    badgeMode.textContent = "LIVE";
    badgeMode.style.color = "#34d399";
    badgeMode.style.borderColor = "rgba(52, 211, 153, 0.35)";
    badgeMode.style.background = "rgba(16, 185, 129, 0.12)";
  }

  // 1. Toggle Sub-bar Cari (2 Kotak Tanggal + Type Semen)
  if (btnToggleCari) {
    btnToggleCari.onclick = () => {
      if (barEdit) barEdit.classList.add("hidden");
      if (barCari) barCari.classList.toggle("hidden");
    };
  }

  // 2. Toggle Sub-bar Edit Arsip (1 Kotak Tanggal -> Edit_Master -> Stock_DDMMYY)
  if (btnToggleEdit) {
    btnToggleEdit.onclick = () => {
      if (barCari) barCari.classList.add("hidden");
      if (barEdit) barEdit.classList.toggle("hidden");
    };
  }

  // 3. Tombol Tutup / Kembali ke Mode Live Hari Ini
  const resetToLiveToday = async () => {
    activeArchiveEditState = null;
    if (barCari) barCari.classList.add("hidden");
    if (barEdit) barEdit.classList.add("hidden");
    if (btnSaveEdit) btnSaveEdit.classList.add("hidden");
    if (btnAddRowArsip) btnAddRowArsip.classList.add("hidden");
    if (badgeMode) {
      badgeMode.textContent = "Live: Hari Ini";
      badgeMode.style.color = "#34d399";
      badgeMode.style.borderColor = "rgba(52, 211, 153, 0.35)";
      badgeMode.style.background = "rgba(16, 185, 129, 0.12)";
    }
    const fDari = document.getElementById("filterDari");
    const fSampai = document.getElementById("filterSampai");
    const fType = document.getElementById("filterType");
    if (fDari) fDari.value = "";
    if (fSampai) fSampai.value = "";
    if (fType) fType.value = "ALL";

    // Tarik kembali transaksi aktif Hari Ini dari Google Sheets dan render ulang tabel!
    if (typeof fetchInitialServerData === "function") {
      await fetchInitialServerData();
    } else {
      renderAll();
    }
  };

  if (btnCloseCari) btnCloseCari.onclick = resetToLiveToday;
  if (btnCloseEdit) btnCloseEdit.onclick = resetToLiveToday;

  // 4. Eksekusi Search Rentang Tanggal (Direct Lookup tanpa scan Drive)
  if (btnExecCari) {
    btnExecCari.onclick = async () => {
    const startStr = formatKeIso((document.getElementById("filterDari")?.value || "").trim());
    const endStr = formatKeIso((document.getElementById("filterSampai")?.value || "").trim()) || startStr;
      if (!startStr) {
        tampilkanPesan("Pilih Tanggal Mulai terlebih dahulu.", "exclamation", { yes: true, textYes: "OK" });
        return;
      }
      tampilkanPesan("Mengambil arsip " + startStr + " s/d " + endStr + "...", "loading");
      try {
        const res = await fetch(`${GAS_WEB_APP_URL}?action=getArchiveRangeDirect&startStr=${encodeURIComponent(startStr)}&endStr=${encodeURIComponent(endStr)}`);
        const data = await res.json();
        hapusPesan();
        if (data.status !== "success") {
          tampilkanPesan(data.message || "Gagal memuat rentang arsip.", "exclamation", { yes: true, textYes: "OK" });
          return;
        }
        activeArchiveEditState = null;
        state.transactions = data.transactions || [];
        if (badgeMode) {
          badgeMode.textContent = `Arsip (${data.loadedFiles.length} file): ${startStr} s/d ${endStr}`;
          badgeMode.style.color = "#38bdf8";
        }
        renderAll();
      } catch (err) {
        hapusPesan();
        tampilkanPesan("Error pencarian arsip: " + err.message, "exclamation", { yes: true, textYes: "OK" });
      }
    };
  }

  // 5. Muat 1 Tanggal Arsip ke Edit_Master & Tabel Utama
  if (btnLoadEdit) {
    btnLoadEdit.onclick = async () => {
      const dateISO = formatKeIso((document.getElementById("inpEditArsipDate")?.value || "").trim());
      if (!dateISO) {
        tampilkanPesan("Pilih 1 tanggal arsip yang akan diedit.", "exclamation", { yes: true, textYes: "OK" });
        return;
      }
      const [yyyy, mm, dd] = dateISO.split("-");
      const dateCode = dd + mm + yyyy.slice(-2);

      tampilkanPesan("Menarik Stock_" + dateCode + " ke tab Edit_Master...", "loading");
      try {
        const res = await fetch(GAS_WEB_APP_URL, {
          method: "POST",
          body: JSON.stringify({ action: "loadArchive", dateCode: dateCode })
        });
        const data = await res.json();
        hapusPesan();
        if (data.status !== "success") {
          tampilkanPesan(data.message || "File arsip tidak ditemukan.", "exclamation", { yes: true, textYes: "OK" });
          return;
        }
        activeArchiveEditState = {
          fileId: data.fileId || "",
          fileName: data.fileName,
          dateCode: data.dateCode,
          o5Date: data.o5Date,
          dateISO: dateISO
        };
        state.transactions = data.transactions || [];
        if (btnSaveEdit) btnSaveEdit.classList.remove("hidden");
        if (btnAddRowArsip) btnAddRowArsip.classList.remove("hidden");
        if (badgeMode) {
          badgeMode.textContent = `MODE EDIT ARSIP: ${data.fileName} (Edit_Master)`;
          badgeMode.style.color = "#fbbf24";
        }
        renderAll();
      } catch (err) {
        hapusPesan();
        tampilkanPesan("Error memuat arsip: " + err.message, "exclamation", { yes: true, textYes: "OK" });
      }
    };
  }

  // 6. Simpan Hasil Editan ke Tab Edit_Master & Timpa Stock_DDMMYY di Drive
  if (btnSaveEdit) {
    btnSaveEdit.onclick = async () => {
      if (!activeArchiveEditState) return;
      const sheetRows = buildSheetRowsFromTransactions(state.transactions || []);
      tampilkanPesan("Menyimpan ke Edit_Master & " + activeArchiveEditState.fileName + " di Drive...", "loading");
      try {
        const res = await fetch(GAS_WEB_APP_URL, {
          method: "POST",
          body: JSON.stringify({
            action: "saveEditMaster",
            sheetName: "Edit_Master",
            fileId: activeArchiveEditState.fileId,
            dateCode: activeArchiveEditState.dateCode,
            o5String: activeArchiveEditState.o5Date,
            rows: sheetRows
          })
        });
        const result = await res.json();
        if (result.status === "success") {
          tampilkanPesan(result.message, "sukses", { yes: true, textYes: "OK" });
        } else {
          tampilkanPesan(result.message || "Gagal menyimpan ke Drive.", "exclamation", { yes: true, textYes: "OK" });
        }
      } catch (err) {
        tampilkanPesan("Error simpan: " + err.message, "exclamation", { yes: true, textYes: "OK" });
      }
    };
  }
}


async function loadSelectedArchive(idOrCode) {
  const tbodyEl = document.getElementById("arsipTableBody");
  const summaryEl = document.getElementById("arsipSummaryBar");
  const btnEdit = document.getElementById("btnArsipToggleEdit");
  const btnPdf = document.getElementById("btnArsipPrintPDF");
  const btnExcel = document.getElementById("btnArsipExportExcel");

  isArchiveEditMode = false;
  [btnEdit, btnPdf, btnExcel].forEach(b => { if (b) b.disabled = true; });

  tbodyEl.innerHTML = `<tr><td colspan="10" style="padding: 24px; text-align:center; color:#38bdf8;">Mengambil data arsip dari Google Drive...</td></tr>`;
  summaryEl.innerHTML = `<span>Status: <strong style="color:#38bdf8;">Sedang memuat isi file...</strong></span>`;

  try {
    const queryParam = String(idOrCode).length === 6 ? `dateCode=${encodeURIComponent(idOrCode)}` : `fileId=${encodeURIComponent(idOrCode)}`;
    const res = await fetch(`${GAS_WEB_APP_URL}?action=getArchiveData&${queryParam}`);
    const data = await res.json();

    if (data.status !== "success") {
      tbodyEl.innerHTML = `<tr><td colspan="10" style="padding:24px; text-align:center; color:#f87171;">${data.message || "Gagal membaca arsip."}</td></tr>`;
      return;
    }

    currentLoadedArchive = data;
    [btnEdit, btnPdf, btnExcel].forEach(b => { if (b) b.disabled = false; });
    renderArsipTableContent();
  } catch (err) {
    tbodyEl.innerHTML = `<tr><td colspan="10" style="padding:24px; text-align:center; color:#f87171;">Terjadi kesalahan: ${err.message}</td></tr>`;
  }
}

function syncArsipInputsToMemory() {
  if (!currentLoadedArchive || !isArchiveEditMode) return;
  document.querySelectorAll("#arsipTableBody tr[data-idx]").forEach(tr => {
    const idx = parseInt(tr.getAttribute("data-idx"), 10);
    const tx = currentLoadedArchive.transactions[idx];
    if (!tx) return;
    tx.tipe = tr.querySelector(".inp-arch-tipe").value;
    tx.noPol = tr.querySelector(".inp-arch-nopol").value.trim().toUpperCase();
    tx.namaToko = tr.querySelector(".inp-arch-toko").value.trim().toUpperCase();
    tx.alamat = tr.querySelector(".inp-arch-alamat").value.trim().toUpperCase();
    tx.semen = tr.querySelector(".inp-arch-semen").value.trim();
    tx.qty = parseFloat(tr.querySelector(".inp-arch-qty").value) || 0;
    tx.keterangan = tr.querySelector(".inp-arch-ket").value.trim();
    tx.inputBy = ((currentUser && currentUser.username) || "ADMIN") + " (Edit)";
  });
}

function renderArsipTableContent() {
  if (!currentLoadedArchive) return;
  const tbodyEl = document.getElementById("arsipTableBody");
  const summaryEl = document.getElementById("arsipSummaryBar");
  const headerCode = document.getElementById("arsipHeaderCode");
  const modeSub = document.getElementById("arsipModeSub");
  const btnEdit = document.getElementById("btnArsipToggleEdit");
  const btnAdd = document.getElementById("btnArsipAddRow");
  const btnSave = document.getElementById("btnArsipSaveMaster");
  const thAksi = document.getElementById("thArsipAksi");

  if (headerCode) headerCode.textContent = currentLoadedArchive.fileName || "Stock_DDMMYY";
  if (modeSub) {
    modeSub.textContent = isArchiveEditMode
      ? "MODE EDIT AKTIF (Edit_Master) — Klik 'Simpan Edit_Master -> Drive' setelah selesai mengubah"
      : "Mode Baca Saja (Read-Only) dari arsip Google Drive PT. MDBP";
    modeSub.style.color = isArchiveEditMode ? "#fbbf24" : "#94a3b8";
  }

  if (btnEdit) {
    btnEdit.textContent = isArchiveEditMode ? "Batal Edit" : "Edit Arsip";
    btnEdit.style.background = isArchiveEditMode ? "#64748b" : "#f59e0b";
    btnEdit.style.color = isArchiveEditMode ? "#fff" : "#0f172a";
  }
  if (btnAdd) btnAdd.classList.toggle("hidden", !isArchiveEditMode);
  if (btnSave) btnSave.classList.toggle("hidden", !isArchiveEditMode);
  if (thAksi) thAksi.classList.toggle("hidden", !isArchiveEditMode);

  const txs = currentLoadedArchive.transactions || [];
  let totalOut = 0, totalIn = 0, totalDamage = 0;
  txs.forEach(t => {
    const q = Number(t.qty) || 0;
    if (t.tipe === "IN") totalIn += q;
    else if (t.tipe === "DAMAGE") totalDamage += q;
    else totalOut += q;
  });

  summaryEl.innerHTML = [
    `<span>File: <strong style="color:#38bdf8;">${currentLoadedArchive.fileName}</strong></span>`,
    `<span>O5: <strong style="color:#e2e8f0;">${currentLoadedArchive.o5Date || currentLoadedArchive.dateISO}</strong></span>`,
    `<span>Baris: <strong style="color:#f8fafc;">${txs.length}</strong></span>`,
    `<span>Keluar: <strong style="color:#60a5fa;">${formatNumber(totalOut)} Zak</strong></span>`,
    `<span>Masuk: <strong style="color:#34d399;">${formatNumber(totalIn)} Zak</strong></span>`,
    `<span>Rusak: <strong style="color:#f87171;">${formatNumber(totalDamage)} Zak</strong></span>`
  ].join("");

  if (txs.length === 0) {
    tbodyEl.innerHTML = `<tr><td colspan="10" style="padding:24px; text-align:center; color:#94a3b8;">File arsip ini kosong. Klik "+ Baris" pada mode edit untuk menambah data.</td></tr>`;
    return;
  }

  const inpStyle = "width:100%; background:#0f172a; color:#f8fafc; border:1px solid #475569; border-radius:4px; padding:4px 6px; font-size:11px; box-sizing:border-box;";

  tbodyEl.innerHTML = txs.map((t, idx) => {
    if (!isArchiveEditMode) {
      const badgeColor = t.tipe === "IN" ? "#10b981" : t.tipe === "DAMAGE" ? "#ef4444" : "#3b82f6";
      const sumberGabung = [t.sumberText, t.keterangan].filter(Boolean).join(" • ") || "-";
      return `
        <tr style="border-bottom: 1px solid #1e293b;">
          <td style="padding: 8px 4px; text-align: center; color: #94a3b8;">${String(idx + 1).padStart(2, "0")}</td>
          <td style="padding: 8px 4px; text-align: center;">${formatDateID(t.tanggal)}</td>
          <td style="padding: 8px 4px; text-align: center;"><span style="background:${badgeColor}; color:#fff; padding:2px 6px; border-radius:4px; font-size:10px; font-weight:700;">${t.tipe}</span></td>
          <td style="padding: 8px 6px; font-weight:600; color:#f8fafc; white-space:nowrap;">${t.noPol || "-"}</td>
          <td style="padding: 8px 6px; color:#e2e8f0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${t.namaToko}">${t.namaToko || "-"}</td>
          <td style="padding: 8px 6px; color:#cbd5e1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${t.alamat}">${t.alamat || "-"}</td>
          <td style="padding: 8px 4px; text-align: center; color:#f8fafc;">${t.semen || "-"}</td>
          <td style="padding: 8px 6px; text-align: right; font-weight:700; color:#fbbf24;">${formatNumber(t.qty)}</td>
          <td style="padding: 8px 6px; color:#94a3b8; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${sumberGabung}">${sumberGabung}</td>
        </tr>
      `;
    } else {
      return `
        <tr data-idx="${idx}" style="border-bottom: 1px solid #334155; background:#0f172a88;">
          <td style="padding: 6px 4px; text-align: center; color: #94a3b8;">${String(idx + 1).padStart(2, "0")}</td>
          <td style="padding: 6px 4px; text-align: center; font-size:11px;">${formatDateID(t.tanggal)}</td>
          <td style="padding: 6px 4px;">
            <select class="inp-arch-tipe" style="${inpStyle}">
              <option value="OUT" ${t.tipe === "OUT" ? "selected" : ""}>OUT</option>
              <option value="IN" ${t.tipe === "IN" ? "selected" : ""}>IN</option>
              <option value="DAMAGE" ${t.tipe === "DAMAGE" ? "selected" : ""}>DAMAGE</option>
            </select>
          </td>
          <td style="padding: 6px 4px;"><input type="text" class="inp-arch-nopol" value="${t.noPol || ""}" style="${inpStyle}" /></td>
          <td style="padding: 6px 4px;"><input type="text" class="inp-arch-toko" list="masterTokoDatalist" value="${t.namaToko || ""}" style="${inpStyle}" /></td>
          <td style="padding: 6px 4px;"><input type="text" class="inp-arch-alamat" value="${t.alamat || ""}" style="${inpStyle}" /></td>
          <td style="padding: 6px 4px;"><input type="text" class="inp-arch-semen" value="${t.semen || ""}" style="${inpStyle}" /></td>
          <td style="padding: 6px 4px;"><input type="number" class="inp-arch-qty" value="${t.qty || 0}" style="${inpStyle} text-align:right;" /></td>
          <td style="padding: 6px 4px;"><input type="text" class="inp-arch-ket" value="${t.keterangan || ""}" placeholder="Ket..." style="${inpStyle}" /></td>
          <td style="padding: 6px 4px; text-align: center;">
            <button type="button" onclick="deleteArsipRow(${idx})" style="background:#ef4444; color:#fff; border:none; border-radius:4px; padding:4px 8px; cursor:pointer; font-weight:700;">X</button>
          </td>
        </tr>
      `;
    }
  }).join("");
}

function deleteArsipRow(idx) {
  if (!currentLoadedArchive || !isArchiveEditMode) return;
  syncArsipInputsToMemory();
  currentLoadedArchive.transactions.splice(idx, 1);
  renderArsipTableContent();
}

// Hapus otomatis badge "Powered by Netlify" jika disuntikkan ke halaman
setTimeout(function () {
  document.querySelectorAll('a[href*="netlify"], div').forEach(function (el) {
    if (el.shadowRoot && el.shadowRoot.innerHTML.includes("Netlify")) {
      el.remove();
    } else if (el.textContent && el.textContent.trim() === "Powered by Netlify") {
      el.remove();
    }
  });
}, 1000);

// === PEMBERSIH OTOMATIS BADGE POWERED BY NETLIFY ===
(function bersihkanBadgeNetlify() {
  const hapusElemen = () => {
    // 1. Cari semua elemen teks/link/iframe yang mengarah ke Netlify
    document.querySelectorAll('a, div, iframe, span').forEach(el => {
      const href = el.getAttribute('href') || '';
      const src = el.getAttribute('src') || '';
      const teks = (el.innerText || '').toLowerCase();

      if (
        href.includes('netlify') ||
        src.includes('netlify') ||
        (teks.includes('powered by netlify') && el.children.length <= 2)
      ) {
        el.remove();
      }
    });

    // 2. Hapus elemen melayang di pojok layar dengan z-index maksimal (khas badge injeksi)
    document.querySelectorAll('div, aside, footer').forEach(el => {
      const style = window.getComputedStyle(el);
      if (style.position === 'fixed' && parseInt(style.zIndex) >= 999999) {
        const teks = (el.innerText || '').toLowerCase();
        if (teks.includes('netlify') || el.shadowRoot) {
          el.remove();
        }
      }
    });
  };

  // Jalankan segera saat halaman dimuat
  hapusElemen();

  // Pantau terus menerus jika elemen baru disuntikkan belakangan
  const observer = new MutationObserver(hapusElemen);
  observer.observe(document.documentElement, { childList: true, subtree: true });

  // Cadangan interval selama 5 detik pertama
  let hitung = 0;
  const timer = setInterval(() => {
    hapusElemen();
    if (++hitung >= 10) clearInterval(timer);
  }, 500);
})();

window.selectedTxId = null;
window.selectReportRow = selectReportRow;
window.toggleActiveSlot = toggleActiveSlot;
window.openModalUnit = openModalUnit;
window.openModalKeluar = openModalKeluar;
window.openEditTx = openEditTx;
window.deleteTx = deleteTx;
window.openHistorySlot = openHistorySlot;
window.deleteArsipRow = deleteArsipRow;

