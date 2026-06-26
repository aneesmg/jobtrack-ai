require('dotenv').config();
const express = require('express');
const cors = require('cors');
const admin = require('firebase-admin');

const app = express();
const PORT = process.env.PORT || 3001;

// Firebase Admin init
if (process.env.FIREBASE_SERVICE_ACCOUNT) {
  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
} else {
  admin.initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID || 'jobtrack-ai-demo' });
}
const db = admin.firestore();

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5500',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  credentials: true
}));
app.use(express.json());

// Auth middleware
async function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid authorization header' });
  }
  const token = header.split('Bearer ')[1];
  try {
    const decoded = await admin.auth().verifyIdToken(token);
    req.userId = decoded.uid;
    req.userEmail = decoded.email;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// Routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// GET all applications for the logged-in user
app.get('/api/applications', authenticate, async (req, res) => {
  try {
    const snapshot = await db.collection('applications')
      .where('userId', '==', req.userId)
      .orderBy('createdAt', 'desc')
      .get();
    const apps = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.json(apps);
  } catch (err) {
    console.error('Error fetching applications:', err);
    res.status(500).json({ error: 'Failed to fetch applications' });
  }
});

// POST new application
app.post('/api/applications', authenticate, async (req, res) => {
  const { company, role, dateApplied, status, notes } = req.body;
  if (!company || !role) {
    return res.status(400).json({ error: 'Company and role are required' });
  }
  try {
    const docRef = await db.collection('applications').add({
      userId: req.userId,
      company,
      role,
      dateApplied: dateApplied || new Date().toISOString().split('T')[0],
      status: status || 'applied',
      notes: notes || '',
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    res.status(201).json({ id: docRef.id, company, role, dateApplied, status: status || 'applied', notes });
  } catch (err) {
    console.error('Error creating application:', err);
    res.status(500).json({ error: 'Failed to create application' });
  }
});

// PUT update application
app.put('/api/applications/:id', authenticate, async (req, res) => {
  const { id } = req.params;
  const updates = req.body;
  try {
    const doc = await db.collection('applications').doc(id).get();
    if (!doc.exists || doc.data().userId !== req.userId) {
      return res.status(404).json({ error: 'Application not found' });
    }
    await db.collection('applications').doc(id).update(updates);
    res.json({ id, ...updates });
  } catch (err) {
    console.error('Error updating application:', err);
    res.status(500).json({ error: 'Failed to update application' });
  }
});

// PATCH update status only
app.patch('/api/applications/:id/status', authenticate, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  if (!['applied', 'interview', 'offer', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  try {
    const doc = await db.collection('applications').doc(id).get();
    if (!doc.exists || doc.data().userId !== req.userId) {
      return res.status(404).json({ error: 'Application not found' });
    }
    await db.collection('applications').doc(id).update({ status });
    res.json({ id, status });
  } catch (err) {
    console.error('Error updating status:', err);
    res.status(500).json({ error: 'Failed to update status' });
  }
});

// DELETE application
app.delete('/api/applications/:id', authenticate, async (req, res) => {
  const { id } = req.params;
  try {
    const doc = await db.collection('applications').doc(id).get();
    if (!doc.exists || doc.data().userId !== req.userId) {
      return res.status(404).json({ error: 'Application not found' });
    }
    await db.collection('applications').doc(id).delete();
    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting application:', err);
    res.status(500).json({ error: 'Failed to delete application' });
  }
});

// POST AI feedback via Anthropic Claude
app.post('/api/ai-feedback', authenticate, async (req, res) => {
  const { company, role, notes, question } = req.body;
  const prompt = `You are a career coaching AI. A job applicant has:
- Company: ${company || 'Unknown'}
- Role: ${role || 'Unknown'}
- Notes: ${notes || 'No notes'}
- Question: ${question || 'Give me general advice on this application'}

Provide concise, actionable career advice. Be direct and specific. Format in clear paragraphs.`;

  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return res.json({ feedback: generateFallback(company, role, notes, question) });
    }
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 500,
        messages: [{ role: 'user', content: prompt }]
      })
    });
    const data = await response.json();
    if (data.content && data.content[0]) {
      res.json({ feedback: data.content[0].text });
    } else {
      res.json({ feedback: generateFallback(company, role, notes, question) });
    }
  } catch (err) {
    res.json({ feedback: generateFallback(company, role, notes, question) });
  }
});

function generateFallback(company, role, notes, question) {
  const q = (question || '').toLowerCase();
  if (q.includes('follow up') || q.includes('email')) {
    return `Follow-up strategy for ${company} — ${role}:\n\n1. Wait 5-7 business days since your last contact.\n2. Keep the email short — reference your application date and express genuine enthusiasm.\n3. Mention something specific about ${company}'s mission or recent work.\n4. Propose a brief 15-minute call to discuss fit.\n5. Subject: "Following Up — ${role} Application"`;
  }
  if (q.includes('negotiate') || q.includes('salary') || q.includes('offer')) {
    return `Negotiation tips for ${role} at ${company}:\n\n1. Research market rates on levels.fyi and Glassdoor.\n2. Always counter-offer — most companies expect it.\n3. Negotiate the full package: base, equity, bonus, PTO, remote.\n4. Lead with enthusiasm: "I'm excited and want to find terms that work for both."\n5. Get the final offer in writing before accepting.`;
  }
  if (q.includes('prepare') || q.includes('interview')) {
    return `Interview prep for ${role} at ${company}:\n\n1. Research ${company}'s tech stack, recent products, and engineering blog.\n2. Practice system design — focus on trade-offs and scalability.\n3. Prepare 3 behavioral stories using STAR format.\n4. Map each job requirement to a concrete example from your experience.\n5. Prepare 3 thoughtful questions about team challenges and culture.`;
  }
  return `Analysis for ${role} at ${company}:\n\nYour notes: ${notes || 'None provided'}\n\nRecommendations:\n1. Connect with ${company} engineers on LinkedIn for visibility.\n2. Tailor resume keywords to match the exact job description.\n3. Build a project demo relevant to ${company}'s products.\n4. Set a follow-up schedule — check in every 5-7 days.\n5. Document all interactions to prepare for future rounds.`;
}

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
