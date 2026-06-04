/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: "citizen" | "officer" | "admin";
  department?: string;
  createdAt?: string;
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
  severity: number;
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

export interface EmailLog {
  id: string;
  to: string;
  subject: string;
  body: string;
  timestamp: string;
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

// Coordinate centers of each Ward to place simulated items in high-accuracy geographical space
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
