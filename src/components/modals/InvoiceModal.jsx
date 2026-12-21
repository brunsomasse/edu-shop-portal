import React from 'react';
import { X, Printer, CheckCircle2, Clock, RotateCcw } from 'lucide-react';

const STATUS_LABELS = {
  pending: 'Pending',
  paid: 'Paid',
  processing: 'Processing',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const PAYMENT_STYLES = {
  paid: {
    label: 'Paid',
    className: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    Icon: CheckCircle2,
  },
  refunded: {
    label: 'Refunded',
    className: 'bg-slate-100 text-slate-700 border border-slate-300',
    Icon: RotateCcw,
  },
  unpaid: {
    label: 'Unpaid',
    className: 'bg-amber-50 text-amber-700 border border-amber-200',
    Icon: Clock,
  },
};

export default function InvoiceModal({ order, buyerEmail, onClose }) {
  if (!order) return null;

  const items = Array.isArray(order.items) ? order.items : [];
  const invoiceNo = order.invoice_number || `INV-${order.id.slice(0, 8).toUpperCase()}`;
  const paymentKey = (order.payment_status || 'unpaid').toLowerCase();
  const paymentMeta = PAYMENT_STYLES[paymentKey] || PAYMENT_STYLES.unpaid;
  const PaymentIcon = paymentMeta.Icon;

  const statusKey = (order.status || 'pending').toLowerCase();
  const statusLabel = STATUS_LABELS[statusKey] || order.status || 'Pending';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 print:static print:bg-white print:p-0">
      <div className="bg-white w-full max-w-2xl rounded-xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col print:shadow-none print:border-none print:max-h-none">
        {/* Header (hidden when printing) */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-200 print:hidden">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
            Invoice Preview
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/60 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable body */}
        <div className="p-8 overflow-y-auto space-y-8 text-slate-800">
          <div className="flex flex-col sm:flex-row justify-between items-start gap-6 border-b border-slate-200 pb-6">
            <div>
              <h2 className="text-2xl font-bold text-blue-900 tracking-tight">EDUSHOP GLOBAL</h2>
              <p className="text-xs text-slate-500 mt-1">
                Global Trade, Education & Digital Solutions
              </p>
              {buyerEmail && (
                <p className="text-xs text-slate-600 mt-3">
                  <span className="font-semibold text-slate-800">Billed to: </span>
                  {buyerEmail}
                </p>
              )}
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Invoice</p>
              <p className="text-lg font-bold text-slate-900">{invoiceNo}</p>
              <p className="text-xs text-slate-500 mt-1">
                Issued:{' '}
                {new Date(order.created_at).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Order Reference
              </p>
              <p className="font-mono text-xs text-slate-700 mt-1">#{order.id.slice(0, 8)}</p>
              <p className="text-xs text-slate-500 mt-2">
                Fulfillment Status:{' '}
                <span className="font-semibold text-slate-900">{statusLabel}</span>
              </p>
              {order.fulfilled_at && (
                <p className="text-xs text-slate-500 mt-1">
                  Fulfilled: {new Date(order.fulfilled_at).toLocaleDateString('en-US')}
                </p>
              )}
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Payment Status
              </p>
              <span
                className={`inline-flex items-center gap-1.5 mt-1 px-2.5 py-1 rounded text-xs font-bold ${paymentMeta.className}`}
              >
                <PaymentIcon className="w-3.5 h-3.5" />
                {paymentMeta.label}
              </span>
            </div>
          </div>

          <div>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-blue-900 text-xs font-bold uppercase tracking-wider text-blue-900">
                  <th className="py-2.5 pr-4">Item Description</th>
                  <th className="py-2.5 px-4 text-center">Qty</th>
                  <th className="py-2.5 pl-4 text-right">Amount (USD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {items.map((item, idx) => {
                  const qty = Number(item.quantity || 1);
                  const unitPrice = Number(item.price || 0);
                  return (
                    <tr key={idx}>
                      <td className="py-3 pr-4 font-medium text-slate-900">
                        {item.title || item.name || `Item #${idx + 1}`}
                      </td>
                      <td className="py-3 px-4 text-center text-slate-600">{qty}</td>
                      <td className="py-3 pl-4 text-right font-semibold text-slate-900">
                        ${(unitPrice * qty).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end border-t border-slate-200 pt-4">
            <div className="w-full sm:w-64 space-y-2 text-sm">
              <div className="flex justify-between text-base font-bold text-blue-900">
                <span>Total Amount</span>
                <span>
                  $
                  {Number(order.total_amount || 0).toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            </div>
          </div>

          {(order.fulfillment_notes || order.tracking_url) && (
            <div className="border-t border-slate-200 pt-4 space-y-2 text-xs text-slate-600">
              {order.tracking_url && (
                <p>
                  <span className="font-bold text-slate-800">Delivery / Tracking Link: </span>
                  <a
                    href={order.tracking_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-900 underline break-all"
                  >
                    {order.tracking_url}
                  </a>
                </p>
              )}
              {order.fulfillment_notes && (
                <p>
                  <span className="font-bold text-slate-800">Fulfillment Notes: </span>
                  {order.fulfillment_notes}
                </p>
              )}
            </div>
          )}

          <p className="text-[11px] text-center text-slate-400 pt-4 border-t border-slate-100">
            Thank you for choosing EduShop Global. This is a system-generated invoice.
          </p>
        </div>
      </div>
    </div>
  );
}
