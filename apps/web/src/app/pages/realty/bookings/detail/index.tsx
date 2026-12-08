import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router";
import axios from "@/utils/axios";
import { useAuthContext } from "@/app/contexts/auth/context";
import { Page } from "@/components/shared/Page";
import { Card, Button, Badge, Select } from "@/components/ui";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";

dayjs.extend(relativeTime);

import {
  DocumentCheckIcon,
  ArrowLeftIcon,
  PrinterIcon,
  CurrencyRupeeIcon,
  ShieldCheckIcon,
  CheckCircleIcon,
  ClockIcon,
  BuildingOffice2Icon,
  TruckIcon,
  UsersIcon,
  DocumentTextIcon,
  LockClosedIcon,
  EnvelopeIcon,
  PhoneIcon,
  MapPinIcon,
  CalendarDaysIcon,
  ArrowPathIcon,
  XMarkIcon,
  ExclamationCircleIcon,
  ChatBubbleBottomCenterTextIcon,
  ChatBubbleLeftRightIcon,
  PencilSquareIcon,
  TrashIcon,
  UserPlusIcon,
  ArrowUpTrayIcon,
  PlusIcon,
  EyeIcon,
  ArrowDownTrayIcon,
  PhotoIcon,
  IdentificationIcon,
  TableCellsIcon,
  ArchiveBoxIcon,
  DocumentIcon,
} from "@heroicons/react/24/outline";
import {
  printHtmlDocument,
  generateAllotmentLetterHtml,
  generateCostSheetHtml,
  generateBookingDossierHtml,
} from "./printUtils";

function isImageDocumentUrl(url?: string | null): boolean {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (trimmed.startsWith("data:image/")) return true;
  return /\.(png|jpe?g|webp|gif|svg|bmp|avif)(\?.*)?$/i.test(trimmed);
}

function isPdfDocumentUrl(url?: string | null): boolean {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (trimmed.startsWith("data:application/pdf")) return true;
  return /\.pdf(\?.*)?$/i.test(trimmed);
}

function getDocumentFileMeta(fileUrl?: string | null, docType?: string | null) {
  const url = (fileUrl || "").trim().toLowerCase();
  if (isImageDocumentUrl(url)) {
    return {
      kind: "image" as const,
      label: "Image",
      bgClass: "bg-sky-100 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400",
      Icon: PhotoIcon,
    };
  }
  if (isPdfDocumentUrl(url)) {
    return {
      kind: "pdf" as const,
      label: "PDF Document",
      bgClass: "bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400",
      Icon: DocumentTextIcon,
    };
  }
  if (
    url.startsWith("data:application/msword") ||
    url.startsWith("data:application/vnd.openxmlformats-officedocument.wordprocessingml") ||
    /\.(docx?|rtf|odt)(\?.*)?$/i.test(url)
  ) {
    return {
      kind: "word" as const,
      label: "Word Document",
      bgClass: "bg-blue-100 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400",
      Icon: DocumentTextIcon,
    };
  }
  if (
    url.startsWith("data:application/vnd.ms-excel") ||
    url.startsWith("data:application/vnd.openxmlformats-officedocument.spreadsheetml") ||
    url.startsWith("data:text/csv") ||
    /\.(xlsx?|csv|ods)(\?.*)?$/i.test(url)
  ) {
    return {
      kind: "excel" as const,
      label: "Spreadsheet",
      bgClass: "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400",
      Icon: TableCellsIcon,
    };
  }
  if (
    url.startsWith("data:application/zip") ||
    url.startsWith("data:application/x-rar") ||
    /\.(zip|rar|7z|tar|gz)(\?.*)?$/i.test(url)
  ) {
    return {
      kind: "archive" as const,
      label: "Archive",
      bgClass: "bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400",
      Icon: ArchiveBoxIcon,
    };
  }
  if (docType === "pan" || docType === "aadhaar") {
    return {
      kind: "kyc" as const,
      label: docType === "pan" ? "PAN Card" : "Aadhaar Card",
      bgClass: "bg-indigo-100 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400",
      Icon: IdentificationIcon,
    };
  }
  if (docType === "photo") {
    return {
      kind: "image" as const,
      label: "Photo",
      bgClass: "bg-sky-100 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400",
      Icon: PhotoIcon,
    };
  }
  if (docType === "agreement" || docType === "registration") {
    return {
      kind: "contract" as const,
      label: docType === "agreement" ? "Agreement" : "Registration",
      bgClass: "bg-violet-100 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400",
      Icon: ShieldCheckIcon,
    };
  }
  if (docType === "allotment") {
    return {
      kind: "allotment" as const,
      label: "Allotment",
      bgClass: "bg-teal-100 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400",
      Icon: DocumentCheckIcon,
    };
  }
  return {
    kind: "other" as const,
    label: "Document File",
    bgClass: "bg-primary-100 dark:bg-primary-950/50 text-primary-600 dark:text-primary-400",
    Icon: DocumentIcon,
  };
}

function getDocumentDownloadName(doc: any): string {
  const baseTitle = (doc?.title || doc?.type || "document").replace(/[^a-zA-Z0-9_-]+/g, "_");
  const url = (doc?.fileUrl || "").trim();
  if (url.startsWith("data:")) {
    const mimeMatch = url.match(/^data:([^;]+);/);
    const mime = mimeMatch?.[1] || "";
    const extMap: Record<string, string> = {
      "image/png": "png",
      "image/jpeg": "jpg",
      "image/jpg": "jpg",
      "image/webp": "webp",
      "image/gif": "gif",
      "image/svg+xml": "svg",
      "application/pdf": "pdf",
      "text/plain": "txt",
      "text/csv": "csv",
      "application/msword": "doc",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
      "application/vnd.ms-excel": "xls",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
    };
    const ext = extMap[mime] || mime.split("/")[1]?.split("+")[0] || "bin";
    return `${baseTitle}.${ext}`;
  }
  const lastSegment = url.split("?")[0].split("/").pop();
  return lastSegment || `${baseTitle}`;
}

