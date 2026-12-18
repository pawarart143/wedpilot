/* WedPilot – shared helpers and constants */
var WP = window.WP = {};
WP.views = {};
WP.isWP = !!window.WEDPILOT_WP;
WP.t = function (claudeText, wpText) { return WP.isWP ? wpText : claudeText; };
WP.ui = { tasks: {}, dash: { range: 'month' } };

WP.esc = function (v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
};
var esc = WP.esc;

WP.uid = function () {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
};

/* ---------- dates (local, never toISOString) ---------- */
WP.pad = function (n) { return String(n).padStart(2, '0'); };
WP.ymd = function (d) { return d.getFullYear() + '-' + WP.pad(d.getMonth() + 1) + '-' + WP.pad(d.getDate()); };
WP.today = function () { return WP.ymd(new Date()); };
WP.parse = function (s) {
  if (!s) return null;
  var p = String(s).slice(0, 10).split('-').map(Number);
  if (p.length < 3 || !p[0]) return null;
  return new Date(p[0], p[1] - 1, p[2]);
};
WP.addDays = function (s, n) {
  var d = WP.parse(s) || new Date();
  d.setDate(d.getDate() + n);
  return WP.ymd(d);
};
WP.daysBetween = function (a, b) {
  var x = WP.parse(a), y = WP.parse(b);
  if (!x || !y) return null;
  return Math.round((y - x) / 86400000);
};
WP.fmtDate = function (s, opt) {
  var d = WP.parse(s);
  if (!d) return '';
  return d.toLocaleDateString('en-IN', opt || { day: 'numeric', month: 'short', year: 'numeric' });
};
WP.fmtShort = function (s) {
  var d = WP.parse(s);
  if (!d) return '';
  return WP.fmtDate(s, d.getFullYear() === new Date().getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: '2-digit' });
};
WP.fmtTime = function (t) {
  if (!t) return '';
  var p = t.split(':'), h = +p[0], m = p[1] || '00';
  return ((h % 12) || 12) + ':' + m + ' ' + (h < 12 ? 'AM' : 'PM');
};
WP.ago = function (ts) {
  if (!ts) return '';
  var s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + 'm ago';
  if (s < 86400) return Math.floor(s / 3600) + 'h ago';
  if (s < 604800) return Math.floor(s / 86400) + 'd ago';
  return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};
WP.countdown = function (s) {
  var d = WP.daysBetween(WP.today(), s);
  if (d == null) return '';
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d > 0) return 'In ' + d + ' days';
  if (d === -1) return 'Yesterday';
  return Math.abs(d) + ' days ago';
};
WP.monthKey = function (s) { return String(s || '').slice(0, 7); };

