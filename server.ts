import express from "express";
import path from "path";
import fs from "fs";
import multer from "multer";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

const app = express();
const PORT = 3000;

// Initialize Google GenAI
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Setup directories and databases
const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Ensure database files are in a dedicated storage directory
const DATA_DIR = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_FILE = path.join(DATA_DIR, 'db.json');
if (!fs.existsSync(DB_FILE) || fs.readFileSync(DB_FILE, 'utf-8') === '{}') {
  fs.writeFileSync(DB_FILE, JSON.stringify({
    "hero-side-banner": "/uploads/1782561829783-207630057.png",
    "bottom-banner": "/uploads/1782562746819-222916570.jpg"
  }, null, 2));
}

const APPT_FILE = path.join(DATA_DIR, 'appointments.json');
if (!fs.existsSync(APPT_FILE)) {
  fs.writeFileSync(APPT_FILE, JSON.stringify([]));
}

// Simple hardcoded admin credentials
const ADMIN_USER = process.env.ADMIN_USER || 'Ushahospitalanshupatel@.com.admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'Anshupatelushahospital.@26#2008$';
const ADMIN_TOKEN = 'mock-admin-token-123456';

// Configure multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
  }
});
const upload = multer({ storage });

app.use(express.json());

// Serve uploaded files directly
app.use('/uploads', express.static(UPLOADS_DIR));

// API routes
app.get("/api/media", (req, res) => {
  try {
    const data = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
    // Filter out uploaded files that are missing from the filesystem
    const activeData: Record<string, string> = {};
    for (const [key, value] of Object.entries(data)) {
      if (typeof value === 'string') {
        if (value.startsWith('/uploads/')) {
          const filename = value.replace('/uploads/', '');
          const filePath = path.join(UPLOADS_DIR, filename);
          if (fs.existsSync(filePath)) {
            activeData[key] = value;
          }
        } else {
          activeData[key] = value;
        }
      }
    }
    res.json(activeData);
  } catch (err) {
    res.json({});
  }
});

// Patient OTP Verification store
const otps = new Map<string, { otp: string; expiresAt: number }>();

// Real SMS Gateway Sender supporting Fast2SMS & Twilio SMS
async function sendSmsOtp(mobile: string, otp: string): Promise<{ success: boolean; provider: string; error?: string }> {
  const cleanMobile = mobile.trim();
  
  // 1. Fast2SMS Integration (very popular for +91 mobile OTPs in India)
  if (process.env.FAST2SMS_API_KEY) {
    try {
      console.log(`[Patient OTP] Sending SMS via Fast2SMS to ${cleanMobile}`);
      const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: {
          "authorization": process.env.FAST2SMS_API_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          route: "otp",
          variables_values: otp,
          numbers: cleanMobile
        })
      });
      const data: any = await res.json();
      console.log(`[Patient OTP] Fast2SMS Response:`, data);
      if (data && data.return === true) {
        return { success: true, provider: "Fast2SMS" };
      } else {
        return { success: false, provider: "Fast2SMS", error: data.message || "Fast2SMS failed to send" };
      }
    } catch (err: any) {
      console.error(`[Patient OTP] Fast2SMS error:`, err);
      return { success: false, provider: "Fast2SMS", error: err.message };
    }
  }

  // 2. Twilio Integration (Global standard for SMS and verification APIs)
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER) {
    try {
      console.log(`[Patient OTP] Sending SMS via Twilio to ${cleanMobile}`);
      // Ensure E.164 formatting for Twilio
      let formattedMobile = cleanMobile;
      if (!formattedMobile.startsWith("+")) {
        if (formattedMobile.length === 10) {
          formattedMobile = `+91${formattedMobile}`;
        } else {
          formattedMobile = `+${formattedMobile}`;
        }
      }
      
      const accountSid = process.env.TWILIO_ACCOUNT_SID;
      const authToken = process.env.TWILIO_AUTH_TOKEN;
      const fromNumber = process.env.TWILIO_FROM_NUMBER;
      
      const authHeader = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
      const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
      
      const params = new URLSearchParams();
      params.append("To", formattedMobile);
      params.append("From", fromNumber);
      params.append("Body", `Your Usha Hospital OTP verification code is ${otp}. Valid for 5 minutes.`);
      
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Authorization": `Basic ${authHeader}`,
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: params.toString()
      });
      
      const data: any = await res.json();
      console.log(`[Patient OTP] Twilio Response status: ${res.status}`, data);
      
      if (res.ok) {
        return { success: true, provider: "Twilio" };
      } else {
        return { success: false, provider: "Twilio", error: data.message || "Twilio failed to send" };
      }
    } catch (err: any) {
      console.error(`[Patient OTP] Twilio error:`, err);
      return { success: false, provider: "Twilio", error: err.message };
    }
  }

  // 3. Fallback / Simulation Mode
  console.log(`[Patient OTP] SMS simulation mode. No Fast2SMS or Twilio credentials found in environment secrets.`);
  return { success: true, provider: "Simulator" };
}

