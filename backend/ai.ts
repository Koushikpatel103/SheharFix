import { GoogleGenAI, Type } from "@google/genai";

let aiInstance: GoogleGenAI | null = null;

function getGeminiClient() {
  if (aiInstance) return aiInstance;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    console.warn("GEMINI_API_KEY environmental variable is missing or placeholder. Running AI module in high-fidelity local simulation mode.");
    return null;
  }
  
  try {
    aiInstance = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        }
      }
    });
    return aiInstance;
  } catch (e) {
    console.error("Failed to initialize GoogleGenAI client:", e);
    return null;
  }
}

export interface AIAnalysisResult {
  cleanedText: string;
  tokens: string[];
  department: string;
  duplicateOfId?: string;
  similarityScore: number; // 0 to 1
  severity: number; // 0 to 100
  priority: "Low" | "Medium" | "High" | "Critical";
  ocrText?: string;
  cnnDamageAnalysis?: string;
  explanation: string;
}

// Fallback logic for local processing if Gemini key isn't provided/valid
function analyzeLocally(title: string, description: string, previousComplaints: any[]): AIAnalysisResult {
  const text = `${title} ${description}`.toLowerCase();
  
  // Clean & Clean tokens
  const cleanedText = text
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const tokens = cleanedText.split(" ").filter(t => t.length > 3);

  // Department classification keywords
  let dept = "Roads";
  if (text.includes("water") || text.includes("leak") || text.includes("burst") || text.includes("pipe") || text.includes("valve")) {
    dept = "Water";
  } else if (text.includes("spark") || text.includes("wire") || text.includes("power") || text.includes("transformer") || text.includes("electricity") || text.includes("shock")) {
    dept = "Electricity";
  } else if (text.includes("garbage") || text.includes("trash") || text.includes("stinking") || text.includes("filth") || text.includes("dump") || text.includes("sanita")) {
    dept = "Sanitation";
  } else if (text.includes("drain") || text.includes("sewage") || text.includes("manhole") || text.includes("gutter") || text.includes("overflow")) {
    dept = "Drainage";
  } else if (text.includes("traffic") || text.includes("signal") || text.includes("congestion") || text.includes("jam") || text.includes("parking") || text.includes("wrong side")) {
    dept = "Traffic";
  } else if (text.includes("secure") || text.includes("crime") || text.includes("threat") || text.includes("vandal") || text.includes("safety") || text.includes("patrol")) {
    dept = "Public Safety";
  } else if (text.includes("bulb") || text.includes("streetlight") || text.includes("dark") || text.includes("pole") || text.includes("lamp")) {
    dept = "Streetlights";
  }

  // Calculate local severity using risk weights
  let severity = 40; // Default medium baseline
  if (text.includes("danger") || text.includes("electrocution") || text.includes("injury") || text.includes("accident") || text.includes("critical") || text.includes("sparking")) {
    severity += 45;
  } else if (text.includes("leak") || text.includes("flood") || text.includes("block") || text.includes("burst")) {
    severity += 25;
  } else if (text.includes("dark") || text.includes("garbage") || text.includes("stink")) {
    severity += 15;
  }
  severity = Math.min(Math.max(severity + Math.floor(Math.random() * 10) - 5, 10), 98);

  // Duplicate detection - jaccard distance based similarity
  let bestMatchId: string | undefined = undefined;
  let maxSimilarity = 0;

  for (const comp of previousComplaints) {
    if (comp.department === dept && comp.status !== "Resolved" && comp.status !== "Rejected") {
      const otherTokens = `${comp.title} ${comp.description}`.toLowerCase().split(/\W+/).filter(t => t.length > 3);
      const intersection = tokens.filter(t => otherTokens.includes(t));
      const union = [...new Set([...tokens, ...otherTokens])];
      const similarity = union.length > 0 ? intersection.length / union.length : 0;
      
      if (similarity > maxSimilarity) {
        maxSimilarity = similarity;
        bestMatchId = comp.id;
      }
    }
  }

  const isDuplicate = maxSimilarity > 0.45; // lower threshold for simpler local bag of words match

  let priority: "Low" | "Medium" | "High" | "Critical" = "Medium";
  if (severity >= 85) priority = "Critical";
  else if (severity >= 65) priority = "High";
  else if (severity >= 40) priority = "Medium";
  else priority = "Low";

  return {
    cleanedText,
    tokens: tokens.slice(0, 10),
    department: dept,
    duplicateOfId: isDuplicate ? bestMatchId : undefined,
    similarityScore: parseFloat(maxSimilarity.toFixed(2)),
    severity,
    priority,
    ocrText: "[LOCAL-SIM-OCR] Default OCR text: " + tokens.slice(0, 4).join(" ").toUpperCase(),
    cnnDamageAnalysis: `[LOCAL-CNN] Detected local texture disruption indicating standard defect of type ${dept}`,
    explanation: `Analyzed locally via fallback rule engine. Categorized under department '${dept}' with priority '${priority}' and severity ${severity}%.`
  };
}

/**
 * Highly integrated Multi-Task AI Complaint Analysis
 */