/* ---------- numbers ---------- */
WP.num = function (v) { var n = parseFloat(v); return isFinite(n) ? n : 0; };
WP.money = function (v, cur) {
  cur = cur || (WP.S && WP.S.org && WP.S.org.currency) || 'INR';
  try {
    return new Intl.NumberFormat(cur === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(WP.num(v));
  } catch (e) { return cur + ' ' + Math.round(WP.num(v)).toLocaleString(); }
};
WP.moneyShort = function (v) {
  var n = WP.num(v), cur = (WP.S && WP.S.org && WP.S.org.currency) || 'INR';
  if (cur === 'INR') {
    if (Math.abs(n) >= 1e7) return '₹' + (n / 1e7).toFixed(1).replace(/\.0$/, '') + 'Cr';
    if (Math.abs(n) >= 1e5) return '₹' + (n / 1e5).toFixed(1).replace(/\.0$/, '') + 'L';
    if (Math.abs(n) >= 1e3) return '₹' + (n / 1e3).toFixed(0) + 'K';
    return '₹' + Math.round(n);
  }
  return WP.money(n);
};
WP.pct = function (a, b) { return b > 0 ? Math.round(a / b * 100) : 0; };
WP.sum = function (arr, f) { return arr.reduce(function (s, x) { return s + WP.num(typeof f === 'function' ? f(x) : x[f]); }, 0); };
WP.initials = function (n) {
  return String(n || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase();
};
WP.colorFor = function (s) {
  var c = ['#F3724C', '#263238', '#22A06B', '#3b82c4', '#8e5bd1', '#E5A000', '#c2185b', '#00897b'];
  var h = 0; String(s || '').split('').forEach(function (ch) { h = (h * 31 + ch.charCodeAt(0)) >>> 0; });
  return c[h % c.length];
};
WP.by = function (k, dir) {
  return function (a, b) {
    var x = a[k] == null ? '' : a[k], y = b[k] == null ? '' : b[k];
    var r = x < y ? -1 : x > y ? 1 : 0;
    return dir === 'desc' ? -r : r;
  };
};

/* ---------- CSV ---------- */
WP.toCSV = function (rows, cols) {
  var q = function (v) { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  return [cols.map(function (c) { return q(c.l); }).join(',')].concat(rows.map(function (r) {
    return cols.map(function (c) { return q(typeof c.v === 'function' ? c.v(r) : r[c.k]); }).join(',');
  })).join('\n');
};
WP.parseCSV = function (text) {
  var rows = [], row = [], cur = '', q = false;
  for (var i = 0; i < text.length; i++) {
    var c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); rows.push(row); row = []; cur = '';
    } else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(function (r) { return r.some(function (x) { return String(x).trim(); }); });
};

/* ---------- lazy script loader ---------- */
WP.loadScript = function (src) {
  WP._scripts = WP._scripts || {};
  if (!WP._scripts[src]) {
    WP._scripts[src] = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = function () { rej(new Error('Could not load ' + src)); };
      document.head.appendChild(s);
    });
  }
  return WP._scripts[src];
};
WP.XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
WP.JSPDF_URL = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
WP.AUTOTABLE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js';

/* ---------- domain constants ---------- */
WP.C = {
  weddingStatus: ['Inquiry', 'Planning', 'In Progress', 'On Hold', 'Completed', 'Cancelled'],
  taskStatus: ['Not Started', 'In Progress', 'Pending Approval', 'Completed', 'On Hold', 'Cancelled'],
  priority: ['Low', 'Medium', 'High', 'Urgent'],
  taskCategory: ['Venue', 'Decoration', 'Catering', 'Photography', 'Videography', 'Makeup & Styling', 'Bridal Wear', 'Groom Wear', 'Invitations', 'Guest Management', 'Transportation', 'Accommodation', 'Entertainment', 'Lighting & Sound', 'Rituals & Ceremonies', 'Logistics', 'Finance', 'Other'],
  vendorCategory: ['Venue', 'Decorator', 'Caterer', 'Photographer', 'Videographer', 'Makeup Artist', 'Florist', 'DJ', 'Artist', 'Band', 'Transportation', 'Hotel', 'Invitation Designer', 'Lighting & Sound', 'Rental Services', 'Other'],
  bookingStatus: ['Inquiry', 'Quoted', 'Booked', 'Confirmed', 'Completed', 'Cancelled'],
  budgetCategory: ['Venue', 'Decoration', 'Catering', 'Photography', 'Videography', 'Makeup', 'Clothing', 'Entertainment', 'Accommodation', 'Transportation', 'Invitations', 'Gifts', 'Miscellaneous'],
  rsvp: ['Pending', 'Confirmed', 'Declined', 'Maybe'],
  invitation: ['Not Sent', 'Sent', 'Delivered'],
  runStatus: ['Pending', 'In Progress', 'Done', 'Delayed'],
  roles: ['Super Admin', 'Business Admin', 'Wedding Planner', 'Project Manager', 'Event Coordinator', 'Team Member', 'Vendor', 'Client'],
  recurrence: ['None', 'Daily', 'Weekly', 'Monthly'],
  payMethod: ['Bank Transfer', 'UPI', 'Cash', 'Cheque', 'Card', 'Other'],
  approvalStatus: ['Pending', 'Approved', 'Rejected'],
  folders: ['Contracts', 'Invoices', 'Receipts', 'Invitations', 'Venue Layouts', 'Decoration References', 'Mood Boards', 'Guest Lists', 'Vendor Agreements', 'Other'],
  functions: ['Roka Ceremony', 'Engagement', 'Mehendi', 'Haldi', 'Sangeet', 'Cocktail Party', 'Wedding Ceremony', 'Reception', 'Vidaai'],
  currencies: ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD'],
  vendorToBudget: {
    'Venue': 'Venue', 'Decorator': 'Decoration', 'Florist': 'Decoration', 'Lighting & Sound': 'Decoration', 'Rental Services': 'Decoration',
    'Caterer': 'Catering', 'Photographer': 'Photography', 'Videographer': 'Videography', 'Makeup Artist': 'Makeup',
    'DJ': 'Entertainment', 'Artist': 'Entertainment', 'Band': 'Entertainment', 'Transportation': 'Transportation',
    'Hotel': 'Accommodation', 'Invitation Designer': 'Invitations', 'Other': 'Miscellaneous'
  },
  plans: [
    { id: 'free', name: 'Free', price: 0, weddings: 2, members: 2, storage: '500 MB' },
    { id: 'starter', name: 'Starter', price: 1499, weddings: 10, members: 5, storage: '5 GB' },
    { id: 'pro', name: 'Professional', price: 3999, weddings: 50, members: 20, storage: '50 GB' },
    { id: 'business', name: 'Business', price: 9999, weddings: Infinity, members: Infinity, storage: '500 GB' }
  ]
};