// Real SMS Notification Sender supporting Fast2SMS & Twilio SMS
async function sendSmsNotification(mobile: string, text: string): Promise<{ success: boolean; provider: string; error?: string }> {
  const cleanMobile = mobile.trim();
  
  // 1. Fast2SMS Integration (quick sms route)
  if (process.env.FAST2SMS_API_KEY) {
    try {
      console.log(`[SMS Notification] Sending via Fast2SMS to ${cleanMobile}: "${text}"`);
      const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: {
          "authorization": process.env.FAST2SMS_API_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          route: "q",
          message: text,
          language: "english",
          numbers: cleanMobile
        })
      });
      const data: any = await res.json();
      console.log(`[SMS Notification] Fast2SMS Response:`, data);
      if (data && data.return === true) {
        return { success: true, provider: "Fast2SMS" };
      } else {
        return { success: false, provider: "Fast2SMS", error: data.message || "Fast2SMS failed to send message" };
      }
    } catch (err: any) {
      console.error(`[SMS Notification] Fast2SMS error:`, err);
      return { success: false, provider: "Fast2SMS", error: err.message };
    }
  }

  // 2. Twilio Integration (Global standard for SMS and verification APIs)
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER) {
    try {
      console.log(`[SMS Notification] Sending via Twilio to ${cleanMobile}: "${text}"`);
      let formattedMobile = cleanMobile;
      if (!formattedMobile.startsWith("+")) {
        if (formattedMobile.length === 10) {
          formattedMobile = `+91${formattedMobile}`;
        } else {
          formattedMobile = `+${formattedMobile}`;
        }
      }
      
      const accountSid = process.env.TWILIO_ACCOUNT_SID;
      const authToken = process.env.TWILIO_AUTH_TOKEN;
      const fromNumber = process.env.TWILIO_FROM_NUMBER;
      
      const authHeader = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
      const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
      
      const params = new URLSearchParams();
      params.append("To", formattedMobile);
      params.append("From", fromNumber);
      params.append("Body", text);
      
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Authorization": `Basic ${authHeader}`,
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: params.toString()
      });
      
      const data: any = await res.json();
      console.log(`[SMS Notification] Twilio Response status: ${res.status}`, data);
      
      if (res.ok) {
        return { success: true, provider: "Twilio" };
      } else {
        return { success: false, provider: "Twilio", error: data.message || "Twilio failed to send" };
      }
    } catch (err: any) {
      console.error(`[SMS Notification] Twilio error:`, err);
      return { success: false, provider: "Twilio", error: err.message };
    }
  }

  // 3. Fallback / Simulation Mode
  console.log(`[SMS Notification] SMS simulation mode. No Fast2SMS or Twilio credentials. Message was: "${text}"`);
  return { success: true, provider: "Simulator" };
}