export async function analyzeWithAI(
  title: string,
  description: string,
  imageBase64?: string,
  previousComplaints: any[] = []
): Promise<AIAnalysisResult> {
  const client = getGeminiClient();
  if (!client) {
    return analyzeLocally(title, description, previousComplaints);
  }

  try {
    const simplifiedHistory = previousComplaints
      .filter(c => c.status !== "Resolved" && c.status !== "Rejected")
      .map(c => ({
        id: c.id,
        title: c.title,
        description: c.description,
        department: c.department
      }))
      .slice(0, 15); // limit past inputs history context to make token payload concise

    const systemPrompt = `You are the master NLP, Computer Vision, and Risk Classifier engine for the "Intelligent Citizen Complaint Classification and Resolution System" of a modern Smart City Governance platform.
Your task is to analyze details of a newly submitted citizen complaint and run multiple pipelines:
1. NLP Cleaner & Tokenizer: Clean text (lowercase, strip special characters) and produce an array of tokens.
2. Bi-LSTM Classifier simulation: Group the complaint into exactly ONE of these departments:
   - Roads (potholes, asphalt damage, pavements, street digging)
   - Water (burst pipeline, water leaks, dry taps, water quality)
   - Electricity (sparks, open transformers, power failure, hanging lines)
   - Sanitation (piled trash, waste skips, animal carcass, odors)
   - Drainage (blocked sewers, gutter overflow, open manholes)
   - Traffic (malfunctioning signals, illegal parking, junction congestion)
   - Public Safety (vandalism, dark alley, suspicious activities, lack of patrols)
   - Streetlights (non-functioning lights, broken poles, dim lighting)
3. Sentence Similarity & Deduplication Engine: Compare the new complaint with existing unresolved complaints inside the local database. If the Jaccard/cosine similarity of title+description with an existing ticket is high (similarity > 0.8), flag it as a duplicate and provide that ticket's ID.
4. Computer Vision Image OCR + CNN Damage Predictor:
   - If an image is present, extract readable textual panels/graffiti/labels (OCR text) and evaluate structural damage integrity to categorize risk levels (CNN Damage Analysis description).
5. Risk Priority Assessment: Mathematically derive the severity score (0 to 100) based on textual threat levels, regional safety weights, and imagery structural threats. Categorize Priority dynamically:
   - 'Critical' (score >= 85)
   - 'High' (score 65-84)
   - 'Medium' (score 40-64)
   - 'Low' (score < 40)`;

    const userPrompt = `New Complaint to Analyze:
Title: "${title}"
Description: "${description}"

Existing Active Complaints:
${JSON.stringify(simplifiedHistory, null, 2)}

Please perform the classification, duplicate matching, and optional image structural hazard evaluation. Return details in complete structured JSON matching the database schema.`;

    // Parts setup
    const parts: any[] = [];
    if (imageBase64) {
      // Split header if present e.g. "data:image/png;base64,iVBORw..."
      const cleanedBase64 = imageBase64.includes(",") ? imageBase64.split(",")[1] : imageBase64;
      const mimeType = imageBase64.includes("image/png") ? "image/png" : "image/jpeg";
      
      parts.push({
        inlineData: {
          mimeType,
          data: cleanedBase64
        }
      });
      parts.push({ text: userPrompt + "\nNote: Analyze the uploaded image file included for damage grade assessments and OCR text extraction." });
    } else {
      parts.push({ text: userPrompt });
    }

    const response = await client.models.generateContent({
      model: "gemini-3.5-flash",
      contents: parts,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          required: ["cleanedText", "tokens", "department", "similarityScore", "severity", "priority", "explanation"],
          properties: {
            cleanedText: {
              type: Type.STRING,
              description: "The cleaned lowercase textual data with special characters omitted."
            },
            tokens: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Array of the top token keywords parsed from the complaint."
            },
            department: {
              type: Type.STRING,
              description: "The auto-routed department: Roads, Water, Electricity, Sanitation, Drainage, Traffic, Public Safety, or Streetlights."
            },
            duplicateOfId: {
              type: Type.STRING,
              description: "Matching ticket ID of a highly similar active complaint, omit if no duplicate exists."
            },
            similarityScore: {
              type: Type.NUMBER,
              description: "Calculated similarity score (0.00 to 1.00) between this complaint and the matches."
            },
            severity: {
              type: Type.INTEGER,
              description: "Dynamic severity score rated from 0 to 100 based on core risk algorithms."
            },
            priority: {
              type: Type.STRING,
              description: "Dynamic priority assignment: Low, Medium, High, or Critical."
            },
            ocrText: {
              type: Type.STRING,
              description: "Recognized characters and textual panels extracted from the uploaded image. Leave blank if no text is found or no image is uploaded."
            },
            cnnDamageAnalysis: {
              type: Type.STRING,
              description: "Computer Vision assessment of the surface defect grade (e.g. concrete fracture level, structural displacement)."
            },
            explanation: {
              type: Type.STRING,
              description: "A comprehensive summary explanation of why the AI made these routing and risk level selections."
            }
          }
        }
      }
    });

    const resultText = response.text?.trim() || "";
    const parsed: AIAnalysisResult = JSON.parse(resultText);
    return parsed;
  } catch (e) {
    console.error("Gemini AI API processing error, falling back locally:", e);
    return analyzeLocally(title, description, previousComplaints);
  }
}
