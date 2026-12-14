// ============================================================================
// MODUL CETAK PDF & EXCEL RESMI — PT. MITRA DUNIA BARU PERKASA (cetak.js)
// ============================================================================

/**
 * Deteksi apakah aplikasi berjalan di HP / Android WebView (WebIntoApp)
 */
function isMobileOrWebView() {
  const ua = navigator.userAgent || "";
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|wv/i.test(ua);
}

/**
 * Handler unduh/bagikan file khusus Android WebView & HP
 * Menggunakan Web Share API (File) atau Data URI Base64 agar tidak diblokir WebView.
 */
async function simpanFileAndroidSafe(base64DataUri, filename, mimeType) {
  try {
    if (typeof tampilkanPesan === "function") {
      tampilkanPesan(
        "Mengunggah <b>" + filename + "</b> ke server unduhan...",
        "info",
        null,
        3000
      );
    }

    const endpointUrl =
      typeof GAS_WEB_APP_URL !== "undefined"
        ? GAS_WEB_APP_URL
        :  "https://script.google.com/macros/s/AKfycbwZg0GYGeVoaU53wM5eh6b93h5QKVkUIEAdI1a--sl_G2KlSgK0dPiMTLP05YBXnyY0/exec";


    if (!endpointUrl) {
      throw new Error("URL server Google Apps Script tidak ditemukan.");
    }

    const base64Clean = base64DataUri.split(",")[1];
    const response = await fetch(endpointUrl, {
      method: "POST",
      body: JSON.stringify({
        action: "exportTempFile",
        filename: filename,
        mimeType: mimeType,
        base64Data: base64Clean
      })
    });

    const result = await response.json();
    if (result && result.status === "success" && result.fileId) {
      // Arahkan ke halaman downloader bersih di Cloudflare Workers (kebal bug /u/3/)
      const cloudflareBaseUrl = "https://stock-whmdp.dodode1706.workers.dev";
      window.location.href = cloudflareBaseUrl + "/?dl=" + encodeURIComponent(result.fileId);
      return true;
    } else {
      throw new Error(result.message || "Gagal membuat link unduhan.");
    }
  } catch (err) {
    alert("Gagal mengunduh file di HP: " + err.message);
    return false;
  }
}

/**
 * Mengambil gambar logo dari DOM dan mengonversinya menjadi Base64 PNG
 * agar aman dari kendala CORS saat dirender ke jsPDF.
 */
function getLogoBase64() {
  return new Promise(function (resolve) {
    const logoEl = document.querySelector(".brand-logo-img, img[src*='logo']");
    if (!logoEl || !logoEl.src) return resolve(null);

    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.onload = function () {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth || 120;
      canvas.height = img.naturalHeight || 60;
      canvas.getContext("2d").drawImage(img, 0, 0);
      try {
        resolve(canvas.toDataURL("image/png"));
      } catch (e) {
        resolve(null);
      }
    };
    img.onerror = function () {
      resolve(null);
    };
    img.src = logoEl.src;
  });
}

/**
 * Mengubah format tanggal ISO (YYYY-MM-DD) menjadi DDMMYY untuk penamaan file.
 */
function isoToDDMMYY(isoStr) {
  if (!isoStr || typeof isoStr !== "string" || isoStr.indexOf("-") === -1) return "";
  const p = isoStr.split("-");
  if (p.length !== 3) return "";
  return p[2] + p[1] + p[0].slice(-2);
}

/**
 * Mengambil label header kolom dinamis dari TEMPLATE_MODUL sesuai tab aktif
 */
