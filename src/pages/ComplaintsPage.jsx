import { useState, useMemo, useEffect, useCallback } from 'react';
import AppLayout from '../components/layout/AppLayout';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { CategorySelector, COMPLAINT_CATEGORIES } from '../components/complaints/CategorySelector';
import { ComplaintForm } from '../components/complaints/ComplaintForm';
import { ComplaintsList } from '../components/complaints/ComplaintsList';
import { ComplaintStats } from '../components/complaints/ComplaintStats';
import '../components/complaints/Complaints.css';

const COMPLAINTS_STORAGE_KEY = 'unisphere_complaints';
const COMPLAINT_COUNTER_KEY = 'unisphere_complaint_counter';
const ALLOWED_STATUSES = ['Submitted', 'Pending', 'In Progress', 'Resolved'];

// Pre-seeded campus complaints baseline scoped to distinct users
const INITIAL_COMPLAINTS = [
  {
    id: 'CMP-2026-001',
    subject: 'Hostel Block B 3rd Floor Water Cooler Not Cooling',
    description: 'The primary drinking water dispenser has been blowing warm water for 4 days.',
    categoryId: 'hostel',
    categoryName: 'Hostel',
    categoryIcon: '🏢',
    categoryColor: '#6B1E2D',
    location: 'Hostel Block B Wing 3',
    date: '2026-06-02',
    status: 'Pending',
    priority: 'High',
    ownerKey: 'student@unisphere.edu',
    ownerEmail: 'student@unisphere.edu',
    ownerRollNo: '2024-CSE-042',
    reportedBy: 'Alex Sharma'
  },
  {
    id: 'CMP-2026-002',
    subject: 'Wi-Fi Captive Portal Login Failure in Central Library',
    description: 'Authentication server drops connection every 5 minutes during research hours.',
    categoryId: 'wifi',
    categoryName: 'Wi-Fi & Network',
    categoryIcon: '📶',
    categoryColor: '#48121E',
    location: 'Central Library 2nd Floor',
    date: '2026-06-03',
    status: 'In Progress',
    priority: 'Urgent',
    ownerKey: 'student@unisphere.edu',
    ownerEmail: 'student@unisphere.edu',
    ownerRollNo: '2024-CSE-042',
    reportedBy: 'Alex Sharma'
  },
  {
    id: 'CMP-2026-003',
    subject: 'Classroom JAO 201 Projector HDMI Port Damaged',
    description: 'Students cannot present slides; HDMI pin connector broken.',
    categoryId: 'classroom',
    categoryName: 'Classroom & Labs',
    categoryIcon: '🏫',
    categoryColor: '#6B1E2D',
    location: 'Academic Block A Room 201',
    date: '2026-05-28',
    status: 'Resolved',
    priority: 'Medium',
    ownerKey: 'student@unisphere.edu',
    ownerEmail: 'student@unisphere.edu',
    ownerRollNo: '2024-CSE-042',
    reportedBy: 'Alex Sharma'
  },
  {
    id: 'CMP-2026-004',
    subject: 'Mess Lunch Food Quality & Hygiene Inspection Request',
    description: 'Undercooked rice and lukewarm dal served on Monday afternoon.',
    categoryId: 'mess',
    categoryName: 'Mess & Canteen',
    categoryIcon: '🍽️',
    categoryColor: '#B8A08A',
    location: 'Central Mess 1',
    date: '2026-06-05',
    status: 'Pending',
    priority: 'High',
    ownerKey: 'sneha.reddy@unisphere.edu',
    ownerEmail: 'sneha.reddy@unisphere.edu',
    ownerRollNo: '2024-CSE-084',
    reportedBy: 'Sneha Reddy'
  },
  {
    id: 'CMP-2026-005',
    subject: 'Late Evening Campus Shuttle Bus Not Arriving on Schedule',
    description: 'The 8:30 PM shuttle to North Campus metro was cancelled without prior notification.',
    categoryId: 'transportation',
    categoryName: 'Transportation',
    categoryIcon: '🚌',
    categoryColor: '#06b6d4',
    location: 'Main Gate Bus Stop',
    date: '2026-06-01',
    status: 'Resolved',
    priority: 'Low',
    ownerKey: 'rohan.gupta@unisphere.edu',
    ownerEmail: 'rohan.gupta@unisphere.edu',
    ownerRollNo: '2024-CSE-018',
    reportedBy: 'Rohan Gupta'
  }
];

