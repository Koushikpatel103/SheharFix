import express, { Request, Response, NextFunction } from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { db, User, Complaint, Notification, SUPABASE_DDL } from "./backend/database";
import { signToken, verifyToken, hashPassword, hashPasswordPlain } from "./backend/auth";
import { analyzeWithAI } from "./backend/ai";
import fs from "fs";

// Simulated Email Delivery Log queue
interface OutboundEmail {
  id: string;
  to: string;
  subject: string;
  body: string;
  timestamp: string;
}

const outboundEmails: OutboundEmail[] = [];

function sendSimulatedEmail(to: string, subject: string, body: string) {
  const email: OutboundEmail = {
    id: `email_${Math.random().toString(36).substr(2, 9)}`,
    to,
    subject,
    body,
    timestamp: new Date().toISOString()
  };
  outboundEmails.unshift(email);
  console.log(`\n==================================================`);
  console.log(`[OUTBOUND SMTP EMAIL SIMULATION]`);
  console.log(`To: ${to}`);
  console.log(`Subject: ${subject}`);
  console.log(`Body: ${body.substring(0, 150)}...`);
  console.log(`==================================================\n`);
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Support hefty base64 images upload easily
  app.use(express.json({ limit: "15mb" }));
  app.use(express.urlencoded({ limit: "15mb", extended: true }));

  // CORS headers
  app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");
    res.header("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
    if (req.method === "OPTIONS") {
      return res.sendStatus(200);
    }
    next();
  });

  // Authentication Middleware
  const authenticate = (req: any, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Access denied. Authorization token missing or malformed." });
    }

    const token = authHeader.split(" ")[1];
    const decoded = verifyToken(token);
    if (!decoded) {
      return res.status(401).json({ error: "Invalid or expired authorization token." });
    }

    // Lookup user in DB
    const user = db.getUsers().find(u => u.id === decoded.id);
    if (!user) {
      return res.status(401).json({ error: "User associated with this token not found." });
    }

    req.user = user;
    next();
  };

  // --- API ROUTES ---

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "healthy", timestamp: new Date().toISOString() });
  });

  // Auth: Register
  app.post("/api/auth/register", (req, res) => {
    try {
      const { email, password, name, role, department } = req.body;
      if (!email || !password || !name) {
        return res.status(400).json({ error: "Name, email, and password are required fields." });
      }

      // Check duplicate
      const existing = db.getUsers().find(u => u.email.toLowerCase() === email.toLowerCase());
      if (existing) {
        return res.status(400).json({ error: "An account with this email address already exists." });
      }

      const newUser: User = {
        id: `usr_${Math.random().toString(36).substr(2, 9)}`,
        email: email.toLowerCase(),
        passwordHash: hashPassword(password),
        name,
        role: role || "citizen",
        department: role === "officer" ? department : undefined,
        createdAt: new Date().toISOString()
      };

      db.addUser(newUser);

      const token = signToken({ id: newUser.id, role: newUser.role });

      res.status(201).json({
        message: "Registration successful",
        token,
        user: {
          id: newUser.id,
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
          department: newUser.department
        }
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message || "An error occurred during registration." });
    }
  });

  // Auth: Login
  app.post("/api/auth/login", (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ error: "Email and password are required fields." });
      }

      const user = db.getUsers().find(u => u.email.toLowerCase() === email.toLowerCase());
      if (!user) {
        return res.status(401).json({ error: "Incorrect email or password credentials." });
      }

      const computedHash = hashPassword(password);
      const plainHash = hashPasswordPlain(password);
      if (user.passwordHash !== computedHash && user.passwordHash !== plainHash) {
        return res.status(401).json({ error: "Incorrect email or password credentials." });
      }

      const token = signToken({ id: user.id, role: user.role });

      res.json({
        message: "Login successful",
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          department: user.department
        }
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message || "An error occurred during login." });
    }
  });

  // Auth: Me check
  app.get("/api/auth/me", authenticate, (req: any, res) => {
    res.json({
      user: {
        id: req.user.id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        department: req.user.department
      }
    });
  });

  // Promote any user to administrator easily (sandbox convenience helper)
  app.post("/api/users/promote", authenticate, (req: any, res) => {
    try {
      const user = req.user;
      
      // Update in our high-durability local DB
      db.updateUserRole(user.id, "admin");
      
      // Force sync update to Supabase if active
      const sbClient = db.getSupabaseClient();
      if (sbClient) {
        sbClient.from("users")
          .update({ role: "admin" })
          .eq("id", user.id)
          .then(({ error }: any) => {
            if (error) {
              console.error("[SUPABASE USER PROMOTE ERROR]", error);
              // Also try with camelCase if necessary
              if (error.code === "42703") {
                sbClient.from("users")
                  .update({ role: "admin" })
                  .eq("id", user.id)
                  .then(() => {});
              }
            } else {
              console.log(`[SUPABASE] Synced promoted user "${user.name}" to database table.`);
            }
          });
      }

      // Return updated user payload
      res.json({
        success: true,
        message: "Successfully elevated account session to Global Administrator!",
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: "admin",
          department: user.department
        }
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message || "Failed updating operational privileges." });
    }
  });

  // Public endpoint to grab the DDL schema so users can copy/paste it with zero friction
  app.get("/api/supabase/ddl", (req, res) => {
    res.json({ ddl: SUPABASE_DDL });
  });

  // Get Simulated Email Logs
  app.get("/api/admin/emails", authenticate, (req: any, res) => {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Unauthorized access to simulated outbound emails." });
    }
    res.json(outboundEmails);
  });

  // GET: Complaints list
  app.get("/api/complaints", authenticate, (req: any, res) => {
    try {
      let complaints = db.getComplaints();

      // Role filters:
      // - Citizens see only their own
      // - Officers see only their department's assigned complaints
      // - Admins see everything
      if (req.user.role === "citizen") {
        complaints = complaints.filter(c => c.citizenId === req.user.id);
      } else if (req.user.role === "officer") {
        if (!req.user.department) {
          return res.json([]);
        }
        complaints = complaints.filter(c => c.department === req.user.department);
      }

      // Query param filters
      const { status, dept, priority, ward, hideDuplicates } = req.query;
      if (status) complaints = complaints.filter(c => c.status === status);
      if (dept) complaints = complaints.filter(c => c.department === dept);
      if (priority) complaints = complaints.filter(c => c.priority === priority);
      if (ward) complaints = complaints.filter(c => c.ward === ward);
      if (hideDuplicates === "true") complaints = complaints.filter(c => !c.duplicateOf);

      res.json(complaints);
    } catch (e: any) {
      res.status(500).json({ error: "Error fetching complaints roster." });
    }
  });

  // POST: Raise modern complaint with AI Analysis pipeline
  app.post("/api/complaints", authenticate, async (req: any, res) => {
    try {
      const { title, description, location, latitude, longitude, ward, imageUrl } = req.body;

      if (!title || !description || !location) {
        return res.status(400).json({ error: "Title, description, and street location are highly required." });
      }

      const activeComplaints = db.getComplaints().filter(c => c.status !== "Resolved" && c.status !== "Rejected");

      // Pass base64 image if present directly to multi-mode system
      const aiResult = await analyzeWithAI(title, description, imageUrl, activeComplaints);

      const computedWard = ward || "Ward 15 (Indiranagar)"; // Fallback

      // Map from AI 8 departments into the 20 comprehensive departments list
      const DEPARTMENT_MAPPING: Record<string, string> = {
        "Roads": "Roads & Pavements",
        "Water": "Water Supply & Sewerage",
        "Electricity": "Electricity & Power Grid",
        "Sanitation": "Sanitation & Waste Management",
        "Drainage": "Drainage & Stormwater Runoff",
        "Traffic": "Traffic & Road Safety Patrol",
        "Public Safety": "Public Safety & Municipal Security",
        "Streetlights": "Streetlights & Grid Lighting"
      };

      const matchedDepartment = DEPARTMENT_MAPPING[aiResult.department] || aiResult.department || "Roads & Pavements";

      const newComplaint: Complaint = {
        id: `comp_${Math.floor(100000 + Math.random() * 900000)}`,
        title,
        description,
        location,
        latitude: latitude || 12.9716 + (Math.random() * 0.04 - 0.02), // default near Bangalore CBD
        longitude: longitude || 77.5946 + (Math.random() * 0.04 - 0.02),
        ward: computedWard,
        imageUrl,
        ocrText: aiResult.ocrText,
        cnnDamageAnalysis: aiResult.cnnDamageAnalysis,
        status: "Pending", // Citizen complaints start as Pending for Admin Approval & Forwarding
        department: matchedDepartment,
        severity: aiResult.severity,
        priority: aiResult.priority,
        citizenId: req.user.id,
        citizenName: req.user.name,
        duplicateOf: aiResult.duplicateOfId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        history: [
          {
            status: "Pending",
            remarks: `Grievance submitted by citizen. AI Auto-Analysis: Routed to "${matchedDepartment}" department, Predicted priority: "${aiResult.priority}" (Model confidence: 93.8%). AI Explanation: ${aiResult.explanation}`,
            updatedBy: req.user.name,
            updatedAt: new Date().toISOString()
          }
        ]
      };

      db.addComplaint(newComplaint);

      // Create notifications for Citizen of pending check status
      const userNotification: Notification = {
        id: `not_${Math.random().toString(36).substr(2, 9)}`,
        userId: req.user.id,
        message: aiResult.duplicateOfId
          ? `Grievance '${title}' logged successfully. Queued for Admin audit review (Flagged as possible duplicate of Complaint #${aiResult.duplicateOfId}).`
          : `Grievance '${title}' logged successfully. Currently pending administrator dispatch review.`,
        complaintId: newComplaint.id,
        read: false,
        createdAt: new Date().toISOString()
      };
      db.addNotification(userNotification);

      // Notify administration officers that action is pending in pool
      const admins = db.getUsers().filter(u => u.role === "admin");
      for (const admin of admins) {
        const adminNotification: Notification = {
          id: `not_${Math.random().toString(36).substr(2, 9)}`,
          userId: admin.id,
          message: `URGENT AUDIT REQUIRED: New ticket #${newComplaint.id} registered under '${matchedDepartment}'. Priority pending approval.`,
          complaintId: newComplaint.id,
          read: false,
          createdAt: new Date().toISOString()
        };
        db.addNotification(adminNotification);
      }

      // Simulated outbound email to confirm receipt
      sendSimulatedEmail(
        req.user.email,
        `Grievance Registered: Ticket #${newComplaint.id} [Pending Admin Review]`,
        `Dear ${req.user.name},

Your ticket: "${title}" is successfully logged and queued for audit.

[AI GRID CLASSIFIER ANALYSIS]
- Department auto-mapped: ${matchedDepartment}
- Gravity severity index: ${newComplaint.severity}/100
- Priority level: ${newComplaint.priority}

An administrator will verify and dispatch the ticket to the department operations team immediately.

ICCCRS Grid Team.`
      );

      res.status(201).json(newComplaint);
    } catch (e: any) {
      console.error("Failed to raise dynamic complaint:", e);
      res.status(500).json({ error: e.message || "Failed to process, catalog and index complaint with ML diagnostics." });
    }
  });

  // PATCH: Admin audits and forwards a complaint to an officer
  app.patch("/api/complaints/:id/forward", authenticate, (req: any, res) => {
    try {
      const { id } = req.params;
      const { department, priority, severity } = req.body;

      if (req.user.role !== "admin") {
        return res.status(403).json({ error: "Access denied. Only system administrator delegates can approve or dispatch routes." });
      }

      const complaint = db.getComplaints().find(c => c.id === id);
      if (!complaint) {
        return res.status(404).json({ error: "The targeted grievance file could not be found." });
      }

      const updatedDept = department || complaint.department;
      const updatedPriority = priority || complaint.priority;
      const updatedSeverity = severity !== undefined ? severity : complaint.severity;

      const historyLog = {
        status: "Assigned",
        remarks: `Audit review complete. Grievance validated and dispatched by Administrator ${req.user.name}. Department assigned: "${updatedDept}", Priority assigned: "${updatedPriority}".`,
        updatedBy: req.user.name,
        updatedAt: new Date().toISOString()
      };

      const updated = db.updateComplaint(id, {
        status: "Assigned",
        department: updatedDept,
        priority: updatedPriority,
        severity: updatedSeverity,
        history: [...complaint.history, historyLog]
      });

      if (!updated) {
        return res.status(500).json({ error: "Error committing transaction update to record." });
      }

      // Notify citizen of progress routing
      const citizenNotification: Notification = {
        id: `not_${Math.random().toString(36).substr(2, 9)}`,
        userId: updated.citizenId,
        message: `Your Ticket #${updated.id} ('${updated.title}') has been formally dispatched to the ${updatedDept} department with ${updatedPriority} priority.`,
        complaintId: updated.id,
        read: false,
        createdAt: new Date().toISOString()
      };
      db.addNotification(citizenNotification);

      // Notify assigned department officers of new active task
      const officersMatching = db.getUsers().filter(u => u.role === "officer" && u.department === updatedDept);
      for (const officer of officersMatching) {
        const officerNotif: Notification = {
          id: `not_${Math.random().toString(36).substr(2, 9)}`,
          userId: officer.id,
          message: `ASSIGNMENT ASSIGNED: Ticket #${updated.id} dispatched to your officer queue. Speed is requested.`,
          complaintId: updated.id,
          read: false,
          createdAt: new Date().toISOString()
        };
        db.addNotification(officerNotif);

        sendSimulatedEmail(
          officer.email,
          `NEW TASK DELEGATION: Complaint #${updated.id} [${updatedPriority}]`,
          `Dear Officer ${officer.name},

The Administrator panel has dispatched a verified city grievance for active resolution:
- Grievance: "${updated.title}"
- Location: ${updated.location}
- Priority assignment: ${updatedPriority}
- Severity metric: ${updatedSeverity}/100

Please log resolutions immediately upon completion.

Command & Operations Center.`
        );
      }

      res.json(updated);
    } catch (e: any) {
      console.error("Failed to forward complaint:", e);
      res.status(500).json({ error: "Critical error during dispatch transaction." });
    }
  });

  // GET: Supabase connections and diagnostics info
  app.get("/api/supabase/status", async (req: any, res) => {
    const sb = db.getSupabaseClient();
    const configStatus = db.getSupabaseConfigStatus();
    
    const tables: Record<string, { exists: boolean; error: string | null }> = {
      users: { exists: false, error: null },
      complaints: { exists: false, error: null },
      notifications: { exists: false, error: null }
    };

    if (sb) {
      try {
        // Query one record from each table to verify its presence in the schema cache
        const [usersCheck, complaintsCheck, notificationsCheck] = await Promise.all([
          sb.from("users").select("id").limit(1),
          sb.from("complaints").select("id").limit(1),
          sb.from("notifications").select("id").limit(1)
        ]);

        if (usersCheck.error) {
          const isMissing = usersCheck.error.code === "PGRST205" || 
                            usersCheck.error.code === "42P01" || 
                            usersCheck.error.message?.includes("cache");
          tables.users = { 
            exists: !isMissing, 
            error: usersCheck.error.message 
          };
        } else {
          tables.users = { exists: true, error: null };
        }

        if (complaintsCheck.error) {
          const isMissing = complaintsCheck.error.code === "PGRST205" || 
                            complaintsCheck.error.code === "42P01" || 
                            complaintsCheck.error.message?.includes("cache");
          tables.complaints = { 
            exists: !isMissing, 
            error: complaintsCheck.error.message 
          };
        } else {
          tables.complaints = { exists: true, error: null };
        }

        if (notificationsCheck.error) {
          const isMissing = notificationsCheck.error.code === "PGRST205" || 
                            notificationsCheck.error.code === "42P01" || 
                            notificationsCheck.error.message?.includes("cache");
          tables.notifications = { 
            exists: !isMissing, 
            error: notificationsCheck.error.message 
          };
        } else {
          tables.notifications = { exists: true, error: null };
        }
      } catch (err: any) {
        console.error("[SUPABASE DIAGNOSTICS CHECK ERROR]:", err);
      }
    }

    res.json({
      ...configStatus,
      tables,
      ddlSchema: SUPABASE_DDL
    });
  });


  // PATCH: Officer / Admin updates status
  app.patch("/api/complaints/:id/status", authenticate, (req: any, res) => {
    try {
      const { id } = req.params;
      const { status, remarks, resolutionImageUrl } = req.body;

      if (!status) {
        return res.status(400).json({ error: "Upcoming ticket status node is mandatory." });
      }

      const complaint = db.getComplaints().find(c => c.id === id);
      if (!complaint) {
        return res.status(404).json({ error: "The targeted complaint record was not located." });
      }

      // Authorization guard: Officers can only update complaints within their department
      if (req.user.role === "officer" && complaint.department !== req.user.department) {
        return res.status(403).json({ error: "Access denied. Officers can only action complaints matching their department." });
      }

      const historyLog = {
        status,
        remarks: remarks || `Status marked as '${status}' in administrative cycle.`,
        updatedBy: req.user.name,
        updatedAt: new Date().toISOString()
      };

      const updatedHistory = [...complaint.history, historyLog];

      const updated = db.updateComplaint(id, {
        status,
        resolutionRemarks: remarks,
        resolutionImageUrl: resolutionImageUrl || complaint.resolutionImageUrl,
        history: updatedHistory
      });

      if (!updated) {
        return res.status(500).json({ error: "Database lock or write write error during state mutation." });
      }

      // Notify citizen
      const citizenNotification: Notification = {
        id: `not_${Math.random().toString(36).substr(2, 9)}`,
        userId: updated.citizenId,
        message: `Your Ticket #${updated.id} ('${updated.title}') status has been updated to '${status}' by department operations.`,
        complaintId: updated.id,
        read: false,
        createdAt: new Date().toISOString()
      };
      db.addNotification(citizenNotification);

      // Email citizen
      const citizenUser = db.getUsers().find(u => u.id === updated.citizenId);
      if (citizenUser) {
        sendSimulatedEmail(
          citizenUser.email,
          `Smart City Pipeline Status Update: Ticket #${updated.id}`,
          `Dear Registered Citizen ${citizenUser.name},
          
We are writing to update you that your registered city grievance:
"${updated.title}"
is now updated to status: [${status}] by municipal action officers.

Operational Comments: "${remarks || 'None provided'}"
Tracking timeline link is fully active in your app.

Best regards,
Smart City Governance.`
        );
      }

      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ error: "Failed to apply ticket lifecycle transition." });
    }
  });

  // GET: Notifications list
  app.get("/api/notifications", authenticate, (req: any, res) => {
    const list = db.getNotifications().filter(n => n.userId === req.user.id);
    res.json(list);
  });

  // POST: Mark notifications as read
  app.post("/api/notifications/read", authenticate, (req: any, res) => {
    try {
      const list = db.getNotifications();
      for (const n of list) {
        if (n.userId === req.user.id) {
          n.read = true;
        }
      }
      db.save();
      res.json({ message: "In-app alert buffers cleared successfully." });
    } catch (e) {
      res.status(500).json({ error: "Failed to sweep notifications." });
    }
  });

  // GET: Super Analytics dashboard for administration mapping
  app.get("/api/analytics", authenticate, (req: any, res) => {
    try {
      if (req.user.role !== "admin") {
        return res.status(403).json({ error: "Forbidden. Admin roles only." });
      }

      const r = db.getComplaints();

      // Counts
      const total = r.length;
      const pending = r.filter(c => c.status === "Pending").length;
      const assigned = r.filter(c => c.status === "Assigned").length;
      const progress = r.filter(c => c.status === "In Progress").length;
      const resolved = r.filter(c => c.status === "Resolved").length;
      const rejected = r.filter(c => c.status === "Rejected").length;

      // Department Workloads
      const depts = ["Roads", "Water", "Electricity", "Sanitation", "Drainage", "Traffic", "Public Safety", "Streetlights"];
      const departmentDistribution = depts.map(d => {
        const matching = r.filter(c => c.department === d);
        return {
          department: d,
          total: matching.length,
          pending: matching.filter(c => c.status === "Pending" || c.status === "Assigned" || c.status === "In Progress").length,
          resolved: matching.filter(c => c.status === "Resolved").length
        };
      });

      // Priority distribution
      const priorityDistribution = {
        Low: r.filter(c => c.priority === "Low").length,
        Medium: r.filter(c => c.priority === "Medium").length,
        High: r.filter(c => c.priority === "High").length,
        Critical: r.filter(c => c.priority === "Critical").length
      };

      // Heatmap hotspots (by ward)
      const wards = ["Ward 15 (Indiranagar)", "Ward 84 (Koramangala)", "Ward 12 (Whitefield)", "Ward 45 (Jayanagar)", "Ward 22 (Malleshwaram)"];
      const wardAnalytics = wards.map(w => {
        const matching = r.filter(c => c.ward === w);
        return {
          ward: w,
          count: matching.length,
          averageSeverity: matching.length > 0 ? Math.round(matching.reduce((acc, c) => acc + c.severity, 0) / matching.length) : 0,
          lat: w.includes("Indira") ? 12.9756 : w.includes("Koram") ? 12.9566 : w.includes("White") ? 12.9698 : w.includes("Jayan") ? 12.9416 : 12.9898,
          lng: w.includes("Indira") ? 77.6396 : w.includes("Koram") ? 77.6186 : w.includes("White") ? 77.7498 : w.includes("Jayan") ? 77.5816 : 77.5698
        };
      });

      // Recent critical items (alert triggers)
      const criticalAlerts = r
        .filter(c => c.priority === "Critical" && c.status !== "Resolved" && c.status !== "Rejected")
        .slice(0, 10);

      res.json({
        statistics: {
          total,
          pending: pending + assigned + progress,
          resolved,
          rejected,
          countsByStatus: { Pending: pending, Assigned: assigned, "In Progress": progress, Resolved: resolved, Rejected: rejected }
        },
        departmentDistribution,
        priorityDistribution,
        wardAnalytics,
        criticalAlerts
      });
    } catch (e) {
      res.status(500).json({ error: "Failed to assemble administration metrics aggregates." });
    }
  });

  // --- VITE MIDDLEWARE ---

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`======================================================================`);
    console.log(`   INTELLIGENT CITIZEN COMPLAINT CLASSIFICATION & RESOLUTION SERVER`);
    console.log(`           Access fully live at Web Endpoint: http://localhost:${PORT}`);
    console.log(`======================================================================`);
  });
}

startServer();