function getDynamicPrintHeaders(activeTab) {
  const tpl = (window.TEMPLATE_MODUL && TEMPLATE_MODUL.tableHeaders) || {};
  const tabKey = String(activeTab || "").toLowerCase();

  let cfg = tpl.OUT || {
    col5: "Nama Toko",
    col6: "Alamat",
    col9: "Sumber Ekor",
  };
  if (tabKey === "masuk" || tabKey.includes("in") || tabKey.includes("rusak")) {
    cfg = tpl.IN_DAMAGE || {
      col5: "Keterangan",
      col6: "Zona",
      col9: "Unit Ekor / Truk",
    };
  } else if (tabKey === "semua" || tabKey.includes("all")) {
    cfg = tpl.ALL || {
      col5: "Keterangan",
      col6: "Lokasi",
      col9: "Sumber Ekor",
    };
  }

  return {
    col5: cfg.col5.toUpperCase(),
    col6: cfg.col6.toUpperCase(),
    col9: cfg.col9.toUpperCase(),
  };
}

/**
 * 1. FUNGSI EKSPOR LAPORAN TRANSAKSI KE PDF A4 LANDSCAPE
 * Mendukung mode Divisi Logistik vs Penjualan, Multi-Date Subtotal, & Anti-Orphan TOTAL.
 */