function loadComplaintsList() {
  try {
    const saved = localStorage.getItem(COMPLAINTS_STORAGE_KEY);
    if (!saved) return INITIAL_COMPLAINTS;
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : INITIAL_COMPLAINTS;
  } catch {
    return INITIAL_COMPLAINTS;
  }
}

export function ComplaintsPage() {
  const { user } = useAuth();
  const { t, td } = useLanguage();

  const isFaculty = user?.role === 'Faculty' || user?.role === 'Teacher';
  const currentUserEmail = (user?.email || '').trim().toLowerCase();
  const currentUserRoll = (user?.rollNo || '').trim().toLowerCase();
  const currentUserKey = currentUserEmail || currentUserRoll || (user?.name || '').trim().toLowerCase();

  const [complaints, setComplaints] = useState(() => loadComplaintsList());
  const [activeTab, setActiveTab] = useState('file'); // 'file' | 'list' | 'stats'
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  }, []);

  // Sync changes across browser tabs
  useEffect(() => {
    const handleStorage = (e) => {
      if (!e.key || e.key === COMPLAINTS_STORAGE_KEY) {
        setComplaints(loadComplaintsList());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Determine whether current signed-in user owns a complaint record
  const isComplaintOwner = useCallback(
    (complaint) => {
      if (!complaint || !currentUserKey) return false;
      if (complaint.ownerKey) {
        return complaint.ownerKey === currentUserKey;
      }
      if (complaint.ownerEmail) {
        return Boolean(currentUserEmail) && complaint.ownerEmail.toLowerCase() === currentUserEmail;
      }
      // Legacy records without explicit owner fields belong only to the default demo student
      return currentUserEmail === 'student@unisphere.edu';
    },
    [currentUserEmail, currentUserKey]
  );

  // Students only see their own complaints; Faculty can review all campus grievances
  const visibleComplaints = useMemo(() => {
    if (isFaculty) return complaints;
    return complaints.filter(isComplaintOwner);
  }, [complaints, isFaculty, isComplaintOwner]);

  // Points and Metrics Calculation scoped to the user's visible complaints
  const stats = useMemo(() => {
    const total = visibleComplaints.length;
    const pending = visibleComplaints.filter((c) => c.status === 'Pending').length;
    const resolved = visibleComplaints.filter((c) => c.status === 'Resolved').length;
    const inProgress = visibleComplaints.filter((c) => c.status === 'In Progress').length;
    const submitted = visibleComplaints.filter((c) => c.status === 'Submitted').length;

    const pendingPoints = pending * 1;
    const resolvedPoints = resolved * -1;
    const netPoints = pendingPoints + resolvedPoints;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

    const categoryCounts = COMPLAINT_CATEGORIES.map((cat) => {
      const count = visibleComplaints.filter((c) => c.categoryId === cat.id).length;
      const percentage = total > 0 ? Math.round((count / total) * 100) : 0;
      return { ...cat, count, percentage };
    });

    return {
      total,
      pending,
      resolved,
      inProgress,
      submitted,
      pendingPoints,
      resolvedPoints,
      netPoints,
      resolutionRate,
      categoryCounts
    };
  }, [visibleComplaints]);

  // Initialize persistent counter from existing complaints if not yet set in localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(COMPLAINT_COUNTER_KEY);
      if (!stored && complaints.length > 0) {
        const max = complaints.reduce((m, c) => {
          const match = (c.id || '').match(/CMP-\d+-(\d+)/);
          return match ? Math.max(m, parseInt(match[1], 10)) : m;
        }, 0);
        if (max > 0) {
          localStorage.setItem(COMPLAINT_COUNTER_KEY, String(max));
        }
      }
    } catch {
      // Ignore storage initialization read errors
    }
  }, [complaints]);

  // Compute next unique ticket ID without mutating counter until save succeeds
  const getNextTicketId = (list) => {
    const year = new Date().getFullYear();
    const existingIds = new Set(list.map((c) => c.id));

    let storedCounter = 0;
    try {
      const savedCounter = localStorage.getItem(COMPLAINT_COUNTER_KEY);
      if (savedCounter) {
        storedCounter = parseInt(savedCounter, 10) || 0;
      }
    } catch {
      // Fallback to list scan
    }

    const maxNumFromList = list.reduce((max, c) => {
      const match = (c.id || '').match(/CMP-\d+-(\d+)/);
      if (match) {
        const num = parseInt(match[1], 10);
        return num > max ? num : max;
      }
      return max;
    }, 0);

    let nextNum = Math.max(storedCounter, maxNumFromList) + 1;
    let candidate = `CMP-${year}-${String(nextNum).padStart(3, '0')}`;
    while (existingIds.has(candidate)) {
      nextNum += 1;
      candidate = `CMP-${year}-${String(nextNum).padStart(3, '0')}`;
    }

    return { candidate, nextNum };
  };

  const persistComplaints = (nextList) => {
    try {
      localStorage.setItem(COMPLAINTS_STORAGE_KEY, JSON.stringify(nextList));
      return { ok: true };
    } catch (err) {
      const isQuota =
        err?.name === 'QuotaExceededError' ||
        err?.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err?.code === 22;
      const errorMessage = isQuota
        ? 'Could not save complaint: attachment or stored data exceeds browser storage quota. Please remove the attachment or upload a smaller file (under 1 MB).'
        : 'Could not save complaint to browser storage. Please try again.';
      console.error('Failed to persist complaints:', err);
      return { ok: false, error: errorMessage };
    }
  };

  const handleAddComplaint = (formData) => {
    if (!user || !currentUserKey) {
      const error = 'You must be signed in to register a complaint.';
      showToast(error, 'error');
      return { ok: false, error };
    }

    const { candidate, nextNum } = getNextTicketId(complaints);
    const newTicket = {
      ...formData,
      ownerKey: currentUserKey,
      ownerEmail: currentUserEmail,
      ownerRollNo: user.rollNo || '',
      reportedBy: user.name || 'Campus User',
      reportedByRole: isFaculty ? 'Faculty' : 'Student',
      studentName: formData.studentName || user.name || 'Student',
      studentRoll: user.rollNo || '',
      id: candidate,
      status: 'Submitted',
      createdAt: new Date().toISOString()
    };

    const updated = [newTicket, ...complaints];
    const saveResult = persistComplaints(updated);

    if (!saveResult.ok) {
      showToast(saveResult.error, 'error');
      return { ok: false, error: saveResult.error };
    }

    try {
      localStorage.setItem(COMPLAINT_COUNTER_KEY, String(nextNum));
    } catch {
      // Non-fatal if counter write fails after main record succeeded
    }

    setComplaints(updated);
    setSelectedCategory(null);
    setActiveTab('list');
    showToast(`Complaint registered successfully as #${newTicket.id}`, 'success');
    return { ok: true, ticket: newTicket };
  };

  const handleStatusChange = (id, newStatus) => {
    if (!ALLOWED_STATUSES.includes(newStatus)) {
      showToast('Invalid complaint status selected.', 'error');
      return false;
    }

    const target = complaints.find((c) => c.id === id);
    if (!target) {
      showToast('Complaint record not found.', 'error');
      return false;
    }

    if (!isFaculty && !isComplaintOwner(target)) {
      showToast('You can only update status for your own complaint records.', 'error');
      return false;
    }

    const updated = complaints.map((c) =>
      c.id === id
        ? {
            ...c,
            status: newStatus,
            updatedBy: user?.name || (isFaculty ? 'Faculty' : 'Student'),
            updatedAt: new Date().toISOString()
          }
        : c
    );

    const saveResult = persistComplaints(updated);
    if (!saveResult.ok) {
      showToast(saveResult.error, 'error');
      return false;
    }

    setComplaints(updated);
    showToast(`Status updated to ${newStatus}`, 'success');
    return true;
  };

  const handleDeleteComplaint = (id) => {
    const target = complaints.find((c) => c.id === id);
    if (!target) return false;

    if (!isComplaintOwner(target)) {
      showToast('You can only delete your own complaint records.', 'error');
      return false;
    }

    if (!window.confirm('Are you sure you want to delete this complaint record?')) return false;

    const updated = complaints.filter((c) => c.id !== id);
    const saveResult = persistComplaints(updated);
    if (!saveResult.ok) {
      showToast(saveResult.error, 'error');
      return false;
    }

    setComplaints(updated);
    showToast('Complaint removed', 'success');
    return true;
  };

  return (
    <AppLayout activePath="/complaints">
      {/* Floating Toast Notification */}
      {toast && (
        <div
          role={toast.type === 'error' ? 'alert' : 'status'}
          aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
          className={`animate-fade-in complaint-toast ${
            toast.type === 'error' ? 'complaint-toast--error' : ''
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* Top Header Bar */}
      <header className="app-top-header">
        <div className="app-top-header-left">
          <div className="app-top-header-icon">
            <span className="complaint-header-emoji" aria-hidden="true">📢</span>
          </div>
          <div>
            <h1 className="app-top-header-title">{t('complaints.title', 'Grievances & Redressal Portal')}</h1>
            <p className="app-top-header-subtitle">
              {isFaculty
                ? td('Faculty Review Queue • All Campus Grievances')
                : t('complaints.subtitle', 'Personal Grievance Tracker • Only your submitted records are shown')}
            </p>
          </div>
        </div>

        <div className="app-top-header-right">
          <span className="unisphere-badge unisphere-badge-success">
            <span className="complaint-status-dot" />
            <span>{t('complaints.pendingBadge', `${stats.pending} Pending • ${stats.resolved} Resolved`)}</span>
          </span>
          <div className="complaint-user-summary">
            <div className="complaint-user-initials">
              {user?.initials || 'ST'}
            </div>
            <span>{user?.name || 'Student'}</span>
          </div>
        </div>
      </header>

      {/* Main Content Viewport */}
      <main className="app-content-container">
        {/* Navigation Tabs Bar */}
        <div className="complaint-page-toolbar">
          <div className="unisphere-tabs-bar" role="tablist" aria-label="Complaints sections">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'file'}
              onClick={() => {
                setActiveTab('file');
                setSelectedCategory(null);
              }}
              className={`unisphere-tab-pill ${activeTab === 'file' ? 'active' : ''}`}
            >
              <span>✍️ {t('complaints.fileTab', 'File a Complaint')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'list'}
              onClick={() => setActiveTab('list')}
              className={`unisphere-tab-pill ${activeTab === 'list' ? 'active' : ''}`}
            >
              <span>📋 {t('complaints.listTab', 'Track Complaints')} ({visibleComplaints.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'stats'}
              onClick={() => setActiveTab('stats')}
              className={`unisphere-tab-pill ${activeTab === 'stats' ? 'active' : ''}`}
            >
              <span>📊 {t('complaints.statsTab', 'Resolution Analytics')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setSelectedCategory(null);
              setActiveTab('file');
            }}
            className="unisphere-btn unisphere-btn-primary"
          >
            <span>+ {t('complaints.newComplaint', 'New Complaint')}</span>
          </button>
        </div>

        {/* Tab 1: File Complaint View */}
        {activeTab === 'file' && (
          <div className="complaint-file-view">
            {!selectedCategory ? (
              <CategorySelector
                selectedCategory={selectedCategory}
                onSelectCategory={(cat) => setSelectedCategory(cat)}
              />
            ) : (
              <ComplaintForm
                category={selectedCategory}
                onSubmit={handleAddComplaint}
                onCancel={() => setSelectedCategory(null)}
                onChangeCategory={() => setSelectedCategory(null)}
              />
            )}
          </div>
        )}

        {/* Tab 2: Complaints List */}
        {activeTab === 'list' && (
          <ComplaintsList
            complaints={visibleComplaints}
            canChangeStatus
            canDeleteComplaint={isComplaintOwner}
            onStatusChange={handleStatusChange}
            onDeleteComplaint={handleDeleteComplaint}
            onNewComplaintClick={() => setActiveTab('file')}
          />
        )}

        {/* Tab 3: Analytics & Stats */}
        {activeTab === 'stats' && <ComplaintStats stats={stats} />}
      </main>
    </AppLayout>
  );
}

export default ComplaintsPage;
