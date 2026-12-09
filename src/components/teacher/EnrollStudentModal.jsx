import { useState, useEffect } from "react";
import { UserPlus, X, Check, Mail, Phone, Hash, User, GraduationCap, AlertCircle } from "lucide-react";
import {
  addStudentToAttendanceRegister,
  canonicalizeClassId,
  fetchClassesFromSupabase,
  validateOptionalEmail
} from "../../services/attendanceService";

export default function EnrollStudentModal({
  isOpen,
  onClose,
  defaultClassId = "CSE-A",
  onEnrolled
}) {
  const [name, setName] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [selectedClassOverride, setSelectedClassOverride] = useState(null);
  const classId = selectedClassOverride ?? canonicalizeClassId(defaultClassId);
  const setClassId = (val) => setSelectedClassOverride(val);
  const [classOptions, setClassOptions] = useState([
    { id: "CSE-A", name: "CSE Section A", section: "Section A" },
    { id: "CSE-B", name: "CSE Section B", section: "Section B" },
    { id: "CSE-C", name: "CSE Section C", section: "Section C" },
    { id: "CSE-D", name: "CSE Section D", section: "Section D" }
  ]);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    fetchClassesFromSupabase()
      .then((rows) => {
        if (Array.isArray(rows) && rows.length > 0) {
          setClassOptions(rows);
        }
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Please provide Student Full Name.");
      return;
    }

    let validEmail;
    try {
      validEmail = validateOptionalEmail(email);
    } catch (err) {
      setError(err.message);
      return;
    }

    setIsSaving(true);
    try {
      const result = await addStudentToAttendanceRegister({
        name: name.trim(),
        rollNo: rollNo.trim() || null,
        email: validEmail,
        phone: phone.trim() || null,
        classId: canonicalizeClassId(classId)
      });

      if (onEnrolled) {
        onEnrolled(
          { id: result.studentId, name: name.trim(), email: validEmail },
          result.classId
        );
      }
      setName("");
      setRollNo("");
      setEmail("");
      setPhone("");
      onClose();
    } catch (err) {
      setError(err.message || "Failed to enroll student in Attendance Register.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="att-modal-overlay">
      <div className="att-modal-window" style={{ maxWidth: "34rem" }}>
        <div
          className="att-modal-header"
          style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <div
              style={{
                width: "2.25rem",
                height: "2.25rem",
                borderRadius: "8px",
                background: "rgba(255, 255, 255, 0.2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}
            >
              <UserPlus size={18} color="#FFFFFF" />
            </div>
            <div>
              <h2 style={{ fontSize: "1.15rem", fontWeight: 800, margin: 0, color: "#FFFFFF" }}>
                Enroll New Student
              </h2>
              <p style={{ fontSize: "0.75rem", margin: "2px 0 0", color: "rgba(255, 255, 255, 0.85)" }}>
                Adds student directly to the shared Attendance Register &amp; assignment eligibility list.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            style={{ background: "none", border: "none", color: "#FFFFFF", cursor: "pointer", opacity: 0.85 }}
          >
            <X size={20} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          style={{ padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          {error && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "0.6rem 0.85rem",
                borderRadius: "8px",
                background: "var(--error-bg, rgba(140, 42, 62, 0.15))",
                border: "1px solid var(--error-border, #ECCBCB)",
                color: "var(--error, #8C2A3E)",
                fontSize: "12px",
                fontWeight: 600
              }}
            >
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label style={{ display: "block", fontSize: "11.5px", fontWeight: 700, marginBottom: "4px" }}>
              Full Student Name *
            </label>
            <div style={{ position: "relative" }}>
              <User size={15} style={{ position: "absolute", left: "10px", top: "12px", opacity: 0.5 }} />
              <input
                type="text"
                placeholder="e.g. Aarav Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 10px 9px 34px",
                  borderRadius: "8px",
                  border: "1px solid var(--light-border, #D6D0C8)",
                  fontSize: "13px",
                  outline: "none"
                }}
                required
              />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <div>
              <label style={{ display: "block", fontSize: "11.5px", fontWeight: 700, marginBottom: "4px" }}>
                Roll Number (Auto if blank)
              </label>
              <div style={{ position: "relative" }}>
                <Hash size={15} style={{ position: "absolute", left: "10px", top: "12px", opacity: 0.5 }} />
                <input
                  type="text"
                  placeholder="e.g. 421"
                  value={rollNo}
                  onChange={(e) => setRollNo(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "9px 10px 9px 34px",
                    borderRadius: "8px",
                    border: "1px solid var(--light-border, #D6D0C8)",
                    fontSize: "13px",
                    outline: "none"
                  }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11.5px", fontWeight: 700, marginBottom: "4px" }}>
                Assign Class Section *
              </label>
              <div style={{ position: "relative" }}>
                <GraduationCap size={15} style={{ position: "absolute", left: "10px", top: "12px", opacity: 0.5 }} />
                <select
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "9px 10px 9px 34px",
                    borderRadius: "8px",
                    border: "1px solid var(--light-border, #D6D0C8)",
                    fontSize: "13px",
                    outline: "none"
                  }}
                >
                  {classOptions.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.id} • {cls.section || cls.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <div>
              <label style={{ display: "block", fontSize: "11.5px", fontWeight: 700, marginBottom: "4px" }}>
                Verified Email (Optional)
              </label>
              <div style={{ position: "relative" }}>
                <Mail size={15} style={{ position: "absolute", left: "10px", top: "12px", opacity: 0.5 }} />
                <input
                  type="email"
                  placeholder="Leave blank if unregistered"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "9px 10px 9px 34px",
                    borderRadius: "8px",
                    border: "1px solid var(--light-border, #D6D0C8)",
                    fontSize: "13px",
                    outline: "none"
                  }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11.5px", fontWeight: 700, marginBottom: "4px" }}>
                Contact Phone (Optional)
              </label>
              <div style={{ position: "relative" }}>
                <Phone size={15} style={{ position: "absolute", left: "10px", top: "12px", opacity: 0.5 }} />
                <input
                  type="tel"
                  placeholder="+91 ..."
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "9px 10px 9px 34px",
                    borderRadius: "8px",
                    border: "1px solid var(--light-border, #D6D0C8)",
                    fontSize: "13px",
                    outline: "none"
                  }}
                />
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              alignItems: "center",
              gap: "10px",
              paddingTop: "1rem",
              borderTop: "1px solid var(--light-border, #E5E0D8)",
              marginTop: "0.5rem"
            }}
          >
            <button
              type="button"
              onClick={onClose}
              className="unisphere-btn unisphere-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="unisphere-btn unisphere-btn-primary"
            >
              <Check size={16} />
              <span>{isSaving ? "Enrolling..." : "Confirm & Enroll Student"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
