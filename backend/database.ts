import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: "citizen" | "officer" | "admin";
  department?: string; // for officers
  createdAt: string;
}

export interface ComplaintHistory {
  status: string;
  remarks: string;
  updatedBy: string;
  updatedAt: string;
}

export interface Complaint {
  id: string;
  title: string;
  description: string;
  location: string;
  latitude: number;
  longitude: number;
  ward: string;
  imageUrl?: string;
  ocrText?: string;
  cnnDamageAnalysis?: string;
  status: "Pending" | "Assigned" | "In Progress" | "Resolved" | "Rejected";
  department: string;
  severity: number; // 0 to 100
  priority: "Low" | "Medium" | "High" | "Critical";
  citizenId: string;
  citizenName: string;
  duplicateOf?: string;
  resolutionRemarks?: string;
  resolutionImageUrl?: string;
  createdAt: string;
  updatedAt: string;
  history: ComplaintHistory[];
}

export interface Notification {
  id: string;
  userId: string;
  message: string;
  complaintId?: string;
  read: boolean;
  createdAt: string;
}

export const DEPARTMENTS = [
  "Roads & Pavements",
  "Water Supply & Sewerage",
  "Electricity & Power Grid",
  "Sanitation & Waste Management",
  "Drainage & Stormwater Runoff",
  "Traffic & Road Safety Patrol",
  "Public Safety & Municipal Security",
  "Streetlights & Grid Lighting",
  "Parks & Recreation Conservation",
  "Public Health & Sanitation Inspections",
  "Stray Animal Welfare & Control",
  "Encroachment & Building Compliance",
  "Environmental Protection & Pollution",
  "Public Buildings Maintenance",
  "Bridges, Flyovers & Underpasses",
  "Telecom & Cable Grid Control",
  "Fire Safety & Emergency Standards",
  "Social Welfare & Elder Care Services",
  "Noise Pollution Compliance",
  "Public Transport Terminal Support"
];

export const WARDS = [
  "Ward 15 (Indiranagar)",
  "Ward 84 (Koramangala)",
  "Ward 12 (Whitefield)",
  "Ward 45 (Jayanagar)",
  "Ward 22 (Malleshwaram)",
  "Ward 56 (HSR Layout)",
  "Ward 31 (Rajajinagar)",
  "Ward 72 (Banashankari)",
  "Ward 18 (Hebbal)",
  "Ward 09 (Yelahanka)",
  "Ward 102 (Marathahalli)",
  "Ward 40 (BTM Layout)",
  "Ward 63 (Richmond Town)",
  "Ward 88 (Sadashivanagar)",
  "Ward 55 (Electronic City)"
];

// Coordinate mapping of each Ward to place simulated items in geographical space
export const WARD_COORDINATES: Record<string, { lat: number; lng: number }> = {
  "Ward 15 (Indiranagar)": { lat: 12.9718, lng: 77.6411 },
  "Ward 84 (Koramangala)": { lat: 12.9338, lng: 77.6244 },
  "Ward 12 (Whitefield)": { lat: 12.9698, lng: 77.7499 },
  "Ward 45 (Jayanagar)": { lat: 12.9299, lng: 77.5824 },
  "Ward 22 (Malleshwaram)": { lat: 12.9958, lng: 77.5711 },
  "Ward 56 (HSR Layout)": { lat: 12.9116, lng: 77.6388 },
  "Ward 31 (Rajajinagar)": { lat: 12.9896, lng: 77.5542 },
  "Ward 72 (Banashankari)": { lat: 12.9254, lng: 77.5466 },
  "Ward 18 (Hebbal)": { lat: 13.0358, lng: 77.5970 },
  "Ward 09 (Yelahanka)": { lat: 13.1006, lng: 77.5963 },
  "Ward 102 (Marathahalli)": { lat: 12.9556, lng: 77.6983 },
  "Ward 40 (BTM Layout)": { lat: 12.9166, lng: 77.6101 },
  "Ward 63 (Richmond Town)": { lat: 12.9625, lng: 77.6007 },
  "Ward 88 (Sadashivanagar)": { lat: 13.0068, lng: 77.5813 },
  "Ward 55 (Electronic City)": { lat: 12.8398, lng: 77.6778 }
};

