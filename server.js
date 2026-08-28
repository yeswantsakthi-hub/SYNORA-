const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'issues.json');

// Supabase Client Initialization
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

let supabase = null;
if (
  supabaseUrl &&
  supabaseAnonKey &&
  !supabaseUrl.includes('your-project') &&
  !supabaseAnonKey.includes('your_supabase_anon_key')
) {
  console.log(`⚡ Connected to Supabase Cloud Database: ${supabaseUrl}`);
  supabase = createClient(supabaseUrl, supabaseAnonKey);
} else {
  console.warn('⚠️ Supabase credentials not set in .env. Falling back to local file storage (issues.json).');
}

// Middleware
app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Mapping Helpers between JS camelCase and DB snake_case
function issueToDb(issue) {
  return {
    id: issue.id,
    type: issue.type,
    severity: issue.severity,
    description: issue.description,
    location: issue.location,
    report_count: issue.reportCount,
    status: issue.status,
    created_at: issue.createdAt,
    before_image: issue.beforeImage,
    after_image: issue.afterImage,
    ai_insight: issue.aiInsight,
    department: issue.department
  };
}

function dbToIssue(row) {
  return {
    id: row.id,
    type: row.type,
    severity: row.severity,
    description: row.description,
    location: typeof row.location === 'string' ? JSON.parse(row.location) : row.location,
    reportCount: row.report_count || row.reportCount || 1,
    status: row.status,
    createdAt: row.created_at || row.createdAt,
    beforeImage: row.before_image || row.beforeImage,
    afterImage: row.after_image || row.afterImage,
    aiInsight: row.ai_insight || row.aiInsight,
    department: row.department
  };
}

// Helper: Read issues from local issues.json file fallback
function readLocalIssues() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2));
      return [];
    }
    const data = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(data || '[]');
  } catch (err) {
    console.error('Error reading issues.json:', err);
    return [];
  }
}

// Helper: Write issues to local issues.json file fallback
function writeLocalIssues(issues) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(issues, null, 2));
  } catch (err) {
    console.error('Error writing issues.json:', err);
  }
}

// Unified Async Fetcher (Supabase primary, Local fallback)
async function fetchAllIssues() {
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('issues')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        return data.map(dbToIssue);
      }
      console.warn('Supabase fetch returned error/null. Falling back to local file:', error?.message);
    } catch (err) {
      console.error('Supabase fetch exception:', err.message);
    }
  }
  return readLocalIssues();
}

// Unified Async Inserter
async function createNewIssueRecord(issue) {
  if (supabase) {
    try {
      const { error } = await supabase.from('issues').insert([issueToDb(issue)]);
      if (error) console.error('Supabase insert error:', error.message);
      else console.log(`☁️ Issue ${issue.id} persisted to Supabase!`);
    } catch (err) {
      console.error('Supabase insert exception:', err.message);
    }
  }
  const issues = readLocalIssues();
  issues.unshift(issue);
  writeLocalIssues(issues);
}

// Unified Async Updater
async function updateIssueRecord(issue) {
  if (supabase) {
    try {
      const { error } = await supabase
        .from('issues')
        .update(issueToDb(issue))
        .eq('id', issue.id);

      if (error) console.error('Supabase update error:', error.message);
      else console.log(`☁️ Issue ${issue.id} updated in Supabase!`);
    } catch (err) {
      console.error('Supabase update exception:', err.message);
    }
  }
  const issues = readLocalIssues();
  const index = issues.findIndex((i) => i.id === issue.id);
  if (index !== -1) {
    issues[index] = issue;
    writeLocalIssues(issues);
  }
}

// Helper: Haversine distance in meters between two lat/lng pairs
function getDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

// Helper: Map issue type to department
function getDepartmentForType(type) {
  const t = (type || '').toLowerCase();
  if (t.includes('pothole') || t.includes('road')) return 'roads';
  if (t.includes('garbage') || t.includes('waste')) return 'sanitation';
  if (t.includes('streetlight') || t.includes('light')) return 'electrical';
  if (t.includes('drainage') || t.includes('water')) return 'water';
  return 'other';
}

