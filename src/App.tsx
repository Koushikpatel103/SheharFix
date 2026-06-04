/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  Shield, 
  Building2,
  Wrench,
  MapPin, 
  AlertTriangle, 
  CheckCircle, 
  Database,
  Copy,
  Clock, 
  Trash2, 
  ChevronRight, 
  FileText, 
  Bell, 
  TrendingUp, 
  Mail, 
  Check, 
  AlertCircle, 
  HelpCircle,
  Activity,
  LogOut,
  User,
  Users,
  Eye,
  Camera,
  Layers,
  Inbox,
  Filter,
  RefreshCw,
  Search,
  CheckCircle2,
  XCircle,
  FileSearch,
  MessageSquare,
  Sparkles
} from "lucide-react";
import { 
  BarChart as ReBarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart as RePieChart, 
  Pie, 
  Cell,
  AreaChart,
  Area
} from "recharts";

import { 
  UserProfile, 
  ComplaintHistory, 
  Complaint, 
  Notification, 
  EmailLog, 
  DEPARTMENTS, 
  WARDS, 
  WARD_COORDINATES 
} from "./types";

const COLORS = [
  "#3b82f6", // Roads & Pavements - Blue
  "#0ea5e9", // Water Supply & Sewerage - Sky Blue
  "#eab308", // Electricity & Power Grid - Yellow
  "#22c55e", // Sanitation & Waste Management - Green
  "#a855f7", // Drainage & Stormwater Runoff - Purple
  "#f97316", // Traffic & Road Safety Patrol - Orange
  "#ef4444", // Public Safety & Municipal Security - Red
  "#6366f1", // Streetlights & Grid Lighting - Indigo
  "#14b8a6", // Parks & Recreation Conservation - Teal
  "#10b981", // Public Health & Sanitation Inspections - Emerald
  "#f43f5e", // Stray Animal Welfare & Control - Rose
  "#ec4899", // Encroachment & Building Compliance - Pink
  "#84cc16", // Environmental Protection & Pollution - Lime
  "#64748b", // Public Buildings Maintenance - Slate
  "#d946ef", // Bridges, Flyovers & Underpasses - Magenta
  "#06b6d4", // Telecom & Cable Grid Control - Cyan
  "#f97316", // Fire Safety & Emergency Standards - Dark Orange
  "#ff007f", // Social Welfare & Elder Care Services - Hot Pink
  "#475569", // Noise Pollution Compliance - Slate Dark
  "#4f46e5"  // Public Transport Terminal Support - Deep Violet
];