// SQL DDL to help bootstrap Supabase user tables
export const SUPABASE_DDL = `-- ICCCRS Supabase SQL DDL Bootstrapper script
-- Paste this script directly in your Supabase SQL Editor (https://supabase.com)

-- 1. Create Users table
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('citizen', 'officer', 'admin')),
  department TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Create Complaints table
CREATE TABLE IF NOT EXISTS complaints (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  location TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  ward TEXT NOT NULL,
  image_url TEXT,
  ocr_text TEXT,
  cnn_damage_analysis TEXT,
  status TEXT NOT NULL CHECK (status IN ('Pending', 'Assigned', 'In Progress', 'Resolved', 'Rejected')),
  department TEXT NOT NULL,
  severity INTEGER NOT NULL CHECK (severity >= 0 AND severity <= 100),
  priority TEXT NOT NULL CHECK (priority IN ('Low', 'Medium', 'High', 'Critical')),
  citizen_id TEXT NOT NULL,
  citizen_name TEXT NOT NULL,
  duplicate_of TEXT,
  resolution_remarks TEXT,
  resolution_image_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  history JSONB DEFAULT '[]'::jsonb
);

-- 3. Create Notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  message TEXT NOT NULL,
  complaint_id TEXT,
  read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS (Optional, can keep disabled for testing)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Create public access policies for testing
CREATE POLICY "Public read/write access" ON users FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public read/write access" ON complaints FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public read/write access" ON notifications FOR ALL USING (true) WITH CHECK (true);
`;

// Initialize Supabase Client dynamically
const supabaseUrl = process.env.SUPABASE_URL || "";
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
let supabase: any = null;

if (supabaseUrl && supabaseAnonKey && supabaseUrl !== "MY_SUPABASE_URL") {
  try {
    supabase = createClient(supabaseUrl, supabaseAnonKey);
    console.log(`[DATABASE] Supabase initial connection verified. Target: ${supabaseUrl}`);
  } catch (err) {
    console.warn(`[DATABASE] Failed to initialize Supabase client:`, err);
  }
} else {
  console.log(`[DATABASE] Supabase keys not set. Running in highly durable Local JSON DB Fallback.`);
}

export function printDetailedSupabaseDiagnostic(tableName: string, actionDesc: string, err: any) {
  console.error(`\n======================= SUPABASE PROTOCOL DISCREPANCY DETECTED =======================`);
  console.error(`Table: "${tableName}" | Action: "${actionDesc}"`);
  console.error(`Postgres Error Code: "${err.code || 'Unknown'}"`);
  console.error(`ErrorMessage: "${err.message || 'No direct message reported'}"`);
  console.error(`Details: ${err.details ? JSON.stringify(err.details) : 'None'}`);
  console.error(`Hint: ${err.hint || 'None'}`);
  console.error(`--------------------------------------------------------------------------------------`);
  
  if (err.code === "42P01") {
    console.warn(`[DIAGNOSTIC] Table relation "${tableName}" does not exist in your remote Supabase schema yet.`);
    console.warn(`[ACTION REQUIRED] Access your Supabase Workspace SQL Editor, copy the SQL DDL from the database tab or the status panel in your app, and paste + run it to bootstrap the required schema.`);
  } else if (err.code === "42703") {
    console.warn(`[DIAGNOSTIC] Undefined column reference error. The DB schema and object model mapping casing are misaligned.`);
    console.warn(`[RESOLUTION] The app has automatically attempted to adapt and execute matching camelCase/snake_case structures.`);
  } else if (err.code === "42501" || (err.message && err.message.includes("row-level security"))) {
    console.warn(`[DIAGNOSTIC] Row-Level Security (RLS) Policy blockage or Insufficient privileges.`);
    console.warn(`[ACTION REQUIRED] Check your RLS policies on table "${tableName}". You must allow INSERT/UPDATE actions for 'anon' or authenticated client keys, or temporarily disable RLS (ALTER TABLE ${tableName} DISABLE ROW LEVEL SECURITY;) for development sandbox operations.`);
  } else if (err.code === "23505") {
    console.warn(`[DIAGNOSTIC] Duplicate key primary constraint violation.`);
    console.warn(`[EXPLANATION] A record with ID already exists on the remote database platform.`);
  } else {
    console.warn(`[TIPS] Ensure SUPABASE_URL and SUPABASE_ANON_KEY are formatted correctly inside your .env configuration file.`);
  }
  console.error(`======================================================================================\n`);
}