WP.statusTone = function (s) {
  return ({
    'Completed': 'ok', 'Done': 'ok', 'Confirmed': 'ok', 'Approved': 'ok', 'Booked': 'ok', 'Paid': 'ok', 'Delivered': 'ok',
    'In Progress': 'info', 'Planning': 'info', 'Sent': 'info', 'Quoted': 'info',
    'Pending Approval': 'warn', 'Pending': 'warn', 'On Hold': 'warn', 'Maybe': 'warn', 'Inquiry': 'warn', 'Delayed': 'bad',
    'Cancelled': 'bad', 'Declined': 'bad', 'Rejected': 'bad', 'Overdue': 'bad',
    'Urgent': 'bad', 'High': 'pri', 'Medium': 'info', 'Low': ''
  })[s] || '';
};
WP.pill = function (s, tone) {
  return '<span class="pill ' + (tone != null ? tone : WP.statusTone(s)) + '">' + esc(s) + '</span>';
};

/* ---------- built-in checklist templates (read-only; duplicate to customise) ---------- */
WP.PHASES = [
  { id: 'm12', name: '12 months before', offset: -365 },
  { id: 'm9', name: '9 months before', offset: -270 },
  { id: 'm6', name: '6 months before', offset: -180 },
  { id: 'm3', name: '3 months before', offset: -90 },
  { id: 'm1', name: '1 month before', offset: -30 },
  { id: 'd7', name: '7 days before', offset: -7 },
  { id: 'd0', name: 'Wedding day', offset: 0 },
  { id: 'after', name: 'After wedding', offset: 7 }
];
(function () {
  var T = function (phase, title, cat, pri) { return { phase: phase, title: title, category: cat, priority: pri || 'Medium' }; };
  var tasks = [
    T('m12', 'Finalize wedding budget', 'Finance', 'High'), T('m12', 'Shortlist wedding venues', 'Venue'), T('m12', 'Book wedding venue', 'Venue', 'Urgent'),
    T('m12', 'Finalize wedding planner', 'Other'), T('m12', 'Prepare guest estimate', 'Guest Management'), T('m12', 'Book photographer', 'Photography', 'High'),
    T('m12', 'Book cinematographer', 'Videography', 'High'), T('m12', 'Finalize wedding theme', 'Decoration'), T('m12', 'Book caterer', 'Catering', 'High'), T('m12', 'Book decorator', 'Decoration', 'High'),
    T('m9', 'Finalize wedding invitations design', 'Invitations'), T('m9', 'Shortlist bridal outfits', 'Bridal Wear'), T('m9', 'Shortlist groom outfits', 'Groom Wear'),
    T('m9', 'Book makeup artist', 'Makeup & Styling', 'High'), T('m9', 'Finalize entertainment', 'Entertainment'), T('m9', 'Finalize accommodation', 'Accommodation'), T('m9', 'Finalize transportation', 'Transportation'),
    T('m6', 'Finalize guest list', 'Guest Management', 'High'), T('m6', 'Book invitation printing', 'Invitations'), T('m6', 'Finalize stage design', 'Decoration'),
    T('m6', 'Finalize food menu', 'Catering'), T('m6', 'Plan pre-wedding events', 'Rituals & Ceremonies'), T('m6', 'Finalize wedding photography schedule', 'Photography'), T('m6', 'Arrange guest accommodation', 'Accommodation'),
    T('m3', 'Send invitations', 'Invitations', 'High'), T('m3', 'Confirm all vendors', 'Logistics', 'High'), T('m3', 'Finalize decoration designs', 'Decoration'),
    T('m3', 'Finalize event-wise schedules', 'Logistics'), T('m3', 'Confirm guest transportation', 'Transportation'), T('m3', 'Finalize entertainment schedule', 'Entertainment'), T('m3', 'Arrange gifts and hampers', 'Guest Management'),
    T('m1', 'Confirm vendor payments', 'Finance', 'High'), T('m1', 'Finalize guest count', 'Guest Management', 'High'), T('m1', 'Finalize seating arrangements', 'Guest Management'),
    T('m1', 'Confirm hotel bookings', 'Accommodation'), T('m1', 'Confirm all event timelines', 'Logistics'), T('m1', 'Conduct final vendor meeting', 'Logistics', 'High'), T('m1', 'Prepare emergency contact list', 'Logistics'),
    T('d7', 'Confirm all vendors', 'Logistics', 'Urgent'), T('d7', 'Share final schedules', 'Logistics', 'High'), T('d7', 'Confirm transportation', 'Transportation', 'High'), T('d7', 'Check all decorations', 'Decoration'),
    T('d7', 'Check sound and lighting', 'Lighting & Sound'), T('d7', 'Prepare wedding-day kits', 'Logistics'), T('d7', 'Share team responsibilities', 'Other'), T('d7', 'Verify all pending payments', 'Finance', 'High'),
    T('d0', 'Venue readiness inspection', 'Venue', 'Urgent'), T('d0', 'Decoration inspection', 'Decoration', 'Urgent'), T('d0', 'Sound and lighting check', 'Lighting & Sound', 'Urgent'),
    T('d0', 'Vendor arrival confirmation', 'Logistics', 'Urgent'), T('d0', 'Guest welcome arrangements', 'Guest Management', 'High'), T('d0', 'Bride and groom coordination', 'Other', 'Urgent'),
    T('d0', 'Event timeline monitoring', 'Logistics', 'Urgent'), T('d0', 'Photography and videography coordination', 'Photography', 'High'), T('d0', 'Catering supervision', 'Catering', 'High'),
    T('d0', 'Emergency issue management', 'Logistics', 'Urgent'), T('d0', 'Final venue inspection', 'Venue', 'High'),
    T('after', 'Final vendor payments', 'Finance', 'High'), T('after', 'Return rented items', 'Logistics'), T('after', 'Collect vendor invoices', 'Finance'),
    T('after', 'Resolve pending issues', 'Other'), T('after', 'Client feedback', 'Other', 'Low'), T('after', 'Final expense report', 'Finance'), T('after', 'Project closure', 'Other', 'Low')
  ];
  WP.SYSTEM_TEMPLATES = [{ id: 'sys-complete', system: true, name: 'Complete wedding checklist', description: 'All 8 phases, from 12 months before to after the wedding (' + tasks.length + ' tasks).', tasks: tasks }]
    .concat(WP.PHASES.map(function (p) {
      var t = tasks.filter(function (x) { return x.phase === p.id; });
      return { id: 'sys-' + p.id, system: true, name: p.name.charAt(0).toUpperCase() + p.name.slice(1), description: t.length + ' tasks for the ' + p.name.toLowerCase() + ' phase.', tasks: t };
    }));
})();
WP.phaseOffset = function (id) {
  var p = WP.PHASES.find(function (x) { return x.id === id; });
  return p ? p.offset : 0;
};
WP.phaseName = function (id) {
  var p = WP.PHASES.find(function (x) { return x.id === id; });
  return p ? p.name : 'Anytime';
};