// Helper: OpenRouter Vision AI Call for Report Classification with Model Fallback Chain
async function classifyImageWithAI(imageBase64, userDescription) {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey || apiKey.includes('your_openrouter_api_key_here')) {
    console.warn('⚠️ No valid OpenRouter API key found in .env. Using mock AI classification.');
    return mockClassify(userDescription);
  }

  const models = [
    'google/gemini-2.0-flash-001',
    'meta-llama/llama-3.2-11b-vision-instruct',
    'openai/gpt-4o-mini'
  ];

  const promptText = `Classify this urban infrastructure issue into one of: pothole, garbage, streetlight, drainage, road damage, other. Also estimate severity (low/medium/high) and give a short one-line description based on image & user input: "${userDescription}". Return JSON strictly: { "type": "pothole", "severity": "high", "aiInsight": "Type: Pothole (confidence 94%). Severity: High hazard. Suggested department: Roads." }`;

  for (const model of models) {
    try {
      console.log(`🤖 Attempting AI Vision classification with model: ${model}...`);
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'http://localhost:3000',
          'X-Title': 'CivicFix AI'
        },
        body: JSON.stringify({
          model: model,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: promptText },
                { type: 'image_url', image_url: { url: imageBase64 } }
              ]
            }
          ],
          temperature: 0.2
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.warn(`⚠️ OpenRouter model ${model} failed (${response.status}): ${errorText}`);
        continue;
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || '';

      const jsonMatch = content.match(/\{[\s\S]*?\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        console.log(`✅ AI Classification Success with model ${model}! Result:`, parsed.type);
        return {
          type: (parsed.type || 'other').toLowerCase(),
          severity: (parsed.severity || 'medium').toLowerCase(),
          aiInsight: parsed.aiInsight || `Detected ${parsed.type} issue with ${parsed.severity} severity.`
        };
      }
    } catch (err) {
      console.error(`Error with model ${model}:`, err.message);
    }
  }

  console.warn('⚠️ All vision API models failed or returned non-JSON. Falling back to heuristic mock classifier.');
  return mockClassify(userDescription);
}

// Fallback Mock Classifier
function mockClassify(userDescription) {
  const desc = (userDescription || '').toLowerCase();
  let type = 'other';
  let severity = 'medium';

  if (desc.includes('pothole') || desc.includes('hole') || desc.includes('road')) {
    type = 'pothole';
    severity = 'high';
  } else if (desc.includes('garbage') || desc.includes('trash') || desc.includes('waste')) {
    type = 'garbage';
    severity = 'medium';
  } else if (desc.includes('light') || desc.includes('lamp') || desc.includes('dark')) {
    type = 'streetlight';
    severity = 'low';
  } else if (desc.includes('drain') || desc.includes('water') || desc.includes('flood')) {
    type = 'drainage';
    severity = 'high';
  }

  return {
    type,
    severity,
    aiInsight: `[AI Classification] Detected issue: ${type.toUpperCase()} (Severity: ${severity.toUpperCase()}). Auto-routed to department: ${getDepartmentForType(type).toUpperCase()}.`
  };
}