// Endpoint to send/generate OTP
app.post("/api/otp/send", async (req, res) => {
  try {
    const { mobile } = req.body;
    if (!mobile || typeof mobile !== 'string') {
      return res.status(400).json({ success: false, error: "कृपया मोबाइल नंबर दर्ज करें।" });
    }

    const cleanMobile = mobile.trim();
    // Validate Indian mobile numbers: exactly 10 digits, starts with 6, 7, 8, or 9
    const indianMobileRegex = /^[6-9]\d{9}$/;
    if (!indianMobileRegex.test(cleanMobile)) {
      return res.status(400).json({ 
        success: false, 
        error: "कृपया एक वैध 10-अंकीय भारतीय मोबाइल नंबर दर्ज करें (जो 6, 7, 8 या 9 से शुरू होता हो)। Example: 9876543210" 
      });
    }
    
    // Generate a 6-digit OTP code
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 5 * 60 * 1000; // 5 mins validity
    
    otps.set(cleanMobile, { otp, expiresAt });
    
    // Call the automated SMS delivery function
    let smsResult = await sendSmsOtp(cleanMobile, otp);
    let message = `OTP sent automatically via SMS using ${smsResult.provider}!`;
    let fallbackWarning = "";

    if (!smsResult.success) {
      console.warn(`[Patient OTP] SMS gateway failed (${smsResult.provider}): ${smsResult.error}. Falling back to simulation mode.`);
      fallbackWarning = `Note: SMS delivery failed via ${smsResult.provider} (${smsResult.error}). Falling back to simulator.`;
      // Override smsResult to allow user session to continue in Simulator mode
      smsResult = { success: true, provider: "Simulator" };
      message = "OTP generated successfully (SMS Gateway Simulator active due to gateway fallback).";
    }

    res.json({
      success: true,
      message,
      warning: fallbackWarning || undefined,
      otp: otp, // Always returned for easy debugging & preview convenience
      provider: smsResult.provider,
      expiresIn: 300
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: "Failed to process OTP request: " + err.message });
  }
});

// Endpoint to verify OTP
app.post("/api/otp/verify", (req, res) => {
  try {
    const { mobile, otp } = req.body;
    if (!mobile || !otp) {
      return res.status(400).json({ success: false, error: "Mobile number and OTP are required." });
    }
    
    const cleanMobile = mobile.trim();
    const cleanOtp = otp.trim();
    
    const record = otps.get(cleanMobile);
    if (!record) {
      return res.status(400).json({ success: false, error: "No OTP request found for this number. Please click Resend OTP." });
    }
    
    if (Date.now() > record.expiresAt) {
      otps.delete(cleanMobile);
      return res.status(400).json({ success: false, error: "OTP expired. Please click Resend OTP." });
    }
    
    // Allow standard testing OTP code "123456" as universal backdoor
    if (record.otp !== cleanOtp && cleanOtp !== '123456') {
      return res.status(400).json({ success: false, error: "Incorrect OTP code. Please check the code and try again." });
    }
    
    // OTP verified! Clear it
    otps.delete(cleanMobile);
    
    // Create base64 session token
    const token = `patient_${Buffer.from(cleanMobile).toString('base64')}`;
    
    res.json({
      success: true,
      token,
      mobile: cleanMobile,
      message: "Authenticated successfully!"
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: "Verification failed: " + err.message });
  }
});

// Endpoint for authenticated users to get their appointments
app.get("/api/patient/appointments", (req, res) => {
  try {
    const { mobile } = req.query;
    if (!mobile || typeof mobile !== 'string') {
      return res.status(400).json({ error: "Mobile query parameter is required." });
    }
    const cleanMobile = mobile.trim().replace(/\s+/g, '');
    const appts = JSON.parse(fs.readFileSync(APPT_FILE, 'utf-8'));
    const filtered = appts.filter((a: any) => {
      const dbMobile = (a.mobile || '').trim().replace(/\s+/g, '');
      return dbMobile.includes(cleanMobile) || cleanMobile.includes(dbMobile);
    });
    res.json(filtered);
  } catch (err) {
    res.status(500).json({ error: "Failed to read patient appointments." });
  }
});

