// CivicFix AI - Citizen Portal JS Script

let imageBase64Data = '';

// DOM Elements
const imageInput = document.getElementById('imageInput');
const imagePreview = document.getElementById('imagePreview');
const uploadPrompt = document.getElementById('uploadPrompt');
const reportForm = document.getElementById('reportForm');
const geoBtn = document.getElementById('geoBtn');
const geoStatus = document.getElementById('geoStatus');
const latInput = document.getElementById('lat');
const lngInput = document.getElementById('lng');
const addressInput = document.getElementById('addressText');
const submitBtn = document.getElementById('submitBtn');

const resultBox = document.getElementById('resultBox');
const resultTitle = document.getElementById('resultTitle');
const resultBadge = document.getElementById('resultBadge');
const resType = document.getElementById('resType');
const resSeverity = document.getElementById('resSeverity');
const resInsight = document.getElementById('resInsight');
const resMergeDetail = document.getElementById('resMergeDetail');

// Handle Image Upload & Base64 Encoding
imageInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function (event) {
    imageBase64Data = event.target.result;
    imagePreview.src = imageBase64Data;
    imagePreview.style.display = 'block';
    uploadPrompt.innerText = `Selected: ${file.name}`;
  };
  reader.readAsDataURL(file);
});

// Handle Browser Geolocation
geoBtn.addEventListener('click', () => {
  if (!navigator.geolocation) {
    geoStatus.innerText = 'Geolocation is not supported by your browser.';
    return;
  }

  geoStatus.innerText = 'Detecting position...';
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;
      latInput.value = lat;
      lngInput.value = lng;
      geoStatus.innerText = `GPS Acquired: ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      if (!addressInput.value) {
        addressInput.value = `GPS: ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      }
    },
    (err) => {
      console.warn('Geolocation error:', err);
      geoStatus.innerText = 'Could not acquire GPS. Using default location.';
    },
    { timeout: 10000 }
  );
});

// Handle Form Submission
reportForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  if (!imageBase64Data) {
    alert('Please upload an image of the infrastructure issue.');
    return;
  }

  const description = document.getElementById('description').value;
  const addressText = addressInput.value || 'Near current location';
  const lat = latInput.value;
  const lng = lngInput.value;

  submitBtn.disabled = true;
  submitBtn.innerText = '⏳ Analyzing Issue with AI...';
  resultBox.style.display = 'none';

  try {
    const res = await fetch('/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image: imageBase64Data,
        description,
        addressText,
        lat,
        lng
      })
    });

    const data = await res.json();

    if (data.success) {
      resultBox.style.display = 'block';

      if (data.isMerged) {
        resultBox.className = 'alert alert-warning';
        resultTitle.innerText = '⚠️ Duplicate Report Merged';
        resultBadge.innerText = 'MERGED THREAD';
        resultBadge.className = 'badge badge-medium';
        resMergeDetail.style.display = 'block';
        resMergeDetail.innerText = data.message;
      } else {
        resultBox.className = 'alert alert-success';
        resultTitle.innerText = '✅ Issue Successfully Logged';
        resultBadge.innerText = 'NEW ISSUE';
        resultBadge.className = 'badge badge-low';
        resMergeDetail.style.display = 'none';
      }

      resType.innerText = (data.aiResult.type || 'Other').toUpperCase();
      resSeverity.innerText = (data.aiResult.severity || 'Medium').toUpperCase();
      resInsight.innerText = data.aiResult.aiInsight || data.issue.aiInsight;

      // Reset form
      reportForm.reset();
      uploadPrompt.innerText = 'Click to select or capture a photo';
      imagePreview.style.display = 'none';
      imageBase64Data = '';
    } else {
      alert(`Error submitting report: ${data.message}`);
    }
  } catch (err) {
    console.error('Submission error:', err);
    alert('Failed to connect to backend server. Make sure server.js is running.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerText = '🚀 Submit Issue Report';
  }
});
