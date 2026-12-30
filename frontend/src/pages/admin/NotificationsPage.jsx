import { useCallback, useEffect, useState } from 'react';
import { Bell, Mail, MessageSquare, Loader2 } from 'lucide-react';
import { adminApi } from '../../api/index.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { formatDateTime } from '../../utils/format.js';
import { PageHeader } from '../../components/layout/AppShell.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Select } from '../../components/ui/FormControls.jsx';
import { EmptyState, PaginationBar } from '../../components/ui/Feedback.jsx';

export function NotificationsPage() {
  const toast = useToast();
  const { t } = useLanguage();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total_pages: 1, total: 0 });
  const [filters, setFilters] = useState({ event_type: '', status: '', page: 1 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.notifications({
        page: filters.page,
        limit: 15,
        event_type: filters.event_type || undefined,
        status: filters.status || undefined,
      });
      setRows(res.data);
      setPagination(res.pagination);
    } catch (err) {
      toast.error(t(err.message));
    } finally {
      setLoading(false);
    }
  }, [filters, t, toast]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <PageHeader
        title={t('Notification Audit Log')}
        description={t('Automated Email & SMS triggers dispatched when bills are generated or marked paid.')}
      />

      <div className="rounded-lg border border-line bg-surface shadow-xs overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-4">
          <Select
            value={filters.event_type}
            onChange={(e) => setFilters((f) => ({ ...f, event_type: e.target.value, page: 1 }))}
            className="w-44"
          >
            <option value="">{t('All Events')}</option>
            <option value="bill_generated">{t('Bill Generated')}</option>
            <option value="bill_paid">{t('Bill Paid')}</option>
          </Select>
          <Select
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
            className="w-36"
          >
            <option value="">{t('All Statuses')}</option>
            <option value="mocked">{t('Mocked')}</option>
            <option value="sent">{t('Sent')}</option>
            <option value="failed">{t('Failed')}</option>
          </Select>
        </div>

        <div className="overflow-x-auto">
          {loading && rows.length === 0 ? (
            <div className="flex items-center justify-center py-16 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              {t('Loading notification logs...')}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={Bell}
              title={t('No notification logs yet')}
              description={t('Generate a monthly bill or mark a bill as paid to trigger notifications.')}
            />
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-line">
                <tr>
                  <th className="px-4 py-3">{t('Timestamp')}</th>
                  <th className="px-4 py-3">{t('Subscriber')}</th>
                  <th className="px-4 py-3">{t('Channel')}</th>
                  <th className="px-4 py-3">{t('Recipient')}</th>
                  <th className="px-4 py-3">{t('Event')}</th>
                  <th className="px-4 py-3">{t('Delivery')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(log.created_at)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{log.user_name}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 uppercase">
                        {log.channel === 'email' ? (
                          <Mail className="h-3.5 w-3.5 text-slate-500" />
                        ) : (
                          <MessageSquare className="h-3.5 w-3.5 text-slate-500" />
                        )}
                        {t(log.channel)}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{log.recipient}</td>
                    <td className="px-4 py-3">
                      <Badge status={log.event_type} />
                    </td>
                    <td className="px-4 py-3">
                      <Badge status={log.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <PaginationBar
          page={pagination.page}
          totalPages={pagination.total_pages}
          total={pagination.total}
          onPageChange={(page) => setFilters((f) => ({ ...f, page }))}
        />
      </div>
    </div>
  );
}
