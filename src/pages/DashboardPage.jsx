import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  MessageSquare,
  Search,
  BookOpen,
  Users,
  Library,
  Bell,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Compass
} from "lucide-react";
import AppLayout from "../components/layout/AppLayout";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import InteractiveAttendanceCard from "../components/dashboard/InteractiveAttendanceCard";
import TeacherDashboard from "../components/teacher/TeacherDashboard";
import "./Dashboard.css";

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t, td } = useLanguage();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [liveTick, setLiveTick] = useState(0);

  useEffect(() => {
    const refreshLive = () => setLiveTick((v) => v + 1);
    window.addEventListener("storage", refreshLive);
    window.addEventListener("unisphere:assignments-updated", refreshLive);
    window.addEventListener("unisphere:roster-updated", refreshLive);
    return () => {
      window.removeEventListener("storage", refreshLive);
      window.removeEventListener("unisphere:assignments-updated", refreshLive);
      window.removeEventListener("unisphere:roster-updated", refreshLive);
    };
  }, []);

  const liveMetrics = useMemo(() => {
    const safeReadArray = (key) => {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : null;
      } catch {
        return null;
      }
    };

    const complaints = safeReadArray("unisphere_complaints");
    const userEmail = (user?.email || "").trim().toLowerCase();
    const myOpenTickets = complaints
      ? complaints.filter(
          (c) =>
            c.status !== "Resolved" &&
            (!userEmail || !c.ownerEmail || c.ownerEmail.toLowerCase() === userEmail)
        ).length
      : 0;

    const lostReports = safeReadArray("unisphere_lostfound_reports");
    const activeLostCount = lostReports
      ? lostReports.filter((r) => r.status !== "resolved").length
      : 4;

    const notesList = safeReadArray("unisphere_notes_v1");
    const notesCount = notesList ? notesList.length : 8;

    const roomsList = safeReadArray("unisphere_group_study_rooms_v1");
    const activeRooms = roomsList ? roomsList.filter((r) => !r.cancelled && !r.manuallyEnded) : null;
    const totalPeers = activeRooms
      ? activeRooms.reduce((sum, r) => sum + (r.activeStudents?.length || r.membersCount || 0), 0)
      : 13;

    const libSeats = safeReadArray("unisphere_library_seats");
    const availSeats = libSeats ? libSeats.filter((s) => !s.isOccupied).length : 17;

    const assignments = safeReadArray("unisphere_assignments_v3");
    const publishedAsg = assignments ? assignments.filter((a) => a.status === "published") : [];

    return {
      myOpenTickets,
      activeLostCount,
      notesCount,
      totalPeers,
      availSeats,
      publishedAsg,
      latestAsgTitle: publishedAsg[0]?.title || null,
      liveTick
    };
  }, [user?.email, liveTick]);

  const isFaculty = user?.role === "Faculty" || user?.role === "Teacher";

  if (isFaculty) {
    return (
      <AppLayout activePath="/dashboard">
        <TeacherDashboard />
      </AppLayout>
    );
  }

  const getWelcomeName = () => {
    if (!user?.name) return isFaculty ? "Faculty Member" : "Student";
    const trimmed = user.name.trim();
    if (["dr.", "dr", "prof.", "prof"].includes(trimmed.toLowerCase())) {
      return isFaculty ? "Dr. Faculty Member" : "Student";
    }
    return trimmed;
  };
  const displayName = getWelcomeName();
  const deptText = user?.department || "Computer Science & Engineering";
  const semText = isFaculty ? "Faculty Member • Department Portal" : (user?.semester || "4th Semester");

  // Core Campus Student Modules (Attendance integrated directly on the Dashboard)
  const modules = [
    {
      id: "complaints",
      title: t("dashboard.grievanceTitle", "Grievances & Redressal"),
      description: t("dashboard.grievanceDesc", "Report hostel, lab, cafeteria, or academic infrastructure issues with 9-stage transparent tracking."),
      icon: MessageSquare,
      stat: td(`${liveMetrics.myOpenTickets} Pending Tickets`),
      tag: td("Direct Escalation"),
      route: "/complaints",
      btnText: td("Open Grievances")
    },
    {
      id: "lostfound",
      title: t("dashboard.lostFoundTitle", "Lost & Found Network"),
      description: t("dashboard.lostFoundDesc", "Locate misplaced belongings plotted on the interactive campus map and earn voucher points."),
      icon: Search,
      stat: td(`${liveMetrics.activeLostCount} Active Reports`),
      tag: td("Campus Grid"),
      route: "/lost-found",
      btnText: td("Open Lost & Found")
    },
    {
      id: "notes",
      title: t("dashboard.notesTitle", "Notes Marketplace"),
      description: t("dashboard.notesDesc", "Access verified semester lecture notes, handwritten cheatsheets, and sample 6-page previews."),
      icon: BookOpen,
      stat: td(`${liveMetrics.notesCount} Resources`),
      tag: td("Peer Knowledge"),
      route: "/notes",
      btnText: td("Open Notes Market")
    },
    {
      id: "group-study",
      title: t("dashboard.studyTitle", "Virtual Study Lounge"),
      description: t("dashboard.studyDesc", "Collaborate in synchronous study rooms with live peer presence, shared notes, and Pomodoro focus timer."),
      icon: Users,
      stat: td(`${liveMetrics.totalPeers} Active Peers`),
      tag: td("Live Sync"),
      route: "/group-study",
      btnText: td("Enter Study Lounge")
    },
    {
      id: "library",
      title: t("dashboard.libraryTitle", "Smart Library System"),
      description: t("dashboard.libraryDesc", "Check 36-seat live floor layout availability, reserve study desks, and search catalog return dates."),
      icon: Library,
      stat: td(`${liveMetrics.availSeats} Seats Available`),
      tag: td("Seat Map"),
      route: "/library",
      btnText: td("Open Smart Library")
    }
  ];

  const todayClasses = [
    {
      time: "09:30 AM",
      subject: "Data Structures & Algorithms",
      code: "CS-301",
      faculty: "Dr. Rajesh Sharma",
      room: "Hall 302",
      status: "Attended"
    },
    {
      time: "11:15 AM",
      subject: "DBMS Practical Laboratory",
      code: "CS-302L",
      faculty: "Prof. Sunita Rao",
      room: "Lab 4",
      status: "Upcoming"
    },
    {
      time: "02:30 PM",
      subject: "Computer Networks & Security",
      code: "CS-304",
      faculty: "Prof. Priya Nair",
      room: "Auditorium 105",
      status: "Upcoming"
    }
  ];

  const notices = [
    ...(liveMetrics.latestAsgTitle
      ? [
          {
            tag: "Assignments",
            title: `${liveMetrics.publishedAsg.length} Published: ${liveMetrics.latestAsgTitle}`,
            date: "Coursework Active"
          }
        ]
      : []),
    {
      tag: "Grievances",
      title:
        liveMetrics.myOpenTickets > 0
          ? `${liveMetrics.myOpenTickets} Open Ticket${liveMetrics.myOpenTickets === 1 ? "" : "s"} in Review`
          : "All Campus Tickets Clear",
      date: "Live Status"
    },
    {
      tag: "Library",
      title: `${liveMetrics.availSeats} Reading Room Seats Currently Open`,
      date: "Smart Library"
    }
  ];

  return (
    <AppLayout activePath="/dashboard">
      <div className="dashboard-root">
        {/* Top Header Bar */}
        <header className="dash-top-header">
          <div>
            <h1 className="dash-header-title">{td("Academic Dashboard")}</h1>
            <p className="dash-header-subtitle">
              {td(semText)} • {td(deptText)}
            </p>
          </div>

          <div className="dash-header-actions">
            <div className="dash-notif-wrap">
              <button
                type="button"
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                className="dash-icon-btn"
                aria-label="View Campus Notifications"
              >
                <Bell size={18} />
                <span className="dash-notif-dot" />
              </button>

              {notificationsOpen && (
                <>
                  <div
                    className="dash-notif-backdrop"
                    onClick={() => setNotificationsOpen(false)}
                  />
                  <div className="dash-notif-dropdown">
                    <div className="dash-notif-head">
                      <span className="dash-notif-title">{td("Campus Alerts")}</span>
                      <span className="dash-notif-badge">{td(`${notices.length} Live`)}</span>
                    </div>
                    <div className="dash-notif-list">
                      {notices.map((n, i) => (
                        <div key={i} className="dash-notif-item">
                          <span className="dash-notif-tag">{td(n.tag)}</span>
                          <span className="dash-notif-item-title">{td(n.title)}</span>
                          <span className="dash-notif-date">{td(n.date)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigate("/notes")}
              className="unisphere-btn unisphere-btn-primary"
            >
              <BookOpen size={14} />
              <span>{t("nav.notes", "Notes Marketplace")}</span>
            </button>
          </div>
        </header>

        {/* Welcome Banner */}
        <section className="dash-welcome-card">
          <div className="dash-welcome-blur-1" />
          <div className="dash-welcome-blur-2" />

          <div className="dash-welcome-content">
            <div className="dash-welcome-left">
              <div className="dash-welcome-badge">
                <Sparkles size={13} />
                <span>{isFaculty ? t("dashboard.facultyBadge", "Faculty Teaching Suite • Term 2026") : t("dashboard.semesterBadge", "Academic Overview • Term 2026")}</span>
              </div>

              <h2 className="dash-welcome-headline">
                {t("dashboard.welcomeBack", "Welcome back, {name}", { name: displayName })}
              </h2>

              <p className="dash-welcome-desc">
                {isFaculty
                  ? t("dashboard.subtitleFaculty", "Manage course rosters, track attendance, and evaluate marks & grade distribution.")
                  : t("dashboard.subtitleStudent", "Monitor academic metrics, track attendance, and engage with live campus modules.")}
              </p>

              <div className="dash-welcome-quicklinks">
                {isFaculty ? (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate("/attendance-management")}
                      className="dash-welcome-pill-btn"
                    >
                      <CheckCircle2 size={14} />
                      <span>Attendance Management</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate("/academic-performance")}
                      className="dash-welcome-ghost-btn"
                    >
                      <Sparkles size={14} />
                      <span>Academic Performance</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate("/complaints")}
                      className="dash-welcome-ghost-btn"
                    >
                      <MessageSquare size={14} />
                      <span>Student Grievances</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate("/lost-found")}
                      className="dash-welcome-pill-btn"
                    >
                      <Search size={14} />
                      <span>{td("Lost & Found Grid")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate("/group-study")}
                      className="dash-welcome-ghost-btn"
                    >
                      <Users size={14} />
                      <span>{td("Join Study Room")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate("/library")}
                      className="dash-welcome-ghost-btn"
                    >
                      <Library size={14} />
                      <span>{td("View Seat Map")}</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="dash-standing-box">
              <span className="dash-standing-val">{isFaculty ? "Data Structures" : "88.4%"}</span>
              <div className="dash-standing-meta">
                <span className="dash-standing-label">{isFaculty ? "CSE-A • B • C • D" : td("Cohort Standing")}</span>
                <span className="dash-standing-status">{isFaculty ? td("80 Enrolled Students") : td("Exam Admittance Safe")}</span>
              </div>
            </div>
          </div>
        </section>

        {/* If Faculty: Dedicated Teacher Management Modules */}
        {isFaculty && (
          <section className="dash-faculty-modules" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "1rem", margin: "1.5rem 0" }}>
            {/* Card 1: Attendance Management */}
            <div style={{ background: "var(--bg-card, #FAF9F6)", border: "1px solid var(--border-color, #D6D0C8)", borderRadius: "16px", padding: "1.5rem", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "1rem", boxShadow: "0 2px 5px rgba(36, 26, 28, 0.06)" }}>
              <div>
                <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "var(--color-success-light, #EBF3ED)", color: "var(--color-success, #4F7A5A)", border: "1px solid var(--border-color, #C8DACD)", borderRadius: "9999px", padding: "4px 10px", fontSize: "11px", fontWeight: "700", marginBottom: "10px" }}>
                  <CheckCircle2 size={12} />
                  <span>{t("nav.attendanceMgmt", "Attendance Management")}</span>
                </div>
                <h3 style={{ fontSize: "1.25rem", fontWeight: "800", color: "var(--text-main, #211D1A)", margin: "0 0 6px 0", fontFamily: "var(--font-serif, serif)" }}>
                  {t("nav.attendanceMgmt", "Attendance Management")}
                </h3>
                <p style={{ fontSize: "13px", color: "var(--text-muted, #8D857D)", margin: 0, lineHeight: 1.5 }}>
                  {t("dashboard.attendanceMgmtDesc", "Manage attendance across CSE-A, CSE-B, CSE-C, and CSE-D for Data Structures. Conduct daily roll calls, view calendar lecture history, and monitor condonation alerts (<75%).")}
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: "12px", borderTop: "1px solid var(--border-color, #E5E0D8)" }}>
                <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--color-success, #4F7A5A)" }}>
                  4 Sections • 18 Lectures Each
                </span>
                <button
                  type="button"
                  onClick={() => navigate("/attendance-management")}
                  style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "var(--color-primary, #3B302A)", color: "#FAF9F6", border: "none", borderRadius: "9999px", padding: "8px 16px", fontSize: "12px", fontWeight: "700", cursor: "pointer" }}
                >
                  <span>{t("dashboard.openAttendance", "Open Attendance")}</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>

            {/* Card 2: Academic Performance */}
            <div style={{ background: "var(--bg-card, #FAF9F6)", border: "1px solid var(--border-color, #D6D0C8)", borderRadius: "16px", padding: "1.5rem", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "1rem", boxShadow: "0 2px 5px rgba(36, 26, 28, 0.06)" }}>
              <div>
                <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "var(--bg-card-subtle, #EFEAE4)", color: "var(--color-primary, #7A4B3A)", border: "1px solid var(--border-color, #D6D0C8)", borderRadius: "9999px", padding: "4px 10px", fontSize: "11px", fontWeight: "700", marginBottom: "10px" }}>
                  <Sparkles size={12} />
                  <span>{t("nav.performance", "Academic Performance")}</span>
                </div>
                <h3 style={{ fontSize: "1.25rem", fontWeight: "800", color: "var(--text-main, #211D1A)", margin: "0 0 6px 0", fontFamily: "var(--font-serif, serif)" }}>
                  {t("nav.performance", "Academic Performance")}
                </h3>
                <p style={{ fontSize: "13px", color: "var(--text-muted, #8D857D)", margin: 0, lineHeight: 1.5 }}>
                  {t("dashboard.performanceDesc", "Review section averages, evaluate student marks (Internal, Mid-Term, End-Term), track grade distribution (A+, A, B, C, F), and identify students needing academic support.")}
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: "12px", borderTop: "1px solid var(--border-color, #E5E0D8)" }}>
                <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--color-primary, #7A4B3A)" }}>
                  80 Students • 78.4% Average
                </span>
                <button
                  type="button"
                  onClick={() => navigate("/academic-performance")}
                  style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "var(--color-primary, #3B302A)", color: "#FAF9F6", border: "none", borderRadius: "9999px", padding: "8px 16px", fontSize: "12px", fontWeight: "700", cursor: "pointer" }}
                >
                  <span>{t("dashboard.openPerformance", "Open Performance")}</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Interactive Attendance Calculator (Requirement 3) */}
        <InteractiveAttendanceCard />

        {/* Quick Metrics Row */}
        <section className="dash-metrics-grid">
          <div className="dash-metric-card">
            <div className="dash-metric-head">
              <span className="dash-metric-label">{td("Safe Bunks")}</span>
              <ShieldCheck size={18} className="dash-metric-icon" />
            </div>
            <span className="dash-metric-number">{td("4 Classes")}</span>
            <span className="dash-metric-sub">{td("Without violating 75%")}</span>
          </div>

          <div className="dash-metric-card">
            <div className="dash-metric-head">
              <span className="dash-metric-label">{td("Library Seats")}</span>
              <Library size={18} className="dash-metric-icon" />
            </div>
            <span className="dash-metric-number">17 / 36</span>
            <span className="dash-metric-sub">{td("Seats currently available")}</span>
          </div>

          <div className="dash-metric-card">
            <div className="dash-metric-head">
              <span className="dash-metric-label">{td("Voucher Rewards")}</span>
              <Compass size={18} className="dash-metric-icon" />
            </div>
            <span className="dash-metric-number">200 {td("Pts")}</span>
            <span className="dash-metric-sub">{td("1,000 pts = Cafe voucher")}</span>
          </div>

          <div className="dash-metric-card">
            <div className="dash-metric-head">
              <span className="dash-metric-label">{td("Study Rooms")}</span>
              <Users size={18} className="dash-metric-icon" />
            </div>
            <span className="dash-metric-number">{td("3 Active")}</span>
            <span className="dash-metric-sub">{td("Synced live peer rooms")}</span>
          </div>
        </section>

        {/* Core 6 Modules Grid */}
        <section>
          <div className="dash-section-head">
            <div>
              <h2 className="dash-section-title">{td("Campus Operating Pillars")}</h2>
              <p className="dash-section-desc">
                {td("Integrated modules providing full control over your academic journey.")}
              </p>
            </div>
          </div>

          <div className="dash-modules-grid">
            {modules.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.id}
                  className="dash-module-card"
                  onClick={() => navigate(mod.route)}
                  role="button"
                  tabIndex={0}
                >
                  <div>
                    <div className="dash-mod-head">
                      <div className="dash-mod-icon-halo">
                        <Icon size={20} />
                      </div>
                      <span className="dash-mod-tag">{mod.tag}</span>
                    </div>

                    <div className="dash-mod-body">
                      <h3 className="dash-mod-title">{mod.title}</h3>
                      <p className="dash-mod-desc">{mod.description}</p>
                    </div>
                  </div>

                  <div className="dash-mod-footer">
                    <span className="dash-mod-stat">{mod.stat}</span>
                    <span className="dash-mod-link">
                      <span>{mod.btnText}</span>
                      <ArrowRight size={13} />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Timetable Schedule & Campus Announcements */}
        <section className="dash-bottom-grid">
          {/* Today's Timetable */}
          <div className="dash-panel-card">
            <div className="dash-panel-head">
              <h3 className="dash-panel-title">{t("dashboard.todaySchedule", "Today's Class Schedule")}</h3>
              <span className="dash-panel-pill">{t("dashboard.termSchedulePill", "Tuesday • Term 2026")}</span>
            </div>

            <div className="dash-schedule-list">
              {todayClasses.map((cls, idx) => (
                <div key={idx} className="dash-schedule-row">
                  <div className="dash-schedule-left">
                    <div className="dash-schedule-time">
                      <Clock size={13} />
                      <span>{cls.time}</span>
                    </div>
                    <div className="dash-schedule-info">
                      <span className="dash-schedule-subject">
                        {td(cls.subject)} ({cls.code})
                      </span>
                      <span className="dash-schedule-details">
                        {cls.faculty} • {td(cls.room)}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`dash-schedule-status ${
                      cls.status === "Attended"
                        ? "status-attended"
                        : "status-upcoming"
                    }`}
                  >
                    {cls.status === "Attended"
                      ? t("common.present", "Attended")
                      : t("common.upcoming", "Upcoming")}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Institutional Bulletins */}
          <div className="dash-panel-card">
            <div className="dash-panel-head">
              <h3 className="dash-panel-title">{t("dashboard.campusBulletins", "Campus Bulletins")}</h3>
              <span className="dash-panel-pill">{t("dashboard.verifiedPill", "Verified")}</span>
            </div>

            <div className="dash-schedule-list">
              {notices.map((n, idx) => (
                <div key={idx} className="dash-notif-item">
                  <span className="dash-notif-tag">{td(n.tag)}</span>
                  <span className="dash-notif-item-title">{td(n.title)}</span>
                  <span className="dash-notif-date">{td(n.date)}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
