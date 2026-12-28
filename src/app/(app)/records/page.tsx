"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Camera, Download, Eye, FolderKanban, History, Lock, Printer, Search, Trash2, X } from "lucide-react";
import { formatDateTimeVi, formatDateVi, formatPct, todayYmd } from "@/lib/format";
import { canGuestView, isGuestAccount } from "@/lib/guest-access";
import type { CfaInspection, MasterDataBundle, QcInspection, SafeUser } from "@/types/qms";

export default function RecordsPage() {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [master, setMaster] = useState<MasterDataBundle | null>(null);
  const [tab, setTab] = useState<"QC" | "CFA">("QC");
  const [qcList, setQcList] = useState<QcInspection[]>([]);
  const [cfaList, setCfaList] = useState<CfaInspection[]>([]);
  const [searchStyle, setSearchStyle] = useState("");
  const [workshopFilter, setWorkshopFilter] = useState("");
  const [personFilter, setPersonFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [resultFilter, setResultFilter] = useState("");
  const [qualityTab, setQualityTab] = useState<"ALL" | "OK" | "NG">("ALL");

  const [selectedQc, setSelectedQc] = useState<QcInspection | null>(null);
  const [selectedCfa, setSelectedCfa] = useState<CfaInspection | null>(null);
  const [lightbox, setLightbox] = useState<string | null>(null);

  // Edit QC with Audit reason
  const [editDefQty, setEditDefQty] = useState(0);
  const [editReason, setEditReason] = useState("");
  const [editMsg, setEditMsg] = useState("");
  // Reminder for Trần Hoài Bảo / Admin reviewing Điệp, Hiền, Oai
  const [remindText, setRemindText] = useState("");
  const [remindMsg, setRemindMsg] = useState("");

  const submitReminder = async () => {
    if (!selectedQc || remindText.trim().length < 3) {
      setRemindMsg("Vui lòng nhập nội dung nhắc nhở (tối thiểu 3 ký tự).");
      return;
    }
    const res = await fetch(`/api/inspections/qc/${selectedQc.id}/remind`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: remindText }),
    });
    const json = await res.json();
    if (!res.ok) {
      setRemindMsg(json.error || "Không gửi được nhắc nhở.");
      return;
    }
    setSelectedQc(json.record);
    setRemindText("");
    setRemindMsg(`Đã gửi nhắc nhở tới ${selectedQc.createdBySnap.fullName} & ghi Audit Log!`);
    load();
  };

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        const u: SafeUser | null = d.user || null;
        setUser(u);
        if (isGuestAccount(u)) {
          const canQcAll = canGuestView(u, "RECORDS_ALL");
          const canQcOai = canGuestView(u, "RECORDS_OAI");
          const canCfaTab = canGuestView(u, "RECORDS_CFA");
          if (canQcOai && !canQcAll) setQualityTab("NG");
          if (!canQcAll && !canQcOai && canCfaTab) setTab("CFA");
        }
      })
      .catch(() => {});
    fetch("/api/master").then((r) => r.json()).then(setMaster).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    if (tab === "QC") {
      const sp = new URLSearchParams();
      if (workshopFilter) sp.set("workshopId", workshopFilter);
      if (searchStyle) sp.set("styleCode", searchStyle);
      const res = await fetch(`/api/inspections/qc?${sp.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setQcList(json.records || []);
      }
    } else {
      const sp = new URLSearchParams();
      if (searchStyle) sp.set("styleCode", searchStyle);
      if (resultFilter) sp.set("result", resultFilter);
      const res = await fetch(`/api/inspections/cfa?${sp.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setCfaList(json.records || []);
      }
    }
  }, [tab, workshopFilter, searchStyle, resultFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const submitQcEdit = async () => {
    if (!selectedQc || editReason.trim().length < 3) {
      setEditMsg("Vui lòng nhập lý do chỉnh sửa (tối thiểu 3 ký tự).");
      return;
    }
    const res = await fetch(`/api/inspections/qc/${selectedQc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ defectiveQty: editDefQty, reason: editReason }),
    });
    const json = await res.json();
    if (!res.ok) {
      setEditMsg(json.error || "Không thể sửa phiếu");
      return;
    }
    setSelectedQc(json.record);
    setEditReason("");
    setEditMsg("Đã lưu chỉnh sửa và ghi vào Audit Trail.");
    load();
  };

  const deleteQc = async (id: string, docNo: string) => {
    if (!window.confirm(`Bạn chắc chắn muốn XÓA phiếu QA ${docNo}? (Hành động sẽ ghi vào Audit Log.)`)) return;
    const res = await fetch(`/api/inspections/qc/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      alert(json.error || "Không thể xóa phiếu QA.");
      return;
    }
    if (selectedQc?.id === id) setSelectedQc(null);
    load();
  };

  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const compressImageToDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("read-error"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("img-error"));
        img.onload = () => {
          const maxW = 1024;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          if (!ctx) return resolve(String(reader.result));
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.78));
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });

  const handleUploadDefectPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!selectedQc || !file) return;
    const targetId = selectedQc.id;
    const targetDocNo = selectedQc.docNo;
    const targetStyle = selectedQc.styleCode;
    setUploadingPhoto(true);
    setEditMsg("");
    try {
      const dataUrl = await compressImageToDataUrl(file);
      const addPhotos = [
        {
          id: `ph_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          dataUrl,
          watermarkText: `${targetStyle} · ${user?.fullName || "QA"} · ${new Date().toLocaleString("vi-VN")}`,
          capturedAt: new Date().toISOString(),
        },
      ];
      const res = await fetch(`/api/inspections/qc/${targetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          addPhotos,
          replacePhotos: true,
          reason: `Cập nhật 1 ảnh minh chứng lỗi cho phiếu ${targetDocNo}`,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setEditMsg(json.error || "Không tải được ảnh lỗi.");
        return;
      }
      setSelectedQc((prev) => (prev && prev.id === targetId ? json.record : prev));
      setEditMsg(`Đã lưu ảnh minh chứng lỗi cho phiếu ${targetDocNo}!`);
      load();
    } catch {
      setEditMsg("Lỗi nén/tải ảnh minh chứng.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemoveDefectPhoto = async (photoId: string) => {
    if (!selectedQc) return;
    if (!window.confirm(`Xóa ảnh minh chứng này khỏi phiếu ${selectedQc.docNo}?`)) return;
    const targetId = selectedQc.id;
    setUploadingPhoto(true);
    setEditMsg("");
    try {
      const res = await fetch(`/api/inspections/qc/${targetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ removePhotoId: photoId, reason: "Xóa ảnh minh chứng lỗi" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setEditMsg(json.error || "Không xóa được ảnh lỗi.");
        return;
      }
      setSelectedQc((prev) => (prev && prev.id === targetId ? json.record : prev));
      setEditMsg("Đã xóa ảnh minh chứng.");
      load();
    } finally {
      setUploadingPhoto(false);
    }
  };

  const today = todayYmd();
  const isLocked24h = (createdAt: string) => (Date.now() - new Date(createdAt).getTime()) / 3600000 > 24;
  const remainingEditHours = (createdAt: string) => Math.max(0, 24 - (Date.now() - new Date(createdAt).getTime()) / 3600000);

  const qaPeopleOptions = [
    { id: "u-oai", label: "Anh Oai (Vật tư Da/PU/Mesh)" },
    { id: "u-diep", label: "Chị Điệp (Chi tiết Chặt/In/Ép/Thêu)" },
    { id: "u-hien", label: "Chị Hiền (Giày CFM)" },
    { id: "u-thoa", label: "Chị Thoa (Mũ/Đế/Gò/TP)" },
  ];

  const baseQcList = qcList.filter((r) => {
    if (personFilter && r.createdBy !== personFilter) return false;
    if (fromDate && r.inspectionDate < fromDate) return false;
    if (toDate && r.inspectionDate > toDate) return false;
    return true;
  });

  const okCount = baseQcList.filter((r) => (r.defectiveQty || 0) === 0 && (r.totalDefects || 0) === 0).length;
  const ngCount = baseQcList.length - okCount;

  const visibleQcList = baseQcList.filter((r) => {
    const isNg = (r.defectiveQty || 0) > 0 || (r.totalDefects || 0) > 0;
    if (qualityTab === "OK" && isNg) return false;
    if (qualityTab === "NG" && !isNg) return false;
    return true;
  });

  const displayZone = (r: QcInspection) =>
    r.createdBy === "u-hien" && (!r.zoneName || r.zoneName === "Đầu vào")
      ? "Kiểm giày CFM (Conform)"
      : r.zoneName || master?.workshops.find((w) => w.id === r.workshopId)?.name;

  const displayStage = (r: QcInspection) =>
    r.createdBy === "u-hien" && (!r.processStageText || r.processStageText === "Đầu vào")
      ? "Kiểm giày CFM (Conform)"
      : r.processStageText || master?.lines.find((l) => l.id === r.lineId)?.name;

  const visibleCfaList = cfaList.filter((r) => {
    if (fromDate && r.inspectionDate < fromDate) return false;
    if (toDate && r.inspectionDate > toDate) return false;
    return true;
  });

  const kpiTodayCount = visibleQcList.filter((r) => r.inspectionDate === today).length;
  const kpiTotalChecked = visibleQcList.reduce((s, r) => s + r.checkedQty, 0);
  const kpiTotalDefects = visibleQcList.reduce((s, r) => s + r.totalDefects, 0);
  const kpiAvgRft = visibleQcList.length > 0 ? Number((visibleQcList.reduce((s, r) => s + r.rftPct, 0) / visibleQcList.length).toFixed(1)) : 100;
  const kpiReminders = visibleQcList.reduce((s, r) => s + (r.reminders?.length || 0), 0);

  const isGuest = isGuestAccount(user);
  const guestCanQcAll = canGuestView(user, "RECORDS_ALL");
  const guestCanQcOai = canGuestView(user, "RECORDS_OAI");
  const guestCanCfa = canGuestView(user, "RECORDS_CFA");
  const guestOnlyOai = isGuest && guestCanQcOai && !guestCanQcAll;
  const allowedTabs: Array<"QC" | "CFA"> = isGuest
    ? ([
        ...(guestCanQcAll || guestCanQcOai ? (["QC"] as const) : []),
        ...(guestCanCfa ? (["CFA"] as const) : []),
      ] as Array<"QC" | "CFA">)
    : user?.role === "CLAIMS_MANAGER"
    ? ["QC"]
    : ["QC", "CFA"];
  const canEditQc = !isGuest && (user?.role === "ADMIN" || user?.role === "QA");
  const canSeePersonFilter =
    user?.role === "ADMIN" || user?.role === "DIRECTOR" || user?.role === "CLAIMS_MANAGER" || (isGuest && guestCanQcAll);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <FolderKanban className="h-6 w-6 text-blue-600" />
            {guestOnlyOai
              ? "Phiếu kiểm vật tư (Anh Oai) — Khách chỉ xem"
              : "Kho Phiếu kiểm lỗi & Phiếu kiểm hàng"}
          </h1>
            <p className="text-sm text-slate-500">
              {isGuest
                ? guestOnlyOai
                  ? "Chế độ khách chỉ xem (Read-only) — Tách riêng Phiếu OK và Phiếu lỗi vật tư anh Oai"
                  : "Chế độ khách chỉ xem (Read-only) — Xem và tải xuống từng phiếu (.xlsx)"
                : user?.role === "CLAIMS_MANAGER"
                ? "Chế độ giám sát & nhắc nhở QA (anh Oai · chị Điệp · chị Hiền · chị Thoa) — Tải từng phiếu & theo dõi KPI"
                : "Phiếu kiểm chỉ được chỉnh sửa trong vòng 1 ngày (24h) · Hỗ trợ tải xuống từng phiếu (.xlsx)"}
            </p>
        </div>

        <div className="flex rounded-xl bg-white p-1 ring-1 ring-slate-200">
          {allowedTabs.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-lg px-4 py-2 text-xs font-bold transition ${tab === t ? "bg-[#0f1e36] text-white" : "text-slate-600 hover:bg-slate-50"}`}
            >
              {t === "QC" ? "Phiếu QC Kiểm lỗi" : "Phiếu CFA Kiểm hàng"}
            </button>
          ))}
        </div>
      </div>

      {/* Personal / Scope KPI Summary Strip */}
      {tab === "QC" && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-[11px] font-semibold text-slate-500">Phiếu hôm nay / Đang lọc</div>
            <div className="mt-1 text-2xl font-extrabold text-[#008744] tabular-nums">{kpiTodayCount} <span className="text-sm font-semibold text-slate-400">/ {visibleQcList.length}</span></div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-[11px] font-semibold text-slate-500">Tổng SL kiểm / Điểm lỗi</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">{kpiTotalChecked} <span className="text-sm font-semibold text-rose-600">/ {kpiTotalDefects}</span></div>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="text-[11px] font-semibold text-emerald-800">RFT trung bình</div>
            <div className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">{formatPct(kpiAvgRft)}</div>
          </div>
          <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-4">
            <div className="text-[11px] font-semibold text-orange-800">Lượt nhắc nhở ghi nhận</div>
            <div className="mt-1 text-2xl font-extrabold text-[#ea580c] tabular-nums">{kpiReminders}</div>
          </div>
        </div>
      )}

      {/* OK / NG Split Tabs (especially useful for Sourcing reviewing Anh Oai's material defects) */}
      {tab === "QC" && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setQualityTab("ALL")}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              qualityTab === "ALL"
                ? "bg-[#0f172a] text-white shadow-xs"
                : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            Tất cả phiếu ({baseQcList.length})
          </button>
          <button
            type="button"
            onClick={() => setQualityTab("OK")}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              qualityTab === "OK"
                ? "bg-[#008744] text-white shadow-xs"
                : "bg-emerald-50 text-[#065f46] ring-1 ring-emerald-200 hover:bg-emerald-100"
            }`}
          >
            Phiếu OK — 0 lỗi ({okCount})
          </button>
          <button
            type="button"
            onClick={() => setQualityTab("NG")}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              qualityTab === "NG"
                ? "bg-rose-600 text-white shadow-xs"
                : "bg-rose-50 text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
            }`}
          >
            Phiếu Lỗi — Cần xử lý NCC ({ngCount})
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={searchStyle}
            onChange={(e) => setSearchStyle(e.target.value)}
            placeholder="Lọc theo Mã giày (Style)..."
            className="w-full rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-xs outline-none focus:border-blue-500"
          />
        </div>
        {tab === "QC" ? (
          <>
            {canSeePersonFilter && (
              <select value={personFilter} onChange={(e) => setPersonFilter(e.target.value)} className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-xs font-bold text-[#065f46]">
                <option value="">Tất cả nhân sự QA</option>
                {qaPeopleOptions.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
            )}
            {!guestOnlyOai && (
              <select value={workshopFilter} onChange={(e) => setWorkshopFilter(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">
                <option value="">Tất cả phân xưởng</option>
                {master?.workshops.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            )}
          </>
        ) : (
          <select value={resultFilter} onChange={(e) => setResultFilter(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">
            <option value="">Tất cả kết quả</option>
            <option value="PASS">PASS</option>
            <option value="FAIL">FAIL</option>
          </select>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} title="Từ ngày" className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium" />
          <span className="text-xs text-slate-400">→</span>
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} title="Đến ngày" className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium" />
          {(searchStyle || workshopFilter || personFilter || fromDate || toDate || resultFilter) && (
            <button
              type="button"
              onClick={() => {
                setSearchStyle("");
                setWorkshopFilter("");
                setPersonFilter("");
                setFromDate("");
                setToDate("");
                setResultFilter("");
              }}
              className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200"
            >
              Xóa lọc
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          {tab === "QC" ? (
            <table className="w-full min-w-[880px] text-left text-xs">
              <thead className="bg-slate-50 font-bold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Số phiếu</th>
                  <th className="px-4 py-3">Ngày / Giờ</th>
                  <th className="px-4 py-3">Khu vực / Tổ</th>
                  <th className="px-4 py-3">SO / Style</th>
                  <th className="px-4 py-3 text-right">Kiểm / Lỗi</th>
                  <th className="px-4 py-3 text-right">% RFT</th>
                  <th className="px-4 py-3">Người kiểm</th>
                  <th className="px-4 py-3 text-center">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleQcList.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {r.docNo}
                      {r.isSuspiciousEdit && (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800" title="Phiếu bị chỉnh sửa sau ca hoặc giảm lỗi">
                          <AlertTriangle className="h-3 w-3" /> Sửa bất thường
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatDateVi(r.inspectionDate)} · {r.workHourSlot}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{displayZone(r)}</div>
                      <div className="text-[11px] text-slate-500">{displayStage(r)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-blue-700">{r.styleCode}</div>
                      <div className="text-[11px] text-slate-500">{r.patternName || r.soNumber}</div>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      <b>{r.checkedQty}</b> / <span className="font-bold text-rose-600">{r.totalDefects}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold tabular-nums">{formatPct(r.rftPct)}</td>
                    <td className="px-4 py-3 text-slate-700">
                      <div>{r.createdBySnap.fullName}</div>
                      {isLocked24h(r.createdAt) ? (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-400">
                          <Lock className="h-2.5 w-2.5" /> Khóa sửa (&gt;1 ngày)
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-[#008744]">Sửa được ({remainingEditHours(r.createdAt).toFixed(0)}h)</span>
                      )}
                      {r.defectiveQty > 0 && r.photos.length === 0 && (
                        <span className="ml-1 inline-flex items-center gap-0.5 rounded-full bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-[#c2410c]">
                          <Camera className="h-2.5 w-2.5" /> Cần ảnh lỗi
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => {
                            setSelectedQc(r);
                            setEditDefQty(r.defectiveQty);
                            setEditReason("");
                            setEditMsg("");
                            setRemindText("");
                            setRemindMsg("");
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-blue-100 hover:text-blue-700"
                        >
                          <Eye className="h-3.5 w-3.5" /> Xem
                        </button>
                        <a
                          href={`/api/inspections/qc/${r.id}/export`}
                          title="Tải xuống phiếu kiểm (.xlsx)"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#ecfdf5] px-2 py-1.5 text-[11px] font-bold text-[#065f46] hover:bg-[#d1fae5]"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="bg-slate-50 font-bold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Số phiếu CFA</th>
                  <th className="px-4 py-3">Ngày</th>
                  <th className="px-4 py-3">P/O / Style</th>
                  <th className="px-4 py-3">Khách hàng</th>
                  <th className="px-4 py-3 text-right">Lô / Mẫu rút</th>
                  <th className="px-4 py-3 text-center">Maj (Ac) / Min (Ac)</th>
                  <th className="px-4 py-3 text-center">Kết quả</th>
                  <th className="px-4 py-3 text-center">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleCfaList.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900">{c.docNo}</td>
                    <td className="px-4 py-3">{formatDateVi(c.inspectionDate)}</td>
                    <td className="px-4 py-3"><b className="text-slate-900">{c.poNumber}</b><div className="text-[11px] text-blue-700">{c.styleCode}</div></td>
                    <td className="px-4 py-3">{c.customerName}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{c.lotSize} / <b>{c.sampleSize}</b></td>
                    <td className="px-4 py-3 text-center tabular-nums">{c.majorCount} ({c.majorAc}) / {c.minorCount} ({c.minorAc})</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${c.result === "PASS" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                        {c.result}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button onClick={() => setSelectedCfa(c)} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold hover:bg-blue-100">
                        <Eye className="h-3.5 w-3.5" /> Xem
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* QC Detail Modal + Audit Trail */}
      {selectedQc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">{selectedQc.docNo}</h3>
                <p className="text-xs text-slate-500">Tạo bởi: <b>{selectedQc.createdBySnap.fullName}</b> · {formatDateTimeVi(selectedQc.createdAt)}</p>
              </div>
              <div className="flex gap-2">
                <a
                  href={`/api/inspections/qc/${selectedQc.id}/export`}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#008744] px-3 py-2 text-xs font-bold text-white hover:bg-[#15803d]"
                >
                  <Download className="h-3.5 w-3.5" /> Tải phiếu (.xlsx)
                </a>
                <button onClick={() => window.print()} className="rounded-lg bg-slate-100 p-2 text-slate-700 hover:bg-slate-200"><Printer className="h-4 w-4" /></button>
                <button onClick={() => setSelectedQc(null)} className="rounded-lg bg-slate-100 p-2"><X className="h-4 w-4" /></button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3 text-center text-xs">
              <div className="rounded-xl bg-slate-50 p-3"><div>Tổng kiểm</div><b className="text-lg">{selectedQc.checkedQty}</b></div>
              <div className="rounded-xl bg-rose-50 p-3 text-rose-700"><div>Đôi lỗi / Điểm lỗi</div><b className="text-lg">{selectedQc.defectiveQty} / {selectedQc.totalDefects}</b></div>
              <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700"><div>RFT</div><b className="text-lg">{selectedQc.rftPct}%</b></div>
            </div>

            {selectedQc.defects.length > 0 && (
              <div className="mt-4">
                <div className="mb-1.5 text-xs font-bold text-slate-700">Danh sách lỗi ghi nhận</div>
                <div className="space-y-1.5">
                  {selectedQc.defects.map((d, i) => (
                    <div key={i} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                      <span><b>[{d.code}]</b> {d.name}</span>
                      <span className="font-bold text-rose-600">{d.qty} ({d.severity})</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-700">
                  Ảnh minh chứng lỗi ({selectedQc.photos.length})
                  {selectedQc.defectiveQty > 0 && selectedQc.photos.length === 0 && (
                    <span className="ml-2 rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-[#c2410c]">
                      Cần bổ sung ảnh
                    </span>
                  )}
                </div>
                {(canEditQc && (user?.role === "ADMIN" || (selectedQc.createdBy === user?.id && !isLocked24h(selectedQc.createdAt)))) && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-orange-300 bg-orange-50 px-3 py-1.5 text-[11px] font-bold text-[#c2410c] hover:bg-orange-100">
                    <Camera className="h-3.5 w-3.5" />
                    {uploadingPhoto
                      ? "Đang tải ảnh..."
                      : selectedQc.photos.length > 0
                      ? "Thay ảnh lỗi (1 hình)"
                      : "+ Tải ảnh lỗi (1 hình)"}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingPhoto}
                      onChange={handleUploadDefectPhotos}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
              {selectedQc.photos.length > 0 ? (
                <div className="grid grid-cols-3 gap-2">
                  {selectedQc.photos.map((p) => (
                    <div key={p.id} className="group relative overflow-hidden rounded-xl ring-1 ring-slate-200">
                      <img src={p.dataUrl} alt="evidence" onClick={() => setLightbox(p.dataUrl)} className="h-28 w-full cursor-pointer object-cover hover:opacity-90" />
                      {(canEditQc && (user?.role === "ADMIN" || (selectedQc.createdBy === user?.id && !isLocked24h(selectedQc.createdAt)))) && (
                        <button
                          type="button"
                          onClick={() => handleRemoveDefectPhoto(p.id)}
                          title="Xóa ảnh này"
                          className="absolute top-1 right-1 rounded-full bg-rose-600 p-1 text-white shadow hover:bg-rose-700"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                      <div className="truncate bg-slate-900/75 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                        {selectedQc.docNo} · {selectedQc.styleCode}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-center text-[11px] text-slate-500">
                  {selectedQc.defectiveQty > 0
                    ? "Phiếu có lỗi — bấm '+ Bổ sung ảnh lỗi' để tải ảnh minh chứng từ máy hoặc camera."
                    : "Phiếu đạt (0 lỗi) — không cần chụp hình."}
                </div>
              )}
            </div>

            {(canEditQc && (user?.role === "ADMIN" || selectedQc.createdBy === user?.id)) && (
              isLocked24h(selectedQc.createdAt) && user?.role !== "ADMIN" ? (
                <div className="mt-5 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-xs font-semibold text-slate-600">
                  <Lock className="h-4 w-4 text-slate-500" />
                  Phiếu kiểm đã quá thời hạn chỉnh sửa (1 ngày / 24 giờ kể từ lúc tạo). Không thể chỉnh sửa thêm.
                </div>
              ) : (
                <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-800">
                    <span>Chỉnh sửa số lượng lỗi (Bắt buộc ghi Audit Trail)</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isLocked24h(selectedQc.createdAt)
                          ? "bg-amber-100 text-amber-800"
                          : "bg-[#ecfdf5] text-[#065f46]"
                      }`}
                    >
                      {isLocked24h(selectedQc.createdAt)
                        ? "Admin có quyền sửa (>24h)"
                        : `Còn ${remainingEditHours(selectedQc.createdAt).toFixed(1)}h để sửa`}
                    </span>
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-3">
                    <input type="number" min={0} value={editDefQty} onChange={(e) => setEditDefQty(Number(e.target.value))} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold" />
                    <input placeholder="Lý do chỉnh sửa..." value={editReason} onChange={(e) => setEditReason(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:col-span-2" />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-blue-700">{editMsg}</span>
                    <div className="flex items-center gap-2">
                      {user?.role === "ADMIN" && (
                        <button
                          type="button"
                          onClick={() => deleteQc(selectedQc.id, selectedQc.docNo)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Xóa phiếu
                        </button>
                      )}
                      <button onClick={submitQcEdit} className="rounded-lg bg-[#0f1e36] px-4 py-1.5 text-xs font-bold text-white">Cập nhật &amp; Ghi vết</button>
                    </div>
                  </div>
                </div>
              )
            )}

            {(user?.role === "CLAIMS_MANAGER" || user?.role === "ADMIN") && (
              <div className="mt-4 rounded-xl border border-[#ea580c]/30 bg-[#fff7ed]/70 p-4">
                <div className="text-xs font-bold text-[#9a3412]">Gửi nhắc nhở kiểm tra (Dành cho Trần Hoài Bảo / Admin)</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <input
                    placeholder={`Nhập nội dung nhắc nhở cho ${selectedQc.createdBySnap.fullName}...`}
                    value={remindText}
                    onChange={(e) => setRemindText(e.target.value)}
                    className="min-w-[220px] flex-1 rounded-lg border border-orange-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#ea580c]"
                  />
                  <button onClick={submitReminder} className="rounded-lg bg-[#ea580c] px-4 py-2 text-xs font-bold text-white hover:bg-[#c2410c]">
                    Gửi nhắc nhở
                  </button>
                </div>
                {remindMsg && <div className="mt-1.5 text-[11px] font-semibold text-[#065f46]">{remindMsg}</div>}
                {selectedQc.reminders && selectedQc.reminders.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    {selectedQc.reminders.map((rm) => (
                      <div key={rm.id} className="rounded-lg bg-white px-3 py-2 text-[11px] ring-1 ring-orange-200">
                        <b className="text-[#c2410c]">{rm.byName}</b> ({formatDateTimeVi(rm.at)}): {rm.message}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Edit History */}
            <div className="mt-5">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <History className="h-4 w-4 text-blue-600" /> Lịch sử chỉnh sửa (Audit Trail — {selectedQc.editHistory.length})
              </div>
              {selectedQc.editHistory.length === 0 ? (
                <p className="text-xs text-slate-400">Chưa có chỉnh sửa nào.</p>
              ) : (
                <div className="space-y-2">
                  {selectedQc.editHistory.map((h, i) => (
                    <div key={i} className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs">
                      <div className="flex justify-between font-bold text-slate-800">
                        <span>{h.by.fullName} ({h.by.role})</span>
                        <span className="text-slate-500">{formatDateTimeVi(h.at)}</span>
                      </div>
                      <div className="mt-1 text-slate-700"><b>Lý do:</b> {h.reason}</div>
                      <pre className="mt-1.5 overflow-x-auto rounded bg-white p-2 text-[11px] text-slate-600">{JSON.stringify(h.changes, null, 2)}</pre>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CFA Detail Modal */}
      {selectedCfa && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-extrabold">{selectedCfa.docNo} — <span className={selectedCfa.result === "PASS" ? "text-emerald-600" : "text-rose-600"}>{selectedCfa.result}</span></h3>
                <p className="text-xs text-slate-500">P/O: {selectedCfa.poNumber} · Style: {selectedCfa.styleCode} · {selectedCfa.customerName}</p>
              </div>
              <button onClick={() => setSelectedCfa(null)} className="rounded-lg bg-slate-100 p-2"><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2"><span>Cỡ lô / Rút kiểm</span><b>{selectedCfa.lotSize} / {selectedCfa.sampleSize} đôi ({selectedCfa.codeLetter})</b></div>
              <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2"><span>Major (Ac={selectedCfa.majorAc} / Re={selectedCfa.majorRe})</span><b>{selectedCfa.majorCount}</b></div>
              <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2"><span>Minor (Ac={selectedCfa.minorAc} / Re={selectedCfa.minorRe})</span><b>{selectedCfa.minorCount}</b></div>
              <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2"><span>Người kiểm</span><b>{selectedCfa.createdBySnap.fullName}</b></div>
            </div>
            {selectedCfa.photos.length > 0 && (
              <div className="mt-4 grid grid-cols-3 gap-2">
                {selectedCfa.photos.map((p) => (
                  <img key={p.id} src={p.dataUrl} alt="cfa" onClick={() => setLightbox(p.dataUrl)} className="h-24 w-full cursor-pointer rounded-xl object-cover" />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {lightbox && (
        <div onClick={() => setLightbox(null)} className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4">
          <img src={lightbox} alt="Phóng to ảnh watermark" className="max-h-[90vh] max-w-[90vw] rounded-xl object-contain" />
        </div>
      )}
    </div>
  );
}
