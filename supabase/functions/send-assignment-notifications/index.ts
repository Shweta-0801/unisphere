const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const MAX_STUDENTS_PER_REQUEST = 500;

interface IncomingStudent {
  id?: string | number;
  rollNo?: string | number;
  name?: string;
  email?: string | null;
  emailIsDemo?: boolean;
  alreadySent?: boolean;
}

interface IncomingAssignment {
  id?: string;
  title?: string;
  description?: string;
  subjectName?: string;
  subjectShort?: string;
  teacherName?: string;
  classId?: string;
  classLabel?: string;
  publishDate?: string;
  deadline?: string;
  maxMarks?: number | string | null;
  status?: string;
  attachments?: Array<{
    fileName?: string;
    file_name?: string;
    fileSizeBytes?: number;
    file_size_bytes?: number;
  }>;
}

function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}

function formatBytesLabel(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function buildEmailBodies(assignment: {
  title: string;
  subjectName: string;
  teacherName: string;
  description: string;
  classLabel: string;
  publishDate: string;
  deadline: string;
  maxMarks: number | null;
  attachmentSummary: string | null;
  portalUrl: string;
}) {
  const maxMarksLineText =
    assignment.maxMarks !== null && assignment.maxMarks !== undefined
      ? `- Maximum Marks: ${assignment.maxMarks}\n`
      : "";
  const attachmentLineText = assignment.attachmentSummary
    ? `- Attachment(s): ${assignment.attachmentSummary}\n`
    : "";

  const text = `Dear Student,

Your teacher has published a new assignment on UniSphere.

Assignment Details:
- Assignment Title: ${assignment.title}
- Subject: ${assignment.subjectName}
- Teacher's Name: ${assignment.teacherName}
- Target Batch / Class: ${assignment.classLabel}
- Description: ${assignment.description}
- Publishing Date: ${assignment.publishDate}
- Submission Deadline: ${assignment.deadline}
${maxMarksLineText}${attachmentLineText}
Please open your UniSphere Student Portal to view the assignment:
${assignment.portalUrl}

Regards,
UniSphere Academic Notifications`;

  const maxMarksHtml =
    assignment.maxMarks !== null && assignment.maxMarks !== undefined
      ? `<li><strong>Maximum Marks:</strong> ${escapeHtml(String(assignment.maxMarks))}</li>`
      : "";
  const attachmentHtml = assignment.attachmentSummary
    ? `<li><strong>Attachment(s):</strong> ${escapeHtml(assignment.attachmentSummary)}</li>`
    : "";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #2a2126; line-height: 1.6; max-width: 600px;">
      <div style="background: #542d3a; color: #faf6f0; padding: 14px 18px; border-radius: 8px 8px 0 0;">
        <div style="font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.85;">UniSphere Academic Portal</div>
        <div style="font-size: 16px; font-weight: 700; margin-top: 2px;">New Assignment Published</div>
      </div>
      <div style="border: 1px solid #e6ddd3; border-top: none; padding: 18px; border-radius: 0 0 8px 8px; background: #ffffff;">
        <p style="margin-top: 0;">Dear Student,</p>
        <p>Your teacher has published a new assignment on <strong>UniSphere</strong>.</p>
        <div style="background: #f7f3ef; border-left: 4px solid #542d3a; padding: 14px 18px; border-radius: 6px; margin: 16px 0;">
          <p style="margin: 0 0 8px 0; font-weight: 600; color: #542d3a;">Assignment Details:</p>
          <ul style="margin: 0; padding-left: 18px;">
            <li><strong>Assignment Title:</strong> ${escapeHtml(assignment.title)}</li>
            <li><strong>Subject:</strong> ${escapeHtml(assignment.subjectName)}</li>
            <li><strong>Teacher's Name:</strong> ${escapeHtml(assignment.teacherName)}</li>
            <li><strong>Target Batch / Class:</strong> ${escapeHtml(assignment.classLabel)}</li>
            <li><strong>Description:</strong> ${escapeHtml(assignment.description)}</li>
            <li><strong>Publishing Date:</strong> ${escapeHtml(assignment.publishDate)}</li>
            <li><strong>Submission Deadline:</strong> ${escapeHtml(assignment.deadline)}</li>
            ${maxMarksHtml}
            ${attachmentHtml}
          </ul>
        </div>
        <p>Please open your <strong>UniSphere Student Portal</strong> to view the assignment details${assignment.attachmentSummary ? " and download attachments" : ""}.</p>
        <p style="margin: 18px 0;">
          <a href="${escapeHtml(assignment.portalUrl)}" style="display: inline-block; background: #542d3a; color: #faf6f0; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-weight: 600;">
            Open Student Assignments Portal
          </a>
        </p>
        <p style="margin-top: 20px; margin-bottom: 0;">Regards,<br /><strong>UniSphere Academic Notifications</strong></p>
      </div>
    </div>
  `.trim();

  return { text, html };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const clientApiKey = (req.headers.get("apikey") || "").trim();
  const authHeader = (req.headers.get("authorization") || "").trim();
  if (!clientApiKey && !authHeader) {
    return jsonResponse({ error: "Missing required API key or authorization header." }, 401);
  }

  const allowedOriginsRaw = (Deno.env.get("ALLOWED_ORIGINS") || "").trim();
  const requestOriginHeader = (req.headers.get("origin") || "").replace(/\/$/, "");
  if (allowedOriginsRaw) {
    const allowedOrigins = allowedOriginsRaw
      .split(",")
      .map((entry) => entry.trim().replace(/\/$/, ""))
      .filter(Boolean);
    if (!requestOriginHeader || !allowedOrigins.includes(requestOriginHeader)) {
      return jsonResponse({ error: "Origin not allowed for email notifications." }, 403);
    }
  }

  try {
    const resendApiKey = (Deno.env.get("RESEND_API_KEY") || "").trim();
    const resendFromEmail =
      (Deno.env.get("RESEND_FROM_EMAIL") || "").trim() ||
      "Unisphere Notifications <onboarding@resend.dev>";
    const rawDemoRecipient = (Deno.env.get("DEMO_EMAIL_RECIPIENT") || "").trim();
    const demoRecipient = EMAIL_REGEX.test(rawDemoRecipient) ? rawDemoRecipient : null;

    const configuredPortalBase = (Deno.env.get("SITE_URL") || Deno.env.get("APP_URL") || "").replace(
      /\/$/,
      ""
    );
    const requestOrigin = (req.headers.get("origin") || "").replace(/\/$/, "");
    const portalBaseUrl = configuredPortalBase || requestOrigin || "https://unisphere.vercel.app";
    const portalUrl = `${portalBaseUrl}/assignments`;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return jsonResponse({ error: "Invalid JSON request body." }, 400);
    }

    const rawAssignment = (body.assignment || {}) as IncomingAssignment;
    const rawStudents = Array.isArray(body.students) ? (body.students as IncomingStudent[]) : null;
    const retryFailedOnly = Boolean(body.retryFailedOnly);

    const assignmentId = typeof rawAssignment.id === "string" ? rawAssignment.id.trim() : "";
    const title = typeof rawAssignment.title === "string" ? rawAssignment.title.trim() : "";
    const classId = typeof rawAssignment.classId === "string" ? rawAssignment.classId.trim() : "";
    const status = typeof rawAssignment.status === "string" ? rawAssignment.status.trim().toLowerCase() : "published";

    if (!title || title.length > 250) {
      return jsonResponse({ error: "Valid assignment title is required (1-250 chars)." }, 400);
    }
    if (!classId || classId.length > 60) {
      return jsonResponse({ error: "Valid assignment classId is required." }, 400);
    }
    if (status !== "published" && status !== "active") {
      return jsonResponse(
        { error: "Draft or archived assignments do not trigger email notifications." },
        400
      );
    }
    if (!rawStudents) {
      return jsonResponse({ error: "students array is required." }, 400);
    }
    if (rawStudents.length > MAX_STUDENTS_PER_REQUEST) {
      return jsonResponse(
        { error: `Too many recipients in one batch (max ${MAX_STUDENTS_PER_REQUEST}).` },
        400
      );
    }

    const subjectName =
      typeof rawAssignment.subjectName === "string" && rawAssignment.subjectName.trim()
        ? rawAssignment.subjectName.trim()
        : "Course Assignment";
    const teacherName =
      typeof rawAssignment.teacherName === "string" && rawAssignment.teacherName.trim()
        ? rawAssignment.teacherName.trim()
        : "UniSphere Faculty";
    const description =
      typeof rawAssignment.description === "string" && rawAssignment.description.trim()
        ? rawAssignment.description.trim()
        : "Please review the assignment brief in the UniSphere Student Portal.";
    const classLabel =
      typeof rawAssignment.classLabel === "string" && rawAssignment.classLabel.trim()
        ? rawAssignment.classLabel.trim()
        : classId;
    const publishDate =
      typeof rawAssignment.publishDate === "string" && rawAssignment.publishDate.trim()
        ? rawAssignment.publishDate.trim()
        : new Date().toISOString().split("T")[0];
    const deadline =
      typeof rawAssignment.deadline === "string" && rawAssignment.deadline.trim()
        ? rawAssignment.deadline.trim()
        : "See portal";
    const parsedMarks =
      rawAssignment.maxMarks !== null &&
      rawAssignment.maxMarks !== undefined &&
      rawAssignment.maxMarks !== "" &&
      Number.isFinite(Number(rawAssignment.maxMarks))
        ? Number(rawAssignment.maxMarks)
        : null;

    const attachmentNames = Array.isArray(rawAssignment.attachments)
      ? rawAssignment.attachments
          .map((att) => {
            const fname = (att?.fileName || att?.file_name || "").trim();
            if (!fname) return "";
            const sz = formatBytesLabel(att?.fileSizeBytes ?? att?.file_size_bytes);
            return sz ? `${fname} (${sz})` : fname;
          })
          .filter(Boolean)
      : [];
    const attachmentSummary = attachmentNames.length > 0 ? attachmentNames.join(", ") : null;

    const subjectBadge =
      typeof rawAssignment.subjectShort === "string" && rawAssignment.subjectShort.trim()
        ? rawAssignment.subjectShort.trim()
        : subjectName;
    const emailSubject = `New Assignment Published – ${subjectBadge} – UniSphere`;
    const { text: emailText, html: emailHtml } = buildEmailBodies({
      title,
      subjectName,
      teacherName,
      description,
      classLabel,
      publishDate,
      deadline,
      maxMarks: parsedMarks,
      attachmentSummary,
      portalUrl
    });

    const summary = {
      assignmentId,
      classId,
      totalActiveInRegister: 0,
      eligibleWithValidEmailCount: 0,
      sentCount: 0,
      simulatedDemoCount: 0,
      demoRoutedEmailSent: false,
      demoRecipient: demoRecipient || null,
      demoRouteError: null as string | null,
      failedCount: 0,
      alreadySentCount: 0,
      skippedNoEmailCount: 0,
      skippedInvalidEmailCount: 0,
      resendConfigured: Boolean(resendApiKey),
      results: [] as Array<{
        studentId: string | number;
        rollNo: string | number;
        name: string;
        email: string | null;
        routedToEmail: string | null;
        status: "sent" | "failed" | "skipped_no_email" | "skipped_invalid_email" | "simulated_demo";
        providerMessageId: string | null;
        errorMessage: string | null;
        attemptedAt: string;
      }>
    };

    const seenKeys = new Set<string>();
    const demoQueue: Array<{
      id: string | number;
      rollNo: string | number;
      name: string;
      email: string;
    }> = [];

    const nowIso = new Date().toISOString();

    for (const entry of rawStudents) {
      if (!entry || typeof entry !== "object") continue;
      const rollNo = entry.rollNo ?? entry.id ?? "";
      const studentId = entry.id ?? rollNo;
      const dedupKey = String(studentId || rollNo).trim().toLowerCase();
      if (!dedupKey || seenKeys.has(dedupKey)) continue;
      seenKeys.add(dedupKey);

      summary.totalActiveInRegister++;
      const studentName =
        typeof entry.name === "string" && entry.name.trim() ? entry.name.trim() : `Student ${rollNo}`;
      const rawEmail = typeof entry.email === "string" ? entry.email.trim() : "";

      if (entry.alreadySent && !retryFailedOnly) {
        summary.alreadySentCount++;
        summary.eligibleWithValidEmailCount++;
        continue;
      }

      if (!rawEmail) {
        summary.skippedNoEmailCount++;
        summary.results.push({
          studentId,
          rollNo,
          name: studentName,
          email: null,
          routedToEmail: null,
          status: "skipped_no_email",
          providerMessageId: null,
          errorMessage: "Student has no email address in Attendance Register",
          attemptedAt: nowIso
        });
        continue;
      }

      if (!EMAIL_REGEX.test(rawEmail)) {
        summary.skippedInvalidEmailCount++;
        summary.results.push({
          studentId,
          rollNo,
          name: studentName,
          email: rawEmail,
          routedToEmail: null,
          status: "skipped_invalid_email",
          providerMessageId: null,
          errorMessage: "Invalid email address format",
          attemptedAt: nowIso
        });
        continue;
      }

      // Demo placeholder addresses are NEVER emailed directly or marked as real deliveries
      if (entry.emailIsDemo) {
        demoQueue.push({
          id: studentId,
          rollNo,
          name: studentName,
          email: rawEmail
        });
        continue;
      }

      summary.eligibleWithValidEmailCount++;

      if (!resendApiKey) {
        summary.failedCount++;
        summary.results.push({
          studentId,
          rollNo,
          name: studentName,
          email: rawEmail,
          routedToEmail: null,
          status: "failed",
          providerMessageId: null,
          errorMessage: "RESEND_API_KEY secret is not configured in Supabase Edge Functions",
          attemptedAt: nowIso
        });
        continue;
      }

      try {
        const resendRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            from: resendFromEmail,
            to: [rawEmail],
            subject: emailSubject,
            text: `Hello ${studentName},\n\n${emailText}`,
            html: emailHtml
          })
        });

        const resendData = await resendRes.json().catch(() => ({}));
        if (resendRes.ok && resendData?.id) {
          summary.sentCount++;
          summary.results.push({
            studentId,
            rollNo,
            name: studentName,
            email: rawEmail,
            routedToEmail: rawEmail,
            status: "sent",
            providerMessageId: resendData.id,
            errorMessage: null,
            attemptedAt: nowIso
          });
        } else {
          summary.failedCount++;
          summary.results.push({
            studentId,
            rollNo,
            name: studentName,
            email: rawEmail,
            routedToEmail: null,
            status: "failed",
            providerMessageId: null,
            errorMessage: resendData?.message || `Resend HTTP ${resendRes.status}`,
            attemptedAt: nowIso
          });
        }
      } catch (sendErr) {
        summary.failedCount++;
        summary.results.push({
          studentId,
          rollNo,
          name: studentName,
          email: rawEmail,
          routedToEmail: null,
          status: "failed",
          providerMessageId: null,
          errorMessage: sendErr instanceof Error ? sendErr.message : "Network error calling Resend",
          attemptedAt: nowIso
        });
      }
    }

    // Route all demo placeholder students to server-configured DEMO_EMAIL_RECIPIENT
    if (demoQueue.length > 0) {
      demoQueue.sort((a, b) => Number(a.rollNo) - Number(b.rollNo));
      let routedMessageId: string | null = null;
      let demoRouteError: string | null = null;

      if (!demoRecipient) {
        demoRouteError =
          "DEMO_EMAIL_RECIPIENT secret not configured on server; demo notifications recorded without email delivery.";
      } else if (!resendApiKey) {
        demoRouteError = "RESEND_API_KEY secret not configured on server; demo notification could not be sent.";
      } else {
        const studentLinesText = demoQueue
          .map((d) => `- Roll ${d.rollNo}: ${d.name} (${classId}) [Demo: ${d.email}]`)
          .join("\n");

        const studentRowsHtml = demoQueue
          .map(
            (d) =>
              `<tr>
                <td style="padding: 5px 8px; border-bottom: 1px solid #e5dfd9;">${escapeHtml(String(d.rollNo))}</td>
                <td style="padding: 5px 8px; border-bottom: 1px solid #e5dfd9;">${escapeHtml(d.name)}</td>
                <td style="padding: 5px 8px; border-bottom: 1px solid #e5dfd9;">${escapeHtml(classId)}</td>
                <td style="padding: 5px 8px; border-bottom: 1px solid #e5dfd9;">${escapeHtml(d.email)}</td>
              </tr>`
          )
          .join("");

        const demoSubject = `[DEMO] New Assignment Published – ${subjectBadge} – UniSphere (${demoQueue.length} Students in ${classId})`;
        const demoText = `DEMO NOTIFICATION ROUTED TO AUTHORIZED TEST INBOX (${demoRecipient})

This demo email represents assignment notifications for ${demoQueue.length} student(s) using non-deliverable placeholder addresses in ${classLabel}.
No emails were sent to fictional student addresses.

Primary Represented Student: ${demoQueue[0].name} (Roll No: ${demoQueue[0].rollNo}, Class: ${classId})

${emailText}

Represented Demo Students (${demoQueue.length}):
${studentLinesText}`;

        const demoHtml = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #2a2126; line-height: 1.6; max-width: 660px;">
            <div style="background: #fef3c7; border: 1px solid #f59e0b; color: #92400e; padding: 10px 14px; border-radius: 8px; margin-bottom: 16px; font-size: 13px;">
              <strong>Demo Notification Routing:</strong> Routed to <code>${escapeHtml(demoRecipient)}</code> for <strong>${demoQueue.length}</strong> demo placeholder student(s) in <strong>${escapeHtml(classLabel)}</strong>.<br />
              <strong>Primary Represented Student:</strong> ${escapeHtml(demoQueue[0].name)} (Roll No: ${escapeHtml(String(demoQueue[0].rollNo))}, Class: ${escapeHtml(classId)})
            </div>
            ${emailHtml}
            <div style="margin-top: 20px;">
              <p style="font-weight: 700; margin-bottom: 8px; color: #542d3a;">
                Represented Attendance Register Demo Students (${demoQueue.length}):
              </p>
              <table style="width: 100%; border-collapse: collapse; font-size: 12.5px; border: 1px solid #e5dfd9;">
                <thead>
                  <tr style="background: #f5eaef; text-align: left;">
                    <th style="padding: 6px 8px;">Roll No</th>
                    <th style="padding: 6px 8px;">Student Name</th>
                    <th style="padding: 6px 8px;">Class</th>
                    <th style="padding: 6px 8px;">Demo Placeholder</th>
                  </tr>
                </thead>
                <tbody>${studentRowsHtml}</tbody>
              </table>
            </div>
          </div>
        `.trim();

        try {
          const demoRes = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${resendApiKey}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              from: resendFromEmail,
              to: [demoRecipient],
              subject: demoSubject,
              text: demoText,
              html: demoHtml
            })
          });
          const demoData = await demoRes.json().catch(() => ({}));
          if (demoRes.ok && demoData?.id) {
            routedMessageId = demoData.id;
            summary.demoRoutedEmailSent = true;
          } else {
            demoRouteError = demoData?.message || `Resend HTTP ${demoRes.status}`;
          }
        } catch (err) {
          demoRouteError = err instanceof Error ? err.message : "Network error sending demo route";
        }
      }

      summary.demoRouteError = demoRouteError;
      for (const demoStudent of demoQueue) {
        summary.simulatedDemoCount++;
        summary.results.push({
          studentId: demoStudent.id,
          rollNo: demoStudent.rollNo,
          name: demoStudent.name,
          email: demoStudent.email,
          routedToEmail: summary.demoRoutedEmailSent ? demoRecipient : null,
          status: "simulated_demo",
          providerMessageId: routedMessageId,
          errorMessage: summary.demoRoutedEmailSent
            ? `Demo notification routed to ${demoRecipient}`
            : demoRouteError,
          attemptedAt: nowIso
        });
      }
    }

    return jsonResponse(summary, 200);
  } catch (err) {
    return jsonResponse(
      {
        error: err instanceof Error ? err.message : "Unexpected notification processor error"
      },
      500
    );
  }
});
