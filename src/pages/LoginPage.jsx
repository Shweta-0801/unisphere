import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  GraduationCap,
  CalendarCheck,
  Search,
  BookOpen,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Lock,
  Mail,
  User,
  Hash,
  KeyRound,
  CheckCircle2,
  Eye,
  EyeOff,
  AlertCircle,
  Briefcase
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { getPublicRegistrationClasses } from "../services/authService";
import ThemeToggle from "../components/common/ThemeToggle";
import LanguageSelector from "../components/common/LanguageSelector";
import "./Auth.css";

export default function LoginPage({ initialMode = "login" }) {
  const { t, td } = useLanguage();
  const [searchParams] = useSearchParams();
  const queryMode = searchParams.get("mode");
  const roleParam = searchParams.get("role") || "student";
  const navigate = useNavigate();
  const {
    user,
    isAuthenticated,
    loginWithPassword,
    registerStudent,
    registerFaculty,
    finishPasswordReset,
    demoLogin
  } = useAuth();

  // Redirect already signed-in user to their role portal
  useEffect(() => {
    if (isAuthenticated) {
      navigate(user?.role === "Faculty" ? "/teacher/dashboard" : "/dashboard", { replace: true });
    }
  }, [isAuthenticated, user?.role, navigate]);

  // Mode: "login" | "register" | "forgot"
  const routeKey = `${queryMode || ""}:${initialMode || ""}`;
  const [modeOverride, setModeOverride] = useState({ key: routeKey, mode: null });
  const activeOverride = modeOverride.key === routeKey ? modeOverride.mode : null;
  const mode =
    activeOverride ||
    (queryMode === "register" || initialMode === "register"
      ? "register"
      : queryMode === "forgot"
      ? "forgot"
      : "login");
  const setMode = (nextMode) => setModeOverride({ key: routeKey, mode: nextMode });

  // Form Fields
  const [name, setName] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [department, setDepartment] = useState("Computer Science & Engineering");
  const [semester, setSemester] = useState("4th Semester");
  const [classId, setClassId] = useState("CSE-A");
  const [availableClasses, setAvailableClasses] = useState([
    { id: "CSE-A", name: "CSE Section A", section: "Section A" },
    { id: "CSE-B", name: "CSE Section B", section: "Section B" },
    { id: "CSE-C", name: "CSE Section C", section: "Section C" },
    { id: "CSE-D", name: "CSE Section D", section: "Section D" }
  ]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Forgot Password State
  const [forgotStep, setForgotStep] = useState(1);
  const [resetEmail, setResetEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [notification, setNotification] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    getPublicRegistrationClasses()
      .then((rows) => {
        if (Array.isArray(rows) && rows.length > 0) {
          setAvailableClasses(rows);
          setClassId((prev) => (rows.some((c) => c.id === prev) ? prev : rows[0].id));
        }
      })
      .catch(() => {});
  }, []);

  const showToast = (msg, isError = false) => {
    if (isError) {
      setErrorMsg(msg);
      setTimeout(() => setErrorMsg(""), 5000);
    } else {
      setNotification(msg);
      setTimeout(() => setNotification(null), 5000);
    }
  };

  // Handle Login Submit (Local Demo Auth)
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      showToast("Please enter your campus email / roll number and password.", true);
      return;
    }

    setIsSubmitting(true);
    try {
      const requestedRole = roleParam === "faculty" ? "Faculty" : "Student";
      const profile = await loginWithPassword(email.trim(), password, requestedRole);
      showToast(`Signed in to local demo session as ${profile.name}!`);
      navigate(profile?.role === "Faculty" ? "/teacher/dashboard" : "/dashboard");
    } catch (err) {
      showToast(err?.message || "Unable to sign in.", true);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Register Submit (Local Demo Auth — stores salted SHA-256 hash, never plaintext)
  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

    if (!name.trim()) {
      showToast("Please enter your full name.", true);
      return;
    }

    if (!rollNo.trim()) {
      showToast(
        `Please enter your ${
          roleParam === "faculty" ? "Faculty ID / Cabin Code" : "student roll / ID number"
        }.`,
        true
      );
      return;
    }

    if (!email.trim() || !emailPattern.test(email.trim())) {
      showToast("Please enter a valid email address.", true);
      return;
    }

    if (password.length < 6) {
      showToast("Password must be at least 6 characters long.", true);
      return;
    }

    if (password !== confirmPassword) {
      showToast("Passwords do not match.", true);
      return;
    }

    setIsSubmitting(true);
    try {
      if (roleParam === "faculty") {
        await registerFaculty({
          name: name.trim(),
          rollNoText: rollNo.trim(),
          email: email.trim(),
          password,
          department
        });
        showToast("Faculty demo profile created! Welcome to UniSphere.");
        navigate("/teacher/dashboard");
      } else {
        await registerStudent({
          name: name.trim(),
          rollNoText: rollNo.trim(),
          email: email.trim(),
          password,
          department,
          semester,
          classId
        });
        showToast(`Student demo account created (${classId})! Welcome to UniSphere.`);
        navigate("/dashboard");
      }
    } catch (err) {
      showToast(err?.message || "Failed to create demo account.", true);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Forgot Password Step 1
  const handleSendOtp = (e) => {
    e.preventDefault();
    if (!resetEmail.trim()) {
      showToast("Please enter your campus email or roll number.", true);
      return;
    }
    setForgotStep(2);
    setOtpCode("482910");
    showToast("Demo recovery code ready (482910). Enter your new password below.");
  };

  // Handle Forgot Password Step 2
  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (otpCode !== "482910" && otpCode.length < 4) {
      showToast("Invalid demo verification code (use 482910).", true);
      return;
    }
    if (newPassword.length < 6) {
      showToast("New password must be at least 6 characters.", true);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      showToast("Passwords do not match.", true);
      return;
    }

    setIsSubmitting(true);
    try {
      const profile = await finishPasswordReset(resetEmail.trim(), newPassword);
      showToast("Password updated cleanly! Signed into your local demo account.");
      navigate(profile?.role === "Faculty" ? "/teacher/dashboard" : "/dashboard");
    } catch (err) {
      showToast(err?.message || "Failed to update demo password.", true);
    } finally {
      setIsSubmitting(false);
    }
  };

  // One-click Demo Access
  const handleDemoAccess = () => {
    const isFaculty = roleParam === "faculty";
    demoLogin(isFaculty ? "Dr. Ananya Sharma" : "Alex Sharma", isFaculty ? "Faculty" : "Student");
    showToast(`Logged in with Demo ${isFaculty ? "Teacher (Dr. Ananya Sharma)" : "Student (Alex Sharma)"} profile.`);
    navigate(isFaculty ? "/teacher/dashboard" : "/dashboard");
  };

  return (
    <div className="auth-page-root">
      {/* Ambient background glow */}
      <div className="auth-ambient-glow">
        <div className="auth-glow-top" />
        <div className="auth-glow-bottom" />
      </div>

      {/* Floating Notification Toast */}
      {notification && (
        <div className="auth-toast auth-toast-success">
          <CheckCircle2 size={16} className="toast-icon-green" />
          <span>{notification}</span>
        </div>
      )}

      {errorMsg && (
        <div className="auth-toast auth-toast-error">
          <AlertCircle size={16} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Top Bar */}
      <header className="auth-header">
        <button
          onClick={() => navigate("/role-selection")}
          className="auth-back-btn"
        >
          <ArrowLeft size={16} />
          <span>{t("auth.backHome", "Change Role / Back")}</span>
        </button>

        <div
          onClick={() => navigate("/")}
          className="auth-brand"
          role="button"
          tabIndex={0}
        >
          <div className="auth-brand-logo">
            <GraduationCap size={18} />
          </div>
          <span className="auth-brand-text">
            UNISPHERE
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <LanguageSelector />
          <ThemeToggle />
        </div>
      </header>

      {/* Center Container: Split Card Layout */}
      <main className="auth-main-container">
        <div className="auth-split-card">
          {/* Left Column: Project Showcase Panel */}
          <div className="auth-showcase-panel">
            <div className="auth-showcase-glow" />

            <div>
              <div className="auth-showcase-pill">
                <Sparkles size={12} className="showcase-sparkle" />
                <span>{td("Unified Campus Ecosystem")}</span>
              </div>

              <h2 className="auth-showcase-title">
                {td("One Portal.")} <br />
                {td("All Campus Services.")}
              </h2>

              <p className="auth-showcase-desc">
                {td("Check course attendance standings, simulate safe bunk buffers, resolve grievances, reserve library seats, or collaborate over semester notes.")}
              </p>
            </div>

            <div className="auth-feature-list">
              <div className="auth-feature-card">
                <div className="auth-feature-icon-wrap">
                  <CalendarCheck size={16} />
                </div>
                <div>
                  <div className="auth-feature-name">{td("Smart Attendance Hub")}</div>
                  <div className="auth-feature-tagline">{td("Formula simulator & safe bunks")}</div>
                </div>
              </div>

              <div className="auth-feature-card">
                <div className="auth-feature-icon-wrap">
                  <Search size={16} />
                </div>
                <div>
                  <div className="auth-feature-name">{td("Lost & Found Network")}</div>
                  <div className="auth-feature-tagline">{td("Interactive campus coordinate map")}</div>
                </div>
              </div>

              <div className="auth-feature-card">
                <div className="auth-feature-icon-wrap">
                  <BookOpen size={16} />
                </div>
                <div>
                  <div className="auth-feature-name">{td("Notes & Group Study")}</div>
                  <div className="auth-feature-tagline">{td("6-page preview & live peer rooms")}</div>
                </div>
              </div>
            </div>

            <div className="auth-showcase-footer">
              <ShieldCheck size={14} className="showcase-shield" />
              <span>{td("College Demo Mode • Local Persistence")}</span>
            </div>
          </div>

          {/* Right Column: Interactive Forms */}
          <div className="auth-form-panel">
            {/* Active Role Identifier Pill */}
            <div className="auth-role-header-banner">
              <div className="role-indicator-wrap">
                {roleParam === "faculty" ? (
                  <Briefcase size={14} className="role-header-icon" />
                ) : (
                  <GraduationCap size={14} className="role-header-icon" />
                )}
                <span className="role-header-text">
                  {roleParam === "faculty"
                    ? t("auth.facultyTab", "Faculty Member Portal")
                    : t("auth.studentTab", "Student Portal")}
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <button
                  type="button"
                  onClick={() =>
                    navigate(roleParam === "faculty" ? "/login?role=student" : "/login?role=faculty")
                  }
                  className="role-switch-link"
                >
                  {roleParam === "faculty" ? td("Student Login") : td("Faculty Login")}
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/role-selection")}
                  className="role-switch-link"
                >
                  {td("Switch Identity")}
                </button>
              </div>
            </div>

            <div className="faculty-notice-box">
              <AlertCircle size={14} className="faculty-notice-icon" />
              <span>
                {roleParam === "faculty"
                  ? td("College Demo Mode (Faculty): Session & portal records persist locally in browser storage; assignment emails dispatch via Resend Edge Function.")
                  : td("College Demo Mode (Student): Local demonstration session with hashed local credentials (not production auth).")}
              </span>
            </div>

            {/* Mode Switcher Tabs (Login vs Register) */}
            {mode !== "forgot" ? (
              <div className="auth-tabs-toggle">
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className={`auth-tab-btn ${mode === "login" ? "active" : ""}`}
                >
                  {t("auth.signIn", "Sign In")}
                </button>
                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className={`auth-tab-btn ${mode === "register" ? "active" : ""}`}
                >
                  {t("auth.register", "Create Account")}
                </button>
              </div>
            ) : (
              <div className="auth-forgot-bar">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setForgotStep(1);
                  }}
                  className="auth-link-btn"
                >
                  <ArrowLeft size={14} /> {td("Back to Sign In")}
                </button>
                <span className="auth-badge-subtle">
                  {td("Password Recovery")}
                </span>
              </div>
            )}

            {/* ================= MODE: LOGIN ================= */}
            {mode === "login" && (
              <div>
                <div>
                  <h1 className="auth-title">{t("auth.welcome", "Welcome Back")}</h1>
                  <p className="auth-subtitle">
                    {td("Enter your campus credentials to access your unified dashboard.")}
                  </p>
                </div>

                <form onSubmit={handleLoginSubmit} className="auth-form">
                  <div className="auth-field">
                    <label className="auth-label">{td("Campus Email / Roll No")}</label>
                    <div className="auth-input-container">
                      <div className="auth-input-icon">
                        <Mail size={16} />
                      </div>
                      <input
                        type="text"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={
                          roleParam === "faculty"
                            ? "e.g. ananya.sharma@unisphere.edu"
                            : "e.g. aarav@gmail.com or 101"
                        }
                        className="auth-input"
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-field">
                    <div className="auth-field-header">
                      <label className="auth-label auth-label-inline">{t("auth.passwordLabel", "Password")}</label>
                      <button
                        type="button"
                        onClick={() => {
                          setResetEmail(email);
                          setMode("forgot");
                        }}
                        className="auth-link-btn"
                      >
                        {t("auth.forgotPassword", "Forgot password?")}
                      </button>
                    </div>
                    <div className="auth-input-container">
                      <div className="auth-input-icon">
                        <Lock size={16} />
                      </div>
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="auth-input auth-input-password"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="auth-toggle-pwd-btn"
                        aria-label="Toggle password visibility"
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <button type="submit" disabled={isSubmitting} className="auth-primary-btn">
                    <span>
                      {isSubmitting
                        ? td("Signing In...")
                        : t("auth.submitSignIn", "Sign In to Dashboard")}
                    </span>
                    <ArrowRight size={16} />
                  </button>
                </form>

                {/* Demo Quick Access */}
                <div className="auth-demo-section">
                  <p className="auth-demo-text">{td("Testing without entering credentials?")}</p>
                  <button
                    type="button"
                    onClick={handleDemoAccess}
                    className="auth-demo-btn"
                  >
                    <Sparkles size={14} className="demo-sparkle" />
                    <span>
                      {roleParam === "faculty"
                        ? td("Quick Demo Teacher Access (Dr. Ananya Sharma)")
                        : td("Quick Demo Student Access (Alex Sharma)")}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* ================= MODE: REGISTER ================= */}
            {mode === "register" && (
              <div>
                <div>
                  <h1 className="auth-title">
                    {roleParam === "faculty"
                      ? td("Create Faculty Account")
                      : td("Create Student Account")}
                  </h1>
                  <p className="auth-subtitle">
                    {roleParam === "faculty"
                      ? td("Enter your details to create a local faculty demo profile.")
                      : td("Enter your details to enroll a local student demo profile.")}
                  </p>
                </div>

                <form onSubmit={handleRegisterSubmit} className="auth-form compact">
                  <div className="auth-grid-2">
                    <div className="auth-field">
                      <label className="auth-label">
                        {roleParam === "faculty" ? td("Full Name (e.g. Dr. Rajesh Verma) *") : td("Full Name *")}
                      </label>
                      <div className="auth-input-container">
                        <div className="auth-input-icon">
                          <User size={15} />
                        </div>
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={roleParam === "faculty" ? "e.g. Dr. Rajesh Verma" : "e.g. Aarav Sharma"}
                          className="auth-input sm"
                          required
                        />
                      </div>
                    </div>

                    <div className="auth-field">
                      <label className="auth-label">
                        {roleParam === "faculty" ? td("Faculty ID / Cabin Code *") : td("Student Roll No *")}
                      </label>
                      <div className="auth-input-container">
                        <div className="auth-input-icon">
                          <Hash size={15} />
                        </div>
                        <input
                          type="text"
                          value={rollNo}
                          onChange={(e) => setRollNo(e.target.value)}
                          placeholder={roleParam === "faculty" ? "e.g. FAC-CSE-104" : "e.g. 101 or 2024-CSE-101"}
                          className="auth-input sm"
                          required
                        />
                      </div>
                    </div>
                  </div>

                  <div className={roleParam === "faculty" ? "auth-field" : "auth-grid-2"}>
                    <div className="auth-field">
                      <label className="auth-label">{td("Department")}</label>
                      <select
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="auth-select"
                      >
                        <option value="Computer Science & Engineering">{td("CSE (Computer Science)")}</option>
                        <option value="Information Technology">{td("IT (Information Tech)")}</option>
                        <option value="Electronics & Communication">{td("ECE (Electronics)")}</option>
                        <option value="Mechanical Engineering">{td("Mechanical Eng")}</option>
                        <option value="Electrical Engineering">{td("Electrical Eng")}</option>
                        <option value="Civil Engineering">{td("Civil Eng")}</option>
                      </select>
                    </div>

                    {roleParam !== "faculty" && (
                      <div className="auth-field">
                        <label className="auth-label">{td("Class / Group Section *")}</label>
                        <select
                          value={classId}
                          onChange={(e) => setClassId(e.target.value)}
                          className="auth-select"
                          required
                        >
                          {availableClasses.map((cls) => (
                            <option key={cls.id} value={cls.id}>
                              {cls.id} • {cls.section || cls.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {roleParam !== "faculty" && (
                    <div className="auth-field">
                      <label className="auth-label">{td("Semester")}</label>
                      <select
                        value={semester}
                        onChange={(e) => setSemester(e.target.value)}
                        className="auth-select"
                      >
                        <option value="1st Semester">{td("1st Semester")}</option>
                        <option value="2nd Semester">{td("2nd Semester")}</option>
                        <option value="3rd Semester">{td("3rd Semester")}</option>
                        <option value="4th Semester">{td("4th Semester")}</option>
                        <option value="5th Semester">{td("5th Semester")}</option>
                        <option value="6th Semester">{td("6th Semester")}</option>
                        <option value="7th/8th Semester">{td("7th / 8th Semester")}</option>
                      </select>
                    </div>
                  )}

                  <div className="auth-field">
                    <label className="auth-label">{td("Email Address *")}</label>
                    <div className="auth-input-container">
                      <div className="auth-input-icon">
                        <Mail size={15} />
                      </div>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@domain.com"
                        className="auth-input sm"
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-grid-2">
                    <div className="auth-field">
                      <label className="auth-label">{td("Password *")}</label>
                      <div className="auth-input-container">
                        <input
                          type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="auth-input sm auth-input-password"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="auth-toggle-pwd-btn"
                          aria-label="Toggle password visibility"
                        >
                          {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                    </div>
                    <div className="auth-field">
                      <label className="auth-label">{td("Confirm Password *")}</label>
                      <div className="auth-input-container">
                        <input
                          type={showConfirmPassword ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••"
                          className="auth-input sm auth-input-password"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="auth-toggle-pwd-btn"
                          aria-label="Toggle password visibility"
                        >
                          {showConfirmPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <button type="submit" disabled={isSubmitting} className="auth-primary-btn sm">
                    <span>
                      {isSubmitting
                        ? td("Creating Account...")
                        : td("Complete Enrollment & Enter Portal")}
                    </span>
                    <ArrowRight size={15} />
                  </button>
                </form>
              </div>
            )}

            {/* ================= MODE: FORGOT PASSWORD ================= */}
            {mode === "forgot" && (
              <div>
                <div>
                  <h1 className="auth-title">{td("Reset Password")}</h1>
                  <p className="auth-subtitle">
                    {forgotStep === 1
                      ? td("Enter your campus email or roll number to start demo recovery.")
                      : td("Use the demo verification code below to choose a new password.")}
                  </p>
                </div>

                {forgotStep === 1 ? (
                  <form onSubmit={handleSendOtp} className="auth-form">
                    <div className="auth-field">
                      <label className="auth-label">{td("Registered Campus Email / Roll No")}</label>
                      <div className="auth-input-container">
                        <div className="auth-input-icon">
                          <Mail size={16} />
                        </div>
                        <input
                          type="text"
                          value={resetEmail}
                          onChange={(e) => setResetEmail(e.target.value)}
                          placeholder="e.g. student@unisphere.edu"
                          className="auth-input"
                          required
                        />
                      </div>
                    </div>

                    <button type="submit" className="auth-primary-btn">
                      <span>{td("Send Recovery Code")}</span>
                      <ArrowRight size={16} />
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleResetPasswordSubmit} className="auth-form">
                    <div className="auth-info-card">
                      <span>{td("Demo recovery initialized for:")} </span>
                      <strong>{resetEmail || "your account"}</strong>
                      <div className="auth-info-hint">
                        💡 {td("Test helper: Demo OTP is")} <strong>482910</strong>
                      </div>
                    </div>

                    <div className="auth-field">
                      <label className="auth-label">{td("6-Digit Verification Code")}</label>
                      <div className="auth-input-container">
                        <div className="auth-input-icon">
                          <KeyRound size={16} />
                        </div>
                        <input
                          type="text"
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                          placeholder="482910"
                          className="auth-input code-input"
                          required
                        />
                      </div>
                    </div>

                    <div className="auth-grid-2">
                      <div className="auth-field">
                        <label className="auth-label">{td("New Password")}</label>
                        <input
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="••••••••"
                          className="auth-input sm no-icon"
                          required
                        />
                      </div>
                      <div className="auth-field">
                        <label className="auth-label">{td("Confirm New Password")}</label>
                        <input
                          type="password"
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          placeholder="••••••••"
                          className="auth-input sm no-icon"
                          required
                        />
                      </div>
                    </div>

                    <button type="submit" disabled={isSubmitting} className="auth-primary-btn">
                      <span>{isSubmitting ? td("Updating...") : td("Update Password & Log In")}</span>
                      <ArrowRight size={16} />
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Footer Strip */}
      <footer className="auth-footer">
        <span>{td("UNISPHERE Academic Suite • College Demo Operating System")}</span>
      </footer>
    </div>
  );
}