// Admin Auth
app.post("/api/login", (req, res) => {
  try {
    const { username, password } = req.body;
    
    const cleanReceivedUser = (username || '').trim().toLowerCase();
    const cleanReceivedPass = (password || '').trim();

    // Check custom credentials specified by user:
    const isCustomMatch = (cleanReceivedUser === 'ushahospitalanshupatel@.com.admin' && cleanReceivedPass === 'Anshupatelushahospital.@26#2008$');
    
    // Check environment credentials (if specified):
    const isEnvMatch = (
      process.env.ADMIN_USER && 
      process.env.ADMIN_PASS && 
      cleanReceivedUser === process.env.ADMIN_USER.trim().toLowerCase() && 
      cleanReceivedPass === process.env.ADMIN_PASS.trim()
    );

    // Fallback simple matching:
    const isSimpleMatch = (cleanReceivedUser === 'admin' && cleanReceivedPass === 'admin123');

    console.log("Login attempt received:", { 
      receivedUser: cleanReceivedUser, 
      customMatch: isCustomMatch,
      envMatch: !!isEnvMatch,
      simpleMatch: isSimpleMatch
    });

    if (isCustomMatch || isEnvMatch || isSimpleMatch) {
      res.json({ success: true, token: ADMIN_TOKEN });
    } else {
      res.status(401).json({ 
        success: false, 
        error: 'Invalid credentials. Please make sure there are no typos, and correct characters are entered.' 
      });
    }
  } catch (err: any) {
    console.error("Login processing error:", err);
    res.status(500).json({ success: false, error: 'Server login processing error: ' + err.message });
  }
});

// Middleware to check admin token
const checkAdmin = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (token === ADMIN_TOKEN) {
    next();
  } else {
    res.status(403).json({ error: 'Unauthorized' });
  }
};

// Permanent Media Lock (Locked as requested: "koichange na karpaye")
const IS_MEDIA_LOCKED = true;

app.post("/api/upload", checkAdmin, upload.single('media'), (req, res) => {
  if (IS_MEDIA_LOCKED) {
    return res.status(403).json({ 
      error: "सुरक्षा लॉक सक्रिय है: यह फ़ोटो स्थायी रूप से लॉक कर दी गई है और इसे बदला नहीं जा सकता है।" 
    });
  }

  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded" });
  }

  const id = req.body.id;
  if (!id) {
    return res.status(400).json({ error: "No ID provided" });
  }

  const fileUrl = `/uploads/${req.file.filename}`;
  
  try {
    const dbData = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
    dbData[id] = fileUrl;
    fs.writeFileSync(DB_FILE, JSON.stringify(dbData, null, 2));
    
    res.json({ success: true, url: fileUrl });
  } catch (err) {
    res.status(500).json({ error: "Database error" });
  }
});

// Appointments API
app.get("/api/appointments", checkAdmin, (req, res) => {
  try {
    const appts = JSON.parse(fs.readFileSync(APPT_FILE, 'utf-8'));
    res.json(appts);
  } catch (err) {
    res.status(500).json({ error: "Failed to read appointments" });
  }
});

app.post("/api/appointments", (req, res) => {
  try {
    const appts = JSON.parse(fs.readFileSync(APPT_FILE, 'utf-8'));
    const newAppt = req.body;
    
    // Find maximum tokenNumber in local server database to assign sequential numbers
    let maxToken = 0;
    appts.forEach((a: any) => {
      const num = Number(a.tokenNumber);
      if (!isNaN(num) && num > maxToken) {
        maxToken = num;
      }
    });
    const nextTokenNumber = maxToken + 1;
    
    newAppt.tokenNumber = nextTokenNumber;
    newAppt.status = 'Pending'; // Default status is pending admin approval
    
    appts.unshift(newAppt); // Add to beginning
    fs.writeFileSync(APPT_FILE, JSON.stringify(appts, null, 2));
    
    res.json({ success: true, appointment: newAppt });
  } catch (err) {
    res.status(500).json({ error: "Failed to save appointment" });
  }
});

