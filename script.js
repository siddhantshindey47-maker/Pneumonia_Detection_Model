// DOM Elements
const themeToggle = document.getElementById('themeToggle');
const themeIcon = document.getElementById('themeIcon');
const menuToggle = document.getElementById('menuToggle');
const navLinks = document.getElementById('navLinks');

const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const uploadPrompt = document.getElementById('uploadPrompt');
const previewContainer = document.getElementById('previewContainer');
const imagePreview = document.getElementById('imagePreview');
const scanBeam = document.getElementById('scanBeam');
const fileNameLabel = document.getElementById('fileNameLabel');
const removeBtn = document.getElementById('removeBtn');
const viewerControls = document.getElementById('viewerControls');
const brightnessSlider = document.getElementById('brightnessSlider');
const contrastSlider = document.getElementById('contrastSlider');
const brightnessVal = document.getElementById('brightnessVal');
const contrastVal = document.getElementById('contrastVal');
const invertBtn = document.getElementById('invertBtn');
const resetViewBtn = document.getElementById('resetViewBtn');

const analyzeBtn = document.getElementById('analyzeBtn');
const errorBox = document.getElementById('errorBox');
const resultPlaceholder = document.getElementById('resultPlaceholder');
const loadingState = document.getElementById('loadingState');
const resultContent = document.getElementById('resultContent');

const resultBadge = document.getElementById('resultBadge');
const reportTimestamp = document.getElementById('reportTimestamp');
const resultTitle = document.getElementById('resultTitle');
const resultSummary = document.getElementById('resultSummary');
const normalPct = document.getElementById('normalPct');
const pneumoniaPct = document.getElementById('pneumoniaPct');
const normalBar = document.getElementById('normalBar');
const pneumoniaBar = document.getElementById('pneumoniaBar');
const recommendationList = document.getElementById('recommendationList');
const copySummaryBtn = document.getElementById('copySummaryBtn');
const printReportBtn = document.getElementById('printReportBtn');

const historySection = document.getElementById('historySection');
const historyGrid = document.getElementById('historyGrid');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const toast = document.getElementById('toast');

let selectedFile = null;
let currentPreviewUrl = null;
let isInverted = false;
let lastReportText = '';
const scanHistory = [];

// Theme Persistence
function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    themeIcon.textContent = theme === 'dark' ? '☀️' : '🌙';
    localStorage.setItem('pneumocare-theme', theme);
}

const savedTheme = localStorage.getItem('pneumocare-theme') || 'light';
applyTheme(savedTheme);

themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark');
});

// Mobile Menu
menuToggle.addEventListener('click', () => {
    navLinks.classList.toggle('open');
});

navLinks.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => navLinks.classList.remove('open'));
});

// Helpers
function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.remove('hidden');
}

function clearError() {
    errorBox.textContent = '';
    errorBox.classList.add('hidden');
}

function showToast(message) {
    toast.textContent = message;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 2400);
}

function resetResult() {
    resultPlaceholder.classList.remove('hidden');
    loadingState.classList.add('hidden');
    resultContent.classList.add('hidden');
}

function applyImageFilters() {
    const b = brightnessSlider.value;
    const c = contrastSlider.value;
    brightnessVal.textContent = `${b}%`;
    contrastVal.textContent = `${c}%`;
    imagePreview.style.filter = `brightness(${b}%) contrast(${c}%) invert(${isInverted ? 100 : 0}%)`;
}

function resetImageFilters() {
    brightnessSlider.value = 100;
    contrastSlider.value = 100;
    isInverted = false;
    invertBtn.classList.remove('active');
    applyImageFilters();
}

brightnessSlider.addEventListener('input', applyImageFilters);
contrastSlider.addEventListener('input', applyImageFilters);

invertBtn.addEventListener('click', () => {
    isInverted = !isInverted;
    invertBtn.classList.toggle('active', isInverted);
    applyImageFilters();
});

resetViewBtn.addEventListener('click', resetImageFilters);

// File Handling
function handleFile(file) {
    clearError();
    if (!file) return;

    const validTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!validTypes.includes(file.type)) {
        showError('Please upload a valid JPG, JPEG, or PNG chest X-ray image.');
        return;
    }

    selectedFile = file;
    const reader = new FileReader();
    reader.onload = (e) => {
        currentPreviewUrl = e.target.result;
        imagePreview.src = currentPreviewUrl;
        fileNameLabel.textContent = file.name;
        uploadPrompt.classList.add('hidden');
        previewContainer.classList.remove('hidden');
        viewerControls.classList.remove('hidden');
        analyzeBtn.disabled = false;
        resetImageFilters();
        resetResult();
    };
    reader.readAsDataURL(file);
}

dropZone.addEventListener('click', (e) => {
    if (e.target === removeBtn) return;
    fileInput.click();
});

fileInput.addEventListener('change', () => handleFile(fileInput.files[0]));

dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
});

dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));

dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    handleFile(e.dataTransfer.files[0]);
});

removeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    selectedFile = null;
    currentPreviewUrl = null;
    fileInput.value = '';
    imagePreview.src = '';
    previewContainer.classList.add('hidden');
    viewerControls.classList.add('hidden');
    uploadPrompt.classList.remove('hidden');
    analyzeBtn.disabled = true;
    clearError();
    resetResult();
});

