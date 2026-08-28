// CivicFix AI - Authority Dashboard JS Script (Black & Red Command Theme)

let afterImageBase64Data = '';

// DOM Elements
const issueTableBody = document.getElementById('issueTableBody');
const refreshBtn = document.getElementById('refreshBtn');

const healthScoreVal = document.getElementById('healthScoreVal');
const healthSubtitle = document.getElementById('healthSubtitle');
const totalIssuesCount = document.getElementById('totalIssuesCount');
const highCount = document.getElementById('highCount');
const medCount = document.getElementById('medCount');
const lowCount = document.getElementById('lowCount');

// Modal Elements
const resolveModal = document.getElementById('resolveModal');
const resolveForm = document.getElementById('resolveForm');
const modalIssueId = document.getElementById('modalIssueId');
const modalIssueIdLabel = document.getElementById('modalIssueIdLabel');
const afterImageInput = document.getElementById('afterImageInput');
const afterImagePreview = document.getElementById('afterImagePreview');
const afterUploadPrompt = document.getElementById('afterUploadPrompt');
const closeModalBtn = document.getElementById('closeModalBtn');
const modalSubmitBtn = document.getElementById('modalSubmitBtn');

// Calculate Priority Score: 10 * severity_score + 3 * reportCount
function computePriority(severity, reportCount) {
  const sev = (severity || '').toLowerCase();
  let severityScore = 1;
  if (sev === 'high') severityScore = 3;
  else if (sev === 'medium') severityScore = 2;
  else if (sev === 'low') severityScore = 1;

  return 10 * severityScore + 3 * (reportCount || 1);
}

// Fetch & Render Dashboard Data
async function loadDashboard() {
  await Promise.all([fetchIssues(), fetchHealthScore()]);
}

// 1. Fetch Issues
async function fetchIssues() {
  try {
    const res = await fetch('/issues');
    const data = await res.json();

    if (!data.success || !data.issues) {
      issueTableBody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--accent-red); padding: 2rem;">Failed to load issues queue.</td></tr>`;
      return;
    }

    const issues = data.issues;

    // Calculate priority and sort descending
    issues.forEach((issue) => {
      issue.priority = computePriority(issue.severity, issue.reportCount);
    });
    issues.sort((a, b) => b.priority - a.priority);

    renderIssueTable(issues);
  } catch (err) {
    console.error('Error fetching issues:', err);
    issueTableBody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--accent-red); padding: 2rem;">Error connecting to backend server.</td></tr>`;
  }
}