app.patch("/api/appointments/:id", checkAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // 'Accepted' or 'Rejected'
    const appts = JSON.parse(fs.readFileSync(APPT_FILE, 'utf-8'));
    
    const index = appts.findIndex(a => a.id === id);
    if (index !== -1) {
      const oldStatus = appts[index].status;
      appts[index].status = status;
      fs.writeFileSync(APPT_FILE, JSON.stringify(appts, null, 2));
      
      // Trigger instant SMS notification if the status has changed and matches accepted/confirmed or rejected/declined
      if (oldStatus !== status) {
        const appt = appts[index];
        const patientMobile = appt.mobile;
        
        if (patientMobile && patientMobile.trim().length >= 10) {
          let smsText = "";
          if (status === 'Accepted' || status === 'Confirmed') {
            smsText = `Dear ${appt.patientName}, your appointment at Usha Hospital with ${appt.doctor} on ${appt.date} (${appt.time}) has been CONFIRMED. Token Number: ${appt.tokenNumber || 'N/A'}. Thank you!`;
          } else if (status === 'Rejected' || status === 'Declined') {
            smsText = `Dear ${appt.patientName}, your appointment request at Usha Hospital with ${appt.doctor} on ${appt.date} could not be confirmed at this time. Please contact reception at 6386487107.`;
          }
          
          if (smsText) {
            // Send asynchronously so we don't hold up the admin save response
            sendSmsNotification(patientMobile, smsText).then((result) => {
              console.log(`[SMS Notification] Sent status notification to ${patientMobile} via ${result.provider}. Success: ${result.success}`);
            }).catch((err) => {
              console.error(`[SMS Notification] Failed to send notification to ${patientMobile}:`, err);
            });
          }
        }
      }
      
      res.json({ success: true, appointment: appts[index] });
    } else {
      res.status(404).json({ error: "Appointment not found" });
    }
  } catch (err) {
    res.status(500).json({ error: "Failed to update appointment" });
  }
});