export default function RealtyBookingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const roleCode = typeof user?.role === "string" 
    ? user.role.toLowerCase() 
    : (user?.role?.code || "").toLowerCase();
  const isSalesHead = ["sales_head", "super_admin", "boss", "admin"].includes(roleCode);

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<"schedule" | "applicants" | "unit" | "charges" | "documents" | "activity">("schedule");

  // Approval modal
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [approvalRemarks, setApprovalRemarks] = useState("");
  const [approving, setApproving] = useState(false);
  const [approvalError, setApprovalError] = useState("");

  // Rejection modal
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectRemarks, setRejectRemarks] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [rejectError, setRejectError] = useState("");

  // Notes & Activity
  const [newNote, setNewNote] = useState("");
  const [submittingNote, setSubmittingNote] = useState(false);
  const [noteError, setNoteError] = useState("");

  // Modify Booking Modal
  const [showModifyModal, setShowModifyModal] = useState(false);
  const [modifying, setModifying] = useState(false);
  const [modifyError, setModifyError] = useState("");
  const [modifyForm, setModifyForm] = useState({
    status: "",
    loanBank: "",
    loanAmount: "",
    agreementDate: "",
    registrationDate: "",
    registrationNo: "",
    possessionDate: "",
    remarks: "",
    mobile: "",
    email: "",
    permanentAddress: "",
    city: "",
    stateCode: "MH",
    pincode: "",
  });

  // Delete / Cancel Booking
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Add Co-Applicant Modal
  const [showAddApplicantModal, setShowAddApplicantModal] = useState(false);
  const [addingApplicant, setAddingApplicant] = useState(false);
  const [applicantError, setApplicantError] = useState("");
  const [newApplicantForm, setNewApplicantForm] = useState({
    title: "Mr.",
    firstName: "",
    lastName: "",
    relation: "Co-Owner",
    pan: "",
    aadhaar: "",
    mobile: "",
    email: "",
  });

  // Document Upload Modal
  const [showAddDocModal, setShowAddDocModal] = useState(false);
  const [addingDoc, setAddingDoc] = useState(false);
  const [docError, setDocError] = useState("");
  const [newDocForm, setNewDocForm] = useState({
    title: "",
    type: "other" as "pan" | "aadhaar" | "photo" | "agreement" | "registration" | "allotment" | "other",
    fileUrl: "",
    isPrivate: true,
  });

  // Document Viewer Modal State (Customer Docs & System Generated Docs)
  const [activeDocPreview, setActiveDocPreview] = useState<any | null>(null);
  const [showPrintHubModal, setShowPrintHubModal] = useState(false);

  const fetchBookingDetails = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`/realty/post-sales/bookings/${id}`);
      setData(res.data?.data || res.data);
    } catch (err) {
      console.error("Failed to load booking details", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchBookingDetails();
    }
  }, [id]);

  const handleApprove = async () => {
    if (!approvalRemarks.trim()) {
      setApprovalError("Approval remarks are required.");
      return;
    }
    try {
      setApproving(true);
      setApprovalError("");
      await axios.post(`/realty/post-sales/bookings/${id}/approve`, {
        remarks: approvalRemarks.trim(),
      });
      setShowApproveModal(false);
      setApprovalRemarks("");
      fetchBookingDetails();
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to approve booking");
    } finally {
      setApproving(false);
    }
  };

  const handleReject = async () => {
    if (!rejectRemarks.trim()) {
      setRejectError("Rejection remarks are required.");
      return;
    }
    try {
      setRejecting(true);
      setRejectError("");
      await axios.post(`/realty/post-sales/bookings/${id}/reject`, {
        remarks: rejectRemarks.trim(),
      });
      setShowRejectModal(false);
      setRejectRemarks("");
      fetchBookingDetails();
      alert(`Booking #${data?.booking?.bookingNo} has been rejected.`);
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to reject booking");
    } finally {
      setRejecting(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    try {
      setSubmittingNote(true);
      setNoteError("");
      await axios.post(`/realty/post-sales/bookings/${id}/notes`, {
        content: newNote.trim(),
        note: newNote.trim(),
      });
      setNewNote("");
      await fetchBookingDetails();
    } catch (err: any) {
      console.error("Failed to add note", err);
      setNoteError(err.response?.data?.message || "Failed to add note");
    } finally {
      setSubmittingNote(false);
    }
  };

  const handleOpenModifyModal = () => {
    setModifyForm({
      status: booking?.status || "booked",
      loanBank: booking?.loanBank || "",
      loanAmount: booking?.loanAmount || "",
      agreementDate: booking?.agreementDate ? booking.agreementDate.split("T")[0] : "",
      registrationDate: booking?.registrationDate ? booking.registrationDate.split("T")[0] : "",
      registrationNo: booking?.registrationNo || "",
      possessionDate: booking?.possessionDate ? booking.possessionDate.split("T")[0] : "",
      remarks: booking?.remarks || "",
      mobile: primaryApp?.mobile || "",
      email: primaryApp?.email || "",
      permanentAddress: primaryApp?.permanentAddress || "",
      city: primaryApp?.city || "",
      stateCode: primaryApp?.stateCode || "MH",
      pincode: primaryApp?.pincode || "",
    });
    setModifyError("");
    setShowModifyModal(true);
  };

  const handleSaveModifyBooking = async () => {
    try {
      setModifying(true);
      setModifyError("");
      await axios.patch(`/realty/post-sales/bookings/${id}`, {
        status: modifyForm.status,
        loanBank: modifyForm.loanBank || null,
        loanAmount: modifyForm.loanAmount || null,
        agreementDate: modifyForm.agreementDate || null,
        registrationDate: modifyForm.registrationDate || null,
        registrationNo: modifyForm.registrationNo || null,
        possessionDate: modifyForm.possessionDate || null,
        remarks: modifyForm.remarks || null,
        primaryApplicant: {
          mobile: modifyForm.mobile,
          email: modifyForm.email,
          permanentAddress: modifyForm.permanentAddress,
          city: modifyForm.city,
          stateCode: modifyForm.stateCode,
          pincode: modifyForm.pincode,
        },
      });
      setShowModifyModal(false);
      await fetchBookingDetails();
    } catch (err: any) {
      console.error("Failed to modify booking", err);
      setModifyError(err.response?.data?.message || "Failed to update booking particulars");
    } finally {
      setModifying(false);
    }
  };

  const handleDeleteBooking = async () => {
    try {
      setDeleting(true);
      await axios.delete(`/realty/post-sales/bookings/${id}`);
      navigate("/realty/bookings");
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to delete booking");
      setDeleting(false);
      setShowDeleteModal(false);
    }
  };

  const handleAddApplicant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newApplicantForm.firstName.trim() || !newApplicantForm.lastName.trim()) {
      setApplicantError("First name and last name are required.");
      return;
    }
    try {
      setAddingApplicant(true);
      setApplicantError("");
      await axios.post(`/realty/post-sales/bookings/${id}/applicants`, {
        ...newApplicantForm,
        type: "co_applicant",
        pan: newApplicantForm.pan ? newApplicantForm.pan.toUpperCase() : undefined,
        aadhaar: newApplicantForm.aadhaar ? newApplicantForm.aadhaar.replace(/\D/g, "") : undefined,
      });
      setShowAddApplicantModal(false);
      setNewApplicantForm({
        title: "Mr.",
        firstName: "",
        lastName: "",
        relation: "Co-Owner",
        pan: "",
        aadhaar: "",
        mobile: "",
        email: "",
      });
      await fetchBookingDetails();
    } catch (err: any) {
      setApplicantError(err.response?.data?.message || "Failed to add co-applicant");
    } finally {
      setAddingApplicant(false);
    }
  };

  const handleDeleteApplicant = async (applicantId: number) => {
    if (!window.confirm("Are you sure you want to remove this co-applicant?")) return;
    try {
      await axios.delete(`/realty/post-sales/bookings/${id}/applicants/${applicantId}`);
      await fetchBookingDetails();
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to remove co-applicant");
    }
  };

  const handleAddDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDocForm.title.trim()) {
      setDocError("Document title is required.");
      return;
    }
    try {
      setAddingDoc(true);
      setDocError("");
      await axios.post(`/realty/post-sales/bookings/${id}/documents`, {
        title: newDocForm.title.trim(),
        type: newDocForm.type,
        fileUrl: newDocForm.fileUrl.trim() || `/documents/booking-${booking?.bookingNo || id}-${newDocForm.type}.pdf`,
        isPrivate: newDocForm.isPrivate,
      });
      setShowAddDocModal(false);
      setNewDocForm({
        title: "",
        type: "other",
        fileUrl: "",
        isPrivate: true,
      });
      await fetchBookingDetails();
    } catch (err: any) {
      console.error("Failed to upload document", err);
      setDocError(err.response?.data?.message || "Failed to add document");
    } finally {
      setAddingDoc(false);
    }
  };

  const getPrintData = () => ({
    booking,
    company: data?.company || booking?.company,
    tenant: data?.tenant || booking?.tenant,
    site: data?.site || data?.booking?.site || booking?.unit?.site,
    projectLogoUrl: data?.projectLogoUrl || data?.site?.logoUrl || booking?.site?.logoUrl || null,
    applicants,
    schedule,
    parkings,
    charges,
    kpis,
  });

  const handlePrintDocument = (docType: 'allotment' | 'cost_sheet' | 'dossier') => {
    const printData = getPrintData();
    if (docType === 'allotment') {
      printHtmlDocument(`Allotment-Letter-${booking?.bookingNo || id}`, generateAllotmentLetterHtml(printData));
    } else if (docType === 'cost_sheet') {
      printHtmlDocument(`Cost-Sheet-Schedule-${booking?.bookingNo || id}`, generateCostSheetHtml(printData));
    } else {
      printHtmlDocument(`Booking-Dossier-${booking?.bookingNo || id}`, generateBookingDossierHtml(printData));
    }
  };

  const handleDeleteDocument = async (docId: number) => {
    if (!window.confirm("Are you sure you want to remove this document?")) return;
    try {
      await axios.delete(`/realty/post-sales/bookings/${id}/documents/${docId}`);
      await fetchBookingDetails();
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to delete document");
    }
  };

  if (loading) {
    return (
      <Page title="Booking Details">
        <div className="py-24 text-center">
          <ArrowPathIcon className="size-8 animate-spin mx-auto text-primary-500 mb-3" />
          <p className="text-sm text-slate-500">Loading Booking Details...</p>
        </div>
      </Page>
    );
  }

  if (!data || !data.booking) {
    return (
      <Page title="Booking Details">
        <div className="py-24 text-center space-y-3">
          <h2 className="text-lg font-bold text-slate-800 dark:text-dark-100">Booking Record Not Found</h2>
          <Button variant="outlined" onClick={() => navigate("/realty/bookings")}>
            Back to Bookings Register
          </Button>
        </div>
      </Page>
    );
  }

  const { booking, kpis, applicants = [], schedule = [], parkings = [], charges = [], documents = [] } = data;
  const primaryApp = applicants.find((a: any) => a.type === "primary") || applicants[0] || {};
  const coApps = applicants.filter((a: any) => a.type !== "primary");

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "booked":
        return <Badge color="success">Booked</Badge>;
      case "agreement":
      case "agreement_done":
        return <Badge color="primary">Agreement Done</Badge>;
      case "registered":
        return <Badge color="info">Registered</Badge>;
      case "possession":
        return <Badge color="secondary">Possession Handed Over</Badge>;
      case "pending_approval":
        return <Badge color="warning">Pending Approval</Badge>;
      case "cancelled":
        return <Badge color="error">Cancelled</Badge>;
      default:
        return <Badge color="neutral">{status}</Badge>;
    }
  };

  const getScheduleStatusBadge = (status: string) => {
    switch (status) {
      case "paid":
        return <Badge color="success">Paid</Badge>;
      case "partly_paid":
        return <Badge color="warning">Part Paid</Badge>;
      case "demanded":
        return <Badge color="info">Demanded</Badge>;
      case "overdue":
        return <Badge color="error">Overdue</Badge>;
      default:
        return <Badge color="neutral">Not Due</Badge>;
    }
  };

  const lifecycleStages = [
    { key: "draft", label: "Draft" },
    { key: "booked", label: "Booked" },
    { key: "agreement_done", label: "Agreement Done" },
    { key: "registered", label: "Registered" },
    { key: "possession", label: "Possession" },
  ];

  const currentStageIndex = lifecycleStages.findIndex((s) => s.key === booking.status || (booking.status === "agreement" && s.key === "agreement_done"));

  return (
    <Page title={`Booking #${booking.bookingNo}`}>
      <div className="space-y-6 max-w-7xl mx-auto pb-12">
        {/* Top Navigation & Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <Link
              to="/realty/bookings"
              className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 mb-1"
            >
              <ArrowLeftIcon className="size-3.5" />
              Back to Bookings Register
            </Link>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900 dark:text-dark-100 flex items-center gap-2">
                <DocumentCheckIcon className="size-7 text-primary-600" />
                Booking #{booking.bookingNo} • {primaryApp.firstName} {primaryApp.lastName}
              </h1>
              {getStatusBadge(booking.status)}
            </div>
            <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>
                Booking <span className="font-mono font-semibold text-slate-800 dark:text-dark-200">#{booking.bookingNo}</span> • Unit <span className="font-semibold text-primary-600">{booking.unit?.unitNo}</span> ({booking.unit?.carpetArea} sqft) • {data.site?.name || booking.site?.name || "Project"} • Booked on {booking.bookingDate ? new Date(booking.bookingDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-"} {booking.bookingDate && `(${dayjs(booking.bookingDate).fromNow()})`}
              </span>
              {(booking.lead || booking.leadId) && (
                <Link
                  to={`/realty/leads/${booking.lead?.id || booking.leadId}`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 font-semibold hover:underline"
                  title="Open Source Lead Profile"
                >
                  Source Lead: #{booking.lead?.id || booking.leadId}
                  {booking.lead?.name ? ` • ${booking.lead.name}` : ""}
                </Link>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Sales Head Approve/Reject */}
            {isSalesHead && booking.status === "pending_approval" && (
              <div className="flex items-center gap-1.5">
                <Button
                  color="primary"
                  onClick={() => {
                    setShowApproveModal(true);
                    setApprovalRemarks("");
                    setApprovalError("");
                  }}
                  className="text-xs py-2 px-3.5 flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                >
                  <CheckCircleIcon className="size-4" />
                  Approve Booking
                </Button>
                <Button
                  variant="outlined"
                  onClick={() => {
                    setShowRejectModal(true);
                    setRejectRemarks("");
                    setRejectError("");
                  }}
                  className="text-xs py-2 px-3.5 flex items-center gap-1.5 border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <XMarkIcon className="size-4" />
                  Reject Booking
                </Button>
              </div>
            )}

            {/* Modify Booking Button */}
            <Button
              variant="outlined"
              onClick={handleOpenModifyModal}
              className="text-xs py-2 px-3 flex items-center gap-1.5 font-medium"
            >
              <PencilSquareIcon className="size-4 text-slate-600 dark:text-dark-300" />
              Modify Booking
            </Button>

            {/* Cancel / Delete Booking Button */}
            {booking.status !== "cancelled" && (
              <Button
                variant="outlined"
                onClick={() => setShowDeleteModal(true)}
                className="text-xs py-2 px-3 flex items-center gap-1.5 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/50 hover:bg-rose-50 dark:hover:bg-rose-950/30 font-medium"
              >
                <TrashIcon className="size-4" />
                Cancel Booking
              </Button>
            )}

            <Button
              variant="outlined"
              onClick={() => setShowPrintHubModal(true)}
              className="text-xs py-2 px-3 flex items-center gap-1.5 border-primary-300 dark:border-primary-800 text-primary-700 dark:text-primary-300 hover:bg-primary-50 dark:hover:bg-primary-950/40 font-medium"
            >
              <PrinterIcon className="size-4" />
              Print / Export Docs
            </Button>
          </div>
        </div>

        {/* Sales Head Decision Banner if remarks exist */}
        {data.approval?.remarks && (
          <div className={`p-4 rounded-xl border flex items-start gap-3 shadow-xs ${
            data.approval.status === "approved" || booking.status === "booked"
              ? "bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
              : "bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200"
          }`}>
            <ChatBubbleBottomCenterTextIcon className="size-5 shrink-0 mt-0.5 text-current" />
            <div className="text-xs">
              <span className="font-bold uppercase tracking-wider text-[11px]">
                Sales Head Decision ({data.approval.status?.toUpperCase() || (booking.status === "cancelled" ? "REJECTED" : "APPROVED")}):
              </span>
              <p className="mt-0.5 italic text-slate-800 dark:text-dark-100 leading-relaxed">&ldquo;{data.approval.remarks}&rdquo;</p>
              {data.approval.actedAt && (
                <p className="mt-1 text-[10px] text-slate-500 dark:text-dark-400">
                  Acted on: {new Date(data.approval.actedAt).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })} ({dayjs(data.approval.actedAt).fromNow()})
                </p>
              )}
            </div>
          </div>
        )}

        {/* Financial Reconciliation KPI Ribbon */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <Card className="p-3 border-l-4 border-l-primary-500 shadow-sm">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Agreement Value</span>
            <div className="text-lg font-bold font-mono text-slate-900 dark:text-dark-100 mt-1">
              ₹{kpis.agreementValue.toLocaleString("en-IN")}
            </div>
            <span className="text-[10px] text-slate-400">Net Sales Value</span>
          </Card>

          <Card className="p-3 border-l-4 border-l-indigo-500 shadow-sm">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Grand Total (Incl GST)</span>
            <div className="text-lg font-bold font-mono text-indigo-600 dark:text-indigo-400 mt-1">
              ₹{kpis.grandTotal.toLocaleString("en-IN")}
            </div>
            <span className="text-[10px] text-slate-400">All-Inclusive</span>
          </Card>

          <Card className="p-3 border-l-4 border-l-blue-500 shadow-sm">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Total Demanded</span>
            <div className="text-lg font-bold font-mono text-blue-600 dark:text-blue-400 mt-1">
              ₹{kpis.totalDemanded.toLocaleString("en-IN")}
            </div>
            <span className="text-[10px] text-slate-400">Billed Milestones</span>
          </Card>

          <Card className="p-3 border-l-4 border-l-emerald-500 shadow-sm">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Total Received</span>
            <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
              ₹{kpis.totalReceived.toLocaleString("en-IN")}
            </div>
            <span className="text-[10px] text-emerald-600 font-medium">Verified Receipts</span>
          </Card>

          <Card className="p-3 border-l-4 border-l-amber-500 shadow-sm">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Outstanding Due</span>
            <div className="text-lg font-bold font-mono text-amber-600 dark:text-amber-400 mt-1">
              ₹{kpis.totalOutstanding.toLocaleString("en-IN")}
            </div>
            <span className="text-[10px] text-amber-600">Pending Collection</span>
          </Card>

          <Card className="p-3 border-l-4 border-l-purple-500 shadow-sm">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Efficiency</span>
            <div className="text-lg font-bold font-mono text-purple-600 dark:text-purple-400 mt-1">
              {kpis.collectionEfficiencyPct}%
            </div>
            <span className="text-[10px] text-slate-400">Collected / Demanded</span>
          </Card>
        </div>

        {/* Life-cycle Stepper Strip */}
        <Card className="p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs max-w-4xl mx-auto">
            {lifecycleStages.map((st, idx) => {
              const isPastOrCurrent = currentStageIndex >= idx;
              const isCurrent = currentStageIndex === idx;
              return (
                <div key={st.key} className="flex items-center flex-1">
                  <div className="flex flex-col items-center">
                    <div
                      className={`size-7 rounded-full flex items-center justify-center font-bold text-xs ${
                        isCurrent
                          ? "bg-primary-600 text-white ring-4 ring-primary-100"
                          : isPastOrCurrent
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-200 text-slate-500"
                      }`}
                    >
                      {isPastOrCurrent && !isCurrent ? "✓" : idx + 1}
                    </div>
                    <span className={`text-[11px] mt-1 font-medium ${isCurrent ? "text-primary-700 font-bold" : "text-slate-500"}`}>
                      {st.label}
                    </span>
                  </div>
                  {idx < lifecycleStages.length - 1 && (
                    <div
                      className={`h-0.5 flex-1 mx-2 -mt-4 ${
                        currentStageIndex > idx ? "bg-emerald-500" : "bg-slate-200"
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        {/* Tabs Bar */}
        <div className="border-b border-slate-200 dark:border-dark-700 flex gap-6 text-xs font-semibold overflow-x-auto">
          <button
            onClick={() => setActiveTab("schedule")}
            className={`pb-3 flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "schedule"
                ? "border-primary-600 text-primary-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <CalendarDaysIcon className="size-4" />
            Payment Schedule ({schedule.length} Milestones)
          </button>

          <button
            onClick={() => setActiveTab("applicants")}
            className={`pb-3 flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "applicants"
                ? "border-primary-600 text-primary-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <UsersIcon className="size-4" />
            Applicants &amp; KYC ({applicants.length})
          </button>

          <button
            onClick={() => setActiveTab("activity")}
            className={`pb-3 flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "activity"
                ? "border-primary-600 text-primary-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <ChatBubbleLeftRightIcon className="size-4" />
            Notes &amp; Activity ({data.activities?.length || 0})
          </button>

          <button
            onClick={() => setActiveTab("unit")}
            className={`pb-3 flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "unit"
                ? "border-primary-600 text-primary-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <BuildingOffice2Icon className="size-4" />
            Unit &amp; Parking
          </button>

          <button
            onClick={() => setActiveTab("charges")}
            className={`pb-3 flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "charges"
                ? "border-primary-600 text-primary-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <CurrencyRupeeIcon className="size-4" />
            Extra Charges Breakdown
          </button>

          <button
            onClick={() => setActiveTab("documents")}
            className={`pb-3 flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "documents"
                ? "border-primary-600 text-primary-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <DocumentTextIcon className="size-4" />
            Documents
          </button>
        </div>

        {/* Tab 1: Payment Schedule */}
        {activeTab === "schedule" && (
          <Card className="overflow-hidden shadow-sm">
            <div className="p-4 bg-slate-50 dark:bg-dark-750 border-b border-slate-200 dark:border-dark-700 flex justify-between items-center">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-dark-100">
                  Milestone Payment Schedule ({booking.scheme?.name || "Payment Scheme"})
                </h3>
                <p className="text-xs text-slate-500">
                  100% stage allocation linked to construction progress and agreement execution.
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-500">Total Stages: </span>
                <span className="text-xs font-bold font-mono text-slate-900 dark:text-dark-100">{schedule.length}</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100/70 dark:bg-dark-800 text-slate-600 dark:text-dark-300 font-semibold border-b border-slate-200 dark:border-dark-700 uppercase tracking-wider text-[11px]">
                    <th className="py-2.5 px-3">Stage</th>
                    <th className="py-2.5 px-3">Milestone Description</th>
                    <th className="py-2.5 px-2 text-right">%</th>
                    <th className="py-2.5 px-3 text-right">Basic Demanded</th>
                    <th className="py-2.5 px-3 text-right">GST (5%)</th>
                    <th className="py-2.5 px-3 text-right font-bold">Total Stage Amt</th>
                    <th className="py-2.5 px-3 text-right text-emerald-600">Paid Amount</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-dark-700 text-slate-700 dark:text-dark-200">
                  {schedule.map((st: any) => {
                    const basic = parseFloat(st.amount) || 0;
                    const gst = parseFloat(st.gstAmt) || 0;
                    const total = basic + gst;
                    const paid = parseFloat(st.paidAmount) || 0;

                    return (
                      <tr key={st.id} className="hover:bg-slate-50/80 dark:hover:bg-dark-750 transition-colors">
                        <td className="py-2.5 px-3 font-mono font-bold text-primary-600">
                          {st.code}
                        </td>
                        <td className="py-2.5 px-3 font-medium">
                          {st.name}
                          {st.isConstructionLinked && (
                            <span className="ml-2 text-[10px] text-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 px-1.5 py-0.5 rounded">
                              CLP
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-semibold">
                          {parseFloat(st.pct).toFixed(1)}%
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          ₹{basic.toLocaleString("en-IN")}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-400">
                          ₹{gst.toLocaleString("en-IN")}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-dark-100">
                          ₹{total.toLocaleString("en-IN")}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-600">
                          ₹{paid.toLocaleString("en-IN")}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {getScheduleStatusBadge(st.status)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* Tab 2: Applicants & Masked Aadhaar */}
        {activeTab === "applicants" && (
          <div className="space-y-6">
            {/* Primary Applicant Card */}
            <Card className="p-6 shadow-sm space-y-4 border-t-4 border-t-primary-600">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 dark:border-dark-700 gap-2">
                <div className="flex items-center gap-3">
                  <div className="size-12 rounded-full bg-primary-100 dark:bg-primary-950 text-primary-700 dark:text-primary-300 font-bold flex items-center justify-center text-lg">
                    {primaryApp.firstName?.charAt(0)}{primaryApp.lastName?.charAt(0)}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-dark-100">
                      {primaryApp.title} {primaryApp.firstName} {primaryApp.lastName}
                    </h3>
                    <p className="text-xs text-slate-500">Primary Allottee / Key Buyer</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-3 py-1 rounded-full text-xs font-medium border border-emerald-200 dark:border-emerald-900">
                    <ShieldCheckIcon className="size-4" />
                    AES-256-GCM Encrypted at Rest
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 block mb-0.5">PAN Number</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-dark-100 bg-slate-100 dark:bg-dark-700 px-2 py-0.5 rounded">
                    {primaryApp.pan || "N/A"}
                  </span>
                </div>

                <div>
                  <span className="text-slate-400 block mb-0.5 flex items-center gap-1">
                    <LockClosedIcon className="size-3 text-emerald-600" />
                    Aadhaar (Masked)
                  </span>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded">
                    {primaryApp.aadhaarMasked || "XXXX-XXXX-****"}
                  </span>
                </div>

                <div>
                  <span className="text-slate-400 block mb-0.5 flex items-center gap-1">
                    <PhoneIcon className="size-3 text-slate-400" />
                    Mobile
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-dark-100">{primaryApp.mobile || "N/A"}</span>
                </div>

                <div>
                  <span className="text-slate-400 block mb-0.5 flex items-center gap-1">
                    <EnvelopeIcon className="size-3 text-slate-400" />
                    Email
                  </span>
                  <span className="text-slate-800 dark:text-dark-100">{primaryApp.email || "N/A"}</span>
                </div>

                <div>
                  <span className="text-slate-400 block mb-0.5">Date of Birth</span>
                  <span>{primaryApp.dob ? new Date(primaryApp.dob).toLocaleDateString("en-IN") : "N/A"}</span>
                </div>

                <div>
                  <span className="text-slate-400 block mb-0.5">Gender</span>
                  <span className="capitalize">{primaryApp.gender || "N/A"}</span>
                </div>

                <div>
                  <span className="text-slate-400 block mb-0.5">Occupation</span>
                  <span>{primaryApp.occupation || "N/A"}</span>
                </div>

                <div>
                  <span className="text-slate-400 block mb-0.5">City / State</span>
                  <span>{primaryApp.city || "Mumbai"}, {primaryApp.stateCode || "MH"} - {primaryApp.pincode || "400001"}</span>
                </div>

                <div className="sm:col-span-2 md:col-span-4">
                  <span className="text-slate-400 block mb-0.5 flex items-center gap-1">
                    <MapPinIcon className="size-3 text-slate-400" />
                    Permanent Address
                  </span>
                  <span className="text-slate-800 dark:text-dark-100">{primaryApp.permanentAddress || "N/A"}</span>
                </div>
              </div>
            </Card>

            {/* Co-Applicants */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-dark-100 flex items-center gap-2">
                    <UsersIcon className="size-4 text-primary-600" />
                    Co-Applicants &amp; Joint Owners ({coApps.length})
                  </h4>
                  <p className="text-xs text-slate-500">Joint owners, guarantors, and secondary allottees on agreement.</p>
                </div>
                <Button
                  variant="outlined"
                  onClick={() => {
                    setShowAddApplicantModal(true);
                    setApplicantError("");
                  }}
                  className="text-xs py-1.5 px-3 flex items-center gap-1.5 font-medium shrink-0"
                >
                  <UserPlusIcon className="size-4 text-primary-600" />
                  Add Co-Applicant
                </Button>
              </div>

              {coApps.length === 0 ? (
                <div className="p-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-dark-700 bg-slate-50/50 dark:bg-dark-800/50">
                  <UsersIcon className="size-8 mx-auto text-slate-300 dark:text-dark-500 mb-2" />
                  <p className="text-xs font-semibold text-slate-600 dark:text-dark-300">No co-applicants added yet</p>
                  <p className="text-[11px] text-slate-400 mt-0.5 mb-3">You can add joint owners or family members to this booking at any time.</p>
                  <Button
                    variant="outlined"
                    onClick={() => {
                      setShowAddApplicantModal(true);
                      setApplicantError("");
                    }}
                    className="text-xs py-1 px-3"
                  >
                    <UserPlusIcon className="size-3.5 mr-1" />
                    Add First Co-Applicant
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {coApps.map((co: any) => (
                    <Card key={co.id} className="p-4 shadow-sm space-y-3 relative group">
                      <div className="flex justify-between items-center border-b border-slate-100 dark:border-dark-700 pb-2">
                        <div>
                          <h5 className="font-bold text-slate-900 dark:text-dark-100 text-xs">
                            {co.title} {co.firstName} {co.lastName}
                          </h5>
                          <span className="text-[10px] text-primary-600 font-semibold">{co.relation || "Joint Owner"}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge color="neutral" className="text-[10px]">
                            {co.type.toUpperCase()}
                          </Badge>
                          <button
                            onClick={() => handleDeleteApplicant(co.id)}
                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            title="Remove Co-Applicant"
                          >
                            <TrashIcon className="size-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-slate-400 block text-[10px]">PAN</span>
                          <span className="font-mono font-semibold">{co.pan || "N/A"}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">Aadhaar (Masked)</span>
                          <span className="font-mono text-emerald-600 font-semibold">{co.aadhaarMasked || "XXXX-XXXX-****"}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">Mobile</span>
                          <span>{co.mobile || "N/A"}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">Email</span>
                          <span>{co.email || "N/A"}</span>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 3: Unit & Parking */}
        {activeTab === "unit" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="p-6 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-dark-100 flex items-center gap-2 border-b border-slate-100 dark:border-dark-700 pb-2">
                <BuildingOffice2Icon className="size-5 text-primary-600" />
                Unit Specifications
              </h3>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Unit Number:</span>
                  <span className="font-bold text-slate-900 dark:text-dark-100">{booking.unit?.unitNo}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Configuration:</span>
                  <span className="font-semibold">{booking.unit?.unitType?.name || "Apartment"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Carpet Area:</span>
                  <span className="font-mono font-bold">{booking.unit?.carpetArea} sqft</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Floor Level:</span>
                  <span>Floor {booking.unit?.floor?.levelNo || 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Base Rate:</span>
                  <span className="font-mono">₹{parseFloat(booking.soldRate || "0").toLocaleString("en-IN")}/sqft</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Floor Rise Amount:</span>
                  <span className="font-mono">₹{parseFloat(booking.floorRiseAmt || "0").toLocaleString("en-IN")}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">PLC Amount:</span>
                  <span className="font-mono">₹{parseFloat(booking.plcAmt || "0").toLocaleString("en-IN")}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Discount ({booking.discountPct}%):</span>
                  <span className="font-mono text-amber-600">-₹{parseFloat(booking.discountAmt || "0").toLocaleString("en-IN")}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-dark-700 font-bold text-emerald-600">
                  <span>Net Agreement Value:</span>
                  <span className="font-mono text-sm">₹{parseFloat(booking.agreementValue || "0").toLocaleString("en-IN")}</span>
                </div>
              </div>
            </Card>

            <Card className="p-6 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-dark-100 flex items-center gap-2 border-b border-slate-100 dark:border-dark-700 pb-2">
                <TruckIcon className="size-5 text-primary-600" />
                Allocated Parking Bays
              </h3>
              {parkings.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  No parking slot allocated to this booking.
                </div>
              ) : (
                <div className="space-y-3">
                  {parkings.map((pk: any) => (
                    <div
                      key={pk.id}
                      className="p-3 rounded-lg border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-750 flex justify-between items-center text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-900 dark:text-dark-100">Slot #{pk.slotNo}</span>
                        <p className="text-[10px] text-slate-400 capitalize">{pk.type} Parking</p>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-bold text-slate-900 dark:text-dark-100">
                          ₹{parseFloat(pk.price || "0").toLocaleString("en-IN")}
                        </span>
                        <div className="text-[10px] text-emerald-600 font-semibold">Allocated &amp; Locked</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {/* Tab 4: Extra Charges Breakdown */}
        {activeTab === "charges" && (
          <Card className="overflow-hidden shadow-sm">
            <div className="p-4 bg-slate-50 dark:bg-dark-750 border-b border-slate-200 dark:border-dark-700 flex justify-between items-center">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-dark-100">
                  16 Development &amp; Society Charge Heads
                </h3>
                <p className="text-xs text-slate-500">
                  Mandatory statutory, society formation, utility connection and clubhouse maintenance charges.
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-slate-900 dark:text-dark-100">
                Total Other Charges: ₹{parseFloat(booking.otherChargesTotal || "0").toLocaleString("en-IN")}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100/70 dark:bg-dark-800 text-slate-600 dark:text-dark-300 font-semibold border-b border-slate-200 dark:border-dark-700 uppercase tracking-wider text-[11px]">
                    <th className="py-2.5 px-3">Code</th>
                    <th className="py-2.5 px-4">Charge Description</th>
                    <th className="py-2.5 px-3 text-right">Base Amount</th>
                    <th className="py-2.5 px-3 text-right">GST (18%)</th>
                    <th className="py-2.5 px-4 text-right font-bold">Total Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-dark-700 text-slate-700 dark:text-dark-200">
                  {charges.map((ch: any) => {
                    const base = parseFloat(ch.amount) || 0;
                    const gst = parseFloat(ch.gstAmt) || 0;
                    const total = base + gst;

                    return (
                      <tr key={ch.id} className="hover:bg-slate-50/80 dark:hover:bg-dark-750">
                        <td className="py-2 px-3 font-mono text-primary-600">{ch.code}</td>
                        <td className="py-2 px-4 font-medium">{ch.name}</td>
                        <td className="py-2 px-3 text-right font-mono">₹{base.toLocaleString("en-IN")}</td>
                        <td className="py-2 px-3 text-right font-mono text-slate-400">₹{gst.toLocaleString("en-IN")}</td>
                        <td className="py-2 px-4 text-right font-mono font-bold text-slate-900 dark:text-dark-100">
                          ₹{total.toLocaleString("en-IN")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* Tab 5: Documents */}
        {activeTab === "documents" && (
          <div className="space-y-6">
            <Card className="p-6 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 dark:border-dark-700 gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-dark-100 flex items-center gap-2">
                    <DocumentTextIcon className="size-5 text-primary-600" />
                    Customer Documents &amp; Verification
                  </h3>
                  <p className="text-xs text-slate-500">
                    KYC identity proofs, agreements, title documents, and compliance verification status.
                  </p>
                </div>
                <Button
                  color="primary"
                  onClick={() => {
                    setShowAddDocModal(true);
                    setDocError("");
                  }}
                  className="text-xs py-1.5 px-3.5 flex items-center gap-1.5 font-semibold shrink-0"
                >
                  <PlusIcon className="size-4" />
                  Upload Document
                </Button>
              </div>

              {/* Document Summary Stats */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-dark-750 border border-slate-200 dark:border-dark-700">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Total Documents</span>
                  <div className="text-base font-bold font-mono text-slate-900 dark:text-dark-100 mt-0.5">
                    {documents.length + 2}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-primary-50/70 dark:bg-primary-950/30 border border-primary-200 dark:border-primary-800">
                  <span className="text-[10px] text-primary-600 dark:text-primary-400 uppercase font-semibold">Official System Records</span>
                  <div className="text-base font-bold font-mono text-primary-700 dark:text-primary-300 mt-0.5">
                    2
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 uppercase font-semibold">Customer Uploaded KYC</span>
                  <div className="text-base font-bold font-mono text-amber-700 dark:text-amber-300 mt-0.5">
                    {documents.length}
                  </div>
                </div>
              </div>

              {/* System Generated Core Booking Documents */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  System Generated Documents
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Allotment Letter */}
                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50/70 dark:bg-dark-750 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 text-xs min-w-0">
                      <div className="size-9 rounded-lg bg-primary-100 dark:bg-primary-950/50 text-primary-600 flex items-center justify-center shrink-0">
                        <DocumentTextIcon className="size-5" />
                      </div>
                      <div className="min-w-0">
                        <h5 className="font-bold text-slate-900 dark:text-dark-100 truncate">
                          Official Allotment Letter
                        </h5>
                        <p className="text-[11px] text-slate-400 truncate">
                          Booking #{booking.bookingNo} • Unit {booking.unit?.unitNo}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="outlined"
                        onClick={() =>
                          setActiveDocPreview({
                            title: "Official Allotment Letter",
                            isSystem: true,
                            systemType: "allotment",
                          })
                        }
                        className="text-[11px] py-1 px-2.5 flex items-center gap-1"
                      >
                        <EyeIcon className="size-3.5" />
                        View
                      </Button>
                      <Button
                        color="primary"
                        onClick={() => handlePrintDocument("allotment")}
                        className="text-[11px] py-1 px-2.5 flex items-center gap-1 bg-primary-600 hover:bg-primary-700 text-white"
                      >
                        <PrinterIcon className="size-3.5" />
                        Print A4
                      </Button>
                    </div>
                  </div>

                  {/* Cost Sheet Quotation */}
                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50/70 dark:bg-dark-750 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 text-xs min-w-0">
                      <div className="size-9 rounded-lg bg-indigo-100 dark:bg-indigo-950/50 text-indigo-600 flex items-center justify-center shrink-0">
                        <CurrencyRupeeIcon className="size-5" />
                      </div>
                      <div className="min-w-0">
                        <h5 className="font-bold text-slate-900 dark:text-dark-100 truncate">
                          Cost Sheet &amp; Milestone Schedule
                        </h5>
                        <p className="text-[11px] text-slate-400 truncate">
                          Scheme: {booking.scheme?.name || "Standard Scheme"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="outlined"
                        onClick={() =>
                          setActiveDocPreview({
                            title: "Cost Sheet & Milestone Schedule",
                            isSystem: true,
                            systemType: "cost_sheet",
                          })
                        }
                        className="text-[11px] py-1 px-2.5 flex items-center gap-1"
                      >
                        <EyeIcon className="size-3.5" />
                        View
                      </Button>
                      <Button
                        color="primary"
                        onClick={() => handlePrintDocument("cost_sheet")}
                        className="text-[11px] py-1 px-2.5 flex items-center gap-1 bg-primary-600 hover:bg-primary-700 text-white"
                      >
                        <PrinterIcon className="size-3.5" />
                        Print A4
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Uploaded Customer KYC & Legal Documents */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Uploaded Customer Documents ({documents.length})
                  </h4>
                  <span className="text-[11px] text-slate-400">KYC &amp; Applicant Proofs</span>
                </div>

                {documents.length === 0 ? (
                  <div className="p-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-dark-700 bg-slate-50/40 dark:bg-dark-800/40 space-y-2">
                    <DocumentTextIcon className="size-8 mx-auto text-slate-300 dark:text-dark-500" />
                    <p className="text-xs font-semibold text-slate-700 dark:text-dark-200">
                      No customer documents uploaded yet
                    </p>
                    <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                      Upload customer PAN card, Aadhaar, bank sanction letters, or signed agreement copies.
                    </p>
                    <Button
                      variant="outlined"
                      onClick={() => {
                        setShowAddDocModal(true);
                        setDocError("");
                      }}
                      className="text-xs py-1 px-3 mt-1"
                    >
                      <PlusIcon className="size-3.5 mr-1" />
                      Upload First Document
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {documents.map((doc: any) => {
                      const fileMeta = getDocumentFileMeta(doc.fileUrl, doc.type);
                      const DocTypeIcon = fileMeta.Icon;
                      const isImg = isImageDocumentUrl(doc.fileUrl);
                      const displayFileName = getDocumentDownloadName(doc);
                      return (
                        <Card
                          key={doc.id}
                          className="p-4 shadow-xs space-y-3 border border-slate-200 dark:border-dark-700 hover:border-slate-300 dark:hover:border-dark-600 transition-all"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              {isImg && doc.fileUrl ? (
                                <div className="size-10 rounded-xl overflow-hidden shrink-0 border border-slate-200 dark:border-dark-700 bg-slate-100 dark:bg-dark-800 flex items-center justify-center">
                                  <img
                                    src={doc.fileUrl}
                                    alt={doc.title || "Document"}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                              ) : (
                                <div className={`size-10 rounded-xl flex items-center justify-center shrink-0 ${fileMeta.bgClass}`}>
                                  <DocTypeIcon className="size-5" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <h5 className="font-bold text-xs text-slate-900 dark:text-dark-100 leading-snug truncate">
                                  {doc.title || `${doc.type?.toUpperCase()} Document`}
                                </h5>
                                <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                  <Badge color="neutral" className="text-[10px] uppercase font-mono">
                                    {doc.type}
                                  </Badge>
                                  {doc.isPrivate && (
                                    <span className="text-[10px] text-slate-400 flex items-center gap-0.5">
                                      <LockClosedIcon className="size-3" />
                                      Confidential
                                    </span>
                                  )}
                                  <span className="text-[10px] text-slate-400">
                                    • {dayjs(doc.createdAt).fromNow()}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <button
                              onClick={() => handleDeleteDocument(doc.id)}
                              className="text-slate-400 hover:text-rose-600 p-1 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                              title="Delete Document"
                            >
                              <TrashIcon className="size-3.5" />
                            </button>
                          </div>

                          {/* Action Toolbar */}
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-dark-700">
                            <span className="text-[10px] font-mono text-slate-400 truncate max-w-[160px]" title={displayFileName}>
                              {displayFileName}
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <Button
                                variant="outlined"
                                onClick={() => setActiveDocPreview(doc)}
                                className="text-[11px] py-1 px-2.5 flex items-center gap-1"
                              >
                                <EyeIcon className="size-3.5" />
                                View
                              </Button>
                              <a
                                href={doc.fileUrl || "#"}
                                target="_blank"
                                rel="noreferrer"
                                download={displayFileName}
                                className="inline-block"
                              >
                                <Button
                                  variant="outlined"
                                  className="text-[11px] py-1 px-2.5 flex items-center gap-1"
                                >
                                  <ArrowDownTrayIcon className="size-3.5" />
                                  Download
                                </Button>
                              </a>
                            </div>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </div>
            </Card>
          </div>
        )}

        {/* Tab 6: Notes & Activity Timeline */}
        {activeTab === "activity" && (
          <div className="space-y-6">
            {/* Add Internal Note Card */}
            <Card className="p-4 shadow-sm border border-slate-200 dark:border-dark-700">
              <form onSubmit={handleAddNote} autoComplete="off" data-lpignore="true" data-form-type="other" className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-800 dark:text-dark-100 flex items-center gap-1.5">
                    <ChatBubbleLeftRightIcon className="size-4 text-primary-600" />
                    Add Internal Note / Follow-Up Activity
                  </h4>
                  <span className="text-[10px] text-slate-400">Recorded with timestamp</span>
                </div>
                <textarea
                  rows={3}
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Record discussions, bank sanction follow-ups, payment reminders, legal agreement updates..."
                  className="w-full text-xs p-3 rounded-xl border border-slate-200 dark:border-dark-600 bg-slate-50 dark:bg-dark-800 text-slate-900 dark:text-dark-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                />
                {noteError && (
                  <p className="text-[11px] text-rose-500 font-medium">{noteError}</p>
                )}
                <div className="flex justify-between items-center pt-1">
                  <span className="text-[10px] text-slate-400">
                    {newNote.trim().length} characters
                  </span>
                  <Button
                    type="submit"
                    color="primary"
                    disabled={submittingNote || !newNote.trim()}
                    className="text-xs py-1.5 px-4 font-semibold shadow-xs"
                  >
                    {submittingNote ? "Posting..." : "Post Note"}
                  </Button>
                </div>
              </form>
            </Card>

            {/* Activities Timeline Feed */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-dark-400">
                  Activity History &amp; Audit Trail ({data.activities?.length || 0})
                </h4>
                <span className="text-[11px] text-slate-400">Chronological feed</span>
              </div>

              {(!data.activities || data.activities.length === 0) ? (
                <div className="p-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-dark-700 bg-slate-50/50 dark:bg-dark-800/50">
                  <ClockIcon className="size-8 mx-auto text-slate-300 dark:text-dark-500 mb-2" />
                  <p className="text-xs font-semibold text-slate-600 dark:text-dark-300">No activity recorded yet</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Activities will appear automatically as actions occur on this booking.</p>
                </div>
              ) : (
                <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200 dark:before:bg-dark-700">
                  {data.activities.map((act: any) => {
                    const actType = act.type || act.activityType || "system";
                    const isNote = actType === "note";
                    const isApproval = actType === "approval";
                    const isReject = actType === "rejection";
                    const isApplicant = actType.includes("applicant");
                    const isUpdate = actType === "update" || actType === "status_change";
                    const authorName = act.performedByName || act.userName || "System";
                    const actContent = act.content || act.description || "";

                    return (
                      <div key={act.id} className="relative group">
                        {/* Dot / Icon badge on timeline */}
                        <div className={`absolute -left-6 top-1 size-5 rounded-full flex items-center justify-center ring-4 ring-white dark:ring-dark-850 ${
                          isNote
                            ? "bg-blue-500 text-white"
                            : isApproval
                            ? "bg-emerald-500 text-white"
                            : isReject
                            ? "bg-rose-500 text-white"
                            : isApplicant
                            ? "bg-indigo-500 text-white"
                            : isUpdate
                            ? "bg-amber-500 text-white"
                            : "bg-slate-500 text-white"
                        }`}>
                          {isNote && <ChatBubbleLeftRightIcon className="size-3" />}
                          {isApproval && <CheckCircleIcon className="size-3" />}
                          {isReject && <XMarkIcon className="size-3" />}
                          {isApplicant && <UsersIcon className="size-3" />}
                          {isUpdate && <PencilSquareIcon className="size-3" />}
                          {!isNote && !isApproval && !isReject && !isApplicant && !isUpdate && (
                            <ClockIcon className="size-3" />
                          )}
                        </div>

                        {/* Activity Card */}
                        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-dark-700 bg-white dark:bg-dark-800 shadow-xs space-y-1.5 transition-all hover:border-slate-300 dark:hover:border-dark-600">
                          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-900 dark:text-dark-100">
                                {authorName}
                              </span>
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                isNote
                                  ? "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-300"
                                  : isApproval
                                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-300"
                                  : isReject
                                  ? "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300"
                                  : isApplicant
                                  ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300"
                                  : isUpdate
                                  ? "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-300"
                                  : "bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-dark-300"
                              }`}>
                                {actType.replace("_", " ")}
                              </span>
                            </div>
                            <span
                              className="text-[10px] text-slate-400 font-medium"
                              title={new Date(act.createdAt).toLocaleString("en-IN")}
                            >
                              {dayjs(act.createdAt).fromNow()}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-dark-200 whitespace-pre-wrap leading-relaxed">
                            {actContent}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Redesigned Authorize Booking Modal ──────────────────────── */}
        {showApproveModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
            <div className="max-w-lg w-full bg-white dark:bg-dark-750 border border-slate-200 dark:border-dark-600 rounded-2xl shadow-2xl p-6 flex flex-col gap-4">
              {/* Header */}
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="size-11 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-inner shrink-0">
                    <CheckCircleIcon className="size-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-dark-100">
                      Authorize Booking #{booking.bookingNo}
                    </h3>
                    <p className="text-xs font-medium text-slate-500 dark:text-dark-300 mt-0.5">
                      Unit: <span className="font-semibold text-slate-800 dark:text-dark-100">{booking.unit?.unitNo}</span> • Customer: <span className="font-semibold text-slate-800 dark:text-dark-100">{primaryApp.firstName} {primaryApp.lastName}</span>
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setShowApproveModal(false);
                    setApprovalRemarks("");
                    setApprovalError("");
                  }}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-dark-200 hover:bg-slate-100 dark:hover:bg-dark-700 transition-colors"
                >
                  <XMarkIcon className="size-5" />
                </button>
              </div>

              {/* Alert Info Banner */}
              <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/90 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200 leading-relaxed flex items-start gap-2.5">
                <ClockIcon className="size-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                <div>
                  Discount granted: <strong className="text-amber-950 dark:text-amber-100">{booking.discountPct}%</strong> (₹{parseFloat(booking.discountAmt || "0").toLocaleString("en-IN")}). Confirming will mark the booking status as <strong>Booked</strong>.
                </div>
              </div>

              {/* Remarks Form Field */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700 dark:text-dark-200">
                    Sales Head Approval Remarks <span className="text-rose-500 font-bold">* (Required)</span>
                  </label>
                  <span className="text-[11px] text-slate-400 dark:text-dark-400">
                    {approvalRemarks.trim().length} chars
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={approvalRemarks}
                  onChange={(e) => {
                    setApprovalRemarks(e.target.value);
                    if (approvalError && e.target.value.trim()) setApprovalError("");
                  }}
                  placeholder="e.g. Approved special promotional discount authorized by Director."
                  className={`w-full text-xs p-3 rounded-xl border transition-all duration-150 bg-slate-50 dark:bg-dark-800 text-slate-900 dark:text-dark-100 focus:outline-none focus:ring-2 ${
                    approvalError
                      ? "border-rose-400 dark:border-rose-600 focus:ring-rose-500/20"
                      : "border-slate-300 dark:border-dark-600 focus:border-emerald-500 focus:ring-emerald-500/20"
                  }`}
                />
                {approvalError && (
                  <p className="text-[11px] text-rose-500 font-medium flex items-center gap-1 mt-0.5">
                    <ExclamationCircleIcon className="size-3.5 inline" />
                    {approvalError}
                  </p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-dark-700">
                <Button
                  variant="outlined"
                  disabled={approving}
                  onClick={() => {
                    setShowApproveModal(false);
                    setApprovalRemarks("");
                    setApprovalError("");
                  }}
                  className="text-xs py-2 px-4"
                >
                  Cancel
                </Button>
                <Button
                  color="primary"
                  disabled={approving || !approvalRemarks.trim()}
                  onClick={handleApprove}
                  className={`text-xs py-2 px-5 font-semibold flex items-center gap-1.5 ${
                    !approvalRemarks.trim()
                      ? "opacity-50 cursor-not-allowed bg-slate-300 dark:bg-dark-600 text-slate-500"
                      : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20"
                  }`}
                >
                  <CheckCircleIcon className="size-4" />
                  {approving ? "Approving..." : "Confirm Approval"}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ── Redesigned Reject Booking Modal ───────────────────────────── */}
        {showRejectModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
            <div className="max-w-lg w-full bg-white dark:bg-dark-750 border border-slate-200 dark:border-dark-600 rounded-2xl shadow-2xl p-6 flex flex-col gap-4">
              {/* Header */}
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="size-11 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shadow-inner shrink-0">
                    <XMarkIcon className="size-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-dark-100">
                      Reject Booking #{booking.bookingNo}
                    </h3>
                    <p className="text-xs font-medium text-slate-500 dark:text-dark-300 mt-0.5">
                      Unit: <span className="font-semibold text-slate-800 dark:text-dark-100">{booking.unit?.unitNo}</span> • Customer: <span className="font-semibold text-slate-800 dark:text-dark-100">{primaryApp.firstName} {primaryApp.lastName}</span>
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setShowRejectModal(false);
                    setRejectRemarks("");
                    setRejectError("");
                  }}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-dark-200 hover:bg-slate-100 dark:hover:bg-dark-700 transition-colors"
                >
                  <XMarkIcon className="size-5" />
                </button>
              </div>

              {/* Alert Info Box */}
              <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/90 dark:bg-rose-950/40 text-xs text-rose-900 dark:text-rose-200 leading-relaxed flex items-start gap-2.5">
                <ExclamationCircleIcon className="size-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                <div>
                  Rejecting will <strong>cancel</strong> this booking file and return Unit <strong>{booking.unit?.unitNo}</strong> back to <strong>Available</strong> status in project elevation.
                </div>
              </div>

              {/* Remarks Form Field */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700 dark:text-dark-200">
                    Rejection Reason / Remarks <span className="text-rose-500 font-bold">* (Required)</span>
                  </label>
                  <span className="text-[11px] text-slate-400 dark:text-dark-400">
                    {rejectRemarks.trim().length} chars
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={rejectRemarks}
                  onChange={(e) => {
                    setRejectRemarks(e.target.value);
                    if (rejectError && e.target.value.trim()) setRejectError("");
                  }}
                  placeholder="e.g. Non-compliant concession requested, booking cancelled per management policy."
                  className={`w-full text-xs p-3 rounded-xl border transition-all duration-150 bg-slate-50 dark:bg-dark-800 text-slate-900 dark:text-dark-100 focus:outline-none focus:ring-2 ${
                    rejectError
                      ? "border-rose-400 dark:border-rose-600 focus:ring-rose-500/20"
                      : "border-slate-300 dark:border-dark-600 focus:border-rose-500 focus:ring-rose-500/20"
                  }`}
                />
                {rejectError && (
                  <p className="text-[11px] text-rose-500 font-medium flex items-center gap-1 mt-0.5">
                    <ExclamationCircleIcon className="size-3.5 inline" />
                    {rejectError}
                  </p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-dark-700">
                <Button
                  variant="outlined"
                  disabled={rejecting}
                  onClick={() => {
                    setShowRejectModal(false);
                    setRejectRemarks("");
                    setRejectError("");
                  }}
                  className="text-xs py-2 px-4"
                >
                  Cancel
                </Button>
                <Button
                  color="error"
                  disabled={rejecting || !rejectRemarks.trim()}
                  onClick={handleReject}
                  className={`text-xs py-2 px-5 font-semibold flex items-center gap-1.5 ${
                    !rejectRemarks.trim()
                      ? "opacity-50 cursor-not-allowed bg-slate-300 dark:bg-dark-600 text-slate-500"
                      : "bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20"
                  }`}
                >
                  <XMarkIcon className="size-4" />
                  {rejecting ? "Rejecting..." : "Confirm Rejection"}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ── Modify Booking Modal ────────────────────────────────────── */}
        {showModifyModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
            <div className="max-w-2xl w-full bg-white dark:bg-dark-750 border border-slate-200 dark:border-dark-600 rounded-2xl shadow-2xl p-6 flex flex-col gap-5 my-8">
              <div className="flex items-start justify-between border-b border-slate-100 dark:border-dark-700 pb-3">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-xl bg-primary-100 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
                    <PencilSquareIcon className="size-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-dark-100">
                      Modify Booking Particulars
                    </h3>
                    <p className="text-xs text-slate-500">
                      Booking #{booking.bookingNo} • Unit {booking.unit?.unitNo}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowModifyModal(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-dark-200"
                >
                  <XMarkIcon className="size-5" />
                </button>
              </div>

              {modifyError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
                  {modifyError}
                </div>
              )}

              <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
                {/* Status & Lifecycle */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Booking Status &amp; Stage
                  </h4>
                  <Select
                    value={modifyForm.status}
                    onChange={(e) => setModifyForm({ ...modifyForm, status: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100 font-semibold"
                  >
                    <option value="draft">Draft</option>
                    <option value="pending_approval">Pending Approval</option>
                    <option value="booked">Booked</option>
                    <option value="agreement_done">Agreement Done</option>
                    <option value="registered">Registered</option>
                    <option value="possession">Possession Handed Over</option>
                    <option value="cancelled">Cancelled</option>
                  </Select>
                </div>

                {/* Legal & Registration Dates */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Legal &amp; Registration Particulars
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-slate-600 dark:text-dark-300 mb-1 font-medium">Agreement Date</label>
                      <input
                        type="date"
                        value={modifyForm.agreementDate}
                        onChange={(e) => setModifyForm({ ...modifyForm, agreementDate: e.target.value })}
                        className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 dark:text-dark-300 mb-1 font-medium">Registration Date</label>
                      <input
                        type="date"
                        value={modifyForm.registrationDate}
                        onChange={(e) => setModifyForm({ ...modifyForm, registrationDate: e.target.value })}
                        className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 dark:text-dark-300 mb-1 font-medium">Registration Document No.</label>
                      <input
                        type="text"
                        value={modifyForm.registrationNo}
                        onChange={(e) => setModifyForm({ ...modifyForm, registrationNo: e.target.value })}
                        placeholder="e.g. BDR-1234-2026"
                        className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 dark:text-dark-300 mb-1 font-medium">Possession Date</label>
                      <input
                        type="date"
                        value={modifyForm.possessionDate}
                        onChange={(e) => setModifyForm({ ...modifyForm, possessionDate: e.target.value })}
                        className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                      />
                    </div>
                  </div>
                </div>

                {/* Bank / Loan */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Home Loan Particulars
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-slate-600 dark:text-dark-300 mb-1 font-medium">Financing Bank</label>
                      <input
                        type="text"
                        value={modifyForm.loanBank}
                        onChange={(e) => setModifyForm({ ...modifyForm, loanBank: e.target.value })}
                        placeholder="e.g. HDFC Bank, SBI, ICICI"
                        className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 dark:text-dark-300 mb-1 font-medium">Sanctioned Amount (₹)</label>
                      <input
                        type="number"
                        value={modifyForm.loanAmount}
                        onChange={(e) => setModifyForm({ ...modifyForm, loanAmount: e.target.value })}
                        placeholder="e.g. 5000000"
                        className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100 font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Primary Applicant Contact Updates */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Primary Applicant Contact
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-slate-600 dark:text-dark-300 mb-1 font-medium">Mobile</label>
                      <input
                        type="tel"
                        value={modifyForm.mobile}
                        onChange={(e) => setModifyForm({ ...modifyForm, mobile: e.target.value })}
                        className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 dark:text-dark-300 mb-1 font-medium">Email</label>
                      <input
                        type="email"
                        value={modifyForm.email}
                        onChange={(e) => setModifyForm({ ...modifyForm, email: e.target.value })}
                        className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-slate-600 dark:text-dark-300 mb-1 font-medium">Permanent Address</label>
                      <input
                        type="text"
                        value={modifyForm.permanentAddress}
                        onChange={(e) => setModifyForm({ ...modifyForm, permanentAddress: e.target.value })}
                        className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 dark:text-dark-300 mb-1 font-medium">City</label>
                      <input
                        type="text"
                        value={modifyForm.city}
                        onChange={(e) => setModifyForm({ ...modifyForm, city: e.target.value })}
                        className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 dark:text-dark-300 mb-1 font-medium">Pincode</label>
                      <input
                        type="text"
                        value={modifyForm.pincode}
                        onChange={(e) => setModifyForm({ ...modifyForm, pincode: e.target.value })}
                        className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100 font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Remarks */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Remarks &amp; Special Conditions
                  </h4>
                  <textarea
                    rows={2}
                    value={modifyForm.remarks}
                    onChange={(e) => setModifyForm({ ...modifyForm, remarks: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-dark-700">
                <Button
                  variant="outlined"
                  disabled={modifying}
                  onClick={() => setShowModifyModal(false)}
                  className="text-xs py-2 px-4"
                >
                  Cancel
                </Button>
                <Button
                  color="primary"
                  disabled={modifying}
                  onClick={handleSaveModifyBooking}
                  className="text-xs py-2 px-5 font-semibold shadow-xs"
                >
                  {modifying ? "Saving Changes..." : "Save Changes"}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ── Cancel / Delete Booking Modal ───────────────────────────── */}
        {showDeleteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
            <div className="max-w-md w-full bg-white dark:bg-dark-750 border border-slate-200 dark:border-dark-600 rounded-2xl shadow-2xl p-6 flex flex-col gap-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="size-11 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <TrashIcon className="size-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-dark-100">
                      Cancel Booking #{booking.bookingNo}?
                    </h3>
                    <p className="text-xs text-slate-500">Unit: {booking.unit?.unitNo}</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
                >
                  <XMarkIcon className="size-5" />
                </button>
              </div>

              <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-900 dark:text-rose-200 leading-relaxed">
                Cancelling this booking will revert Unit <strong>{booking.unit?.unitNo}</strong> and associated parking back to <strong>Available</strong> status in inventory. This action cannot be reversed.
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-dark-700">
                <Button
                  variant="outlined"
                  disabled={deleting}
                  onClick={() => setShowDeleteModal(false)}
                  className="text-xs py-2 px-4"
                >
                  Keep Booking
                </Button>
                <Button
                  color="error"
                  disabled={deleting}
                  onClick={handleDeleteBooking}
                  className="text-xs py-2 px-5 font-semibold bg-rose-600 hover:bg-rose-700 text-white shadow-xs"
                >
                  {deleting ? "Cancelling..." : "Confirm Cancellation"}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ── Add Co-Applicant Modal ───────────────────────────────────── */}
        {showAddApplicantModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
            <div className="max-w-lg w-full bg-white dark:bg-dark-750 border border-slate-200 dark:border-dark-600 rounded-2xl shadow-2xl p-6 flex flex-col gap-4">
              <div className="flex items-start justify-between border-b border-slate-100 dark:border-dark-700 pb-3">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-xl bg-primary-100 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
                    <UserPlusIcon className="size-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-dark-100">
                      Add Co-Applicant / Joint Owner
                    </h3>
                    <p className="text-xs text-slate-500">Booking #{booking.bookingNo}</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowAddApplicantModal(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
                >
                  <XMarkIcon className="size-5" />
                </button>
              </div>

              {applicantError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
                  {applicantError}
                </div>
              )}

              <form onSubmit={handleAddApplicant} autoComplete="off" data-lpignore="true" data-form-type="other" className="space-y-3 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-slate-600 dark:text-dark-300 mb-1 font-medium">Title</label>
                    <Select
                      value={newApplicantForm.title}
                      onChange={(e) => setNewApplicantForm({ ...newApplicantForm, title: e.target.value })}
                      className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                    >
                      <option value="Mr.">Mr.</option>
                      <option value="Mrs.">Mrs.</option>
                      <option value="Ms.">Ms.</option>
                      <option value="Dr.">Dr.</option>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-slate-600 dark:text-dark-300 mb-1 font-medium">First Name *</label>
                    <input
                      type="text"
                      required
                      value={newApplicantForm.firstName}
                      onChange={(e) => setNewApplicantForm({ ...newApplicantForm, firstName: e.target.value })}
                      className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 dark:text-dark-300 mb-1 font-medium">Last Name *</label>
                    <input
                      type="text"
                      required
                      value={newApplicantForm.lastName}
                      onChange={(e) => setNewApplicantForm({ ...newApplicantForm, lastName: e.target.value })}
                      className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-600 dark:text-dark-300 mb-1 font-medium">Relationship</label>
                    <Select
                      value={newApplicantForm.relation}
                      onChange={(e) => setNewApplicantForm({ ...newApplicantForm, relation: e.target.value })}
                      className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                    >
                      <option value="Spouse">Spouse</option>
                      <option value="Son">Son</option>
                      <option value="Daughter">Daughter</option>
                      <option value="Father">Father</option>
                      <option value="Mother">Mother</option>
                      <option value="Brother">Brother</option>
                      <option value="Sister">Sister</option>
                      <option value="Partner">Business Partner</option>
                      <option value="Co-Owner">Co-Owner</option>
                      <option value="Other">Other</option>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-slate-600 dark:text-dark-300 mb-1 font-medium">Mobile Number</label>
                    <input
                      type="tel"
                      value={newApplicantForm.mobile}
                      onChange={(e) => setNewApplicantForm({ ...newApplicantForm, mobile: e.target.value })}
                      className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-600 dark:text-dark-300 mb-1 font-medium">PAN Number</label>
                    <input
                      type="text"
                      value={newApplicantForm.pan}
                      onChange={(e) => setNewApplicantForm({ ...newApplicantForm, pan: e.target.value.toUpperCase() })}
                      placeholder="ABCDE1234F"
                      className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100 font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 dark:text-dark-300 mb-1 font-medium">Aadhaar Number</label>
                    <input
                      type="text"
                      value={newApplicantForm.aadhaar}
                      onChange={(e) => setNewApplicantForm({ ...newApplicantForm, aadhaar: e.target.value })}
                      placeholder="12 digits"
                      className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-600 dark:text-dark-300 mb-1 font-medium">Email</label>
                  <input
                    type="email"
                    value={newApplicantForm.email}
                    onChange={(e) => setNewApplicantForm({ ...newApplicantForm, email: e.target.value })}
                    className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-dark-700">
                  <Button
                    type="button"
                    variant="outlined"
                    disabled={addingApplicant}
                    onClick={() => setShowAddApplicantModal(false)}
                    className="text-xs py-2 px-4"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    color="primary"
                    disabled={addingApplicant}
                    className="text-xs py-2 px-5 font-semibold shadow-xs"
                  >
                    {addingApplicant ? "Adding..." : "Add Co-Applicant"}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── Upload / Add Document Modal ─────────────────────────────── */}
        {showAddDocModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
            <div className="max-w-lg w-full bg-white dark:bg-dark-750 border border-slate-200 dark:border-dark-600 rounded-2xl shadow-2xl p-6 flex flex-col gap-4">
              <div className="flex items-start justify-between border-b border-slate-100 dark:border-dark-700 pb-3">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-xl bg-primary-100 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
                    <ArrowUpTrayIcon className="size-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-dark-100">
                      Upload Customer Document
                    </h3>
                    <p className="text-xs text-slate-500">Booking #{booking.bookingNo} • Unit {booking.unit?.unitNo}</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowAddDocModal(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
                >
                  <XMarkIcon className="size-5" />
                </button>
              </div>

              {docError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
                  {docError}
                </div>
              )}

              <form onSubmit={handleAddDocument} autoComplete="off" data-lpignore="true" data-form-type="other" className="space-y-4 text-xs">
                <div>
                  <label className="block text-slate-700 dark:text-dark-200 font-semibold mb-1">
                    Document Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newDocForm.title}
                    onChange={(e) => setNewDocForm({ ...newDocForm, title: e.target.value })}
                    placeholder="e.g. Primary Buyer PAN Card, Bank Sanction Letter, Signed Agreement..."
                    className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100 font-medium"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5">A clear title helps staff identify and verify this document quickly.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 dark:text-dark-200 font-semibold mb-1">
                      Document Category / Type
                    </label>
                    <Select
                      value={newDocForm.type}
                      onChange={(e) => setNewDocForm({ ...newDocForm, type: e.target.value as any })}
                      className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                    >
                      <option value="pan">PAN Card</option>
                      <option value="aadhaar">Aadhaar Card</option>
                      <option value="photo">Passport Photo</option>
                      <option value="agreement">Agreement for Sale</option>
                      <option value="registration">Registration / Index II</option>
                      <option value="allotment">Allotment / Offer Letter</option>
                      <option value="other">Other / Bank Sanction</option>
                    </Select>
                  </div>

                  <div>
                    <label className="block text-slate-700 dark:text-dark-200 font-semibold mb-1">
                      Access Restriction
                    </label>
                    <label className="flex items-center gap-2 mt-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newDocForm.isPrivate}
                        onChange={(e) => setNewDocForm({ ...newDocForm, isPrivate: e.target.checked })}
                        className="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                      />
                      <span className="text-slate-700 dark:text-dark-200">Confidential / Internal</span>
                    </label>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-slate-700 dark:text-dark-200 font-semibold">
                    Upload File (Image, PDF, Word, Excel) or Paste URL
                  </label>
                  <input
                    type="file"
                    accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.zip"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 5 * 1024 * 1024) {
                        setDocError(`"${file.name}" exceeds the 5 MB file size limit.`);
                        return;
                      }
                      setDocError("");
                      const reader = new FileReader();
                      reader.onload = () => {
                        const dataUrl = reader.result as string;
                        setNewDocForm((prev) => ({
                          ...prev,
                          title: prev.title || file.name.replace(/\.[^/.]+$/, ""),
                          type:
                            prev.type === "other" && file.type.startsWith("image/")
                              ? "photo"
                              : prev.type,
                          fileUrl: dataUrl,
                        }));
                      };
                      reader.onerror = () => {
                        setDocError(`Failed to read "${file.name}".`);
                      };
                      reader.readAsDataURL(file);
                    }}
                    className="w-full p-2 rounded-lg border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 text-slate-600 dark:text-dark-300 text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
                  />
                  <input
                    type="url"
                    placeholder={
                      newDocForm.fileUrl.startsWith("data:")
                        ? "Local file loaded and ready to save"
                        : "Or paste external document/image URL (https://...)"
                    }
                    value={newDocForm.fileUrl.startsWith("data:") ? "" : newDocForm.fileUrl}
                    onChange={(e) => setNewDocForm({ ...newDocForm, fileUrl: e.target.value })}
                    className="w-full p-2 rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100 text-xs"
                  />
                  {newDocForm.fileUrl && isImageDocumentUrl(newDocForm.fileUrl) && (
                    <div className="p-2 rounded-lg border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-900 flex items-center gap-3">
                      <img
                        src={newDocForm.fileUrl}
                        alt="Preview"
                        className="h-14 w-14 object-cover rounded-lg border border-slate-200 dark:border-dark-700"
                      />
                      <span className="text-[11px] text-emerald-600 font-semibold">
                        Image ready to upload
                      </span>
                    </div>
                  )}
                  {newDocForm.fileUrl && !isImageDocumentUrl(newDocForm.fileUrl) && (
                    <p className="text-[10px] text-emerald-600 font-mono">
                      File ready ({newDocForm.fileUrl.startsWith("data:") ? "Uploaded file attached" : newDocForm.fileUrl})
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-dark-700">
                  <Button
                    type="button"
                    variant="outlined"
                    disabled={addingDoc}
                    onClick={() => setShowAddDocModal(false)}
                    className="text-xs py-2 px-4"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    color="primary"
                    disabled={addingDoc}
                    className="text-xs py-2 px-5 font-semibold shadow-xs"
                  >
                    {addingDoc ? "Uploading..." : "Save & Add Document"}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── Print & Export Center Modal ─────────────────────────────── */}
        {showPrintHubModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
            <div className="max-w-xl w-full bg-white dark:bg-dark-750 border border-slate-200 dark:border-dark-600 rounded-2xl shadow-2xl p-6 flex flex-col gap-5">
              <div className="flex items-start justify-between border-b border-slate-100 dark:border-dark-700 pb-3">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-xl bg-primary-100 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
                    <PrinterIcon className="size-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-dark-100">
                      Print &amp; Document Center
                    </h3>
                    <p className="text-xs text-slate-500">
                      Official A4 printable documents with Company Letterhead &amp; Corporate Logo
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowPrintHubModal(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-dark-200"
                >
                  <XMarkIcon className="size-5" />
                </button>
              </div>

              <div className="space-y-3">
                {/* 1. Official Allotment Letter */}
                <div className="p-4 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50/60 dark:bg-dark-800 flex items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-slate-900 dark:text-dark-100">
                        Official Allotment Letter
                      </span>
                      <span className="text-[10px] bg-primary-100 text-primary-800 dark:bg-primary-950/60 dark:text-primary-300 px-2 py-0.5 rounded font-semibold">
                        A4 Letterhead
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      Addressed to purchaser with unit specs, agreed value, and allotment conditions.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="outlined"
                      onClick={() => {
                        setShowPrintHubModal(false);
                        setActiveDocPreview({
                          title: "Official Allotment Letter",
                          isSystem: true,
                          systemType: "allotment",
                        });
                      }}
                      className="text-xs py-1.5 px-3 flex items-center gap-1"
                    >
                      <EyeIcon className="size-3.5" />
                      View
                    </Button>
                    <Button
                      color="primary"
                      onClick={() => handlePrintDocument("allotment")}
                      className="text-xs py-1.5 px-3 flex items-center gap-1 bg-primary-600 hover:bg-primary-700 text-white"
                    >
                      <PrinterIcon className="size-3.5" />
                      Print
                    </Button>
                  </div>
                </div>

                {/* 2. Cost Sheet & Payment Schedule */}
                <div className="p-4 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50/60 dark:bg-dark-800 flex items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-slate-900 dark:text-dark-100">
                        Cost Sheet &amp; Milestone Schedule
                      </span>
                      <span className="text-[10px] bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 px-2 py-0.5 rounded font-semibold">
                        Financial Quotation
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      Complete financial breakdown, taxes, charges, and milestone-wise demand progress.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="outlined"
                      onClick={() => {
                        setShowPrintHubModal(false);
                        setActiveDocPreview({
                          title: "Cost Sheet & Milestone Schedule",
                          isSystem: true,
                          systemType: "cost_sheet",
                        });
                      }}
                      className="text-xs py-1.5 px-3 flex items-center gap-1"
                    >
                      <EyeIcon className="size-3.5" />
                      View
                    </Button>
                    <Button
                      color="primary"
                      onClick={() => handlePrintDocument("cost_sheet")}
                      className="text-xs py-1.5 px-3 flex items-center gap-1 bg-primary-600 hover:bg-primary-700 text-white"
                    >
                      <PrinterIcon className="size-3.5" />
                      Print
                    </Button>
                  </div>
                </div>

                {/* 3. Booking Application Dossier */}
                <div className="p-4 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50/60 dark:bg-dark-800 flex items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-slate-900 dark:text-dark-100">
                        Complete Booking Application Dossier
                      </span>
                      <span className="text-[10px] bg-slate-200 text-slate-800 dark:bg-dark-600 dark:text-dark-200 px-2 py-0.5 rounded font-semibold">
                        Audit File
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      Unified customer dossier with KYC, co-applicants, unit details &amp; ledger reconciliation.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="outlined"
                      onClick={() => {
                        setShowPrintHubModal(false);
                        setActiveDocPreview({
                          title: "Booking Application Dossier",
                          isSystem: true,
                          systemType: "dossier",
                        });
                      }}
                      className="text-xs py-1.5 px-3 flex items-center gap-1"
                    >
                      <EyeIcon className="size-3.5" />
                      View
                    </Button>
                    <Button
                      color="primary"
                      onClick={() => handlePrintDocument("dossier")}
                      className="text-xs py-1.5 px-3 flex items-center gap-1 bg-primary-600 hover:bg-primary-700 text-white"
                    >
                      <PrinterIcon className="size-3.5" />
                      Print
                    </Button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-dark-700">
                <Button
                  variant="outlined"
                  onClick={() => setShowPrintHubModal(false)}
                  className="text-xs py-2 px-4"
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ── Document Viewer & Full A4 Print Preview Modal ────────────── */}
        {activeDocPreview && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-in fade-in">
            <div className="max-w-4xl w-full bg-white dark:bg-dark-800 border border-slate-200 dark:border-dark-700 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
              {/* Top Navigation & Action Toolbar */}
              <div className="px-6 py-3.5 border-b border-slate-200 dark:border-dark-700 flex items-center justify-between bg-slate-50 dark:bg-dark-900 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="size-8 rounded-lg bg-primary-100 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
                    <DocumentTextIcon className="size-4.5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-sm text-slate-900 dark:text-dark-100 truncate">
                      {activeDocPreview.title || "Document Viewer"}
                    </h3>
                    <p className="text-[11px] text-slate-500 truncate">
                      {activeDocPreview.isSystem
                        ? "Official System Generated Record • Letterhead with Corporate Logo"
                        : `${activeDocPreview.type?.toUpperCase()} Document • Uploaded ${dayjs(activeDocPreview.createdAt).fromNow()}`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {activeDocPreview.isSystem ? (
                    <Button
                      color="primary"
                      onClick={() => handlePrintDocument(activeDocPreview.systemType || "allotment")}
                      className="text-xs py-1.5 px-3.5 flex items-center gap-1.5 bg-primary-600 hover:bg-primary-700 text-white shadow-xs"
                    >
                      <PrinterIcon className="size-3.5" />
                      Print Document (A4)
                    </Button>
                  ) : (
                    activeDocPreview.fileUrl && (
                      <a
                        href={activeDocPreview.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        download={getDocumentDownloadName(activeDocPreview)}
                        className="inline-block"
                      >
                        <Button
                          variant="outlined"
                          className="text-xs py-1.5 px-3 flex items-center gap-1.5"
                        >
                          <ArrowDownTrayIcon className="size-3.5" />
                          Download
                        </Button>
                      </a>
                    )
                  )}

                  <button
                    onClick={() => setActiveDocPreview(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-dark-200 hover:bg-slate-100 dark:hover:bg-dark-700 transition-colors"
                  >
                    <XMarkIcon className="size-5" />
                  </button>
                </div>
              </div>

              {/* Document Body Viewport */}
              <div className="p-6 overflow-y-auto bg-slate-100/60 dark:bg-dark-950 flex-1">
                {activeDocPreview.isSystem ? (
                  /* High-Fidelity A4 Paper Preview Container */
                  <div className="bg-white text-slate-900 p-8 sm:p-12 shadow-xl border border-slate-200 rounded-xl mx-auto max-w-3xl min-h-[500px]">
                    <div
                      dangerouslySetInnerHTML={{
                        __html:
                          activeDocPreview.systemType === "allotment"
                            ? generateAllotmentLetterHtml(getPrintData())
                            : activeDocPreview.systemType === "cost_sheet"
                            ? generateCostSheetHtml(getPrintData())
                            : generateBookingDossierHtml(getPrintData()),
                      }}
                    />
                  </div>
                ) : (
                  /* Customer Document Viewport */
                  <div className="bg-white dark:bg-dark-850 p-6 rounded-xl border border-slate-200 dark:border-dark-700 shadow-sm max-w-2xl mx-auto space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-dark-700">
                      <div>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-dark-100">
                          {activeDocPreview.title}
                        </h4>
                        <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                          <span className="uppercase font-mono font-bold text-primary-600">
                            {activeDocPreview.type}
                          </span>
                          <span>•</span>
                          <span>{dayjs(activeDocPreview.createdAt).fromNow()}</span>
                        </div>
                      </div>
                      {activeDocPreview.isPrivate && (
                        <span className="text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-full flex items-center gap-1 border border-amber-200 dark:border-amber-900">
                          <LockClosedIcon className="size-3.5" />
                          Confidential
                        </span>
                      )}
                    </div>

                    {isImageDocumentUrl(activeDocPreview.fileUrl) ? (
                      <div className="p-4 bg-slate-50 dark:bg-dark-900 rounded-xl flex items-center justify-center border border-slate-200 dark:border-dark-700">
                        <img
                          src={activeDocPreview.fileUrl}
                          alt={activeDocPreview.title}
                          className="max-h-[55vh] object-contain rounded-lg shadow-sm"
                        />
                      </div>
                    ) : isPdfDocumentUrl(activeDocPreview.fileUrl) &&
                      activeDocPreview.fileUrl?.startsWith("data:") ? (
                      <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-900">
                        <iframe
                          src={activeDocPreview.fileUrl}
                          title={activeDocPreview.title || "PDF Preview"}
                          className="w-full h-[58vh] border-0"
                        />
                      </div>
                    ) : (
                      (() => {
                        const previewMeta = getDocumentFileMeta(
                          activeDocPreview.fileUrl,
                          activeDocPreview.type
                        );
                        const PreviewIcon = previewMeta.Icon;
                        const dlName = getDocumentDownloadName(activeDocPreview);
                        return (
                          <div className="p-10 text-center rounded-xl bg-slate-50 dark:bg-dark-900 border border-dashed border-slate-200 dark:border-dark-700 space-y-3">
                            <div
                              className={`size-16 rounded-2xl mx-auto flex items-center justify-center ${previewMeta.bgClass}`}
                            >
                              <PreviewIcon className="size-9" />
                            </div>
                            <div>
                              <p className="font-semibold text-xs text-slate-800 dark:text-dark-100 font-mono">
                                {dlName}
                              </p>
                              <p className="text-[11px] text-slate-400 mt-1">
                                {previewMeta.label} • Uploaded KYC &amp; Verification Document
                              </p>
                            </div>
                            {activeDocPreview.fileUrl && (
                              <div className="pt-2">
                                <a
                                  href={activeDocPreview.fileUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  download={dlName}
                                >
                                  <Button
                                    variant="outlined"
                                    className="text-xs py-1.5 px-4 inline-flex items-center gap-1.5"
                                  >
                                    <ArrowDownTrayIcon className="size-3.5" />
                                    Download / Open Original
                                  </Button>
                                </a>
                              </div>
                            )}
                          </div>
                        );
                      })()
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </Page>
  );
}