// Render Table Rows
function renderIssueTable(issues) {
  if (issues.length === 0) {
    issueTableBody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align: center; padding: 3rem 1.5rem; color: var(--text-muted);">
          <div style="font-size: 2.5rem; color: var(--accent-red); margin-bottom: 0.5rem;">🚨</div>
          <div style="font-size: 1.1rem; font-weight: 700; color: #ffffff; margin-bottom: 0.25rem;">No Civic Issues Pending Action</div>
          <div style="font-size: 0.85rem;">All reported urban infrastructure hazards have been cleared or verified.</div>
        </td>
      </tr>`;
    return;
  }

  issueTableBody.innerHTML = issues
    .map((issue) => {
      const sevClass = `badge-${(issue.severity || 'medium').toLowerCase()}`;
      const statusClass = `badge-${issue.status}`;
      
      let statusBadge = `<span class="badge ${statusClass}">${issue.status.replace(/_/g, ' ')}</span>`;
      let actionCell = '';

      if (issue.status === 'reported' || issue.status === 'assigned') {
        actionCell = `<button class="btn btn-primary btn-sm" onclick="openResolveModal('${issue.id}')">Mark as Resolved</button>`;
      } else if (issue.status === 'pending_verification') {
        actionCell = `<span style="color: #fcd34d; font-weight: 700; font-size: 0.825rem;">⏳ Pending AI verification</span>`;
      } else if (issue.status === 'ai_verified_resolved' || issue.status === 'resolved') {
        actionCell = `<span style="color: #34d399; font-weight: 800; font-size: 0.85rem;">✅ AI-Verified</span>`;
      } else {
        actionCell = `<span style="color: var(--text-muted); font-size: 0.825rem;">${issue.status}</span>`;
      }

      return `
        <tr>
          <td>
            <div style="font-weight: 800; color: #ffffff;">${issue.id}</div>
            <div style="font-size: 0.75rem; color: var(--accent-red); font-weight: 700;">Priority Score: ${issue.priority}</div>
          </td>
          <td><span style="text-transform: capitalize; font-weight: 700; color: var(--text-main);">${issue.type}</span></td>
          <td><span class="badge ${sevClass}">${issue.severity}</span></td>
          <td><strong style="color: #ffffff; font-size: 1rem;">${issue.reportCount}</strong></td>
          <td>
            <div style="font-size: 0.85rem; color: var(--text-main); font-weight: 600;">${issue.location?.addressText || 'GPS Location'}</div>
            <div style="font-size: 0.725rem; color: var(--text-muted);">Lat: ${issue.location?.lat?.toFixed(4)}, Lng: ${issue.location?.lng?.toFixed(4)}</div>
          </td>
          <td style="max-width: 250px;">
            <div style="font-size: 0.825rem; color: var(--text-muted); line-height: 1.4;">${issue.aiInsight || 'No insight generated'}</div>
          </td>
          <td>${statusBadge}</td>
          <td>${actionCell}</td>
        </tr>
      `;
    })
    .join('');
}

// 2. Fetch Health Score
async function fetchHealthScore() {
  try {
    const res = await fetch('/health-score');
    const data = await res.json();

    if (data.success) {
      healthScoreVal.innerText = data.score;
      healthSubtitle.innerText = `Open issues: ${data.openCount} (High: ${data.high}, Medium: ${data.medium}, Low: ${data.low})`;
      totalIssuesCount.innerText = data.totalCount;
      highCount.innerText = data.high;
      medCount.innerText = data.medium;
      lowCount.innerText = data.low;
    }
  } catch (err) {
    console.error('Error fetching health score:', err);
  }
}

// Modal Handlers
function openResolveModal(issueId) {
  modalIssueId.value = issueId;
  modalIssueIdLabel.innerText = issueId;
  afterImageBase64Data = '';
  afterImagePreview.style.display = 'none';
  afterUploadPrompt.innerText = 'Click or drop repair photo';
  resolveForm.reset();
  resolveModal.style.display = 'flex';
}

closeModalBtn.addEventListener('click', () => {
  resolveModal.style.display = 'none';
});

afterImageInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function (event) {
    afterImageBase64Data = event.target.result;
    afterImagePreview.src = afterImageBase64Data;
    afterImagePreview.style.display = 'block';
    afterUploadPrompt.innerText = `Selected: ${file.name}`;
  };
  reader.readAsDataURL(file);
});

resolveForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const issueId = modalIssueId.value;
  if (!afterImageBase64Data) {
    alert('Please upload an after-repair photo.');
    return;
  }

  modalSubmitBtn.disabled = true;
  modalSubmitBtn.innerText = '⏳ Verifying with Vision AI...';

  try {
    const res = await fetch('/resolve-with-proof', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        issueId,
        afterImage: afterImageBase64Data
      })
    });

    const data = await res.json();

    if (data.success) {
      alert(`AI Verification Result: ${data.fixed ? '✅ Verified Fixed!' : '⚠️ Needs Manual Inspection'}\nReason: ${data.reason}`);
      resolveModal.style.display = 'none';
      loadDashboard();
    } else {
      alert(`Error: ${data.message}`);
    }
  } catch (err) {
    console.error('Error resolving issue:', err);
    alert('Failed to connect to server.');
  } finally {
    modalSubmitBtn.disabled = false;
    modalSubmitBtn.innerText = 'Verify with AI Vision';
  }
});

refreshBtn.addEventListener('click', loadDashboard);

// Initial Load
loadDashboard();