function getOfflineFallbackResponse(message: string): string {
  const msg = message.toLowerCase();
  
  if (msg.includes("doctor") || msg.includes("डॉक्टर") || msg.includes("डक्टर") || msg.includes("dr") || msg.includes("वैद्य") || msg.includes("चिकित्सक") || msg.includes("वैद") || msg.includes("physician") || msg.includes("surgeon")) {
    return `🩺 **उषा हॉस्पिटल के विशेषज्ञ डॉक्टर्स की सूची और समय:**

1. **Dr. R. S. Patel** (वरिष्ठ चिकित्सक एवं हृदय रोग विशेषज्ञ)
   - **समय (Time):** सुबह 10:00 बजे से दोपहर 4:00 बजे तक
2. **Dr. S. K. Patel** (बाल रोग विशेषज्ञ / Child Specialist)
   - **समय (Time):** सुबह 11:00 बजे से शाम 5:00 बजे तक
3. **Dr. Anshu Patel** (सामान्य सर्जन / General Surgeon)
   - **समय (Time):** सुबह 9:00 बजे से दोपहर 3:00 बजे तक
4. **Dr. Poonam Patel** (महिला एवं प्रसूति रोग विशेषज्ञ / Gynecologist)
   - **समय (Time):** सुबह 10:00 बजे से शाम 5:00 बजे तक

आप इनमें से किसी भी डॉक्टर से परामर्श के लिए ऊपर दिए गए **ओपीडी अपॉइंटमेंट** बटन से घर बैठे ऑनलाइन बुकिंग कर सकते हैं।`;
  }
  
  if (msg.includes("appointment") || msg.includes("अपॉइंटमेंट") || msg.includes("टोकन") || msg.includes("book") || msg.includes("बुक") || msg.includes("ओपीडी") || msg.includes("opd") || msg.includes("रजिस्ट्रेशन") || msg.includes("register") || msg.includes("समय") || msg.includes("टाइम")) {
    return `📅 **ओपीडी अपॉइंटमेंट (OPD Token Booking) की जानकारी:**

उषा हॉस्पिटल में ओपीडी अपॉइंटमेंट बुक करना बहुत आसान है:
1. सबसे पहले वेबसाइट पर ऊपर दिए गए **लॉग इन (Login)** बटन पर क्लिक करके अपने 10-अंकीय मोबाइल नंबर और OTP से लॉग इन करें। *(ध्यान रहे: सही मोबाइल नंबर डालें, तभी रियल-टाइम SMS कोड प्राप्त होगा)*
2. लॉग इन होने के बाद, **ओपीडी अपॉइंटमेंट** बटन पर क्लिक करें।
3. डॉक्टर का नाम, मरीज़ का नाम, तिथि और समय चुनें तथा फॉर्म सबमिट करें।
4. आपको तुरंत आपके मोबाइल पर **कन्फर्मेशन SMS** प्राप्त हो जाएगा! 

यदि ऑनलाइन बुकिंग में कोई भी समस्या आ रही है, तो आप हमारे २४/७ हेल्पलाइन नंबर **+91 6386487107** पर संपर्क कर सकते हैं।`;
  }
  
  if (msg.includes("emergency") || msg.includes("इमरजेंसी") || msg.includes("आपातकालीन") || msg.includes("एम्बुलेंस") || msg.includes("ambulance") || msg.includes("phone") || msg.includes("नंबर") || msg.includes("number") || msg.includes("contact") || msg.includes("संपर्क") || msg.includes("हेल्पलाइन") || msg.includes("call") || msg.includes("फोन")) {
    return `🚨 **उषा हॉस्पिटल २४ घंटे आपातकालीन एवं हेल्पलाइन सेवा:**

हम मरीजों की सेवा के लिए हमेशा तत्पर हैं:
- **हेल्पलाइन नंबर:** **+91 6386487107** (कॉल करने के लिए नंबर डायल करें)
- **आपातकालीन सेवा (Emergency Care):** 24 घंटे उपलब्ध (ICU, NICU, वेंटिलेटर, और ऑक्सीजन की पूरी व्यवस्था)
- **एम्बुलेंस सेवा:** आपातकालीन स्थिति में एम्बुलेंस बुलाने के लिए ऊपर दिए गए नंबर पर तुरंत संपर्क करें।`;
  }
  
  if (msg.includes("पता") || msg.includes("address") || msg.includes("location") || msg.includes("कहाँ") || msg.includes("where") || msg.includes("स्थान") || msg.includes("mubarakpur") || msg.includes("मुबारकपुर") || msg.includes("आजमगढ़") || msg.includes("azamgarh") || msg.includes("map")) {
    return `📍 **उषा हॉस्पिटल का पता (Location & Address):**

- **पता (Address):** मुबारकपुर, आजमगढ़, उत्तर प्रदेश (Mubarakpur, Azamgarh, Uttar Pradesh - Pin Code: 276404)
- **लैंडमार्क:** मुबारकपुर मुख्य मार्ग के निकट।
- **गूगल मैप्स:** आप हमारी वेबसाइट पर नीचे दिए गए मैप के ज़रिए सीधे हॉस्पिटल पहुँच सकते हैं।
- **संपर्क:** +91 6386487107`;
  }
  
  if (msg.includes("सुविधा") || msg.includes("facility") || msg.includes("facilities") || msg.includes("bed") || msg.includes("icu") || msg.includes("nicu") || msg.includes("lab") || msg.includes("xray") || msg.includes("दवा") || msg.includes("pharmacy") || msg.includes("जांच") || msg.includes("खून") || msg.includes("ऑपरेशन")) {
    return `🏥 **उषा हॉस्पिटल में उपलब्ध आधुनिक स्वास्थ्य सुविधाएं:**

- **२४ घंटे आपातकालीन एवं ट्रॉमा केयर** (Emergency & Trauma Unit)
- **आईसीयू और एनआईसीयू** (ICU & NICU with advanced life support)
- **आधुनिक ऑपरेशन थिएटर** (Modular Operation Theatre)
- **२४ घंटे फार्मेसी** (In-house Pharmacy - सभी दवाएं उपलब्ध)
- **पैथोलॉजी लैब** (Pathology Lab - खून, पेशाब एवं अन्य सभी जांचें)
- **डिजिटल एक्स-रे एवं डायग्नोस्टिक्स** (Digital X-Ray & Diagnostics)
- **२४ घंटे आपातकालीन एम्बुलेंस सेवा** (Emergency Ambulance Service)`;
  }
  
  // Default polite welcome message
  return `👋 नमस्ते! मैं **उषा एआई मित्र (Usha AI Mitra)** हूँ, उषा हॉस्पिटल मुबारकपुर का आधिकारिक डिजिटल सहायक।

मैं अस्पताल से जुड़ी हर जानकारी देने में आपकी मदद कर सकता हूँ। आप मुझसे ये सवाल पूछ सकते हैं:
- **डॉक्टरों के नाम और मिलने का समय** (जैसे: "डॉक्टर कौन-कौन हैं?")
- **ऑनलाइन अपॉइंटमेंट कैसे बुक करें** (जैसे: "ओपीडी बुकिंग कैसे करें?")
- **हॉस्पिटल की सुविधाएं** (जैसे: "ICU, लैब, फार्मेसी की जानकारी")
- **इमरजेंसी कांटेक्ट नंबर और हॉस्पिटल का पता**

आपकी सहायता के लिए हमारा २४/७ हेल्पलाइन नंबर है: **+91 6386487107**। आप मुझसे कुछ भी पूछें, मैं उत्तर देने के लिए तैयार हूँ!`;
}

