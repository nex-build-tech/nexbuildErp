import { useEffect, useState } from "react";
import { Page } from "@/components/shared/Page";
import { Badge, Card, Select } from "@/components/ui";
import axios from "@/utils/axios";

interface DemoRequest {
  id: number;
  name: string;
  company: string | null;
  contact: string;
  focus: string;
  source: string;
  status: "new" | "contacted" | "scheduled" | "closed";
  notes: string | null;
  createdAt: string;
}

const STATUS_COLOR: Record<DemoRequest["status"], "info" | "warning" | "success" | "neutral"> = {
  new: "info",
  contacted: "warning",
  scheduled: "success",
  closed: "neutral",
};

export default function SuperAdminDemoRequestsPage() {
  const [requests, setRequests] = useState<DemoRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const fetchRequests = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get<{ data?: DemoRequest[] } | DemoRequest[]>("/super-admin/demo-requests");
      const payload = Array.isArray(res.data) ? res.data : res.data?.data;
      setRequests(Array.isArray(payload) ? payload : []);
    } catch {
      setError("Failed to load demo requests.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchRequests();
  }, []);

  const handleStatusChange = async (id: number, status: DemoRequest["status"]) => {
    setUpdatingId(id);
    try {
      const res = await axios.patch<{ data?: DemoRequest } | DemoRequest>(
        `/super-admin/demo-requests/${id}`,
        { status },
      );
      const updated = "data" in res.data && res.data.data ? res.data.data : (res.data as DemoRequest);
      setRequests((prev) => prev.map((r) => (r.id === id ? updated : r)));
    } catch {
      setError("Failed to update demo request status.");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <Page title="Demo Requests • Super Admin">
      <div className="transition-content w-full px-(--margin-x) pt-5 lg:pt-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-800 dark:text-dark-50">
              Demo Requests
            </h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-dark-300">
              Leads submitted from the NexBuild ERP Book a Demo form.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchRequests()}
            className="rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-dark-600 dark:bg-dark-700 dark:text-dark-100"
          >
            Refresh
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500 dark:border-dark-600 dark:bg-dark-800 dark:text-dark-300">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Interest</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-dark-600">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                      Loading demo requests...
                    </td>
                  </tr>
                ) : requests.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                      No demo requests yet.
                    </td>
                  </tr>
                ) : (
                  requests.map((req) => (
                    <tr key={req.id} className="hover:bg-gray-50/70 dark:hover:bg-dark-700/40">
                      <td className="px-4 py-3 font-medium text-gray-900 dark:text-dark-50">
                        {req.name}
                      </td>
                      <td className="px-4 py-3 text-gray-600 dark:text-dark-200">
                        {req.company || "—"}
                      </td>
                      <td className="px-4 py-3 text-gray-700 dark:text-dark-100">
                        {req.contact}
                      </td>
                      <td className="px-4 py-3 text-gray-600 dark:text-dark-200">
                        {req.focus}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Badge color={STATUS_COLOR[req.status]} className="capitalize">
                            {req.status}
                          </Badge>
                          <Select
                            value={req.status}
                            disabled={updatingId === req.id}
                            onChange={(e) =>
                              void handleStatusChange(
                                req.id,
                                e.target.value as DemoRequest["status"],
                              )
                            }
                            className="h-8 min-w-[120px] text-xs"
                          >
                            <option value="new">New</option>
                            <option value="contacted">Contacted</option>
                            <option value="scheduled">Scheduled</option>
                            <option value="closed">Closed</option>
                          </Select>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500 dark:text-dark-300">
                        {new Date(req.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </Page>
  );
}