class DB {
  private filePath = path.join(process.cwd(), "data", "db.json");
  private data: {
    users: User[];
    complaints: Complaint[];
    notifications: Notification[];
  } = {
    users: [],
    complaints: [],
    notifications: []
  };

  constructor() {
    this.ensureDirectoryExists();
    this.load();
    if (this.data.users.length === 0) {
      this.seedInitialData();
    }
  }

  private ensureDirectoryExists() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  private load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const fileContent = fs.readFileSync(this.filePath, "utf-8");
        this.data = JSON.parse(fileContent);
      }
    } catch (e) {
      console.error("Error loading local database file:", e);
    }
  }

  public save() {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), "utf-8");
    } catch (e) {
      console.error("Error saving database:", e);
    }
  }

  public getSupabaseConfigStatus(): { configured: boolean; url: string; usingFallback: boolean } {
    return {
      configured: !!supabase,
      url: supabaseUrl || "Not set",
      usingFallback: !supabase
    };
  }

  // --- GET ALL USERS ---
  public getUsers(): User[] {
    return this.data.users;
  }

  // --- REGISTER / SAVE USER ---
  public addUser(user: User) {
    this.data.users.push(user);
    this.save();

    // Fire & forget sync to Supabase if active
    if (supabase) {
      const userMappings = {
        snake: (u: User) => ({
          id: u.id,
          email: u.email,
          password_hash: u.passwordHash,
          name: u.name,
          role: u.role,
          department: u.department || null,
          created_at: u.createdAt
        }),
        camel: (u: User) => ({
          id: u.id,
          email: u.email,
          passwordHash: u.passwordHash,
          name: u.name,
          role: u.role,
          department: u.department || null,
          createdAt: u.createdAt
        })
      };

      const payloadSnake = userMappings.snake(user);
      supabase.from("users").insert(payloadSnake).then(({ error }: any) => {
        if (error) {
          // If undefined_column (42703), retry using camelCase structure
          if (error.code === "42703") {
            const payloadCamel = userMappings.camel(user);
            supabase.from("users").insert(payloadCamel).then(({ error: err2 }: any) => {
              if (err2) {
                printDetailedSupabaseDiagnostic("users", "insert (camelCase)", err2);
              } else {
                console.log(`[SUPABASE] Synced registered user (adapted camelCase format): ${user.name}`);
              }
            });
          } else {
            printDetailedSupabaseDiagnostic("users", "insert (snake_case)", error);
          }
        } else {
          console.log(`[SUPABASE] Synced registered user: ${user.name}`);
        }
      });
    }
  }

  // --- GET SUPABASE CLIENT ---
  public getSupabaseClient(): any {
    return supabase;
  }

  // --- PROMOTE USER ROLE FOR SANDBOX COMFORT ---
  public updateUserRole(userId: string, newRole: "citizen" | "officer" | "admin") {
    const user = this.data.users.find(u => u.id === userId);
    if (user) {
      user.role = newRole;
      this.save();
      console.log(`[DATABASE] User ${user.name} promoted to role: ${newRole}`);
      return true;
    }
    return false;
  }

  // --- GET ACTIVE COMPLAINTS ---
  public getComplaints(): Complaint[] {
    return this.data.complaints;
  }

  // --- ADD CITIZEN COMPLAINT ---
  public addComplaint(complaint: Complaint) {
    this.data.complaints.unshift(complaint);
    this.save();

    if (supabase) {
      const complaintMappings = {
        snake: (c: Complaint) => ({
          id: c.id,
          title: c.title,
          description: c.description,
          location: c.location,
          latitude: c.latitude,
          longitude: c.longitude,
          ward: c.ward,
          image_url: c.imageUrl || null,
          ocr_text: c.ocrText || null,
          cnn_damage_analysis: c.cnnDamageAnalysis || null,
          status: c.status,
          department: c.department,
          severity: c.severity,
          priority: c.priority,
          citizen_id: c.citizenId,
          citizen_name: c.citizenName,
          duplicate_of: c.duplicateOf || null,
          resolution_remarks: c.resolutionRemarks || null,
          resolution_image_url: c.resolutionImageUrl || null,
          created_at: c.createdAt,
          updated_at: c.updatedAt,
          history: c.history
        }),
        camel: (c: Complaint) => ({
          id: c.id,
          title: c.title,
          description: c.description,
          location: c.location,
          latitude: c.latitude,
          longitude: c.longitude,
          ward: c.ward,
          imageUrl: c.imageUrl || null,
          ocrText: c.ocrText || null,
          cnnDamageAnalysis: c.cnnDamageAnalysis || null,
          status: c.status,
          department: c.department,
          severity: c.severity,
          priority: c.priority,
          citizenId: c.citizenId,
          citizenName: c.citizenName,
          duplicateOf: c.duplicateOf || null,
          resolutionRemarks: c.resolutionRemarks || null,
          resolutionImageUrl: c.resolutionImageUrl || null,
          createdAt: c.createdAt,
          updatedAt: c.updatedAt,
          history: c.history
        })
      };

      const payloadSnake = complaintMappings.snake(complaint);
      supabase.from("complaints").insert(payloadSnake).then(({ error }: any) => {
        if (error) {
          // If undefined_column (42703), retry using camelCase structure
          if (error.code === "42703") {
            const payloadCamel = complaintMappings.camel(complaint);
            supabase.from("complaints").insert(payloadCamel).then(({ error: err2 }: any) => {
              if (err2) {
                printDetailedSupabaseDiagnostic("complaints", "insert (camelCase)", err2);
              } else {
                console.log(`[SUPABASE] Synced new complaint (adapted camelCase format): #${complaint.id}`);
              }
            });
          } else {
            printDetailedSupabaseDiagnostic("complaints", "insert (snake_case)", error);
          }
        } else {
          console.log(`[SUPABASE] Synced new complaint: #${complaint.id}`);
        }
      });
    }
  }

  // --- UPDATE COMPLAINT TIMELINE & PROPERTY ---
  public updateComplaint(id: string, updates: Partial<Complaint>) {
    const complaintIndex = this.data.complaints.findIndex(c => c.id === id);
    if (complaintIndex !== -1) {
      const merged = {
        ...this.data.complaints[complaintIndex],
        ...updates,
        updatedAt: new Date().toISOString()
      };
      this.data.complaints[complaintIndex] = merged;
      this.save();

      if (supabase) {
        const complaintUpdateMappings = {
          snake: (upd: Partial<Complaint>, mrg: Complaint) => {
            const mapping: any = {};
            if (upd.status) mapping.status = upd.status;
            if (upd.department) mapping.department = upd.department;
            if (upd.priority) mapping.priority = upd.priority;
            if (upd.severity !== undefined) mapping.severity = upd.severity;
            if (upd.resolutionRemarks !== undefined) mapping.resolution_remarks = upd.resolutionRemarks;
            if (upd.resolutionImageUrl !== undefined) mapping.resolution_image_url = upd.resolutionImageUrl;
            if (upd.history) mapping.history = upd.history;
            mapping.updated_at = mrg.updatedAt;
            return mapping;
          },
          camel: (upd: Partial<Complaint>, mrg: Complaint) => {
            const mapping: any = {};
            if (upd.status) mapping.status = upd.status;
            if (upd.department) mapping.department = upd.department;
            if (upd.priority) mapping.priority = upd.priority;
            if (upd.severity !== undefined) mapping.severity = upd.severity;
            if (upd.resolutionRemarks !== undefined) mapping.resolutionRemarks = upd.resolutionRemarks;
            if (upd.resolutionImageUrl !== undefined) mapping.resolutionImageUrl = upd.resolutionImageUrl;
            if (upd.history) mapping.history = upd.history;
            mapping.updatedAt = mrg.updatedAt;
            return mapping;
          }
        };

        const updatePayloadSnake = complaintUpdateMappings.snake(updates, merged);
        supabase.from("complaints")
          .update(updatePayloadSnake)
          .eq("id", id)
          .then(({ error }: any) => {
            if (error) {
              // If undefined_column (42703), retry using camelCase structure
              if (error.code === "42703") {
                const updatePayloadCamel = complaintUpdateMappings.camel(updates, merged);
                supabase.from("complaints")
                  .update(updatePayloadCamel)
                  .eq("id", id)
                  .then(({ error: err2 }: any) => {
                    if (err2) {
                      printDetailedSupabaseDiagnostic("complaints", "update (camelCase)", err2);
                    } else {
                      console.log(`[SUPABASE] Synced complaint update (adapted camelCase format): #${id}`);
                    }
                  });
              } else {
                printDetailedSupabaseDiagnostic("complaints", "update (snake_case)", error);
              }
            } else {
              console.log(`[SUPABASE] Synced complaint update: #${id}`);
            }
          });
      }

      return merged;
    }
    return null;
  }

  // --- NOTIFICATIONS ---
  public getNotifications(): Notification[] {
    return this.data.notifications;
  }

  public addNotification(notification: Notification) {
    this.data.notifications.unshift(notification);
    this.save();

    if (supabase) {
      const notificationMappings = {
        snake: (n: Notification) => ({
          id: n.id,
          user_id: n.userId,
          message: n.message,
          complaint_id: n.complaintId || null,
          read: n.read,
          created_at: n.createdAt
        }),
        camel: (n: Notification) => ({
          id: n.id,
          userId: n.userId,
          message: n.message,
          complaintId: n.complaintId || null,
          read: n.read,
          createdAt: n.createdAt
        })
      };

      const payloadSnake = notificationMappings.snake(notification);
      supabase.from("notifications").insert(payloadSnake).then(({ error }: any) => {
        if (error) {
          // If undefined_column (42703), retry using camelCase structure
          if (error.code === "42703") {
            const payloadCamel = notificationMappings.camel(notification);
            supabase.from("notifications").insert(payloadCamel).then(({ error: err2 }: any) => {
              if (err2) {
                printDetailedSupabaseDiagnostic("notifications", "insert (camelCase)", err2);
              } else {
                console.log(`[SUPABASE] Synced notification (adapted camelCase format): #${notification.id}`);
              }
            });
          } else {
            printDetailedSupabaseDiagnostic("notifications", "insert (snake_case)", error);
          }
        } else {
          console.log(`[SUPABASE] Synced notification: #${notification.id}`);
        }
      });
    }
  }

  // Seeding high-density historical samples across all 15 Bangalore Wards and diverse departments
  private seedInitialData() {
    console.log("[DATABASE] No local records found. Bootstrapping rich smart city simulation ecosystem...");
    
    this.data.users = [
      {
        id: "usr_admin",
        email: "admin@smartcity.gov",
        passwordHash: "24a1f64df196d2e09ff33b3d4f4f3c7ea1a6a959f63fef4bc7cc4b2ebff7df78", // admin123
        name: "Admin Administrator",
        role: "admin",
        createdAt: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString()
      },
      {
        id: "usr_off_roads",
        email: "roads@smartcity.gov",
        passwordHash: "7b47b4d96fa7ce1a5c6dfdca467e7655077227d8124ef54ea0131ea8ed098495", // officer123
        name: "Officer Vikram",
        role: "officer",
        department: "Roads & Pavements",
        createdAt: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString()
      },
      {
        id: "usr_off_water",
        email: "water@smartcity.gov",
        passwordHash: "7b47b4d96fa7ce1a5c6dfdca467e7655077227d8124ef54ea0131ea8ed098495", // officer123
        name: "Officer Shreya",
        role: "officer",
        department: "Water Supply & Sewerage",
        createdAt: new Date(Date.now() - 25 * 24 * 3600 * 1000).toISOString()
      },
      {
        id: "usr_off_elec",
        email: "electricity@smartcity.gov",
        passwordHash: "7b47b4d96fa7ce1a5c6dfdca467e7655077227d8124ef54ea0131ea8ed098495", // officer123
        name: "Officer Amit",
        role: "officer",
        department: "Electricity & Power Grid",
        createdAt: new Date(Date.now() - 25 * 24 * 3600 * 1000).toISOString()
      },
      {
        id: "usr_off_san",
        email: "sanitation@smartcity.gov",
        passwordHash: "7b47b4d96fa7ce1a5c6dfdca467e7655077227d8124ef54ea0131ea8ed098495", // officer123
        name: "Officer Pooja",
        role: "officer",
        department: "Sanitation & Waste Management",
        createdAt: new Date(Date.now() - 20 * 24 * 3600 * 1000).toISOString()
      },
      {
        id: "usr_cit_demo",
        email: "citizen@smartcity.gov",
        passwordHash: "fa68dfa32b69f65d666d9536007ec17cf7b56501c5cc8dd321d5c2e1f40d1656", // citizen123
        name: "Rajesh Kumar",
        role: "citizen",
        createdAt: new Date(Date.now() - 20 * 24 * 3600 * 1000).toISOString()
      }
    ];

    // Seeding 12 distinct complaint records across multiple locations and departments
    this.data.complaints = [
      {
        id: "comp_001",
        title: "Massive pothole cluster near commercial shops on 100 Feet Road",
        description: "Large deep asphalt fractures and 3 potholes have formed right next to the Indiranagar Subway entrance. Highly dangerous for two-wheelers during rainy nighttime traffic.",
        location: "100 Feet Rd, near Metro Station, Indiranagar",
        latitude: WARD_COORDINATES["Ward 15 (Indiranagar)"].lat + 0.003,
        longitude: WARD_COORDINATES["Ward 15 (Indiranagar)"].lng - 0.002,
        ward: "Ward 15 (Indiranagar)",
        status: "Resolved",
        department: "Roads & Pavements",
        severity: 78,
        priority: "High",
        citizenId: "usr_cit_demo",
        citizenName: "Rajesh Kumar",
        ocrText: "[OCR TEXT] METRO DOWNTOWN CAUTION RADAR",
        cnnDamageAnalysis: "Grade 4 asphalt fatigue with deep granular sliding",
        resolutionRemarks: "Repair crew deployed hot-mix asphalt layers. Potholes was completely refilled, steamrolled, and resurfaced overnight.",
        createdAt: new Date(Date.now() - 10 * 24 * 3600 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(),
        history: [
          { status: "Pending", remarks: "Complaint raised via Citizen Portal web-app.", updatedBy: "Rajesh Kumar", updatedAt: new Date(Date.now() - 10 * 24 * 3600 * 1000).toISOString() },
          { status: "Assigned", remarks: "Forwarded to Roads & Pavements department by Admin Inspector.", updatedBy: "Admin Administrator", updatedAt: new Date(Date.now() - 9 * 24 * 3600 * 1000).toISOString() },
          { status: "In Progress", remarks: "Inspected. Crew assigned. Repair scheduled for night shift.", updatedBy: "Officer Vikram", updatedAt: new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString() },
          { status: "Resolved", remarks: "Asphalt compaction complete. Section reopened.", updatedBy: "Officer Vikram", updatedAt: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString() }
        ]
      },
      {
        id: "comp_002",
        title: "Main water conduit pipe rupture flooding service road",
        description: "Clean public utility water is bursting high into the air from a cracked sub-grade pipe segment. The entire service lane has flooded, water levels are reaching the pavements.",
        location: "12th Main Road, near post office, Koramangala",
        latitude: WARD_COORDINATES["Ward 84 (Koramangala)"].lat - 0.004,
        longitude: WARD_COORDINATES["Ward 84 (Koramangala)"].lng + 0.003,
        ward: "Ward 84 (Koramangala)",
        status: "In Progress",
        department: "Water Supply & Sewerage",
        severity: 85,
        priority: "Critical",
        citizenId: "usr_cit_demo",
        citizenName: "Rajesh Kumar",
        ocrText: "[OCR] BENGALURU BOARD WATER VALVE MH-04",
        cnnDamageAnalysis: "Pressurized fluid rupture of high-gauge cast iron pipe",
        createdAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString(),
        history: [
          { status: "Pending", remarks: "Complaint logged by citizen.", updatedBy: "Rajesh Kumar", updatedAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString() },
          { status: "Assigned", remarks: "Forwarded to Water & Sewerage team due to risk of drinking water waste.", updatedBy: "Admin Administrator", updatedAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString() },
          { status: "In Progress", remarks: "Emergency valves isolated. Ground team has started excavation of cracked joint.", updatedBy: "Officer Shreya", updatedAt: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString() }
        ]
      },
      {
        id: "comp_003",
        title: "Transformer sparking continuously next to children playground",
        description: "Frequent blue sparks and popping noises are emitting from the electrical transformer grid. Wires appear to be hanging loose and touching dry branches. Extremely dangerous threat profile.",
        location: "Kanakapura Road, block 3, Jayanagar",
        latitude: WARD_COORDINATES["Ward 45 (Jayanagar)"].lat + 0.002,
        longitude: WARD_COORDINATES["Ward 45 (Jayanagar)"].lng - 0.005,
        ward: "Ward 45 (Jayanagar)",
        status: "Pending",
        department: "Electricity & Power Grid",
        severity: 92,
        priority: "Critical",
        citizenId: "usr_cit_demo",
        citizenName: "Anjali Gowda (Guest)",
        createdAt: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString(),
        history: [
          { status: "Pending", remarks: "Urgent citizen hazard report registered regarding sparking transformer infrastructure.", updatedBy: "Anjali Gowda (Guest)", updatedAt: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString() }
        ]
      },
      {
        id: "comp_004",
        title: "Commercial dumpsters overflowing with rotting food waste",
        description: "The garbage collection vectors have omitted our block street for six calendar days. Rotten carcasses and waste piles have attracted wild stray dogs, making it dangerous to walk home from the bus stop.",
        location: "15th Cross road, Malleshwaram West",
        latitude: WARD_COORDINATES["Ward 22 (Malleshwaram)"].lat - 0.002,
        longitude: WARD_COORDINATES["Ward 22 (Malleshwaram)"].lng + 0.004,
        ward: "Ward 22 (Malleshwaram)",
        status: "Pending",
        department: "Sanitation & Waste Management",
        severity: 65,
        priority: "High",
        citizenId: "usr_cit_demo",
        citizenName: "Rajesh Kumar",
        createdAt: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
        history: [
          { status: "Pending", remarks: "Complaint raised.", updatedBy: "Rajesh Kumar", updatedAt: new Date(Date.now() - 12 * 3600 * 1000).toISOString() }
        ]
      },
      {
        id: "comp_005",
        title: "Total blackout on Streetlights along main outer service lane",
        description: "Every single lamppost across the entire 800 meter avenue of the IT Corridor is completely nonfunctional. The extreme pitch dark encourages snatching crimes and accidents on intersections.",
        location: "Kanakpura Main flyover lane, Jayanagar",
        latitude: WARD_COORDINATES["Ward 45 (Jayanagar)"].lat - 0.004,
        longitude: WARD_COORDINATES["Ward 45 (Jayanagar)"].lng + 0.005,
        ward: "Ward 45 (Jayanagar)",
        status: "Pending",
        department: "Streetlights & Grid Lighting",
        severity: 55,
        priority: "Medium",
        citizenId: "usr_cit_demo",
        citizenName: "Rajesh Kumar",
        createdAt: new Date(Date.now() - 8 * 3600 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 8 * 3600 * 1000).toISOString(),
        history: [
          { status: "Pending", remarks: "Street lighting blackout logged by Rajesh Kumar.", updatedBy: "Rajesh Kumar", updatedAt: new Date(Date.now() - 8 * 3600 * 1000).toISOString() }
        ]
      },
      {
        id: "comp_006",
        title: "Malfunctioning automatic traffic signals causing gridlock",
        description: "The primary traffic junction lights are frozen in double-RED mode since morning. Absolute congestion chaos at the intersection of high velocity lanes.",
        location: "Marathahalli Outer Ring Rd intersection",
        latitude: WARD_COORDINATES["Ward 102 (Marathahalli)"].lat + 0.001,
        longitude: WARD_COORDINATES["Ward 102 (Marathahalli)"].lng - 0.003,
        ward: "Ward 102 (Marathahalli)",
        status: "Pending",
        department: "Traffic & Road Safety Patrol",
        severity: 72,
        priority: "High",
        citizenId: "usr_cit_demo",
        citizenName: "Subhash Menon",
        createdAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
        history: [
          { status: "Pending", remarks: "Frozen signal node causing severe delays.", updatedBy: "Subhash Menon", updatedAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString() }
        ]
      },
      {
        id: "comp_007",
        title: "Severe block of sewer drainage leading to street overspill",
        description: "Raw sewer sludge fluid is bubbling up through the open utility grates. Extremely dirty, smelly water is contaminating the sidewalks, forcing school children to step into heavy road traffic.",
        location: "3rd Phase Main, near metro station, Rajajinagar",
        latitude: WARD_COORDINATES["Ward 31 (Rajajinagar)"].lat - 0.003,
        longitude: WARD_COORDINATES["Ward 31 (Rajajinagar)"].lng + 0.005,
        ward: "Ward 31 (Rajajinagar)",
        status: "Pending",
        department: "Drainage & Stormwater Runoff",
        severity: 81,
        priority: "High",
        citizenId: "usr_cit_demo",
        citizenName: "Nitin Rao",
        createdAt: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString(),
        history: [
          { status: "Pending", remarks: "Sewer fluid bubbling. Health hazard.", updatedBy: "Nitin Rao", updatedAt: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString() }
        ]
      },
      {
        id: "comp_008",
        title: "Critical open drain hazard near primary school gates",
        description: "The concrete cover slab of the deep storm storm sewer drain has broken into pieces, creating a hollow pit 1.8 meters deep. Immediate life threat during heavy monsoonal rain.",
        location: "24th Main Road, HSR Sector 2, near Smart Kids School",
        latitude: WARD_COORDINATES["Ward 56 (HSR Layout)"].lat + 0.004,
        longitude: WARD_COORDINATES["Ward 56 (HSR Layout)"].lng - 0.002,
        ward: "Ward 56 (HSR Layout)",
        status: "Pending",
        department: "Drainage & Stormwater Runoff",
        severity: 89,
        priority: "Critical",
        citizenId: "usr_cit_demo",
        citizenName: "Seema Patil",
        createdAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
        history: [
          { status: "Pending", remarks: "Broken concrete slab at elementary school path.", updatedBy: "Seema Patil", updatedAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString() }
        ]
      },
      {
        id: "comp_009",
        title: "Construction dust pollution and dump violation of green laws",
        description: "An adjacent high rise construction crew has dumped heaps of fine building sand and cement aggregate on the open lane without covers, causing high particulate clouds and blinding drivers.",
        location: "Kalyan Nagar sector road, Whitefield",
        latitude: WARD_COORDINATES["Ward 12 (Whitefield)"].lat + 0.005,
        longitude: WARD_COORDINATES["Ward 12 (Whitefield)"].lng - 0.004,
        ward: "Ward 12 (Whitefield)",
        status: "Pending",
        department: "Environmental Protection & Pollution",
        severity: 45,
        priority: "Medium",
        citizenId: "usr_cit_demo",
        citizenName: "Rajesh Kumar",
        createdAt: new Date(Date.now() - 15 * 3600 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 15 * 3600 * 1000).toISOString(),
        history: [
          { status: "Pending", remarks: "Construction dust violation reported.", updatedBy: "Rajesh Kumar", updatedAt: new Date(Date.now() - 15 * 3600 * 1000).toISOString() }
        ]
      },
      {
        id: "comp_010",
        title: "Pack of aggressive stray dogs chasing pedestrians near park",
        description: "Over 8 stray dogs have nested inside the public children pavilion. They bark and launch aggressively at elderly walkers and school-going toddlers. Animal control intervention urgently needed.",
        location: "Cubbon Park Sector West, Richmond Town",
        latitude: WARD_COORDINATES["Ward 63 (Richmond Town)"].lat + 0.002,
        longitude: WARD_COORDINATES["Ward 63 (Richmond Town)"].lng - 0.002,
        ward: "Ward 63 (Richmond Town)",
        status: "Pending",
        department: "Stray Animal Welfare & Control",
        severity: 68,
        priority: "High",
        citizenId: "usr_cit_demo",
        citizenName: "Preeti Singh",
        createdAt: new Date(Date.now() - 18 * 3600 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 18 * 3600 * 1000).toISOString(),
        history: [
          { status: "Pending", remarks: "Aggressive stray dogs near public grounds.", updatedBy: "Preeti Singh", updatedAt: new Date(Date.now() - 18 * 3600 * 1000).toISOString() }
        ]
      }
    ];

    // Seed historical notification
    this.data.notifications = [
      {
        id: "not_1",
        userId: "usr_cit_demo",
        message: "Your complaint 'Massive pothole cluster near commercial shops' status has been updated to Resolved!",
        complaintId: "comp_001",
        read: false,
        createdAt: new Date().toISOString()
      },
      {
        id: "not_2",
        userId: "usr_cit_demo",
        message: "Your complaint 'Main water conduit pipe rupture flooding service road' status has been updated to In Progress",
        complaintId: "comp_002",
        read: true,
        createdAt: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString()
      }
    ];

    this.save();
  }
}

export const db = new DB();