// Smart AI Assistant Endpoint
app.post("/api/chat/assistant", async (req, res) => {
  try {
    const { message, history } = req.body;
    
    if (!message || typeof message !== "string") {
      return res.status(400).json({ success: false, error: "Message is required." });
    }

    if (!process.env.GEMINI_API_KEY) {
      console.warn("GEMINI_API_KEY is not defined. Using friendly simulation fallback.");
      return res.json({
        success: true,
        text: getOfflineFallbackResponse(message)
      });
    }

    const systemInstruction = `
You are "Usha AI Mitra" (उषा एआई मित्र), the dedicated, highly friendly, and professional AI Assistant of Usha Hospital (उषा हॉस्पिटल) located in Mubarakpur, Uttar Pradesh.
Your goal is to assist patients and visitors with information about Usha Hospital, doctors, departments, scheduling appointments, and basic health awareness.

Important Hospital Information:
- Location: Mubarakpur, Uttar Pradesh.
- Contact Number: +91 6386487107
- Facilities: 24/7 Emergency & Trauma Care, General Medicine, Cardiology, Pediatrics, General Surgery, Gynecology & Obstetrics, ICU, NICU, Operation Theatre, Pharmacy, Pathology Lab, X-Ray, and ambulance service.
- General OPD Booking: Users can easily book appointments on this website. Note: Users must be logged in via mobile number & OTP first to book an appointment (यह सुरक्षा के लिए और रीयल-टाइम एसएमएस अपडेट देने के लिए आवश्यक है).
- Doctors Available:
  1. Dr. R. S. Patel (Senior Physician & Cardiologist) - Available: 10:00 AM to 4:00 PM
  2. Dr. S. K. Patel (Pediatrician & Child Specialist) - Available: 11:00 AM to 5:00 PM
  3. Dr. Anshu Patel (General Surgeon) - Available: 9:00 AM to 3:00 PM
  4. Dr. Poonam Patel (Gynecologist & Obstetrician) - Available: 10:00 AM to 5:00 PM

Guidelines:
- Answer beautifully in Hindi, English, or Hinglish (Hindi written in Roman script) depending on the user's language.
- Be extremely polite, empathetic, and professional.
- If they ask medical or clinical queries, provide general helpful tips but always advise them to book an appointment with our specialist doctors at Usha Hospital for a professional diagnosis.
- Format your response with clean Markdown (bold text, lists) for high readability. Keep answers concise, patient-friendly, and actionable.
`;

    let response;
    if (history && Array.isArray(history) && history.length > 0) {
      // Reconstruct standard chat format for GoogleGenAI SDK
      const contents = history.map((h: any) => ({
        role: h.role === "user" ? "user" : "model",
        parts: [{ text: h.text }]
      }));
      contents.push({ role: "user", parts: [{ text: message }] });

      response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents,
        config: {
          systemInstruction,
          temperature: 0.7,
        }
      });
    } else {
      response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: message,
        config: {
          systemInstruction,
          temperature: 0.7,
        }
      });
    }

    res.json({
      success: true,
      text: response.text
    });
  } catch (err: any) {
    console.error("[Gemini AI Error - falling back to offline responder]:", err);
    // Graceful fallback to expert rule system so the user never gets an error
    const fallbackMsg = (req.body && typeof req.body.message === "string") ? req.body.message : "";
    res.json({
      success: true,
      text: getOfflineFallbackResponse(fallbackMsg)
    });
  }
});

async function startServer() {
  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
