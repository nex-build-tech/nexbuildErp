import { useCallback, useEffect, useState } from "react";
import { Page } from "@/components/shared/Page";
import { Card, Button, Badge, Select } from "@/components/ui";
import axios from "@/utils/axios";
import {
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  CheckIcon,
  XMarkIcon,
  ArrowPathIcon,
  ExclamationTriangleIcon,
  DocumentTextIcon,
} from "@heroicons/react/24/outline";
import {
  FormModal,
  FormSection,
  FormActions,
  FormInput,
  FormSelect,
  FormTextarea,
} from "../../realty/_shared/FormModal";

interface LeaveTypeRecord {
  id: number;
  uuid: string;
  code: string;
  name: string;
  annualQuota: number;
  carryForwardMax: number;
  isPaid: boolean;
  minNoticeDays: number;
  requiresApproval: boolean;
  encashable: boolean;
  status: "active" | "inactive";
}

interface LeaveRequestRecord {
  id: number;
  uuid: string;
  userId: number;
  staffName: string;
  leaveTypeId: number;
  leaveCode: string;
  leaveName: string;
  fromDate: string;
  toDate: string;
  daysCount: string | number;
  halfDayPart?: string | null;
  reason: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  reviewerNote?: string | null;
  createdAt: string;
}

export default function TrushiftLeavesMasterPage() {
  const [activeTab, setActiveTab] = useState<"approvals" | "policies">("approvals");
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeRecord[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequestRecord[]>([]);
  const [requestStatusFilter, setRequestStatusFilter] = useState("pending");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Leave Type Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLeave, setEditingLeave] = useState<LeaveTypeRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    code: "",
    name: "",
    annualQuota: 12,
    carryForwardMax: 0,
    isPaid: true,
    minNoticeDays: 1,
    requiresApproval: true,
    encashable: false,
    status: "active" as "active" | "inactive",
  });

  // Decision Modal
  const [decisionTarget, setDecisionTarget] = useState<{
    req: LeaveRequestRecord;
    decision: "approved" | "rejected";
  } | null>(null);
  const [reviewerNote, setReviewerNote] = useState("");
  const [deciding, setDeciding] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [typesRes, reqsRes] = await Promise.all([
        axios.get("/trushift/leave-types"),
        axios.get("/trushift/leaves", {
          params: requestStatusFilter !== "all" ? { status: requestStatusFilter } : {},
        }),
      ]);
      const tData = typesRes.data?.data ?? typesRes.data;
      const rData = reqsRes.data?.data ?? reqsRes.data;
      setLeaveTypes(Array.isArray(tData) ? tData : []);
      setLeaveRequests(Array.isArray(rData) ? rData : []);
    } catch (err: any) {
      setError(err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to load leave policies and requests.");
    } finally {
      setLoading(false);
    }
  }, [requestStatusFilter]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  const handleOpenAdd = () => {
    setEditingLeave(null);
    setFormError(null);
    setFormData({
      code: "",
      name: "",
      annualQuota: 12,
      carryForwardMax: 0,
      isPaid: true,
      minNoticeDays: 1,
      requiresApproval: true,
      encashable: false,
      status: "active",
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (lt: LeaveTypeRecord) => {
    setEditingLeave(lt);
    setFormError(null);
    setFormData({
      code: lt.code,
      name: lt.name,
      annualQuota: lt.annualQuota,
      carryForwardMax: lt.carryForwardMax,
      isPaid: Boolean(lt.isPaid),
      minNoticeDays: lt.minNoticeDays,
      requiresApproval: Boolean(lt.requiresApproval),
      encashable: Boolean(lt.encashable),
      status: lt.status === "inactive" ? "inactive" : "active",
    });
    setModalOpen(true);
  };

  const handleSaveLeaveType = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!formData.code.trim() || !formData.name.trim()) {
      setFormError("Leave code and name are required.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        code: formData.code.trim().toUpperCase(),
        name: formData.name.trim(),
        annualQuota: Number(formData.annualQuota) || 0,
        carryForwardMax: Number(formData.carryForwardMax) || 0,
        isPaid: Boolean(formData.isPaid),
        minNoticeDays: Number(formData.minNoticeDays) || 0,
        requiresApproval: Boolean(formData.requiresApproval),
        encashable: Boolean(formData.encashable),
        status: formData.status,
      };
      if (editingLeave) {
        await axios.patch(`/trushift/leave-types/${editingLeave.id}`, payload);
      } else {
        await axios.post("/trushift/leave-types", payload);
      }
      setModalOpen(false);
      await fetchAll();
    } catch (err: any) {
      const msg = err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to save leave type.";
      setFormError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLeaveType = async (lt: LeaveTypeRecord) => {
    if (!confirm(`Delete leave type "${lt.name}" (${lt.code})?`)) return;
    try {
      await axios.delete(`/trushift/leave-types/${lt.id}`);
      await fetchAll();
    } catch (err: any) {
      alert(err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to delete leave type.");
    }
  };

  const handleConfirmDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionTarget) return;
    setDeciding(true);
    try {
      await axios.patch(`/trushift/leaves/${decisionTarget.req.id}/decision`, {
        status: decisionTarget.decision,
        ...(reviewerNote.trim() ? { reviewerNote: reviewerNote.trim() } : {}),
      });
      setDecisionTarget(null);
      setReviewerNote("");
      await fetchAll();
    } catch (err: any) {
      alert(err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to submit leave decision.");
    } finally {
      setDeciding(false);
    }
  };

  const pendingCount = leaveRequests.filter((r) => r.status === "pending").length;

  return (
    <Page title="Trushift - Leaves & Quotas">
      <div className="space-y-6 p-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
              Leaves &amp; Approval Queue
              <Badge className="bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-400">
                Payroll Policies
              </Badge>
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Review staff leave requests and configure leave types, quotas, carry-forward, and pay rules
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outlined"
              onClick={() => void fetchAll()}
              className="flex items-center gap-1.5 text-xs"
            >
              <ArrowPathIcon className="w-4 h-4" />
              Refresh
            </Button>
            <Button
              onClick={handleOpenAdd}
              className="bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 text-xs"
            >
              <PlusIcon className="w-4 h-4" />
              Add Leave Type
            </Button>
          </div>
        </div>

        {/* Sub-Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-800 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab("approvals")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeTab === "approvals"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
            }`}
          >
            Employee Leave Requests {pendingCount > 0 ? `(${pendingCount} Pending)` : ""}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("policies")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeTab === "policies"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
            }`}
          >
            Leave Types &amp; Quotas ({leaveTypes.length})
          </button>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
            <div className="flex items-center gap-2 font-medium">
              <ExclamationTriangleIcon className="w-4 h-4" />
              <span>{error}</span>
            </div>
            <Button variant="outlined" onClick={() => void fetchAll()} className="text-xs">
              Retry
            </Button>
          </div>
        )}

        {activeTab === "approvals" ? (
          <Card className="border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between gap-3">
              <div className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                Leave Applications
              </div>
              <Select
                value={requestStatusFilter}
                onChange={(e) => setRequestStatusFilter(e.target.value)}
                className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-1 px-2.5 text-xs text-gray-800 dark:text-gray-200"
              >
                <option value="pending">Pending Only</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="all">All Requests</option>
              </Select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-600 dark:text-gray-400">
                <thead className="bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Staff Member</th>
                    <th className="py-3 px-4">Leave Type</th>
                    <th className="py-3 px-4">Dates &amp; Days</th>
                    <th className="py-3 px-4">Reason</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-gray-400">
                        Loading leave applications...
                      </td>
                    </tr>
                  ) : leaveRequests.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-gray-400">
                        No leave requests in this view.
                      </td>
                    </tr>
                  ) : (
                    leaveRequests.map((req) => (
                      <tr key={req.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                        <td className="py-3 px-4 font-semibold text-gray-900 dark:text-gray-100">
                          {req.staffName}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-mono font-bold text-indigo-600 mr-1.5">
                            {req.leaveCode}
                          </span>
                          <span>{req.leaveName}</span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-mono text-gray-800 dark:text-gray-200">
                            {req.fromDate} → {req.toDate}
                          </div>
                          <div className="text-[11px] text-gray-500">
                            {req.daysCount} day(s)
                            {req.halfDayPart ? ` • ${req.halfDayPart.replace("_", " ")}` : ""}
                          </div>
                        </td>
                        <td className="py-3 px-4 max-w-xs truncate" title={req.reason}>
                          {req.reason}
                        </td>
                        <td className="py-3 px-4">
                          <Badge
                            className={
                              req.status === "approved"
                                ? "bg-emerald-100 text-emerald-800"
                                : req.status === "rejected"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-amber-100 text-amber-800"
                            }
                          >
                            {req.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right space-x-1">
                          {req.status === "pending" ? (
                            <>
                              <Button
                                variant="outlined"
                                onClick={() => {
                                  setReviewerNote("");
                                  setDecisionTarget({ req, decision: "approved" });
                                }}
                                className="text-[11px] py-1 px-2 text-emerald-700 border-emerald-300 inline-flex items-center gap-1"
                              >
                                <CheckIcon className="w-3.5 h-3.5" /> Approve
                              </Button>
                              <Button
                                variant="outlined"
                                onClick={() => {
                                  setReviewerNote("");
                                  setDecisionTarget({ req, decision: "rejected" });
                                }}
                                className="text-[11px] py-1 px-2 text-rose-700 border-rose-300 inline-flex items-center gap-1"
                              >
                                <XMarkIcon className="w-3.5 h-3.5" /> Reject
                              </Button>
                            </>
                          ) : (
                            <span className="text-[11px] text-gray-400">
                              {req.reviewerNote || "Reviewed"}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          <Card className="border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-600 dark:text-gray-400">
                <thead className="bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4">Leave Type Name</th>
                    <th className="py-3 px-4">Annual Quota</th>
                    <th className="py-3 px-4">Carry Forward Max</th>
                    <th className="py-3 px-4">Paid / Unpaid</th>
                    <th className="py-3 px-4">Notice Required</th>
                    <th className="py-3 px-4">Encashable</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-gray-400">
                        Loading leave types...
                      </td>
                    </tr>
                  ) : leaveTypes.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-gray-400">
                        No leave types configured yet.
                      </td>
                    </tr>
                  ) : (
                    leaveTypes.map((leave) => (
                      <tr key={leave.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                        <td className="py-3 px-4 font-mono font-bold text-indigo-600">
                          {leave.code}
                        </td>
                        <td className="py-3 px-4 font-semibold text-gray-900 dark:text-gray-100">
                          {leave.name}
                        </td>
                        <td className="py-3 px-4 font-bold text-gray-800 dark:text-gray-200">
                          {leave.annualQuota ? `${leave.annualQuota} Days/Yr` : "Unrestricted"}
                        </td>
                        <td className="py-3 px-4">
                          {leave.carryForwardMax ? `${leave.carryForwardMax} Days` : "Lapses"}
                        </td>
                        <td className="py-3 px-4">
                          <Badge
                            className={
                              leave.isPaid
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }
                          >
                            {leave.isPaid ? "Paid" : "Unpaid / LWP"}
                          </Badge>
                        </td>
                        <td className="py-3 px-4">{leave.minNoticeDays} Day(s)</td>
                        <td className="py-3 px-4 font-medium">
                          {leave.encashable ? (
                            <span className="text-emerald-600 font-semibold">Yes</span>
                          ) : (
                            <span className="text-gray-400">No</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Button
                            variant="flat"
                            onClick={() => handleOpenEdit(leave)}
                            className="text-gray-500 hover:text-indigo-600"
                          >
                            <PencilSquareIcon className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="flat"
                            onClick={() => void handleDeleteLeaveType(leave)}
                            className="text-gray-500 hover:text-rose-600"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {modalOpen && (
          <FormModal
            title={editingLeave ? `Edit Leave Type: ${editingLeave.code}` : "Create Leave Type"}
            subtitle="Configure annual leave entitlement, notice rules, and payroll impact"
            icon={<DocumentTextIcon className="w-5 h-5" />}
            onClose={() => setModalOpen(false)}
            maxWidth="md"
          >
            <form onSubmit={handleSaveLeaveType} className="space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  {formError}
                </div>
              )}

              <FormSection label="Leave Type Configuration">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormInput
                    label="Code"
                    required
                    placeholder="e.g. CL"
                    value={formData.code}
                    onChange={(e) => setFormData((p) => ({ ...p, code: e.target.value }))}
                  />
                  <FormInput
                    label="Leave Name"
                    required
                    placeholder="e.g. Casual Leave"
                    value={formData.name}
                    onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                  />
                  <FormInput
                    label="Annual Quota (Days)"
                    type="number"
                    min={0}
                    value={formData.annualQuota}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, annualQuota: Number(e.target.value) }))
                    }
                  />
                  <FormInput
                    label="Carry Forward Max (Days)"
                    type="number"
                    min={0}
                    value={formData.carryForwardMax}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, carryForwardMax: Number(e.target.value) }))
                    }
                  />
                  <FormInput
                    label="Minimum Notice (Days)"
                    type="number"
                    min={0}
                    value={formData.minNoticeDays}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, minNoticeDays: Number(e.target.value) }))
                    }
                  />
                  <FormSelect
                    label="Status"
                    value={formData.status}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        status: e.target.value as "active" | "inactive",
                      }))
                    }
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </FormSelect>
                </div>

                <div className="space-y-2 pt-1 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.isPaid}
                      onChange={(e) => setFormData((p) => ({ ...p, isPaid: e.target.checked }))}
                      className="rounded border-gray-300 text-indigo-600"
                    />
                    <span>Paid Leave (counts towards payable salary days)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.requiresApproval}
                      onChange={(e) =>
                        setFormData((p) => ({ ...p, requiresApproval: e.target.checked }))
                      }
                      className="rounded border-gray-300 text-indigo-600"
                    />
                    <span>Requires Manager Approval</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.encashable}
                      onChange={(e) => setFormData((p) => ({ ...p, encashable: e.target.checked }))}
                      className="rounded border-gray-300 text-indigo-600"
                    />
                    <span>Leave Encashable</span>
                  </label>
                </div>
              </FormSection>

              <FormActions>
                <Button
                  type="button"
                  variant="outlined"
                  color="neutral"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="filled" color="primary" disabled={saving}>
                  {saving ? "Saving..." : editingLeave ? "Save Changes" : "Create Leave Type"}
                </Button>
              </FormActions>
            </form>
          </FormModal>
        )}

        {decisionTarget && (
          <FormModal
            title={`${decisionTarget.decision === "approved" ? "Approve" : "Reject"} Leave Request`}
            subtitle={`${decisionTarget.req.staffName} • ${decisionTarget.req.leaveName} (${decisionTarget.req.fromDate} to ${decisionTarget.req.toDate})`}
            icon={<DocumentTextIcon className="w-5 h-5" />}
            onClose={() => setDecisionTarget(null)}
            maxWidth="sm"
          >
            <form onSubmit={handleConfirmDecision} className="space-y-4">
              <div className="p-3 rounded-lg bg-gray-50 dark:bg-dark-800 text-xs text-gray-700 dark:text-gray-300">
                <span className="font-semibold">Employee Reason: </span>
                {decisionTarget.req.reason}
              </div>
              <FormTextarea
                label="Reviewer Note (Optional)"
                rows={3}
                placeholder="Add approval or rejection remarks..."
                value={reviewerNote}
                onChange={(e) => setReviewerNote(e.target.value)}
              />
              <FormActions>
                <Button
                  type="button"
                  variant="outlined"
                  color="neutral"
                  onClick={() => setDecisionTarget(null)}
                  disabled={deciding}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="filled"
                  color={decisionTarget.decision === "approved" ? "primary" : "error"}
                  disabled={deciding}
                >
                  {deciding
                    ? "Submitting..."
                    : decisionTarget.decision === "approved"
                    ? "Confirm Approve"
                    : "Confirm Reject"}
                </Button>
              </FormActions>
            </form>
          </FormModal>
        )}
      </div>
    </Page>
  );
}