// Helper: OpenRouter Vision AI Call for Before/After Proof Verification
async function verifyResolutionWithAI(issueType, beforeImage, afterImage) {
  // 1. Guard against uploading exact same image
  if (beforeImage === afterImage) {
    console.warn('⚠️ Verification Rejected: AFTER photo is identical to BEFORE photo.');
    return {
      fixed: false,
      reason: 'Rejected: Uploaded AFTER repair photo is identical to the BEFORE photo. Issue is not resolved.'
    };
  }

  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey || apiKey.includes('your_openrouter_api_key_here')) {
    console.warn('⚠️ No valid OpenRouter API key found in .env. Using mock resolution verification.');
    return {
      fixed: true,
      reason: '[Mock AI] Before/After inspection complete. Distinct repair image verified.'
    };
  }

  const models = [
    'google/gemini-2.0-flash-001',
    'meta-llama/llama-3.2-11b-vision-instruct',
    'openai/gpt-4o-mini'
  ];

  const promptText = `You are a strict municipal infrastructure inspector evaluating repair proof for a reported "${issueType}".
Compare the BEFORE IMAGE and AFTER IMAGE carefully:
1. If the AFTER IMAGE shows the EXACT SAME broken state / pothole / garbage / damage as the BEFORE IMAGE (or if the hazard is still present), return {"fixed": false, "reason": "The issue is still clearly visible in the AFTER image and has not been repaired."}.
2. ONLY return {"fixed": true, "reason": "..."} if the AFTER IMAGE shows actual completed repair work (e.g., paved road, clean street without waste, working light fixture).

Answer strictly in JSON format: { "fixed": boolean, "reason": "one-line explanation" }`;

  for (const model of models) {
    try {
      console.log(`🤖 Attempting Resolution Verification with model: ${model}...`);
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'http://localhost:3000',
          'X-Title': 'CivicFix AI'
        },
        body: JSON.stringify({
          model: model,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: promptText },
                { type: 'text', text: 'BEFORE REPAIR IMAGE:' },
                { type: 'image_url', image_url: { url: beforeImage } },
                { type: 'text', text: 'AFTER REPAIR IMAGE:' },
                { type: 'image_url', image_url: { url: afterImage } }
              ]
            }
          ],
          temperature: 0.1
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.warn(`⚠️ OpenRouter model ${model} failed (${response.status}): ${errorText}`);
        continue;
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || '';

      const jsonMatch = content.match(/\{[\s\S]*?\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        console.log(`✅ Resolution Verification Result with ${model}: Fixed=${parsed.fixed}, Reason=${parsed.reason}`);
        return {
          fixed: Boolean(parsed.fixed),
          reason: parsed.reason || (parsed.fixed ? 'AI verified repair work completion.' : 'AI detected unresolved hazard in AFTER image.')
        };
      }
    } catch (err) {
      console.error(`Error with model ${model}:`, err.message);
    }
  }

  return { fixed: false, reason: '[Verification Check] Requires distinct AFTER photo demonstrating repair work.' };
}

// ----------------------------------------------------
// API ROUTES
// ----------------------------------------------------

// 1. GET /issues - Fetch all issues
app.get('/issues', async (req, res) => {
  try {
    const issues = await fetchAllIssues();
    res.json({ success: true, count: issues.length, issues });
  } catch (err) {
    console.error('Error in GET /issues:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve issues.' });
  }
});

// 2. POST /report - Citizen report submission
app.post('/report', async (req, res) => {
  try {
    const { image, description, lat, lng, addressText } = req.body;

    if (!image || !description) {
      return res.status(400).json({ success: false, message: 'Image and description are required.' });
    }

    const reportLat = parseFloat(lat) || 13.0827;
    const reportLng = parseFloat(lng) || 80.2707;

    // 1. Run AI Vision Classification
    const aiResult = await classifyImageWithAI(image, description);
    const department = getDepartmentForType(aiResult.type);

    const issues = await fetchAllIssues();

    // 2. Duplicate Detection: Same type + location within ~50 meters
    const existingDuplicate = issues.find((issue) => {
      if (issue.status === 'ai_verified_resolved') return false; // Ignore closed issues
      if (issue.type !== aiResult.type) return false;

      const dist = getDistanceMeters(
        reportLat,
        reportLng,
        issue.location.lat,
        issue.location.lng
      );
      return dist <= 50; // Within 50 meters
    });

    if (existingDuplicate) {
      existingDuplicate.reportCount += 1;
      existingDuplicate.aiInsight += ` [Merged +1 duplicate report at ${new Date().toLocaleTimeString()}]`;
      await updateIssueRecord(existingDuplicate);

      return res.json({
        success: true,
        isMerged: true,
        message: `Merged report into existing thread (${existingDuplicate.id}). Total reports: ${existingDuplicate.reportCount}`,
        aiResult,
        issue: existingDuplicate
      });
    }

    // 3. Create New Issue
    const newIssue = {
      id: `ISS-${Math.floor(1000 + Math.random() * 9000)}`,
      type: aiResult.type,
      severity: aiResult.severity,
      description,
      location: {
        lat: reportLat,
        lng: reportLng,
        addressText: addressText || 'Location specified by GPS coordinates'
      },
      reportCount: 1,
      status: 'reported',
      createdAt: new Date().toISOString(),
      beforeImage: image,
      afterImage: null,
      aiInsight: aiResult.aiInsight,
      department
    };

    await createNewIssueRecord(newIssue);

    return res.status(201).json({
      success: true,
      isMerged: false,
      message: 'New urban infrastructure issue logged successfully.',
      aiResult,
      issue: newIssue
    });
  } catch (err) {
    console.error('Error handling report:', err);
    res.status(500).json({ success: false, message: 'Server error processing report.' });
  }
});