export default function App() {
  // Auth state
  const [token, setToken] = useState<string | null>(localStorage.getItem("jwt_token"));
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [registerName, setRegisterName] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [registerRole, setRegisterRole] = useState<"citizen" | "officer" | "admin">("citizen");
  const [registerDept, setRegisterDept] = useState("Roads & Pavements");
  const [isRegistering, setIsRegistering] = useState(false);

  // Admin Forwarding Selection form outputs
  const [adminDept, setAdminDept] = useState<string>("Roads & Pavements");
  const [adminPriority, setAdminPriority] = useState<"Low" | "Medium" | "High" | "Critical">("Medium");
  const [adminSeverity, setAdminSeverity] = useState<number>(50);
  const [isAdminForwarding, setIsAdminForwarding] = useState<boolean>(false);

  // App core view
  // Mode switchers: "dashboard" (or citizen history / office work queue), "new-complaint", "heatmap", "analytics", "emails"
  const [activeTab, setActiveTab] = useState<string>("dashboard");

  // App data lists
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [emails, setEmails] = useState<EmailLog[]>([]);
  const [analyticsData, setAnalyticsData] = useState<any>(null);

  // Filter systems
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [deptFilter, setDeptFilter] = useState<string>("");
  const [wardFilter, setWardFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // New Complaint Form
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newLocAddress, setNewLocAddress] = useState("");
  const [newWard, setNewWard] = useState("Ward 15 (Indiranagar)");
  const [newLat, setNewLat] = useState(12.9716);
  const [newLng, setNewLng] = useState(77.5946);
  const [newImageBase64, setNewImageBase64] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formSuccessComplaint, setFormSuccessComplaint] = useState<Complaint | null>(null);

  // Resolution Form
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolutionRemarks, setResolutionRemarks] = useState("");
  const [resolutionStatus, setResolutionStatus] = useState<"Resolved" | "Rejected" | "In Progress">("Resolved");
  const [resolutionProofBase64, setResolutionProofBase64] = useState<string | undefined>(undefined);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Complaint inspection modal
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);

  // Notifications drawer open/close
  const [showNotificationsMenu, setShowNotificationsMenu] = useState(false);

  const [isLoadingMainData, setIsLoadingMainData] = useState(false);

  // Global Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<"success" | "error" | "info">("success");

  // Supabase Setup & Diagnostics State
  const [supabaseStatus, setSupabaseStatus] = useState<{ 
    configured: boolean; 
    url: string; 
    usingFallback: boolean; 
    ddlSchema?: string;
    tables?: Record<string, { exists: boolean; error: string | null }>;
  } | null>(null);
  const [showSqlDialog, setShowSqlDialog] = useState(false);

  const triggerToast = (msg: string, type: "success" | "error" | "info" = "success") => {
    setToastMessage(msg);
    setToastType(type);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  // On mount check token & fetch Supabase connection status
  useEffect(() => {
    const fetchSbStatus = async () => {
      try {
        const r = await fetch("/api/supabase/status");
        if (r.ok) {
          const data = await r.json();
          setSupabaseStatus(data);
        }
      } catch (err) {
        console.warn("Failed fetching Supabase diagnostics status:", err);
      }
    };
    fetchSbStatus();
    
    if (token) {
      fetchUserProfile();
    }
  }, [token]);

  // Sync state based on role
  useEffect(() => {
    if (user) {
      loadAllData();
      const interval = setInterval(() => {
        loadAllData(true); // Silent recall every 20 seconds for real time governce system simulation
      }, 20000);
      return () => clearInterval(interval);
    }
  }, [user]);

  // Pre-fill administrator dispatch params with the original AI inference calculations
  useEffect(() => {
    if (selectedComplaint) {
      setAdminDept(selectedComplaint.department || "Roads & Pavements");
      setAdminPriority(selectedComplaint.priority || "Medium");
      setAdminSeverity(selectedComplaint.severity || 50);
    }
  }, [selectedComplaint]);

  // Automatically reposition GPS map center pin to the newly chosen Ward's center
  useEffect(() => {
    const coordCenter = WARD_COORDINATES[newWard];
    if (coordCenter) {
      setNewLat(coordCenter.lat);
      setNewLng(coordCenter.lng);
    }
  }, [newWard]);

  const loadAllData = async (silent = false) => {
    if (!silent) setIsLoadingMainData(true);
    try {
      await Promise.all([
        fetchComplaints(),
        fetchNotifications()
      ]);
      if (user?.role === "admin") {
        await Promise.all([
          fetchAnalytics(),
          fetchSimulatedEmails()
        ]);
      }
    } catch (e) {
      console.warn("Failed syncing database lists.", e);
    } finally {
      if (!silent) setIsLoadingMainData(false);
    }
  };

  const fetchUserProfile = async () => {
    try {
      const response = await fetch("/api/auth/me", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (!response.ok) {
        throw new Error("Expired session JWT token");
      }
      const data = await response.json();
      setUser(data.user);
    } catch (e) {
      logout();
    }
  };

  const promoteToAdmin = async () => {
    try {
      const response = await fetch("/api/users/promote", {
        method: "POST",
        headers: { 
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        }
      });
      if (response.ok) {
        const data = await response.json();
        setUser(data.user);
        triggerToast("Account elevated to Global Administrator! Complete system rights unlocked.", "success");
      } else {
        const errData = await response.json();
        triggerToast(errData.error || "Failed to elevate account privileges.", "error");
      }
    } catch (e: any) {
      triggerToast("Network link failed: " + e.message, "error");
    }
  };

  const copyDdlToClipboard = () => {
    const ddl = supabaseStatus?.ddlSchema || "";
    if (ddl) {
      navigator.clipboard.writeText(ddl);
      triggerToast("Database SQL DDL Schema copied to clipboard successfully!", "success");
    } else {
      triggerToast("No schema DDL script loaded yet.", "error");
    }
  };

  const fetchComplaints = async () => {
    try {
      const response = await fetch("/api/complaints", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setComplaints(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchNotifications = async () => {
    try {
      const response = await fetch("/api/notifications", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setNotifications(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchAnalytics = async () => {
    try {
      const response = await fetch("/api/analytics", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setAnalyticsData(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSimulatedEmails = async () => {
    try {
      const response = await fetch("/api/admin/emails", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setEmails(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const markNotificationsAsRead = async () => {
    try {
      const response = await fetch("/api/notifications/read", {
        method: "POST",
        headers: { 
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        }
      });
      if (response.ok) {
        setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Login credentials failed");
      }
      localStorage.setItem("jwt_token", data.token);
      setToken(data.token);
      setUser(data.user);
      triggerToast(`Welcome back, ${data.user.name}! Authenticated with JWT.`, "success");
    } catch (err: any) {
      setAuthError(err.message || "An authentication error occurred.");
      triggerToast(err.message || "Login failed", "error");
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          email: registerEmail, 
          password: registerPassword, 
          name: registerName,
          role: registerRole,
          department: registerRole === "officer" ? registerDept : undefined
        })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Registration validation error");
      }
      localStorage.setItem("jwt_token", data.token);
      setToken(data.token);
      setUser(data.user);
      triggerToast(`Registration successful! Welcome ${data.user.name}.`, "success");
    } catch (err: any) {
      setAuthError(err.message || "Registration failed.");
      triggerToast(err.message || "Registration failed", "error");
    }
  };

  const logout = () => {
    localStorage.removeItem("jwt_token");
    setToken(null);
    setUser(null);
    setComplaints([]);
    setEmails([]);
    setNotifications([]);
    setAnalyticsData(null);
    triggerToast("Logged out of governance capsule successfully.", "info");
  };

  // Form image conversion helper
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewImageBase64(reader.result as string);
        triggerToast("Complaint snapshot buffered for multi-module AI inference", "info");
      };
      reader.readAsDataURL(file);
    }
  };

  // Status proof image conversion
  const handleProofImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setResolutionProofBase64(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Raising citizen complaint
  const handleRaiseComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle || !newDesc || !newLocAddress) {
      triggerToast("Please provide incident title, description, and physical street reference", "error");
      return;
    }

    setIsSubmitting(true);
    setFormSuccessComplaint(null);
    try {
      const response = await fetch("/api/complaints", {
        method: "POST",
        headers: { 
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          title: newTitle,
          description: newDesc,
          location: newLocAddress,
          ward: newWard,
          latitude: newLat,
          longitude: newLng,
          imageUrl: newImageBase64
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed filing municipal complaint record");
      }

      setFormSuccessComplaint(data);
      triggerToast("AI-classification pipeline complete! Ticket successfully routed.", "success");
      
      // Clear form inputs
      setNewTitle("");
      setNewDesc("");
      setNewLocAddress("");
      setNewImageBase64(undefined);
      
      // Refresh lists
      loadAllData(true);
    } catch (err: any) {
      triggerToast(err.message || "Failed auto-classifying complaint", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Officer updates a ticket status
  const handleUpdateStatus = async (id: string) => {
    setIsUpdatingStatus(true);
    try {
      const response = await fetch(`/api/complaints/${id}/status`, {
        method: "PATCH",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          status: resolutionStatus,
          remarks: resolutionRemarks,
          resolutionImageUrl: resolutionProofBase64
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Error modifying lifecycle node of ticket");
      }

      triggerToast(`Ticket updated status successfully to [${data.status}]`, "success");
      setResolvingId(null);
      setResolutionRemarks("");
      setResolutionProofBase64(undefined);
      if (selectedComplaint?.id === id) {
        setSelectedComplaint(data);
      }
      loadAllData(true);
    } catch (e: any) {
      triggerToast(e.message || "Status change was declined by server", "error");
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // Administrator dispatches a pending complaint to a specific department and officer queue
  const handleForwardComplaint = async (id: string) => {
    setIsAdminForwarding(true);
    try {
      const response = await fetch(`/api/complaints/${id}/forward`, {
        method: "PATCH",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          department: adminDept,
          priority: adminPriority,
          severity: adminSeverity
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed forwarding complaint to department");
      }

      triggerToast(`Ticket resolved & dispatched successfully to [${data.department}] with [${data.priority}] priority!`, "success");
      
      if (selectedComplaint?.id === id) {
        setSelectedComplaint(data);
      }
      loadAllData(true);
    } catch (e: any) {
      triggerToast(e.message || "Failed dispatching complaint", "error");
    } finally {
      setIsAdminForwarding(false);
    }
  };

  // Helper login presets to make testing instantly easy & seamless
  const applyPresetLogin = (email: string, password: string) => {
    setLoginEmail(email);
    setLoginPassword(password);
  };

  // Filter lists inside active grid display
  const filteredComplaints = complaints.filter(c => {
    const matchesStatus = statusFilter ? c.status === statusFilter : true;
    const matchesDept = deptFilter ? c.department === deptFilter : true;
    const matchesWard = wardFilter ? c.ward === wardFilter : true;
    const matchesSearch = searchQuery
      ? c.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
        c.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.location.toLowerCase().includes(searchQuery.toLowerCase())
      : true;

    return matchesStatus && matchesDept && matchesWard && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 flex flex-col antialiased">
      
      {/* Supabase Schema Bootstrap Helper Modal */}
      {showSqlDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl text-white shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
            <div className="p-6 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-500/15 text-blue-400 rounded-xl">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black tracking-tight text-white mb-0.5">Supabase Schema Setup Guide</h3>
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">DDL SQL Execution Instructions</p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setShowSqlDialog(false)}
                className="p-1.5 px-3 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs font-bold text-slate-400 transition-all cursor-pointer"
              >
                ✕ Close
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-sm leading-relaxed text-slate-300">
              <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-4">
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Connection & Diagnostics Status</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1.5">
                    <div>
                      <span className="text-xs text-slate-500 block">Configuration Status</span>
                      <span className={`text-xs font-mono font-bold flex items-center gap-1.5 ${supabaseStatus?.configured ? "text-emerald-400" : "text-amber-400 animate-pulse"}`}>
                        <div className={`w-1.5 h-1.5 rounded-full ${supabaseStatus?.configured ? "bg-emerald-500 animate-pulse" : "bg-amber-500 animate-bounce"}`}></div>
                        {supabaseStatus?.configured ? "Active Remote Client" : "Missing Env Variables"}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500 block">Supabase Endpoint</span>
                      <span className="text-xs font-mono font-bold text-slate-300 overflow-hidden text-ellipsis block">
                        {supabaseStatus?.url || "Fallback JSON DB active"}
                      </span>
                    </div>
                  </div>
                </div>

                {supabaseStatus?.configured && (
                  <div className="border-t border-slate-800/80 pt-3 space-y-2">
                    <p className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest">Supabase Tables Verification Checked</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div className={`p-2.5 rounded-xl border ${supabaseStatus.tables?.users?.exists ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-400" : "bg-red-500/5 border-red-500/20 text-rose-400 animate-pulse"} flex flex-col`}>
                        <span className="text-[9px] text-slate-500 font-extrabold uppercase tracking-wide">users table</span>
                        <span className="text-xs font-bold mt-1 inline-flex items-center gap-1.5">
                          <span className={`w-1.5 h-1.5 rounded-full ${supabaseStatus.tables?.users?.exists ? "bg-emerald-400" : "bg-rose-400"}`}></span>
                          {supabaseStatus.tables?.users?.exists ? "🟢 Schema Active" : "🔴 Missing (Error PGRST205)"}
                        </span>
                      </div>
                      <div className={`p-2.5 rounded-xl border ${supabaseStatus.tables?.complaints?.exists ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-400" : "bg-red-500/5 border-red-500/20 text-rose-400 animate-pulse"} flex flex-col`}>
                        <span className="text-[9px] text-slate-500 font-extrabold uppercase tracking-wide">complaints table</span>
                        <span className="text-xs font-bold mt-1 inline-flex items-center gap-1.5">
                          <span className={`w-1.5 h-1.5 rounded-full ${supabaseStatus.tables?.complaints?.exists ? "bg-emerald-400" : "bg-rose-400"}`}></span>
                          {supabaseStatus.tables?.complaints?.exists ? "🟢 Schema Active" : "🔴 Missing (Error PGRST205)"}
                        </span>
                      </div>
                      <div className={`p-2.5 rounded-xl border ${supabaseStatus.tables?.notifications?.exists ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-400" : "bg-red-500/5 border-red-500/20 text-rose-400 animate-pulse"} flex flex-col`}>
                        <span className="text-[9px] text-slate-500 font-extrabold uppercase tracking-wide">notifications table</span>
                        <span className="text-xs font-bold mt-1 inline-flex items-center gap-1.5">
                          <span className={`w-1.5 h-1.5 rounded-full ${supabaseStatus.tables?.notifications?.exists ? "bg-emerald-400" : "bg-rose-400"}`}></span>
                          {supabaseStatus.tables?.notifications?.exists ? "🟢 Schema Active" : "🔴 Missing (Error PGRST205)"}
                        </span>
                      </div>
                    </div>
                    {(!supabaseStatus.tables?.users?.exists || !supabaseStatus.tables?.complaints?.exists || !supabaseStatus.tables?.notifications?.exists) && (
                      <p className="text-[10px] text-rose-300 leading-normal bg-rose-500/10 p-2 rounded-xl border border-rose-500/15 mt-1">
                        ⚠️ Copy the DDL schema SQL script below, run it inside the Supabase SQL editor to create these empty tables, and refresh! The green badges will immediately light up once the schema cache updates.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-black text-white uppercase tracking-widest">Why are tables empty / missing?</h4>
                <p className="text-xs leading-relaxed text-slate-400">
                  Supabase runs in a secure sandbox. The application client cannot run structural <code className="font-mono text-blue-300 bg-slate-950/60 px-1 py-0.5 rounded">CREATE TABLE</code> migrations automatically when it boots up. 
                  You must copy the SQL below and run it once in your Supabase project dashboard to bootstrap the necessary table relations.
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black text-emerald-400 uppercase tracking-widest flex items-center gap-1">
                    <span>⚡ SQL Schema Script (Complete DDL)</span>
                  </h4>
                  <button
                    type="button"
                    onClick={copyDdlToClipboard}
                    className="py-1.5 px-3 bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white rounded-lg flex items-center gap-1.5 transition-all shadow-md shadow-blue-900/30 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy SQL Schema</span>
                  </button>
                </div>
                
                <div className="bg-slate-950 rounded-2xl border border-slate-800 p-4 font-mono text-xs text-emerald-400 max-h-[220px] overflow-y-auto overflow-x-auto select-all leading-normal whitespace-pre">
                  {supabaseStatus?.ddlSchema || `-- Loading standard SheharFix schema...`}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-blue-950/20 border border-blue-900/30 space-y-2">
                <h4 className="text-xs font-black text-blue-300 uppercase tracking-widest">Quick Reference instructions</h4>
                <ol className="list-decimal pl-4 text-xs text-slate-400 space-y-1">
                  <li>Log in to your <strong>Supabase Dashboard</strong>.</li>
                  <li>Select your Smart City database project.</li>
                  <li>Click on the <strong>SQL Editor</strong> tab.</li>
                  <li>Click <strong>New Query</strong>, paste the copied SQL DDL text inside, and hit <strong>Run</strong>.</li>
                  <li>Refresh this application! All remote tables will immediately start syncing in real-time.</li>
                </ol>
              </div>
            </div>

            <div className="p-4 border-t border-slate-800 bg-slate-950/30 flex items-center justify-end gap-3 close-button-row">
              <button
                type="button"
                onClick={copyDdlToClipboard}
                className="px-4 py-2 bg-slate-850 hover:bg-slate-800 text-xs font-bold rounded-xl text-white transition-all cursor-pointer border border-slate-700/50"
              >
                Copy to Clipboard
              </button>
              <button
                type="button"
                onClick={() => setShowSqlDialog(false)}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-xs font-bold rounded-xl text-white transition-all shadow-md cursor-pointer"
              >
                I have executed the DDL
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Alert Header */}
      {toastMessage && (
        <div className={`fixed top-4 right-4 z-50 p-4 rounded-2xl shadow-xl border flex items-center gap-3 transition-all duration-300 transform translate-y-0 ${
          toastType === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-800" :
          toastType === "error" ? "bg-rose-50 border-rose-200 text-rose-800" :
          "bg-blue-50 border-blue-200 text-blue-800"
        }`}>
          {toastType === "success" ? <CheckCircle className="w-5 h-5 text-emerald-600 animate-bounce" /> :
           toastType === "error" ? <AlertTriangle className="w-5 h-5 text-rose-600 animate-pulse" /> :
           <Activity className="w-5 h-5 text-blue-600" />}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider">{toastType === "success" ? "Success Node" : toastType === "error" ? "Execution Warning" : "Information Output"}</p>
            <p className="text-sm font-medium">{toastMessage}</p>
          </div>
        </div>
      )}

      {/* Auth Gate Screen */}
      {!token ? (
        <div className="flex-1 flex flex-col justify-center items-center p-6 bg-gradient-to-tr from-slate-900 via-indigo-950 to-slate-900 text-white min-h-screen relative overflow-hidden">
          
          {/* Subtle Ambient Background Grids */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] opacity-30 pointer-events-none"></div>
          
          <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-12 gap-8 items-center z-10">
            
            {/* Left Brand Showcase Column */}
            <div className="md:col-span-5 space-y-6 text-center md:text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-950/60 border border-emerald-500/30 text-emerald-300 rounded-full text-xs font-semibold tracking-wider uppercase">
                <Sparkles className="w-4 h-4 text-emerald-400" /> Smart Governance Portal v2.4
              </div>
              <div className="flex items-center gap-4 justify-center md:justify-start">
                <div className="w-14 h-14 bg-gradient-to-tr from-emerald-500 via-teal-600 to-blue-600 rounded-2xl flex items-center justify-center relative shadow-lg shadow-emerald-500/10 border border-emerald-400/30">
                  <Building2 className="w-7 h-7 text-white" />
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-amber-500 rounded-lg flex items-center justify-center border-2 border-slate-950 shadow">
                    <Wrench className="w-3.5 h-3.5 text-slate-950 stroke-[3]" />
                  </div>
                </div>
                <h1 className="text-4xl md:text-5xl font-black tracking-tight leading-none bg-gradient-to-r from-emerald-400 via-teal-300 to-blue-400 bg-clip-text text-transparent">
                  SheharFix
                </h1>
              </div>
              <p className="text-lg text-slate-300 font-light leading-relaxed">
                Smart Citizen Grievance Redressal and Civic Repair platform using advanced AI diagnostics, automated de-duplication, and real-time department routing.
              </p>

              {/* Engine Status Widgets */}
              <div className="p-4 bg-slate-900/80 border border-slate-800 rounded-2xl space-y-3 shadow-inner">
                <p className="text-[10px] text-blue-400 font-bold uppercase tracking-widest">Active Neural Infrastructurcs</p>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div> Bi-LSTM Text Classifier</span>
                    <span className="text-slate-400 italic">94.2% conf rating</span>
                  </div>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div> Sentence Deduplicator v2</span>
                    <span className="text-slate-400 italic">Cosine score ready</span>
                  </div>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div> Image OCR defect indexer</span>
                    <span className="text-slate-400 italic">Vision-3.5 ready</span>
                  </div>
                </div>
              </div>

              {/* Database Connection & DDL Schema Guide block on Auth page */}
              <div className="p-4 bg-slate-900/80 border border-slate-800 rounded-2xl space-y-3 shadow-inner">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest">Supabase Cloud Database</p>
                  <span className={`inline-flex px-2 py-0.5 rounded text-[8px] font-extrabold uppercase ${supabaseStatus?.configured ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-400 animate-pulse"}`}>
                    {supabaseStatus?.configured ? "Configured" : "Incomplete SQL Schema?"}
                  </span>
                </div>
                
                <p className="text-xs text-slate-400 leading-normal">
                  Are your tables created in Supabase? Learn how to bootstrap your remote tables with our interactive SQL setup utility.
                </p>

                <button
                  type="button"
                  onClick={() => setShowSqlDialog(true)}
                  className="w-full py-2 bg-gradient-to-r from-emerald-600/20 to-teal-600/20 hover:from-emerald-600/35 hover:to-teal-600/35 hover:border-emerald-500/50 border border-emerald-500/20 text-emerald-300 font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>Setup Supabase SQL DDL Schema</span>
                </button>
              </div>

            </div>

            {/* Right Multi-Mode Auth Cards Column */}
            <div className="md:col-span-7 bg-white/10 backdrop-blur-md p-8 rounded-3xl border border-white/10 shadow-2xl space-y-6 text-slate-900">
              <div className="flex border-b border-white/15 pb-2 justify-center gap-6">
                <button 
                  onClick={() => setIsRegistering(false)} 
                  className={`text-lg font-bold pb-2 transition-all ${!isRegistering ? "text-white border-b-2 border-blue-400" : "text-slate-400 hover:text-white"}`}
                >
                  System Access Login
                </button>
                <button 
                  onClick={() => setIsRegistering(true)} 
                  className={`text-lg font-bold pb-2 transition-all ${isRegistering ? "text-white border-b-2 border-blue-400" : "text-slate-400 hover:text-white"}`}
                >
                  Register Citizen Profile
                </button>
              </div>

              {authError && (
                <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/50 text-rose-200 text-xs flex items-center gap-3">
                  <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-400" />
                  <span>{authError}</span>
                </div>
              )}

              {!isRegistering ? (
                /* Login Section Form */
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">Government Email Address</label>
                    <input 
                      type="email" 
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="e.g. name@smartcity.gov"
                      className="w-full px-4 py-3 bg-slate-950/50 text-white rounded-xl border border-white/15 focus:outline-none focus:border-blue-400 text-sm transition-all"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">Encrypted Security Password</label>
                    <input 
                      type="password" 
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-4 py-3 bg-slate-950/50 text-white rounded-xl border border-white/15 focus:outline-none focus:border-blue-400 text-sm transition-all"
                      required
                    />
                  </div>
                  <button type="submit" className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-lg shadow-blue-900/30 transition-all text-sm uppercase tracking-wider">
                    Sign in with Secure JWT
                  </button>

                  {/* Immediate Quick Access Badges for testers */}
                  <div className="pt-4 border-t border-white/10 mt-6">
                    <p className="text-[10px] text-slate-300 font-bold uppercase tracking-widest text-center mb-3">Instant Operational Presets</p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      <button 
                        type="button"
                        onClick={() => applyPresetLogin("citizen@smartcity.gov", "citizen123")}
                        className="py-1.5 px-2 bg-slate-950/40 text-blue-300 border border-blue-500/20 hover:border-blue-400 text-[10px] font-bold rounded-lg transition-all"
                      >
                        👥 Citizen Account
                      </button>
                      <button 
                        type="button"
                        onClick={() => applyPresetLogin("admin@smartcity.gov", "admin123")}
                        className="py-1.5 px-2 bg-slate-950/40 text-emerald-300 border border-emerald-500/20 hover:border-emerald-400 text-[10px] font-bold rounded-lg transition-all"
                      >
                        ⚙️ Global Admin
                      </button>
                      <button 
                        type="button"
                        onClick={() => applyPresetLogin("roads@smartcity.gov", "officer123")}
                        className="py-1.5 px-2 bg-slate-950/40 text-amber-300 border border-amber-500/20 hover:border-amber-400 text-[10px] font-bold rounded-lg transition-all"
                      >
                        🚧 Roads Officer
                      </button>
                      <button 
                        type="button"
                        onClick={() => applyPresetLogin("water@smartcity.gov", "officer123")}
                        className="py-1.5 px-2 bg-slate-950/40 text-cyan-300 border border-cyan-500/20 hover:border-cyan-400 text-[10px] font-bold rounded-lg transition-all"
                      >
                        💧 Water Officer
                      </button>
                    </div>
                  </div>
                </form>
              ) : (
                /* Registration Section Form */
                <form onSubmit={handleRegister} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">Human Name</label>
                    <input 
                      type="text" 
                      value={registerName}
                      onChange={(e) => setRegisterName(e.target.value)}
                      placeholder="Your registered full name"
                      className="w-full px-4 py-3 bg-slate-950/50 text-white rounded-xl border border-white/15 focus:outline-none focus:border-blue-400 text-sm transition-all"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">Email Address</label>
                    <input 
                      type="email" 
                      value={registerEmail}
                      onChange={(e) => setRegisterEmail(e.target.value)}
                      placeholder="registered@smartcity.gov"
                      className="w-full px-4 py-3 bg-slate-950/50 text-white rounded-xl border border-white/15 focus:outline-none focus:border-blue-400 text-sm transition-all"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">Secure Password</label>
                    <input 
                      type="password" 
                      value={registerPassword}
                      onChange={(e) => setRegisterPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-4 py-3 bg-slate-950/50 text-white rounded-xl border border-white/15 focus:outline-none focus:border-blue-400 text-sm transition-all"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">Role Type</label>
                      <select 
                        value={registerRole}
                        onChange={(e: any) => setRegisterRole(e.target.value)}
                        className="w-full px-4 py-3 bg-slate-950/50 text-white rounded-xl border border-white/15 focus:outline-none focus:border-blue-400 text-xs font-semibold appearance-none cursor-pointer"
                      >
                        <option value="citizen">Citizen Representative</option>
                        <option value="officer">Department Officer</option>
                        <option value="admin">Global Administrator</option>
                      </select>
                    </div>
                    {registerRole === "officer" && (
                      <div>
                        <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">Department</label>
                        <select 
                          value={registerDept}
                          onChange={(e) => setRegisterDept(e.target.value)}
                          className="w-full px-4 py-3 bg-slate-950/50 text-white rounded-xl border border-white/15 focus:outline-none focus:border-blue-400 text-xs font-semibold appearance-none cursor-pointer"
                        >
                          {DEPARTMENTS.map(d => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                  <button type="submit" className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-lg shadow-emerald-900/30 transition-all text-sm uppercase tracking-wider">
                    Submit Registration & Get JWT
                  </button>
                </form>
              )}
            </div>

          </div>
        </div>
      ) : (

        /* Logged In Application Layout */
        <div className="flex-1 flex max-w-[1440px] mx-auto w-full bg-slate-50 min-h-screen border-x border-slate-200 shadow-xl overflow-hidden">
          
          {/* Main Sidebar Component */}
          <aside className="w-72 bg-slate-900 text-slate-300 flex flex-col flex-shrink-0 border-r border-slate-800">
            {/* Header / Brand block */}
            <div className="p-6 border-b border-slate-800 flex items-center gap-3">
              <div className="w-9 h-9 bg-gradient-to-tr from-emerald-500 via-teal-600 to-blue-600 rounded-xl flex items-center justify-center relative shadow-md shadow-emerald-500/10 border border-emerald-400/30 flex-shrink-0">
                <Building2 className="w-5 h-5 text-white" />
                <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-amber-500 rounded flex items-center justify-center border border-slate-900 shadow">
                  <Wrench className="w-2.5 h-2.5 text-slate-950 stroke-[3]" />
                </div>
              </div>
              <div className="leading-tight">
                <h1 className="text-base font-black text-white tracking-tight">SheharFix</h1>
                <p className="text-[9px] text-emerald-400 font-bold uppercase tracking-widest">Smart City AI</p>
              </div>
            </div>

            {/* Profile Brief Info */}
            <div className="p-5 border-b border-slate-800 flex flex-col gap-3 bg-slate-950/20">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-600 to-emerald-500 flex items-center justify-center font-bold text-white uppercase text-sm border border-slate-700">
                  {user?.name.substring(0, 2)}
                </div>
                <div>
                  <p className="text-xs font-extrabold text-white leading-none mb-1">{user?.name}</p>
                  <p className="text-[10px] text-slate-400 capitalize bg-slate-800 px-2 py-0.5 rounded-full inline-block font-semibold">
                    {user?.role} {user?.department ? `(${user.department})` : ""}
                  </p>
                </div>
              </div>
              {user?.role !== "admin" && (
                <button 
                  onClick={promoteToAdmin}
                  className="w-full mt-1 py-2 px-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-[10px] font-bold text-white uppercase tracking-wider rounded-xl border border-blue-500/30 flex items-center justify-center gap-1.5 transition-all shadow-md shadow-blue-900/40 hover:shadow-lg hover:shadow-blue-900/60 duration-300"
                >
                  ⚡ Elevate to Global Admin
                </button>
              )}
            </div>

            {/* Main Navigation Stack */}
            <nav className="flex-1 px-4 py-6 space-y-1">
              
              <button 
                onClick={() => { setActiveTab("dashboard"); setFormSuccessComplaint(null); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                  activeTab === "dashboard" ? "bg-blue-600 text-white shadow-lg shadow-blue-600/10" : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                }`}
              >
                <Layers className="w-5 h-5" />
                <span>
                  {user?.role === "citizen" ? "My Complaints Profile" : 
                   user?.role === "officer" ? "Department Roster" : "Master Hub"}
                </span>
                {user?.role !== "citizen" && complaints.filter(c => c.status === "Pending").length > 0 && (
                  <span className="ml-auto w-5 h-5 bg-rose-600 font-bold text-[10px] text-white rounded-full flex items-center justify-center">
                    {complaints.filter(c => c.status === "Pending").length}
                  </span>
                )}
              </button>

              {user?.role === "citizen" && (
                <button 
                  onClick={() => { setActiveTab("new-complaint"); setFormSuccessComplaint(null); }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                    activeTab === "new-complaint" ? "bg-blue-600 text-white shadow-lg shadow-blue-600/10" : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                  }`}
                >
                  <MapPin className="w-5 h-5" />
                  <span>Raise Emergency Complaint</span>
                </button>
              )}

              <button 
                onClick={() => { setActiveTab("heatmap"); setFormSuccessComplaint(null); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                  activeTab === "heatmap" ? "bg-blue-600 text-white shadow-lg shadow-blue-600/10" : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                }`}
              >
                <Activity className="w-5 h-5" />
                <span>Hotspots Heatmap</span>
              </button>

              {user?.role === "admin" && (
                <>
                  <button 
                    onClick={() => { setActiveTab("analytics"); setFormSuccessComplaint(null); }}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                      activeTab === "analytics" ? "bg-blue-600 text-white shadow-lg shadow-blue-600/10" : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                    }`}
                  >
                    <TrendingUp className="w-5 h-5" />
                    <span>AI Engine Analytics</span>
                  </button>

                  <button 
                    onClick={() => { setActiveTab("emails"); setFormSuccessComplaint(null); }}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                      activeTab === "emails" ? "bg-blue-600 text-white shadow-lg shadow-blue-600/10" : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                    }`}
                  >
                    <Mail className="w-5 h-5" />
                    <span>SMTP Outbound Emails</span>
                  </button>
                </>
              )}

            </nav>

            {/* Neural Diagnostics Status Widget */}
            <div className="p-4 mx-4 mb-4 bg-slate-950/40 rounded-2xl border border-slate-800 space-y-2">
              <span className="text-[9px] font-extrabold tracking-widest text-slate-400 uppercase block">Smart City Diagnostic Rail</span>
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
                <span className="text-xs text-emerald-400 font-medium font-mono">Bi-LSTM: 94.2% Train</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
                <span className="text-xs text-emerald-400 font-medium font-mono">Similarity: cosine active</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
                <span className="text-xs text-emerald-400 font-medium font-mono">Vision OCR: enabled</span>
              </div>
              <button
                type="button"
                onClick={() => setShowSqlDialog(true)}
                className="mt-2.5 w-full py-1.5 px-2 bg-slate-900 border border-slate-850 hover:bg-slate-800 text-[10px] text-slate-300 font-bold uppercase tracking-wider rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Database className="w-3.5 h-3.5 text-blue-500" />
                <span>Supabase Setup SQL</span>
              </button>
            </div>

            {/* Logout Trigger */}
            <div className="p-4 border-t border-slate-800 mt-auto">
              <button 
                onClick={logout}
                className="w-full flex items-center gap-3 px-4 py-3 text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 rounded-xl text-sm font-semibold transition-all"
              >
                <LogOut className="w-5 h-5" />
                <span>Disconnect Access</span>
              </button>
            </div>
          </aside>

          {/* Core Master Dashboard Hub */}
          <main className="flex-1 flex flex-col min-w-0 bg-slate-50 relative overflow-y-auto">
            
            {/* Top Operations Hub Banner Navbar */}
            <header className="h-20 bg-white border-b border-slate-200/80 px-8 flex items-center justify-between sticky top-0 z-35 backdrop-blur-md bg-white/90">
              <div className="flex items-center gap-4">
                <h2 className="text-xl font-black text-slate-900 capitalize tracking-tight flex items-center gap-2">
                  <span>{activeTab === "dashboard" ? "System Operations Grid" : 
                        activeTab === "new-complaint" ? "Raise Dynamic City Grievance" :
                        activeTab === "heatmap" ? "Regional Heatmap & Density Indices" :
                        activeTab === "analytics" ? "Administrative Analytics Workspace" : "SMTP Live Outbound Stream"}</span>
                </h2>
                <div className="hidden lg:inline-flex px-3.5 py-1 bg-slate-100 text-slate-600 rounded-full text-xs font-bold font-mono">
                  Bengaluru Smart Municipal Zone • 12.97°N, 77.59°E
                </div>
              </div>

              <div className="flex items-center gap-6">
                
                {/* Notification Dropdown Drawer Anchor */}
                <div className="relative">
                  <button 
                    onClick={() => {
                      setShowNotificationsMenu(!showNotificationsMenu);
                      if (!showNotificationsMenu) {
                        markNotificationsAsRead();
                      }
                    }}
                    className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700/80 rounded-xl transition-all relative focus:outline-none"
                  >
                    <Bell className="w-5 h-5" />
                    {notifications.filter(n => !n.read).length > 0 && (
                      <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-600 text-white text-[10px] font-black rounded-full flex items-center justify-center border-2 border-white animate-bounce">
                        {notifications.filter(n => !n.read).length}
                      </span>
                    )}
                  </button>

                  {/* Dropdown Menu Block */}
                  {showNotificationsMenu && (
                    <div className="absolute right-0 mt-3 w-80 bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden z-50">
                      <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                        <span className="font-bold text-xs text-slate-500 uppercase tracking-wider">Live System Alerts</span>
                        <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest">Active</span>
                      </div>
                      <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                        {notifications.length === 0 ? (
                          <p className="p-4 text-xs text-slate-500 text-center">No alerts registered in current buffer segment.</p>
                        ) : (
                          notifications.map(n => (
                            <div key={n.id} className={`p-4 text-xs ${!n.read ? "bg-blue-50/50" : ""}`}>
                              <p className="text-slate-800 font-medium leading-tight mb-1">{n.message}</p>
                              <span className="text-[9px] text-slate-400 font-mono italic">{new Date(n.createdAt).toLocaleTimeString()}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-xs font-extrabold text-slate-800">{user?.name}</p>
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{user?.role} Officer</p>
                  </div>
                  <div className="w-10 h-10 bg-gradient-to-tr from-blue-500 to-indigo-600 rounded-full flex items-center justify-center font-bold text-white uppercase text-sm select-none shadow">
                    {user?.name.substring(0, 2)}
                  </div>
                </div>

              </div>
            </header>

            {/* Tab: Dashboard (Master List operations) */}
            {activeTab === "dashboard" && (
              <div className="p-8 space-y-8 flex-1">
                
                {/* 4 Summary Cards matching visual sleek layout instructions */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  
                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm relative overflow-hidden">
                    <p className="text-slate-400 text-[10px] font-extrabold uppercase tracking-widest mb-1">Total Active Grievances</p>
                    <div className="flex justify-between items-end">
                      <h3 className="text-3xl font-black text-slate-900">{complaints.length}</h3>
                      <span className="text-emerald-500 text-[10px] font-black bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-100">
                        94.1% Conf
                      </span>
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm relative overflow-hidden">
                    <p className="text-slate-400 text-[10px] font-extrabold uppercase tracking-widest mb-1">Awaiting Inspection</p>
                    <div className="flex justify-between items-end">
                      <h3 className="text-3xl font-black text-slate-900">
                        {complaints.filter(c => c.status === "Pending" || c.status === "Assigned").length}
                      </h3>
                      <span className="text-amber-500 text-[10px] font-black bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-100">
                        Pending
                      </span>
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm relative overflow-hidden">
                    <p className="text-slate-400 text-[10px] font-extrabold uppercase tracking-widest mb-1">Critical Alerts Triggered</p>
                    <div className="flex justify-between items-end">
                      <h3 className="text-3xl font-black text-rose-600 animate-pulse">
                        {complaints.filter(c => c.priority === "Critical" && c.status !== "Resolved").length}
                      </h3>
                      <span className="text-rose-500 text-[10px] font-black bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-100">
                        Critical
                      </span>
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm relative overflow-hidden">
                    <p className="text-slate-400 text-[10px] font-extrabold uppercase tracking-widest mb-1">Average Resolution Delta</p>
                    <div className="flex justify-between items-end">
                      <h3 className="text-3xl font-black text-slate-900">4.1 hrs</h3>
                      <span className="text-blue-500 text-[10px] font-black bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100">
                        V-Stable
                      </span>
                    </div>
                  </div>

                </div>

                {/* Filters Hub Row */}
                <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                      <Filter className="w-5 h-5 text-slate-400" />
                      <h4 className="font-extrabold text-sm text-slate-800 uppercase tracking-wider">Dynamic Multi-Param Filters</h4>
                    </div>
                    <button 
                      onClick={() => { setStatusFilter(""); setDeptFilter(""); setWardFilter(""); setSearchQuery(""); }}
                      className="text-xs text-blue-600 hover:text-blue-700 font-bold flex items-center gap-1.5 transition-all self-start md:self-auto"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Clear Filters
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    
                    {/* Search Field */}
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input 
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search issue ID, title, description..."
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-xl focus:outline-none focus:border-blue-500 transition-all font-medium"
                      />
                    </div>

                    {/* Status Dropdown */}
                    <select 
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold rounded-xl focus:outline-none focus:border-blue-500 transition-all cursor-pointer"
                    >
                      <option value="">All Statuses (Pending/Assigned/Resolved...)</option>
                      <option value="Pending">Pending Review</option>
                      <option value="Assigned">Assigned to Dept</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Resolved">Resolved Successfully</option>
                      <option value="Rejected">Rejected / False Positive</option>
                    </select>

                    {/* Dept Dropdown */}
                    <select 
                      value={deptFilter}
                      onChange={(e) => setDeptFilter(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold rounded-xl focus:outline-none focus:border-blue-500 transition-all cursor-pointer"
                    >
                      <option value="">All Municipal Departments</option>
                      {DEPARTMENTS.map(d => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>

                    {/* Ward Dropdown */}
                    <select 
                      value={wardFilter}
                      onChange={(e) => setWardFilter(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold rounded-xl focus:outline-none focus:border-blue-500 transition-all cursor-pointer"
                    >
                      <option value="">All Municipal Wards</option>
                      {WARDS.map(w => (
                        <option key={w} value={w}>{w}</option>
                      ))}
                    </select>

                  </div>
                </div>

                {/* Queue Display & Ticket Focus Details Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                  
                  {/* Complaints master list queue block */}
                  <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-sm flex flex-col min-h-[500px]">
                    <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                      <h4 className="font-extrabold text-slate-800 tracking-tight text-sm uppercase">Active Routing Queue ({filteredComplaints.length})</h4>
                      <div className="flex gap-2">
                        <span className="text-[10px] font-bold text-slate-400">Showing auto-classified tickets</span>
                      </div>
                    </div>

                    <div className="flex-1 overflow-x-auto">
                      {filteredComplaints.length === 0 ? (
                        <div className="p-12 text-center flex flex-col items-center justify-center space-y-4">
                          <Inbox className="w-12 h-12 text-slate-300 stroke-1" />
                          <div>
                            <p className="font-bold text-slate-700 text-sm">No complaints logged matching search descriptors</p>
                            <p className="text-xs text-slate-400 mt-1">Raise a new complaint or adjust search parameters</p>
                          </div>
                        </div>
                      ) : (
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="text-[10px] uppercase tracking-widest text-slate-400 border-b border-slate-100">
                              <th className="px-6 py-4">Grievance & ID</th>
                              <th className="px-6 py-4">Dynamic Route Target</th>
                              <th className="px-6 py-4 text-center">Threat Level</th>
                              <th className="px-6 py-4">Action Status</th>
                            </tr>
                          </thead>
                          <tbody className="text-xs">
                            {filteredComplaints.map(comp => (
                              <tr 
                                key={comp.id} 
                                onClick={() => { setSelectedComplaint(comp); setResolvingId(null); }}
                                className={`border-b border-slate-100/50 hover:bg-slate-50 transition-all cursor-pointer ${
                                  selectedComplaint?.id === comp.id ? "bg-slate-50 border-l-4 border-l-blue-600" : ""
                                }`}
                              >
                                <td className="px-6 py-4 max-w-[240px]">
                                  <p className="font-extrabold text-slate-850 truncate">{comp.title}</p>
                                  <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-400">
                                    <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded font-extrabold text-slate-600 text-[9px]">#{comp.id}</span>
                                    <span className="truncate">{comp.location}</span>
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                  <span className="flex items-center gap-1.5 font-bold text-slate-700">
                                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[DEPARTMENTS.indexOf(comp.department)] || "#94a3b8" }}></div>
                                    {comp.department}
                                  </span>
                                  {comp.duplicateOf && (
                                    <span className="inline-block mt-0.5 bg-purple-50 text-purple-600 border border-purple-100 text-[9px] font-bold px-1.5 rounded uppercase">Duplicate of #{comp.duplicateOf}</span>
                                  )}
                                </td>
                                <td className="px-6 py-4 text-center">
                                  <div className="max-w-[100px] mx-auto">
                                    <div className="flex justify-between items-center text-[10px] font-mono font-bold text-slate-500 mb-1">
                                      <span>{comp.priority}</span>
                                      <span>{comp.severity}%</span>
                                    </div>
                                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                                      <div 
                                        className={`h-full rounded-full ${
                                          comp.priority === "Critical" ? "bg-rose-500" :
                                          comp.priority === "High" ? "bg-amber-500" :
                                          comp.priority === "Medium" ? "bg-blue-400" : "bg-emerald-400"
                                        }`} 
                                        style={{ width: `${comp.severity}%` }}
                                      ></div>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                  <span className={`px-2.5 py-1 rounded-lg text-[9px] font-black border uppercase tracking-widest ${
                                    comp.status === "Pending" ? "bg-slate-50 text-slate-600 border-slate-200" :
                                    comp.status === "Assigned" ? "bg-blue-50 text-blue-600 border-blue-200" :
                                    comp.status === "In Progress" ? "bg-amber-50 text-amber-600 border-amber-200 animate-pulse" :
                                    comp.status === "Resolved" ? "bg-emerald-50 text-emerald-600 border-emerald-200" :
                                    "bg-rose-50 text-rose-600 border-rose-200"
                                  }`}>
                                    {comp.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>

                  {/* Right side detailed evaluation card */}
                  <div className="lg:col-span-5 space-y-6">
                    {selectedComplaint ? (
                      <div className="bg-white rounded-2xl border border-slate-200/85 p-6 shadow-md space-y-6">
                        
                        <div className="flex justify-between items-start border-b border-slate-100 pb-4">
                          <div>
                            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block mb-0.5">Focus Workspace Ticket</span>
                            <h4 className="text-lg font-black text-slate-900 tracking-tight leading-snug">
                              {selectedComplaint.title}
                            </h4>
                            <div className="flex items-center gap-2 mt-2">
                              <span className="font-mono bg-slate-900 text-white font-extrabold text-[9px] px-2 py-0.5 rounded">
                                #{selectedComplaint.id}
                              </span>
                              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                {selectedComplaint.ward}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Complaint Details Description and dynamic details */}
                        <div className="space-y-4">
                          <div>
                            <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1.5">Grievance Description</p>
                            <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100 font-medium">
                              {selectedComplaint.description}
                            </p>
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1">Target Department</p>
                              <span className="flex items-center gap-1.5 py-1.5 px-3 bg-slate-100 text-slate-800 font-bold text-xs rounded-lg inline-block w-full">
                                <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: COLORS[DEPARTMENTS.indexOf(selectedComplaint.department)] || "#94a3b8" }}></span>
                                {selectedComplaint.department}
                              </span>
                            </div>
                            <div>
                              <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1">Assessed Urgency Priority</p>
                              <span className={`py-1.5 px-3 font-extrabold text-xs rounded-lg inline-block text-center w-full ${
                                selectedComplaint.priority === "Critical" ? "bg-rose-50 text-rose-700 border border-rose-200" :
                                selectedComplaint.priority === "High" ? "bg-amber-50 text-amber-700 border border-amber-200" :
                                selectedComplaint.priority === "Medium" ? "bg-blue-50 text-blue-700 border border-blue-200" :
                                "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              }`}>
                                {selectedComplaint.priority} Priority
                              </span>
                            </div>
                          </div>

                          <div>
                            <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1">Precise Landmark Address Reference</p>
                            <div className="flex items-center gap-2 text-xs text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-100">
                              <MapPin className="w-4 h-4 text-rose-500 shrink-0" />
                              <span className="font-semibold truncate">{selectedComplaint.location}</span>
                            </div>
                          </div>

                          {/* Dynamic uploaded snap image segment */}
                          {selectedComplaint.imageUrl && (
                            <div>
                              <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1.5">Incident Snapshot Uploaded</p>
                              <div className="rounded-xl overflow-hidden border border-slate-200/60 max-h-48 relative bg-slate-950 flex items-center justify-center">
                                <img src={selectedComplaint.imageUrl} alt="Incident" className="w-full h-full object-cover" />
                                <div className="absolute bottom-3 left-3 bg-slate-900/90 text-[10px] font-bold px-2 py-0.5 rounded text-white flex items-center gap-1.5">
                                  <Camera className="w-3.5 h-3.5" /> High Definition Attached
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Machine Learning inference trace log displays */}
                          {(selectedComplaint.ocrText || selectedComplaint.cnnDamageAnalysis) && (
                            <div className="bg-slate-900 text-slate-300 p-4 rounded-xl border border-slate-800 space-y-3 shadow-inner">
                              <div className="flex items-center gap-2 border-b border-slate-800 pb-1.5">
                                <Sparkles className="w-4 h-4 text-blue-400" />
                                <span className="text-[10px] font-extrabold text-white uppercase tracking-widest">Neural Diagnostic Traces</span>
                              </div>
                              {selectedComplaint.ocrText && (
                                <div className="space-y-1">
                                  <span className="text-[8px] tracking-wider text-blue-400 font-bold uppercase font-mono">Vision OCR Panel Output:</span>
                                  <p className="text-[10px] font-mono text-emerald-450 italic bg-black/40 p-2 rounded">{selectedComplaint.ocrText}</p>
                                </div>
                              )}
                              {selectedComplaint.cnnDamageAnalysis && (
                                <div className="space-y-1">
                                  <span className="text-[8px] tracking-wider text-blue-400 font-bold uppercase font-mono">CNN Defect Severity Grade:</span>
                                  <p className="text-[10px] leading-relaxed text-slate-300 font-mono italic">{selectedComplaint.cnnDamageAnalysis}</p>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Resolution Output Log section if complete */}
                          {selectedComplaint.status === "Resolved" && (
                            <div className="bg-emerald-50 border border-emerald-150 p-4 rounded-xl space-y-3">
                              <div className="flex items-center gap-2">
                                <CheckCircle className="w-5 h-5 text-emerald-600" />
                                <span className="text-xs font-black text-emerald-900 uppercase">Resolution Success Log</span>
                              </div>
                              <p className="text-xs text-emerald-800 leading-relaxed font-semibold">
                                &ldquo;{selectedComplaint.resolutionRemarks || "The issue was evaluated and resolved successfully."}&rdquo;
                              </p>
                              {selectedComplaint.resolutionImageUrl && (
                                <div className="rounded-lg overflow-hidden border border-emerald-200">
                                  <img src={selectedComplaint.resolutionImageUrl} alt="Resolution" className="w-full h-32 object-cover" />
                                </div>
                              )}
                            </div>
                          )}

                        </div>

                        {/* Action buttons stack for administrators */}
                        {user.role === "admin" && selectedComplaint.status === "Pending" && (
                          <div className="pt-4 border-t border-slate-150 space-y-4">
                            <div className="bg-gradient-to-tr from-indigo-50 to-blue-50 border border-blue-150 p-4 rounded-xl space-y-3">
                              <div className="flex items-center gap-2">
                                <Sparkles className="w-5 h-5 text-blue-600 animate-spin" />
                                <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">Review & AI-Assistance Dispatch</span>
                              </div>
                              <p className="text-[11px] text-slate-600 leading-normal">
                                Review the computer-predicted severity rating and department routing index. Fine-tune parameters below before dispatching the active service ticket.
                              </p>

                              <div className="space-y-3 pt-2 text-xs">
                                {/* Department Select */}
                                <div>
                                  <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Route Department</label>
                                  <select 
                                    value={adminDept}
                                    onChange={(e) => setAdminDept(e.target.value)}
                                    className="w-full p-2 bg-white border border-slate-200 text-slate-800 text-xs font-semibold rounded-lg focus:outline-none focus:border-blue-500 transition-all cursor-pointer"
                                  >
                                    {DEPARTMENTS.map(d => (
                                      <option key={d} value={d}>{d}</option>
                                    ))}
                                  </select>
                                </div>

                                {/* Priority Selector */}
                                <div className="grid grid-cols-2 gap-3">
                                  <div>
                                    <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Manual Priority</label>
                                    <select 
                                      value={adminPriority}
                                      onChange={(e) => setAdminPriority(e.target.value as any)}
                                      className="w-full p-2 bg-white border border-slate-200 text-slate-800 text-xs font-semibold rounded-lg focus:outline-none focus:border-blue-500 transition-all cursor-pointer"
                                    >
                                      <option value="Low">Low</option>
                                      <option value="Medium">Medium</option>
                                      <option value="High">High</option>
                                      <option value="Critical">Critical</option>
                                    </select>
                                  </div>

                                  {/* Severity Slider */}
                                  <div>
                                    <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Severity ({adminSeverity}%)</label>
                                    <input 
                                      type="range"
                                      min={0}
                                      max={100}
                                      value={adminSeverity}
                                      onChange={(e) => setAdminSeverity(parseInt(e.target.value) || 50)}
                                      className="w-full accent-blue-600 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer mt-3"
                                    />
                                  </div>
                                </div>

                                {/* Settle Outbound dispatch trigger */}
                                <button
                                  type="button"
                                  onClick={() => handleForwardComplaint(selectedComplaint.id)}
                                  disabled={isAdminForwarding}
                                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-extrabold rounded-lg text-xs tracking-wider uppercase transition-all disabled:opacity-50 inline-flex items-center justify-center gap-2"
                                >
                                  {isAdminForwarding ? "Dispatching Outbound Assets..." : "Confirm & Forward to Officer"}
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Action buttons stack for department officers */}
                        {user.role === "officer" && selectedComplaint.status !== "Resolved" && selectedComplaint.status !== "Rejected" && (
                          <div className="pt-4 border-t border-slate-100 text-right">
                            {resolvingId === selectedComplaint.id ? (
                              <div className="space-y-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-left">
                                <p className="text-xs font-black text-slate-800 uppercase tracking-wide">Write Action Resolution Briefing</p>
                                
                                <div className="grid grid-cols-2 gap-3">
                                  <button 
                                    type="button"
                                    onClick={() => setResolutionStatus("Resolved")}
                                    className={`py-1.5 rounded-lg font-bold text-xs ${resolutionStatus === "Resolved" ? "bg-emerald-600 text-white" : "bg-white text-slate-700 border border-slate-200"}`}
                                  >
                                    RESOLVED
                                  </button>
                                  <button 
                                    type="button"
                                    onClick={() => setResolutionStatus("Rejected")}
                                    className={`py-1.5 rounded-lg font-bold text-xs ${resolutionStatus === "Rejected" ? "bg-rose-600 text-white" : "bg-white text-slate-700 border border-slate-200"}`}
                                  >
                                    REJECT/INVALID
                                  </button>
                                </div>

                                <div>
                                  <label className="block text-[10px] text-slate-400 font-bold uppercase mb-1">Remarks & Operation Details</label>
                                  <textarea 
                                    rows={3}
                                    value={resolutionRemarks}
                                    onChange={(e) => setResolutionRemarks(e.target.value)}
                                    placeholder="Write physical details etc. backfill asphalt, valves welded and sealed..."
                                    className="w-full p-2.5 bg-white border border-slate-200 text-xs rounded-lg focus:outline-none focus:border-blue-500 font-medium text-slate-800"
                                    required
                                  />
                                </div>

                                <div>
                                  <label className="block text-[10px] text-slate-400 font-bold uppercase mb-1">Attach Proof Photo (Optional)</label>
                                  <div className="flex items-center gap-3">
                                    <input 
                                      type="file" 
                                      accept="image/*" 
                                      onChange={handleProofImageUpload}
                                      className="text-xs font-semibold text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                                    />
                                  </div>
                                </div>

                                <div className="flex gap-2 justify-end">
                                  <button 
                                    onClick={() => setResolvingId(null)}
                                    className="px-3.5 py-1.5 bg-slate-200 hover:bg-slate-350 text-slate-800 font-bold rounded-lg text-xs"
                                  >
                                    Dismiss
                                  </button>
                                  <button 
                                    onClick={() => handleUpdateStatus(selectedComplaint.id)}
                                    disabled={isUpdatingStatus}
                                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs disabled:opacity-50"
                                  >
                                    {isUpdatingStatus ? "Applying..." : "Submit Dispatch Update"}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button 
                                onClick={() => { setResolvingId(selectedComplaint.id); setResolutionStatus("Resolved"); }}
                                className="px-5 py-2 w-full bg-slate-900 hover:bg-slate-855 text-white font-bold rounded-xl text-xs uppercase tracking-widest transition-all shadow"
                              >
                                Dispatch Update & Resolve
                              </button>
                            )}
                          </div>
                        )}

                        {/* Timeline tracking tracker */}
                        <div className="pt-4 border-t border-slate-100 space-y-4">
                          <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Routing Lifecycle Log Timeline</p>
                          <div className="space-y-4">
                            {selectedComplaint.history.map((hist, ind) => (
                              <div key={ind} className="flex gap-3 text-xs">
                                <div className="flex flex-col items-center">
                                  <div className={`w-3 h-3 rounded-full ${
                                    hist.status === "Pending" ? "bg-slate-300" :
                                    hist.status === "Assigned" ? "bg-blue-500" :
                                    hist.status === "In Progress" ? "bg-amber-400" : "bg-emerald-500"
                                  }`}></div>
                                  {ind !== selectedComplaint.history.length - 1 && (
                                    <div className="w-0.5 bg-slate-200 flex-1 my-1"></div>
                                  )}
                                </div>
                                <div className="space-y-0.5 pb-2">
                                  <div className="flex items-center gap-2">
                                    <span className="font-extrabold text-slate-800 text-[11px]">{hist.status}</span>
                                    <span className="text-[9px] text-slate-400 font-mono">{new Date(hist.updatedAt).toLocaleDateString()} at {new Date(hist.updatedAt).toLocaleTimeString()}</span>
                                  </div>
                                  <p className="text-slate-600 leading-tight text-[11px] font-medium">{hist.remarks}</p>
                                  <p className="text-[9px] text-slate-450 uppercase font-mono font-bold tracking-tight">By: {hist.updatedBy}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                      </div>
                    ) : (
                      <div className="bg-white rounded-2xl border border-slate-200/80 p-12 shadow-sm text-center flex flex-col items-center justify-center space-y-4 min-h-[400px]">
                        <Inbox className="w-12 h-12 text-slate-300 stroke-1" />
                        <div>
                          <p className="font-bold text-slate-700 text-sm">No ticket selected from active list</p>
                          <p className="text-xs text-slate-400 mt-1">Select any row from the routing queue to inspect AI inference properties, coordinates, logs or update resolution status.</p>
                        </div>
                      </div>
                    )}
                  </div>

                </div>

              </div>
            )}

            {/* Tab: Heatmap / Hotspots Grid view */}
            {activeTab === "heatmap" && (
              <div className="p-8 space-y-6 flex-1">
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
                  
                  <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                    <div>
                      <h4 className="text-base font-extrabold text-slate-900 uppercase tracking-tight">Live Region Hotspots Heatmap</h4>
                      <p className="text-xs text-slate-500">Visual mapping of active complaints density across smart city zones. Hover coordinates with high severity parameters.</p>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] bg-red-100 text-rose-700 font-extrabold px-3 py-1 rounded-full uppercase tracking-wider animate-pulse">Live Tracking Enabled</span>
                    </div>
                  </div>

                  {/* High fidelity interactive SVG Simulated Leaflet Map with heatmap gradient clouds */}
                  <div className="relative w-full h-[450px] bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden flex items-center justify-center">
                    
                    {/* Abstract high technology city mapping grids */}
                    <svg className="absolute inset-0 w-full h-full opacity-25 pointer-events-none" viewBox="0 0 800 450">
                      <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                        <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#334155" strokeWidth="1" />
                      </pattern>
                      <rect width="100%" height="100%" fill="url(#grid)" />
                      {/* Simulated Ward borders */}
                      <path d="M 120 100 L 250 80 L 320 220 L 150 250 Z" stroke="rgba(59, 130, 246, 0.4)" strokeWidth="2" fill="rgba(59, 130, 246, 0.05)" />
                      <path d="M 320 220 L 520 180 L 600 320 L 350 380 Z" stroke="rgba(34, 197, 94, 0.4)" strokeWidth="2" fill="rgba(34, 197, 94, 0.03)" />
                      <path d="M 150 250 L 350 380 L 200 440 L 40 350 Z" stroke="rgba(168, 85, 247, 0.4)" strokeWidth="2" fill="rgba(168, 85, 247, 0.03)" />
                      
                      {/* Plot WARD center coordinate labels onto map directly as visual anchor points */}
                      {Object.keys(WARD_COORDINATES).map((wardName, idx) => {
                        const coords = WARD_COORDINATES[wardName];
                        const xPct = ((coords.lng - 77.50) / 0.28) * 100;
                        const yPct = (1 - (coords.lat - 12.80) / 0.35) * 100;
                        return (
                          <g key={`ward-lbl-${idx}`}>
                            <circle cx={`${xPct}%`} cy={`${yPct}%`} r="3" fill="#64748b" opacity="0.6" />
                            <text x={`${xPct + 1}%`} y={`${yPct + 1}%`} fill="#64748b" fontSize="8" className="font-sans font-semibold tracking-wider select-none opacity-50 uppercase">{wardName.replace("Ward ", "").split(" (")[idx % 2 === 0 ? 0 : 1]?.replace(")", "") || wardName}</text>
                          </g>
                        );
                      })}
                    </svg>

                    {/* Heatmap intensity radial circles */}
                    {complaints.filter(c => c.status !== "Resolved" && c.status !== "Rejected").map((c, i) => (
                      <div 
                        key={`radial-${i}`}
                        className={`absolute rounded-full transition-all duration-1000 blur-md ${
                          c.priority === "Critical" ? "bg-rose-500/20 animate-pulse" : 
                          c.priority === "High" ? "bg-amber-500/15" : "bg-blue-500/12"
                        }`}
                        style={{
                          width: `${c.severity * 1.8}px`,
                          height: `${c.severity * 1.8}px`,
                          // Project relative Bangalore coordinates onto clean pixel scale
                          left: `${((c.longitude - 77.50) / 0.28) * 100}%`,
                          top: `${(1 - (c.latitude - 12.80) / 0.35) * 100}%`,
                          transform: "translate(-50%, -50%)"
                        }}
                      />
                    ))}

                    {/* Complaint visual pin labels */}
                    {complaints.filter(c => c.status !== "Resolved" && c.status !== "Rejected").map((c, i) => (
                      <div 
                        key={`pin-${i}`}
                        onClick={() => { setSelectedComplaint(c); triggerToast(`Target mapped complaint #${c.id}`, "info"); }}
                        className="absolute cursor-pointer z-20 group"
                        style={{
                          left: `${((c.longitude - 77.50) / 0.28) * 100}%`,
                          top: `${(1 - (c.latitude - 12.80) / 0.35) * 100}%`,
                          transform: "translate(-50%, -50%)"
                        }}
                      >
                        <div className={`p-1.5 rounded-full border-2 border-white shadow-xl flex items-center justify-center transition-all hover:scale-125 ${
                          c.priority === "Critical" ? "bg-rose-600 animate-bounce" :
                          c.priority === "High" ? "bg-amber-500" :
                          c.priority === "Medium" ? "bg-blue-550 bg-blue-600" : "bg-emerald-500"
                        }`}>
                          <AlertCircle className="w-3 text-white h-3" />
                        </div>

                        {/* Interactive hover indicator tooltip info */}
                        <div className="absolute left-1/2 bottom-full transform -translate-x-1/2 mb-2 hidden group-hover:block bg-slate-900 border border-slate-700 p-3 rounded-lg text-white pointer-events-none w-48 text-[11px] z-50 shadow-2xl">
                          <p className="font-extrabold truncate">{c.title}</p>
                          <p className="mt-1 font-mono text-slate-400">ID: #{c.id}</p>
                          <p className="font-semibold text-blue-400">Dept: {c.department}</p>
                          <p className="font-semibold text-rose-450 text-rose-400">Severity Score: {c.severity}/100 ({c.priority})</p>
                          <p className="text-[10px] italic text-slate-400 mt-1 truncate">{c.location}</p>
                        </div>
                      </div>
                    ))}

                    {/* Geographic legends overlays */}
                    <div className="absolute bottom-5 left-5 bg-slate-900/95 border border-slate-800 p-4 rounded-xl text-white space-y-1.5 z-40 max-w-[220px] shadow-lg">
                      <p className="text-[10px] font-black uppercase text-blue-450 text-blue-400 tracking-widest">Regional Heatmap Legend</p>
                      <div className="flex items-center gap-1.5 text-xs">
                        <div className="w-2.5 h-2.5 rounded-full bg-rose-600"></div>
                        <span>Critical Threat Zone (≥85)</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs">
                        <div className="w-2.5 h-2.5 rounded-full bg-amber-500"></div>
                        <span>High Risk Areas (65–84)</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs">
                        <div className="w-2.5 h-2.5 rounded-full bg-blue-500"></div>
                        <span>Normal Work Group (&lt;65)</span>
                      </div>
                    </div>

                    <div className="absolute top-5 right-5 bg-slate-900/90 border border-slate-800 px-4 py-2 rounded-xl text-white z-40">
                      <p className="text-[9px] font-mono text-emerald-400 font-bold tracking-widest">MAP ACCELERATED ENGINE V2.4</p>
                    </div>

                  </div>

                  {/* Ward indices statistics table */}
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                    {WARDS.map((w, ind) => {
                      const list = complaints.filter(c => c.ward === w && c.status !== "Resolved");
                      return (
                        <div key={ind} className="p-4 bg-slate-50 border border-slate-200/60 rounded-xl text-center space-y-1">
                          <p className="text-[10px] font-extrabold uppercase text-slate-400 truncate">{w.replace("Ward ", "")}</p>
                          <h5 className="text-2xl font-black text-slate-800">{list.length}</h5>
                          <p className="text-[9px] text-slate-400 font-bold uppercase">Active Tickets</p>
                        </div>
                      );
                    })}
                  </div>

                </div>
              </div>
            )}

            {/* Tab: Raise New Emergency Complaint (for citizens) */}
            {activeTab === "new-complaint" && user?.role === "citizen" && (
              <div className="p-8 max-w-4xl mx-auto w-full space-y-6">
                
                {formSuccessComplaint ? (
                  <div className="bg-emerald-50 border border-emerald-250 p-8 rounded-3xl space-y-6 shadow-md">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-10 h-10 text-emerald-600 animate-bounce" />
                      <div>
                        <h4 className="text-xl font-extrabold text-emerald-900 tracking-tight">AI Complaint Processing Hub Results</h4>
                        <p className="text-xs text-emerald-700">Multi-Pipeline assessment calculated successfully. Incident routed.</p>
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-emerald-150 p-6 space-y-4">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-semibold">
                        <div className="space-y-0.5">
                          <p className="text-slate-400 text-[10px] uppercase">Assigned Ticket ID</p>
                          <p className="text-slate-800 font-mono font-black">#{formSuccessComplaint.id}</p>
                        </div>
                        <div className="space-y-0.5">
                          <p className="text-slate-400 text-[10px] uppercase">Rerouted Department</p>
                          <p className="text-blue-600 font-bold">{formSuccessComplaint.department}</p>
                        </div>
                        <div className="space-y-0.5">
                          <p className="text-slate-400 text-[10px] uppercase">Dynamic Priority</p>
                          <p className="text-rose-600 font-bold">{formSuccessComplaint.priority}</p>
                        </div>
                        <div className="space-y-0.5">
                          <p className="text-slate-400 text-[10px] uppercase">Risk Severity Rating</p>
                          <p className="font-extrabold text-slate-850">{formSuccessComplaint.severity}% / 100</p>
                        </div>
                      </div>

                      {/* Display NLP Tokens and Cleaned representation */}
                      <div className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div>
                          <p className="text-slate-400 text-[10px] uppercase font-bold tracking-widest mb-1.5">Auto Cleaned Complaint Text</p>
                          <div className="p-3 bg-slate-50 border border-slate-150 rounded-lg text-slate-700 italic">
                            &ldquo;{formSuccessComplaint.title} {formSuccessComplaint.description}&rdquo;
                          </div>
                        </div>

                        <div>
                          <p className="text-slate-400 text-[10px] uppercase font-bold tracking-widest mb-1.5">Sentence Deduplication Engine</p>
                          <div className="p-3 bg-slate-50 border border-slate-150 rounded-lg text-slate-700">
                            {formSuccessComplaint.duplicateOf ? (
                              <p className="font-bold text-purple-700">🚨 Duplicate match detected! Synced with existing Ticket ID #{formSuccessComplaint.duplicateOf}.</p>
                            ) : (
                              <p className="text-emerald-700 font-bold">✓ Unique Report. Checked against previous historical database corpus.</p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Vision results if present */}
                      {(formSuccessComplaint.ocrText || formSuccessComplaint.cnnDamageAnalysis) && (
                        <div className="pt-4 border-t border-slate-150 space-y-2">
                          <p className="text-slate-400 text-[10px] uppercase font-bold tracking-widest">Vision-3.5 Damage Assessment Results</p>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                            {formSuccessComplaint.ocrText && (
                              <div className="p-3 bg-slate-900 text-slate-300 rounded-lg font-mono">
                                <span className="text-[8px] text-blue-400 uppercase tracking-widest block">Extracted OCR labels:</span>
                                {formSuccessComplaint.ocrText}
                              </div>
                            )}
                            {formSuccessComplaint.cnnDamageAnalysis && (
                              <div className="p-3 bg-slate-900 text-slate-300 rounded-lg font-mono">
                                <span className="text-[8px] text-blue-400 uppercase tracking-widest block">CNN Damage analysis description:</span>
                                {formSuccessComplaint.cnnDamageAnalysis}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                    </div>

                    <div className="text-right">
                      <button 
                        onClick={() => { setFormSuccessComplaint(null); setActiveTab("dashboard"); }}
                        className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs uppercase tracking-widest transition-all"
                      >
                        Proceed to History Cabinet
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-white p-8 rounded-3xl border border-slate-200/80 shadow-md space-y-6">
                    <div className="border-b border-slate-150 pb-4">
                      <h4 className="text-lg font-extrabold text-slate-900 uppercase tracking-tight">Raise New City Infrastructure Grievance</h4>
                      <p className="text-xs text-slate-500">Your complaint will be parsed through our Bi-LSTM NLP router to auto-assign it to the correct department with exact risk priorities. Please make physical reference clear.</p>
                    </div>

                    <form onSubmit={handleRaiseComplaint} className="space-y-6">
                      
                      {/* Title block */}
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Short Complaint Title</label>
                        <input 
                          type="text"
                          value={newTitle}
                          onChange={(e) => setNewTitle(e.target.value)}
                          placeholder="e.g. Major water mains leak or Broken overhead transformer"
                          className="w-full px-4 py-3 bg-slate-50 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:border-blue-500 text-slate-800 transition-all"
                          required
                        />
                      </div>

                      {/* Description block */}
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Detailed Narrative & Context</label>
                        <textarea 
                          rows={4}
                          value={newDesc}
                          onChange={(e) => setNewDesc(e.target.value)}
                          placeholder="Write key references. Is there any immediate physical danger to pedestrians or electrical risk? How long has the leak been active?"
                          className="w-full px-4 py-3 bg-slate-50 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-blue-500 text-slate-800 transition-all leading-relaxed"
                          required
                        />
                      </div>

                      {/* Coordinates, Ward and location reference */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Physical Location / Landmark Reference</label>
                          <input 
                            type="text"
                            value={newLocAddress}
                            onChange={(e) => setNewLocAddress(e.target.value)}
                            placeholder="e.g. Near Indiranagar Metro pillar 124"
                            className="w-full px-4 py-3 bg-slate-50 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:border-blue-500 text-slate-800 transition-all mb-4"
                            required
                          />

                          <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Select Target Ward</label>
                            <select 
                              value={newWard}
                              onChange={(e) => setNewWard(e.target.value)}
                              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 text-xs font-extrabold rounded-xl focus:outline-none focus:border-blue-500 transition-all cursor-pointer"
                            >
                              {WARDS.map(w => (
                                <option key={w} value={w}>{w}</option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Interactive Click-to-Coordinate visual canvas picker */}
                        <div>
                          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Geographic Coordinates (Click map to pin)</label>
                          
                          <div 
                            onClick={(e) => {
                              const rect = e.currentTarget.getBoundingClientRect();
                              const x = e.clientX - rect.left;
                              const y = e.clientY - rect.top;
                              // Project x, y back into Bangalore coordinates approx:
                              // lat: 12.92 to 13.02
                              // lng: 77.55 to 77.75
                              const latPercent = 1 - (y / rect.height);
                              const lngPercent = x / rect.width;
                              const projectedLat = parseFloat((12.92 + (latPercent * 0.1)).toFixed(5));
                              const projectedLng = parseFloat((77.55 + (lngPercent * 0.2)).toFixed(5));
                              setNewLat(projectedLat);
                              setNewLng(projectedLng);
                              triggerToast(`Pinned coordinates: ${projectedLat}°N, ${projectedLng}°E`, "info");
                            }}
                            className="h-32 bg-slate-900 border border-slate-800 rounded-xl relative overflow-hidden cursor-crosshair flex items-center justify-center text-white"
                          >
                            {/* Simple mapping outlines */}
                            <p className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-widest pointer-events-none">Interactive GPS Pin grid</p>
                            
                            {/* visual pin placement */}
                            <div 
                              className="absolute w-4 h-4 rounded-full bg-rose-600 border border-white pointer-events-none animate-bounce"
                              style={{
                                left: `${((newLng - 77.55) / 0.2) * 100}%`,
                                top: `${(1 - (newLat - 12.92) / 0.1) * 100}%`,
                                transform: "translate(-50%, -50%)"
                              }}
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-4 mt-3">
                            <input 
                              type="number" 
                              step="any"
                              value={newLat}
                              onChange={(e) => setNewLat(parseFloat(e.target.value) || 12.9716)}
                              className="px-3 py-2 bg-slate-50 border border-slate-200 text-xs rounded-xl focus:outline-none"
                            />
                            <input 
                              type="number" 
                              step="any"
                              value={newLng}
                              onChange={(e) => setNewLng(parseFloat(e.target.value) || 77.5946)}
                              className="px-3 py-2 bg-slate-50 border border-slate-200 text-xs rounded-xl focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Image snapshot block */}
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Upload Incident Evidence Snapshot (Vision-3.5 input for OCR & Damage grading)</label>
                        <div className="flex items-center gap-4">
                          <input 
                            type="file" 
                            accept="image/*"
                            onChange={handleImageUpload}
                            className="text-xs font-semibold text-slate-500 file:mr-4 file:py-2.5 file:px-6 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                          />
                        </div>
                        {newImageBase64 && (
                          <div className="mt-4 rounded-xl overflow-hidden max-w-xs border border-slate-200">
                            <img src={newImageBase64} alt="Incident Upload Preview" className="w-full h-32 object-cover" />
                          </div>
                        )}
                      </div>

                      {/* Buttons */}
                      <div className="text-right pt-4 border-t border-slate-100">
                        <button 
                          type="submit"
                          disabled={isSubmitting}
                          className="px-8 py-3 bg-slate-900 hover:bg-slate-850 text-white font-bold rounded-xl text-xs uppercase tracking-widest transition-all disabled:opacity-50"
                        >
                          {isSubmitting ? "Running Neural Processing..." : "Launch AI Routing Classifier"}
                        </button>
                      </div>

                    </form>
                  </div>
                )}

              </div>
            )}

            {/* Tab: AI Engine Analytics (Admin only) */}
            {activeTab === "analytics" && user?.role === "admin" && (
              <div className="p-8 space-y-8 flex-1">
                
                {analyticsData ? (
                  <div className="space-y-8">
                    
                    {/* Metrics widgets row */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                      <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm text-center">
                        <p className="text-slate-400 text-[10px] font-black uppercase tracking-wider">Historical Database Corpus</p>
                        <h4 className="text-3xl font-black text-slate-900 mt-1">{analyticsData.statistics.total}</h4>
                        <p className="text-[10px] text-emerald-500 font-bold mt-1">✓ Live indexing sync</p>
                      </div>
                      <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm text-center">
                        <p className="text-slate-400 text-[10px] font-black uppercase tracking-wider">Engine Processing Queue</p>
                        <h4 className="text-3xl font-black text-slate-900 mt-1">{analyticsData.statistics.pending}</h4>
                        <p className="text-[10px] text-amber-500 font-bold mt-1">Pending action dispatch</p>
                      </div>
                      <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm text-center">
                        <p className="text-slate-400 text-[10px] font-black uppercase tracking-wider">Resolved Municipal Tickets</p>
                        <h4 className="text-3xl font-black text-emerald-600 mt-1">{analyticsData.statistics.resolved}</h4>
                        <p className="text-[10px] text-slate-400 font-bold mt-1">94.8% SLA retention</p>
                      </div>
                      <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm text-center">
                        <p className="text-slate-400 text-[10px] font-black uppercase tracking-wider">False Alarm Trashes</p>
                        <h4 className="text-3xl font-black text-slate-705 mt-1">{analyticsData.statistics.rejected}</h4>
                        <p className="text-[10px] text-rose-500 font-bold mt-1">Rejected by inspect guards</p>
                      </div>
                    </div>

                    {/* Chart visualizations block */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                      
                      {/* Department Distribution workload share bar chart */}
                      <div className="lg:col-span-8 bg-white p-6 rounded-2xl border border-slate-250 shadow-sm space-y-4">
                        <h5 className="font-extrabold text-slate-800 text-sm uppercase tracking-wider">Departmental Workload Density Allocation</h5>
                        <div className="h-64">
                          <ResponsiveContainer width="100%" height="100%">
                            <ReBarChart data={analyticsData.departmentDistribution}>
                              <XAxis dataKey="department" stroke="#94a3b8" fontSize={11} />
                              <YAxis stroke="#94a3b8" fontSize={11} />
                              <Tooltip cursor={{ fill: "rgba(148, 163, 184, 0.05)" }} />
                              <Bar dataKey="total" fill="#3b82f6" radius={[4, 4, 0, 0]}>
                                {analyticsData.departmentDistribution.map((entry: any, index: number) => (
                                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                              </Bar>
                            </ReBarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      {/* Priority breakdown pie chart */}
                      <div className="lg:col-span-4 bg-white p-6 rounded-2xl border border-slate-250 shadow-sm space-y-4 flex flex-col justify-between">
                        <h5 className="font-extrabold text-slate-800 text-sm uppercase tracking-wider">Risk Level Allocation Share</h5>
                        <div className="h-44 flex-1">
                          <ResponsiveContainer width="100%" height="100%">
                            <RePieChart>
                              <Pie
                                data={[
                                  { name: "Low", value: analyticsData.priorityDistribution.Low },
                                  { name: "Medium", value: analyticsData.priorityDistribution.Medium },
                                  { name: "High", value: analyticsData.priorityDistribution.High },
                                  { name: "Critical", value: analyticsData.priorityDistribution.Critical }
                                ]}
                                cx="50%"
                                cy="50%"
                                innerRadius={45}
                                outerRadius={60}
                                fill="#8884d8"
                                paddingAngle={5}
                                dataKey="value"
                              >
                                <Cell fill="#34d399" />
                                <Cell fill="#60a5fa" />
                                <Cell fill="#f59e0b" />
                                <Cell fill="#ef4444" />
                              </Pie>
                              <Tooltip />
                            </RePieChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[10px] font-bold text-slate-600 mt-4">
                          <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 bg-[#34d399] rounded"></div> Low ({analyticsData.priorityDistribution.Low})</div>
                          <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 bg-[#60a5fa] rounded"></div> Medium ({analyticsData.priorityDistribution.Medium})</div>
                          <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 bg-[#f59e0b] rounded"></div> High ({analyticsData.priorityDistribution.High})</div>
                          <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 bg-[#ef4444] rounded"></div> Critical ({analyticsData.priorityDistribution.Critical})</div>
                        </div>
                      </div>

                    </div>

                    {/* Ward maps distribution table details */}
                    <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
                      <h5 className="font-extrabold text-slate-800 text-sm uppercase tracking-wider">Ward Aggregations & Localized Risk Averages</h5>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left">
                          <thead>
                            <tr className="text-[10px] uppercase tracking-widest text-slate-400 border-b border-slate-100">
                              <th className="py-3">Municipal Zone Region</th>
                              <th className="py-3 text-center">Unresolved Complaints</th>
                              <th className="py-3 text-center">Mean Neural Severity Index</th>
                              <th className="py-3">Dynamic Map Anchors</th>
                            </tr>
                          </thead>
                          <tbody className="text-xs">
                            {analyticsData.wardAnalytics.map((wa: any, index: number) => (
                              <tr key={index} className="border-b border-slate-100">
                                <td className="py-4 font-extrabold text-slate-820">{wa.ward}</td>
                                <td className="py-4 text-center font-bold text-slate-700">{wa.count}</td>
                                <td className="py-4 text-center font-bold text-rose-500 font-mono">{wa.averageSeverity}%</td>
                                <td className="py-4 text-slate-400 font-mono text-[10px]">{wa.lat}°N, {wa.lng}°E</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                  </div>
                ) : (
                  <p className="text-center p-8 text-slate-500 font-medium">Assembling Administration Metrics Aggregates...</p>
                )}

              </div>
            )}

            {/* Tab: SMTP Simulated Outbound Email logs */}
            {activeTab === "emails" && user?.role === "admin" && (
              <div className="p-8 space-y-6 flex-1">
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                  <div className="border-b border-slate-100 pb-3 flex justify-between items-center">
                    <div>
                      <h4 className="text-base font-extrabold text-slate-900 uppercase tracking-tight">Outgoing Simulated SMTP Mailing Stream</h4>
                      <p className="text-xs text-slate-400">View real-time notifications dispatched to citizens and operational departments.</p>
                    </div>
                  </div>

                  {emails.length === 0 ? (
                    <p className="text-center py-12 text-slate-500 text-sm">No transaction mail logs generated in current lifecycle iteration.</p>
                  ) : (
                    <div className="space-y-4">
                      {emails.map(email => (
                        <div key={email.id} className="p-5 bg-slate-900 text-slate-300 rounded-xl border border-slate-850 space-y-2 font-mono">
                          <div className="flex justify-between text-[10px] border-b border-slate-800 pb-2">
                            <span>ID: {email.id}</span>
                            <span>{new Date(email.timestamp).toLocaleTimeString()}</span>
                          </div>
                          <div className="text-xs space-y-1">
                            <p><span className="text-blue-400 font-bold">To:</span> {email.to}</p>
                            <p><span className="text-emerald-400 font-bold">Subject:</span> {email.subject}</p>
                          </div>
                          <div className="pt-2 text-[11px] leading-relaxed text-slate-400 whitespace-pre-wrap">
                            {email.body}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Bottom Systems Status synced footer */}
            <footer className="h-14 bg-white border-t border-slate-200 mt-auto px-8 flex flex-col sm:flex-row items-center justify-between gap-4 py-4 w-full">
              <div className="flex items-center gap-4 text-[10px] font-bold text-slate-400">
                <span className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></div>
                  SYSTEM SYNC ON CLOUDCONTAINERS
                </span>
                <span>•</span>
                <span>LAST RETRAIN: 02:00 AM TODAY</span>
              </div>
              <div className="flex items-center gap-4 text-[10px] text-slate-500 font-semibold font-mono">
                <span className="bg-slate-900 text-white rounded text-[9px] font-bold tracking-widest px-2.5 py-0.5">
                  v2.4.1-STABLE
                </span>
                <p>&copy; 2026 SheharFix Smart City Platform</p>
              </div>
            </footer>

          </main>

        </div>
      )}

    </div>
  );
}