// Session History
function renderHistory() {
    if (scanHistory.length === 0) {
        historySection.classList.add('hidden');
        return;
    }
    historySection.classList.remove('hidden');
    historyGrid.innerHTML = '';

    scanHistory.slice(0, 6).forEach((item) => {
        const div = document.createElement('div');
        div.className = 'history-item';
        div.innerHTML = `
            <img src="${item.thumb}" alt="Past scan" class="history-thumb">
            <div class="history-info">
                <strong>${item.label} (${item.confidence.toFixed(1)}%)</strong>
                <span>${item.fileName}</span>
                <span>${item.time}</span>
            </div>
        `;
        historyGrid.appendChild(div);
    });
}

clearHistoryBtn.addEventListener('click', () => {
    scanHistory.length = 0;
    renderHistory();
});

// Analyze Request
analyzeBtn.addEventListener('click', async () => {
    if (!selectedFile) return;

    clearError();
    analyzeBtn.disabled = true;
    scanBeam.classList.remove('hidden');
    resultPlaceholder.classList.add('hidden');
    resultContent.classList.add('hidden');
    loadingState.classList.remove('hidden');

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
        const response = await fetch('/predict', { method: 'POST', body: formData });
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Could not analyze the image.');
        }

        const isPneumonia = data.prediction === 'Pneumonia';
        const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        resultBadge.textContent = data.details.severity;
        resultBadge.className = `result-badge ${isPneumonia ? 'badge-pneumonia' : 'badge-normal'}`;
        reportTimestamp.textContent = `Checked at ${nowStr}`;
        resultTitle.textContent = data.details.status;
        resultSummary.textContent = data.details.summary;

        const nPct = data.probabilities.Normal;
        const pPct = data.probabilities.Pneumonia;

        normalPct.textContent = `${nPct.toFixed(1)}%`;
        pneumoniaPct.textContent = `${pPct.toFixed(1)}%`;
        normalBar.style.width = `${nPct}%`;
        pneumoniaBar.style.width = `${pPct}%`;

        recommendationList.innerHTML = '';
        data.details.recommendations.forEach((item) => {
            const li = document.createElement('li');
            li.textContent = item;
            recommendationList.appendChild(li);
        });

        lastReportText = [
            `PneumoCare Screening Summary (${nowStr})`,
            `File: ${selectedFile.name}`,
            `Result: ${data.details.status}`,
            `Normal: ${nPct.toFixed(1)}% | Pneumonia: ${pPct.toFixed(1)}%`,
            `Note: Educational screening only; not a medical diagnosis.`
        ].join('\n');

        scanHistory.unshift({
            thumb: currentPreviewUrl,
            label: data.prediction,
            confidence: data.confidence,
            fileName: selectedFile.name,
            time: nowStr
        });
        renderHistory();

        loadingState.classList.add('hidden');
        resultContent.classList.remove('hidden');
    } catch (err) {
        loadingState.classList.add('hidden');
        resultPlaceholder.classList.remove('hidden');
        showError(err.message || 'An unexpected error occurred.');
    } finally {
        scanBeam.classList.add('hidden');
        analyzeBtn.disabled = false;
    }
});

// Report Actions
copySummaryBtn.addEventListener('click', async () => {
    if (!lastReportText) return;
    try {
        await navigator.clipboard.writeText(lastReportText);
        showToast('Summary copied to clipboard');
    } catch {
        showToast('Unable to copy automatically');
    }
});

printReportBtn.addEventListener('click', () => window.print());

// Tabs
document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
    });
});

// Self-Check Quiz
const symptomCheckboxes = document.querySelectorAll('.symptom-cb');
const selfCheckResult = document.getElementById('selfCheckResult');

symptomCheckboxes.forEach((cb) => {
    cb.addEventListener('change', () => {
        const checked = Array.from(symptomCheckboxes).filter((el) => el.checked);
        const hasUrgent = checked.some((el) => el.value === 'urgent');
        const hasModerate = checked.some((el) => el.value === 'moderate');

        selfCheckResult.className = 'self-check-result';

        if (checked.length === 0) {
            selfCheckResult.innerHTML = '<strong>Select symptoms above</strong> to see general guidance.';
        } else if (hasUrgent) {
            selfCheckResult.classList.add('level-high');
            selfCheckResult.innerHTML = '<strong>Seek urgent medical care:</strong> Breathing difficulty, bluish lips, or confusion warrant immediate evaluation by a healthcare professional.';
        } else if (hasModerate || checked.length >= 2) {
            selfCheckResult.classList.add('level-mod');
            selfCheckResult.innerHTML = '<strong>Schedule a doctor visit soon:</strong> Multiple respiratory symptoms or chest pain should be checked clinically to rule out pneumonia or another infection.';
        } else {
            selfCheckResult.classList.add('level-low');
            selfCheckResult.innerHTML = '<strong>Monitor your symptoms:</strong> Rest, stay hydrated, and consult a physician if symptoms persist, worsen, or a high fever develops.';
        }
    });
});

// FAQ Accordion
document.querySelectorAll('.faq-question').forEach((btn) => {
    btn.addEventListener('click', () => {
        const item = btn.parentElement;
        item.classList.toggle('open');
    });
});

// Scroll Reveal
const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
        if (entry.isIntersecting) {
            entry.target.classList.add('visible');
        }
    });
}, { threshold: 0.12 });

document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));