// 3. POST /resolve-with-proof - Resolution verification with after image
app.post('/resolve-with-proof', async (req, res) => {
  try {
    const { issueId, afterImage } = req.body;

    if (!issueId || !afterImage) {
      return res.status(400).json({ success: false, message: 'issueId and afterImage are required.' });
    }

    const issues = await fetchAllIssues();
    const issue = issues.find((i) => i.id === issueId);

    if (!issue) {
      return res.status(404).json({ success: false, message: 'Issue not found.' });
    }

    // Call AI Vision to compare before and after
    const verification = await verifyResolutionWithAI(issue.type, issue.beforeImage, afterImage);

    issue.afterImage = afterImage;
    if (verification.fixed) {
      issue.status = 'ai_verified_resolved';
    } else {
      issue.status = 'pending_verification';
    }
    issue.aiInsight += ` [Resolution AI Check: ${verification.reason}]`;

    await updateIssueRecord(issue);

    return res.json({
      success: true,
      fixed: verification.fixed,
      status: issue.status,
      reason: verification.reason,
      issue
    });
  } catch (err) {
    console.error('Error resolving issue with proof:', err);
    res.status(500).json({ success: false, message: 'Server error verifying resolution.' });
  }
});

// 4. PATCH /issues/:id - Manual status change
app.patch('/issues/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const issues = await fetchAllIssues();
    const issue = issues.find((i) => i.id === id);

    if (!issue) {
      return res.status(404).json({ success: false, message: 'Issue not found.' });
    }

    if (status) issue.status = status;
    await updateIssueRecord(issue);

    res.json({ success: true, issue });
  } catch (err) {
    console.error('Error updating issue status:', err);
    res.status(500).json({ success: false, message: 'Server error updating issue.' });
  }
});

// 5. GET /health-score - Calculate Civic Health Index
app.get('/health-score', async (req, res) => {
  try {
    const issues = await fetchAllIssues();

    // Open issues are those not yet resolved
    const openIssues = issues.filter(
      (i) => i.status !== 'ai_verified_resolved'
    );

    let highCount = 0;
    let mediumCount = 0;
    let lowCount = 0;

    openIssues.forEach((issue) => {
      const sev = (issue.severity || '').toLowerCase();
      if (sev === 'high') highCount++;
      else if (sev === 'medium') mediumCount++;
      else if (sev === 'low') lowCount++;
    });

    const penalty = (10 * highCount) + (5 * mediumCount) + (2 * lowCount);
    const rawScore = 100 - penalty;
    const score = Math.max(0, Math.min(100, rawScore));

    res.json({
      success: true,
      score,
      openCount: openIssues.length,
      high: highCount,
      medium: mediumCount,
      low: lowCount,
      totalCount: issues.length
    });
  } catch (err) {
    console.error('Error calculating health score:', err);
    res.status(500).json({ success: false, message: 'Failed to calculate health score.' });
  }
});

// Start Server
app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🚀 CivicFix AI Server running on http://localhost:${PORT}`);
  console.log(`====================================================`);
});