async function exportPDF() {
  const activeTab =
    document.querySelector(".tab-btn.active")?.getAttribute("data-tab") ||
    state.activeTab ||
    "pembelian";
  const dari = document.getElementById("filterDari")?.value || state.filterDari || "";
  const sampai = document.getElementById("filterSampai")?.value || state.filterSampai || "";
  const filterSemen = document.getElementById("filterType")?.value || state.filterSemen || "ALL";
  const showSumber = document.getElementById("toggleSumberEkor")?.checked ?? Boolean(state.showSumberEkor);

  // Ambil data tersaring dari utils.js lalu urutkan kronologis
  const filtered = getFilteredTransactions()
    .slice()
    .sort(function (a, b) {
      if (a.tanggal !== b.tanggal) return a.tanggal.localeCompare(b.tanggal);
      return String(a.id).localeCompare(String(b.id));
    });

  if (filtered.length === 0) {
    if (typeof tampilkanPesan === "function") {
      tampilkanPesan(
        "Tidak ada data transaksi pada filter tanggal/merk yang dipilih.",
        "exclamation",
        { yes: true, textYes: "OK" }
      );
    } else {
      alert("Tidak ada data transaksi untuk dicetak.");
    }
    return;
  }

  if (typeof tampilkanPesan === "function") {
    tampilkanPesan("Menyusun dokumen PDF resmi PT. MDBP...", "loading");
  }

  try {
    const logoBase64 = await getLogoBase64();
    const { jsPDF } = window.jspdf || window;
    const buatDokumenKosong = function () {
      return new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    };
    let doc = buatDokumenKosong();

    // Kelompokkan transaksi per tanggal (Multi-Date Subtotal)
    const groupMap = {};
    filtered.forEach(function (tx) {
      const tgl = tx.tanggal || getTodayISO();
      if (!groupMap[tgl]) groupMap[tgl] = [];
      groupMap[tgl].push(tx);
    });
    const dateKeys = Object.keys(groupMap).sort();
    const isMultiDate = dateKeys.length > 1 || (dari && sampai && dari !== sampai);

    const firstDateLabel = formatDateID(dateKeys[0]);
    const lastDateLabel = formatDateID(dateKeys[dateKeys.length - 1]);
    const teksTanggalHeader = isMultiDate
      ? firstDateLabel + " s/d " + lastDateLabel
      : firstDateLabel;

    const startCode = isoToDDMMYY(dateKeys[0]);
    const endCode = isoToDDMMYY(dateKeys[dateKeys.length - 1]);
    const prefixNama =
      activeTab === "pembelian"
        ? "Laporan_Pembelian_"
        : activeTab === "masuk"
        ? "Mutasi_Masuk_Rusak_"
        : "Mutasi_Stok_";

    const pdfFilename =
      startCode && endCode && startCode !== endCode
        ? prefixNama + startCode + "_sd_" + endCode + ".pdf"
        : prefixNama + (startCode || "Report") + ".pdf";

    // Label Filter Aktif & Mode Divisi di kop surat kanan
    const labelFilterList = [];
    if (filterSemen && filterSemen !== "ALL") {
      labelFilterList.push("Merk: " + filterSemen.toUpperCase());
    }
    labelFilterList.push(showSumber ? "Mode: Divisi Logistik" : "Mode: Divisi Penjualan");
    const teksHeaderFilter = labelFilterList.join(" | ");

    const judulLaporan =
      activeTab === "pembelian"
        ? "LAPORAN PEMBELIAN SEMEN"
        : activeTab === "masuk"
        ? "LAPORAN MUTASI STOK MASUK & RUSAK"
        : "LAPORAN MUTASI STOK SEMEN";

    const subDivisi = showSumber
      ? "LOGISTICS & DISTRIBUTION DIVISION"
      : "SALES & MARKETING DIVISION";

    const printHdr = getDynamicPrintHeaders(activeTab);
    const totalCols = showSumber ? 9 : 8;
    const tableHead = showSumber
      ? [["No", "TANGGAL", "TIPE", "NO. POLISI", printHdr.col5, printHdr.col6, "SEMEN", "QTY (Zak)", printHdr.col9]]
      : [["No", "TANGGAL", "TIPE", "NO. POLISI", printHdr.col5, printHdr.col6, "SEMEN", "QTY (Zak)"]];

    // Pembangun Isi Tabel (2-Pass Anti-Orphan TOTAL + Paksa Pindah Halaman Bersih)
    const buildTableBody = function (tarikSatuDataKeHalamanBerikutnya) {
      const body = [];
      let grandTotalQty = 0;
      let totalBarisData = 0;

      dateKeys.forEach(function (tglKey, grpIdx) {
        const rows = groupMap[tglKey];
        const isLastGroup = grpIdx === dateKeys.length - 1;
        let subQty = 0;

        // Jika grup terakhir hanya punya 1 baris dan ditarik ke halaman berikutnya,
        // letakkan penanda "Berlanjut..." SEBELUM header tanggal agar header + baris + subtotal + total utuh di halaman baru
        const tarikSeluruhGrupTerakhir =
          tarikSatuDataKeHalamanBerikutnya && isLastGroup && rows.length === 1;

        if (tarikSeluruhGrupTerakhir) {
          body.push([
            {
              content: "--- Berlanjut ke halaman berikutnya ---",
              colSpan: totalCols,
              styles: {
                halign: "center",
                fontStyle: "italic",
                textColor: [100, 116, 139],
                fontSize: 7.5
              },
              forcePageBreakAfter: true
            }
          ]);
        }

        if (isMultiDate) {
          body.push([
            {
              content: "TANGGAL: " + formatDateID(tglKey) + " (" + rows.length + " Nota)",
              colSpan: totalCols,
              styles: {
                fillColor: [219, 234, 254],
                textColor: [30, 58, 138],
                fontStyle: "bold",
                fontSize: 8.5,
                halign: "left"
              }
            }
          ]);
        }

        rows.forEach(function (tx, idx) {
          const qtyVal = Number(tx.qty) || 0;
          subQty += qtyVal;
          totalBarisData++;

          // Jika grup terakhir punya >1 baris, tarik baris terakhir saja ke halaman berikutnya
          if (
            tarikSatuDataKeHalamanBerikutnya &&
            !tarikSeluruhGrupTerakhir &&
            isLastGroup &&
            idx === rows.length - 1
          ) {
            body.push([
              {
                content: "--- Berlanjut ke halaman berikutnya ---",
                colSpan: totalCols,
                styles: {
                  halign: "center",
                  fontStyle: "italic",
                  textColor: [100, 116, 139],
                  fontSize: 7.5
                },
                forcePageBreakAfter: true
              }
            ]);
          }

          const bgZebra = idx % 2 === 1 ? [238, 242, 246] : [255, 255, 255];
          const gayaSel = { fillColor: bgZebra, rowType: "data" };
          const tipeLabel = (tx.tipe === "DAMAGE") ? "CHP" : (tx.tipe || "-");

          const rowCells = [
            { content: idx + 1, styles: gayaSel },
            { content: formatDateID(tx.tanggal), styles: gayaSel },
            { content: tipeLabel, styles: gayaSel },
            { content: tx.noPol || "-", styles: gayaSel },
            { content: tx.namaToko || "-", styles: gayaSel },
            { content: tx.alamat || "-", styles: gayaSel },
            { content: tx.semen || "-", styles: gayaSel },
            { content: formatNumber(qtyVal), styles: gayaSel }
          ];

          if (showSumber) {
            const sumberLabel =
              typeof formatSumberText === "function"
                ? formatSumberText(tx.sumber)
                : tx.sumberText || "-";
            rowCells.push({ content: sumberLabel, styles: gayaSel });
          }

          body.push(rowCells);
        });

        grandTotalQty += subQty;

        if (isMultiDate) {
          const subRow = [
            {
              content: "SUBTOTAL (" + formatDateID(tglKey) + ")",
              colSpan: 7,
              styles: {
                fillColor: [241, 245, 249],
                textColor: [30, 58, 138],
                fontStyle: "bold",
                halign: "right"
              }
            },
            {
              content: formatNumber(subQty),
              styles: {
                fillColor: [241, 245, 249],
                textColor: [30, 58, 138],
                fontStyle: "bold",
                halign: "right"
              }
            }
          ];
          if (showSumber) {
            subRow.push({ content: "", styles: { fillColor: [241, 245, 249] } });
          }
          body.push(subRow);
        }
      });

      // Baris TOTAL / GRAND TOTAL
      const labelTotalAkhir = isMultiDate ? "GRAND TOTAL (ZAK)" : "TOTAL (ZAK)";
      const totalRow = [
        {
          content: labelTotalAkhir,
          colSpan: 7,
          styles: {
            fillColor: [
              30, 58, 138
            ],
            textColor: [
              255, 255, 255
            ],
            fontStyle: "bold",
            halign: "right",
            rowType: "total"
          }
        },
        {
          content: formatNumber(grandTotalQty),
          styles: {
            fillColor: [
              30, 58, 138
            ],
            textColor: [
              255, 255, 255
            ],
            fontStyle: "bold",
            halign: "right",
            rowType: "total"
          }
        }
      ];

      if (showSumber) {
        totalRow.push({
          content: "",
          styles: {
            fillColor: [
              30, 58, 138
            ],
            rowType: "total"
          }
        });
      }

      body.push(totalRow);

      return { body: body, totalBarisData: totalBarisData };
    };

    const marginX = 14;
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    const columnStyles = showSumber
      ? {
          0: { halign: "center", cellWidth: 10 },
          1: { halign: "center", cellWidth: 22 },
          2: { halign: "center", cellWidth: 15 },
          3: { halign: "left", cellWidth: 26, fontStyle: "bold" },
          4: { halign: "left", cellWidth: 44 },
          5: { halign: "left", cellWidth: 42 },
          6: { halign: "left", cellWidth: 24 },
          7: { halign: "right", cellWidth: 22, fontStyle: "bold" },
          8: { halign: "left", cellWidth: "auto" }
        }
      : {
          0: { halign: "center", cellWidth: 11 },
          1: { halign: "center", cellWidth: 24 },
          2: { halign: "center", cellWidth: 16 },
          3: { halign: "left", cellWidth: 30, fontStyle: "bold" },
          4: { halign: "left", cellWidth: 56 },
          5: { halign: "left", cellWidth: 54 },
          6: { halign: "left", cellWidth: 30 },
          7: { halign: "right", cellWidth: "auto", fontStyle: "bold" }
        };

    const buatOpsiAutoTable = function (tableBody, trackerHalaman) {
      return {
        startY: 28,
        margin: { top: 28, left: marginX, right: marginX, bottom: 14 },
        head: tableHead,
        body: tableBody,
        theme: "plain",
        styles: {
          font: "helvetica",
          fontSize: 8.5,
          cellPadding: 1.8,
          lineColor: [
            203, 213, 225
          ],
          textColor: [
            30, 41, 59
          ],
          valign: "middle"
        },
        headStyles: {
          fillColor: [
            30, 58, 138
          ],
          textColor: [
            255, 255, 255
          ],
          fontStyle: "bold",
          fontSize: 8.5,
          halign: "center"
        },
        didParseCell: function (data) {
          if (data.section === "head" && data.column.index === 7) {
            data.cell.styles.halign = "right";
          }
        },
        columnStyles: columnStyles,
        didDrawPage: function () {
          // Kop Surat Kiri: Logo + Nama Perusahaan + Divisi
          if (logoBase64) {
            doc.addImage(logoBase64, "PNG", marginX, 7, 15, 12);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(12);
            doc.setTextColor(30, 58, 138);
            doc.text("PT. MITRA DUNIA BARU PERKASA", marginX + 18, 13.5);

            doc.setFont("helvetica", "normal");
            doc.setFontSize(8.5);
            doc.setTextColor(100, 116, 139);
            doc.text(subDivisi, marginX + 18, 18);
          } else {
            doc.setFont("helvetica", "bold");
            doc.setFontSize(12);
            doc.setTextColor(30, 58, 138);
            doc.text("PT. MITRA DUNIA BARU PERKASA", marginX, 13.5);

            doc.setFont("helvetica", "normal");
            doc.setFontSize(8.5);
            doc.setTextColor(100, 116, 139);
            doc.text(subDivisi, marginX, 18);
          }

          // Kop Surat Kanan: Judul Laporan + Tanggal + Filter Aktif
          doc.setFont("helvetica", "bold");
          doc.setFontSize(13);
          doc.setTextColor(30, 58, 138);
          doc.text(judulLaporan, pageWidth - marginX, 13.5, { align: "right" });

          doc.setFont("helvetica", "normal");
          doc.setFontSize(8.5);
          doc.setTextColor(71, 85, 105);
          doc.text("Tanggal Report: " + teksTanggalHeader, pageWidth - marginX, 17.5, {
            align: "right"
          });

          doc.setFont("helvetica", "bold");
          doc.setFontSize(7.5);
          doc.setTextColor(30, 58, 138);
          doc.text(teksHeaderFilter, pageWidth - marginX, 20.8, { align: "right" });

          // Garis Pembatas Kop Surat
          doc.setDrawColor(30, 58, 138);
          doc.setLineWidth(0.6);
          doc.line(marginX, 22.5, pageWidth - marginX, 22.5);
        },
        didDrawCell: function (data) {
          if (data.section === "body" && data.column.index === 0) {
            // Jika sel penanda "--- Berlanjut ke halaman berikutnya ---" selesai digambar, paksa ganti halaman!
            if (data.cell.raw && data.cell.raw.forcePageBreakAfter) {
              data.cursor.y = pageHeight;
            }
            if (trackerHalaman) {
              const rType =
                data.cell.raw && data.cell.raw.styles ? data.cell.raw.styles.rowType : "";
              if (rType === "data") {
                trackerHalaman.halamanDataTerakhir = data.pageNumber;
              } else if (rType === "total") {
                trackerHalaman.halamanTotal = data.pageNumber;
              }
            }
          }
        }
      };
    };

    // PASS 1: Render & pantau halaman baris data terakhir vs TOTAL
    const hasilPass1 = buildTableBody(false);
    const tracker = { halamanDataTerakhir: 1, halamanTotal: 1 };
    doc.autoTable(buatOpsiAutoTable(hasilPass1.body, tracker));

    // PASS 2: Anti-Orphan TOTAL (tarik baris/grup terakhir ke halaman berikutnya)
    if (hasilPass1.totalBarisData > 1 && tracker.halamanTotal > tracker.halamanDataTerakhir) {
      doc = buatDokumenKosong();
      const hasilPass2 = buildTableBody(true);
      doc.autoTable(buatOpsiAutoTable(hasilPass2.body, null));
    }

    // Footer Halaman Akurat (Nama File Kiri, Halaman X dari Y Kanan)
    const totalPages = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      doc.text(pdfFilename, marginX, pageHeight - 6);
      doc.text("Halaman " + i + " dari " + totalPages, pageWidth - marginX, pageHeight - 6, {
        align: "right"
      });
    }

    doc.setProperties({ title: pdfFilename });

    if (typeof tampilkanPesan === "function") {
      if (isMobileOrWebView()) {
        // MODE ANDROID APK / HP: Langsung unduh / bagikan tanpa popup bloburl
        tampilkanPesan(
          "Dokumen <b>" + pdfFilename + "</b> (" + hasilPass1.totalBarisData + " baris) siap disimpan.",
          "sukses",
          {
            yes: true,
            textYes: "Simpan / Bagikan PDF",
            onYes: function () {
              const pdfDataUri = doc.output("datauristring");
              simpanFileAndroidSafe(pdfDataUri, pdfFilename, "application/pdf");
            },
            cancel: true,
            textCancel: "Tutup"
          }
        );
      } else {
        // MODE PC DESKTOP: Tetap ada Preview & Download
        tampilkanPesan(
          "Dokumen <b>" + pdfFilename + "</b> (" + hasilPass1.totalBarisData + " baris) siap. Pilih tindakan:",
          "sukses",
          {
            yes: true,
            textYes: "👁 Preview",
            onYes: function () {
              const pdfBlobUrl = doc.output("bloburl");
              window.open(pdfBlobUrl, "_blank");
            },
            no: true,
            textNo: "⬇ Download",
            onNo: function () {
              doc.save(pdfFilename);
            },
            cancel: true,
            textCancel: "Tutup"
          }
        );
      }
    } else {
      if (isMobileOrWebView()) {
        simpanFileAndroidSafe(doc.output("datauristring"), pdfFilename, "application/pdf");
      } else {
        doc.save(pdfFilename);
      }
    }

  } catch (err) {
    console.error("Error exportPDF:", err);
    if (typeof tampilkanPesan === "function") {
      tampilkanPesan("Gagal membuat PDF: " + err.message, "exclamation", {
        yes: true,
        textYes: "OK"
      });
    } else {
      alert("Gagal membuat PDF: " + err.message);
    }
  }
}

// ============================================================================
// 2. FUNGSI EKSPOR KE EXCEL (.XLSX) DENGAN RUMUS SUM & STYLING LENGKAP
// ============================================================================
function exportExcel() {
  if (typeof XLSX === "undefined") {
    tampilkanPesan("Library Excel (XLSX) belum termuat. Periksa koneksi internet.", "exclamation", {
      yes: true,
      textYes: "OK"
    });
    return;
  }

  const rows = getFilteredTransactions();
  if (rows.length === 0) {
    tampilkanPesan("Tidak ada data transaksi untuk diekspor ke Excel.", "information", {
      yes: true,
      textYes: "OK"
    });
    return;
  }

  const activeTab =
    document.querySelector(".tab-btn.active")?.getAttribute("data-tab") || "pembelian";
  const showSumber = document.getElementById("toggleSumberEkor")?.checked ?? true;
  const dari = document.getElementById("filterDari")?.value || "";
  const sampai = document.getElementById("filterSampai")?.value || "";

  let startCode = isoToDDMMYY(dari);
  let endCode = isoToDDMMYY(sampai);
  if (!startCode && rows.length > 0) {
    const sortedDates = rows.map(function (r) { return r.tanggal; }).filter(Boolean).sort();
    startCode = isoToDDMMYY(sortedDates[0]);
    endCode = isoToDDMMYY(sortedDates[sortedDates.length - 1]);
  }

  const prefixNama =
    activeTab === "pembelian"
      ? "Laporan_Pembelian_"
      : activeTab === "masuk"
      ? "Mutasi_Masuk_Rusak_"
      : "Mutasi_Stok_";
  const excelFilename =
    startCode && endCode && startCode !== endCode
      ? prefixNama + startCode + "_sd_" + endCode + ".xlsx"
      : prefixNama + (startCode || "Report") + ".xlsx";

  const judulLaporan =
    activeTab === "pembelian"
      ? "LAPORAN PEMBELIAN SEMEN"
      : activeTab === "masuk"
      ? "LAPORAN MUTASI STOK MASUK & RUSAK"
      : "LAPORAN MUTASI STOK SEMEN";
  const subDivisi = showSumber ? "LOGISTIC & YARD DIVISION" : "SALES & MARKETING DIVISION";
  const periodeStr =
    dari && sampai
      ? formatDateID(dari) + " s/d " + formatDateID(sampai)
      : dari
      ? "Mulai " + formatDateID(dari)
      : sampai
      ? "Sampai " + formatDateID(sampai)
      : "Semua Tanggal";

  // Susun Header Kolom Dinamis
  const printHdr = getDynamicPrintHeaders(activeTab);
  const headers = ["No", "TANGGAL", "TIPE", "NO. POLISI", printHdr.col5, printHdr.col6, "SEMEN", "QTY (Zak)"];
  if (showSumber) headers.push(printHdr.col9);
  headers.push("INPUT BY");

  const totalCols = headers.length;
  const qtyColIndex = 7; // Kolom H
  const qtyColLetter = XLSX.utils.encode_col(qtyColIndex);

  const wsData = [
    ["PT. MITRA DUNIA BARU PERKASA"],
    [judulLaporan + " (" + subDivisi + ")"],
    ["Periode Tanggal: " + periodeStr],
    [],
    headers
  ];

  // Baris Data (mulai baris Excel ke-6)
  const startDataRowExcel = 6;
  rows.forEach(function (tx, idx) {
    const rowArr = [
      idx + 1,
      formatDateID(tx.tanggal),
      (tx.tipe === "DAMAGE" ? "CHP" : (tx.tipe || "-")),
      tx.noPol || "-",
      tx.namaToko || "-",
      tx.alamat || "-",
      (tx.semen || "-").toUpperCase(),
      Number(tx.qty) || 0
    ];
    if (showSumber) {
      const sumberLabel =
        typeof formatSumberText === "function" ? formatSumberText(tx.sumber) : tx.sumberText || "-";
      rowArr.push(sumberLabel);
    }
    rowArr.push(tx.inputBy || "-");
    wsData.push(rowArr);
  });

  const endDataRowExcel = startDataRowExcel + rows.length - 1;
  const totalRowExcel = endDataRowExcel + 1;

  // Baris Total dengan Rumus SUM Excel Asli
  const totalRow = new Array(totalCols).fill("");
  totalRow[qtyColIndex - 1] = "TOTAL (ZAK)";
  totalRow[qtyColIndex] = {
    t: "n",
    f: "SUM(" + qtyColLetter + startDataRowExcel + ":" + qtyColLetter + endDataRowExcel + ")",
    z: "#,##0"
  };
  wsData.push(totalRow);

  const ws = XLSX.utils.aoa_to_sheet(wsData);

  // Merge Judul Atas
  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: totalCols - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: totalCols - 1 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: totalCols - 1 } }
  ];

  // Definisi Gaya (Style)
  const borderThin = {
    top: { style: "thin", color: { rgb: "CBD5E1" } },
    bottom: { style: "thin", color: { rgb: "CBD5E1" } },
    left: { style: "thin", color: { rgb: "CBD5E1" } },
    right: { style: "thin", color: { rgb: "CBD5E1" } }
  };

  const styleTitle = {
    font: { name: "Calibri", sz: 14, bold: true, color: { rgb: "0F172A" } }
  };
  const styleSubTitle = {
    font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "1E3A8A" } }
  };
  const stylePeriode = {
    font: { name: "Calibri", sz: 10, italic: true, color: { rgb: "475569" } }
  };
  const styleHeader = {
    font: { name: "Calibri", sz: 10, bold: true, color: { rgb: "FFFFFF" } },
    fill: { fgColor: { rgb: "1E293B" } },
    alignment: { vertical: "center", horizontal: "center" },
    border: {
      top: { style: "medium", color: { rgb: "0F172A" } },
      bottom: { style: "medium", color: { rgb: "0F172A" } },
      left: { style: "thin", color: { rgb: "334155" } },
      right: { style: "thin", color: { rgb: "334155" } }
    }
  };
  const styleTotal = {
    font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "0F172A" } },
    fill: { fgColor: { rgb: "E2E8F0" } },
    border: {
      top: { style: "medium", color: { rgb: "0F172A" } },
      bottom: { style: "double", color: { rgb: "0F172A" } },
      left: { style: "thin", color: { rgb: "94A3B8" } },
      right: { style: "thin", color: { rgb: "94A3B8" } }
    }
  };

  if (ws["A1"]) ws["A1"].s = styleTitle;
  if (ws["A2"]) ws["A2"].s = styleSubTitle;
  if (ws["A3"]) ws["A3"].s = stylePeriode;

  for (let c = 0; c < totalCols; c++) {
    const cellAddr = XLSX.utils.encode_cell({ r: 4, c: c });
    if (ws[cellAddr]) ws[cellAddr].s = styleHeader;
  }

  for (let r = 5; r < 5 + rows.length; r++) {
    const isEven = (r - 5) % 2 === 1;
    for (let c = 0; c < totalCols; c++) {
      const cellAddr = XLSX.utils.encode_cell({ r: r, c: c });
      if (!ws[cellAddr]) continue;
      ws[cellAddr].s = {
        font: { name: "Calibri", sz: 10, color: { rgb: "0F172A" } },
        fill: isEven ? { fgColor: { rgb: "F8FAFC" } } : { fgColor: { rgb: "FFFFFF" } },
        border: borderThin,
        alignment: {
          vertical: "center",
          horizontal: c === 0 || c === 1 || c === 2 ? "center" : c === qtyColIndex ? "right" : "left"
        }
      };
      if (c === qtyColIndex) {
        ws[cellAddr].z = "#,##0";
      }
    }
  }

  const totalRowIdx = totalRowExcel - 1;
  for (let c = 0; c < totalCols; c++) {
    const cellAddr = XLSX.utils.encode_cell({ r: totalRowIdx, c: c });
    if (!ws[cellAddr]) ws[cellAddr] = { t: "s", v: "" };
    ws[cellAddr].s = Object.assign({}, styleTotal, {
      alignment: {
        vertical: "center",
        horizontal: c === qtyColIndex || c === qtyColIndex - 1 ? "right" : "left"
      }
    });
    if (c === qtyColIndex) {
      ws[cellAddr].z = "#,##0";
    }
  }

  ws["!rows"] = [{ hpt: 22 }, { hpt: 18 }, { hpt: 16 }, { hpt: 10 }, { hpt: 24 }];

  const colWidths = [
    { wch: 5 },
    { wch: 13 },
    { wch: 8 },
    { wch: 14 },
    { wch: 24 },
    { wch: 26 },
    { wch: 12 },
    { wch: 14 }
  ];
  if (showSumber) colWidths.push({ wch: 28 });
  colWidths.push({ wch: 14 });
  ws["!cols"] = colWidths;

  const wb = XLSX.utils.book_new();
  const sheetName =
    activeTab === "pembelian"
      ? "Laporan Pembelian"
      : activeTab === "masuk"
      ? "Masuk & Rusak"
      : "Semua Mutasi";
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
    if (isMobileOrWebView()) {
    const wbBase64 = XLSX.write(wb, { bookType: "xlsx", type: "base64" });
    const excelDataUri =
      "data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64," +
      wbBase64;
    simpanFileAndroidSafe(
      excelDataUri,
      excelFilename,
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
  } else {
    XLSX.writeFile(wb, excelFilename);
  }

  tampilkanPesan(
    "File Excel (" + excelFilename + ") dengan rumus TOTAL & styling berhasil dibuat!",
    "sukses",
    null,
    3000
  );
}
