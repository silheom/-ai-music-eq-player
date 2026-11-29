
"use strict";

/* =========================================
   AI MUSIC ANALYZER & PERSONAL EQ PLAYER
   Version: 0.2.0

   STEP 1
   - Application initialization
   - Page navigation
   - IndexedDB

   STEP 2
   - Audio file import
   - Local audio storage
   - Real audio signal analysis
   - FFT spectrum analysis
   - Frequency band energy
   - RMS / Peak / Centroid / Rolloff
   - Library management
========================================= */


/* =========================================
   1. CONFIGURATION
========================================= */

const APP_CONFIG = {
  name: "AI Music Analyzer & Personal EQ Player",
  version: "0.2.0",
  databaseName: "MusicAnalyzerDB",
  databaseVersion: 1
};

const DATABASE_STORES = [
  "tracks",
  "trackAnalyses",
  "musicTags",
  "eqPresets",
  "tasteProfiles",
  "tastePresets",
  "listeningHistory",
  "eqUsageHistory",
  "recommendations",
  "recommendationEQs",
  "userFeedback",
  "settings"
];


/* =========================================
   2. STATE
========================================= */

const state = {
  currentPage: "home",
  database: null,
  databaseReady: false,
  selectedFile: null,
  lastAnalysis: null
};


/* =========================================
   3. DOM ELEMENTS
========================================= */

const elements = {
  pages: document.querySelectorAll(".page"),
  navigationButtons: document.querySelectorAll("[data-view]"),
  navigateButtons: document.querySelectorAll("[data-navigate]"),

  databaseStatus: document.getElementById("databaseStatus"),
  settingsDatabaseStatus: document.getElementById(
    "settingsDatabaseStatus"
  ),

  audioFileInput: document.getElementById("audioFileInput"),
  selectedFileName: document.getElementById("selectedFileName"),
  analyzeAudioButton: document.getElementById("analyzeAudioButton"),
  analysisStatus: document.getElementById("analysisStatus"),
  analysisResults: document.getElementById("analysisResults"),

  libraryList: document.getElementById("libraryList"),
  libraryTrackCount: document.getElementById("libraryTrackCount")
};


/* =========================================
   4. DATABASE
========================================= */

function initializeDatabase() {

  return new Promise((resolve, reject) => {

    if (!("indexedDB" in window)) {
      reject(new Error("이 브라우저는 IndexedDB를 지원하지 않습니다."));
      return;
    }

    const request = indexedDB.open(
      APP_CONFIG.databaseName,
      APP_CONFIG.databaseVersion
    );

    request.onupgradeneeded = event => {

      const database = event.target.result;

      DATABASE_STORES.forEach(storeName => {

        if (!database.objectStoreNames.contains(storeName)) {

          database.createObjectStore(storeName, {
            keyPath: "id"
          });

        }

      });

    };

    request.onsuccess = event => {

      state.database = event.target.result;
      state.databaseReady = true;

      state.database.onversionchange = () => {

        state.database.close();
        state.databaseReady = false;

        updateDatabaseStatus(false, "데이터베이스 버전 변경");

      };

      resolve(state.database);

    };

    request.onerror = () => {

      reject(
        request.error ||
        new Error("데이터베이스 초기화 실패")
      );

    };

  });

}


function databaseTransaction(storeName, mode = "readonly") {

  if (!state.databaseReady || !state.database) {
    throw new Error("데이터베이스가 준비되지 않았습니다.");
  }

  if (!DATABASE_STORES.includes(storeName)) {
    throw new Error("존재하지 않는 저장소입니다.");
  }

  return state.database
    .transaction(storeName, mode)
    .objectStore(storeName);

}


function saveRecord(storeName, record) {

  return new Promise((resolve, reject) => {

    try {

      if (!record || !record.id) {
        throw new Error("저장할 데이터에 ID가 필요합니다.");
      }

      const request = databaseTransaction(
        storeName,
        "readwrite"
      ).put(record);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);

    } catch (error) {

      reject(error);

    }

  });

}


function getRecord(storeName, id) {

  return new Promise((resolve, reject) => {

    try {

      const request = databaseTransaction(storeName).get(id);

      request.onsuccess = () => {
        resolve(request.result || null);
      };

      request.onerror = () => reject(request.error);

    } catch (error) {

      reject(error);

    }

  });

}


function getAllRecords(storeName) {

  return new Promise((resolve, reject) => {

    try {

      const request = databaseTransaction(storeName).getAll();

      request.onsuccess = () => {
        resolve(request.result || []);
      };

      request.onerror = () => reject(request.error);

    } catch (error) {

      reject(error);

    }

  });

}


function deleteRecord(storeName, id) {

  return new Promise((resolve, reject) => {

    try {

      const request = databaseTransaction(
        storeName,
        "readwrite"
      ).delete(id);

      request.onsuccess = () => resolve(true);
      request.onerror = () => reject(request.error);

    } catch (error) {

      reject(error);

    }

  });

}


/* =========================================
   5. DATABASE STATUS
========================================= */

function updateDatabaseStatus(success, message) {

  const statusDot = document.querySelector(".status-dot");

  if (success) {

    elements.databaseStatus.textContent = "로컬 저장소 연결됨";
    elements.settingsDatabaseStatus.textContent = "정상";

    if (statusDot) {
      statusDot.classList.add("ready");
    }

  } else {

    elements.databaseStatus.textContent = message;
    elements.settingsDatabaseStatus.textContent = "오류";

    if (statusDot) {
      statusDot.classList.remove("ready");
    }

  }

}


/* =========================================
   6. NAVIGATION
========================================= */

function navigateTo(pageName) {

  const targetPage = document.getElementById(
    `page-${pageName}`
  );

  if (!targetPage) return;

  state.currentPage = pageName;

  elements.pages.forEach(page => {

    page.classList.toggle(
      "active",
      page.id === `page-${pageName}`
    );

  });

  elements.navigationButtons.forEach(button => {

    button.classList.toggle(
      "active",
      button.dataset.view === pageName
    );

  });

  try {

    localStorage.setItem(
      "musicAnalyzerLastPage",
      pageName
    );

  } catch (error) {

    console.warn("화면 상태 저장 실패", error);

  }

  if (pageName === "library") {
    renderLibrary();
  }

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });

}


function bindNavigationEvents() {

  elements.navigationButtons.forEach(button => {

    button.addEventListener("click", () => {
      navigateTo(button.dataset.view);
    });

  });

  elements.navigateButtons.forEach(button => {

    button.addEventListener("click", () => {
      navigateTo(button.dataset.navigate);
    });

  });

}


function restoreLastPage() {

  let lastPage = "home";

  try {

    const savedPage = localStorage.getItem(
      "musicAnalyzerLastPage"
    );

    if (
      savedPage &&
      document.getElementById(`page-${savedPage}`)
    ) {
      lastPage = savedPage;
    }

  } catch (error) {

    console.warn("마지막 화면 복원 실패", error);

  }

  navigateTo(lastPage);

}


/* =========================================
   7. UTILITIES
========================================= */

function makeId() {

  if (window.crypto && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return "track_" + Date.now() + "_" +
    Math.random().toString(16).slice(2);

}


function formatDuration(seconds) {

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;

}


function formatBytes(bytes) {

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

}


function toDb(value) {

  if (value <= 0) return "-∞ dBFS";

  return `${(20 * Math.log10(value)).toFixed(1)} dBFS`;

}


/* =========================================
   8. FILE SELECTION
========================================= */

function bindAudioFileInput() {

  elements.audioFileInput.addEventListener("change", event => {

    const file = event.target.files[0];

    state.selectedFile = file || null;

    if (!file) {

      elements.selectedFileName.textContent =
        "선택된 파일이 없습니다.";

      elements.analyzeAudioButton.disabled = true;

      return;

    }

    elements.selectedFileName.textContent =
      `${file.name} · ${formatBytes(file.size)}`;

    elements.analyzeAudioButton.disabled = false;

    elements.analysisStatus.textContent =
      "파일이 선택되었습니다. 분석을 시작할 수 있습니다.";

    elements.analysisResults.hidden = true;

  });

}


/* =========================================
   9. FFT
========================================= */

function performFFT(real, imag) {

  const n = real.length;

  let j = 0;

  for (let i = 1; i < n; i++) {

    let bit = n >> 1;

    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }

    j ^= bit;

    if (i < j) {

      [real[i], real[j]] = [real[j], real[i]];
      [imag[i], imag[j]] = [imag[j], imag[i]];

    }

  }

  for (let size = 2; size <= n; size *= 2) {

    const half = size / 2;
    const angle = -2 * Math.PI / size;

    const stepReal = Math.cos(angle);
    const stepImag = Math.sin(angle);

    for (let start = 0; start < n; start += size) {

      let wr = 1;
      let wi = 0;

      for (let k = 0; k < half; k++) {

        const even = start + k;
        const odd = even + half;

        const tr = wr * real[odd] - wi * imag[odd];
        const ti = wr * imag[odd] + wi * real[odd];

        real[odd] = real[even] - tr;
        imag[odd] = imag[even] - ti;

        real[even] += tr;
        imag[even] += ti;

        const nextWr = wr * stepReal - wi * stepImag;
        const nextWi = wr * stepImag + wi * stepReal;

        wr = nextWr;
        wi = nextWi;

      }

    }

  }

}


/* =========================================
   10. AUDIO SIGNAL ANALYSIS
========================================= */

function analyzeAudioBuffer(audioBuffer) {

  const sampleRate = audioBuffer.sampleRate;
  const channelCount = audioBuffer.numberOfChannels;
  const length = audioBuffer.length;
  const duration = audioBuffer.duration;

  const channels = [];

  for (let channel = 0; channel < channelCount; channel++) {
    channels.push(audioBuffer.getChannelData(channel));
  }

  let sumSquares = 0;
  let peak = 0;
  let sampleCount = 0;
  let zeroCrossings = 0;
  let previousSample = 0;
  let hasPrevious = false;

  const frameRms = [];
  const frameSize = Math.max(1, Math.floor(sampleRate * 0.05));

  for (let start = 0; start < length; start += frameSize) {

    const end = Math.min(start + frameSize, length);

    let frameSquares = 0;
    let frameSamples = 0;

    for (let i = start; i < end; i++) {

      for (let channel = 0; channel < channelCount; channel++) {

        const sample = channels[channel][i];

        const absolute = Math.abs(sample);

        if (absolute > peak) {
          peak = absolute;
        }

        sumSquares += sample * sample;
        frameSquares += sample * sample;

        sampleCount++;
        frameSamples++;

        if (hasPrevious && (
          (previousSample >= 0 && sample < 0) ||
          (previousSample < 0 && sample >= 0)
        )) {
          zeroCrossings++;
        }

        previousSample = sample;
        hasPrevious = true;

      }

    }

    if (frameSamples > 0) {
      frameRms.push(Math.sqrt(frameSquares / frameSamples));
    }

  }

  const rms = Math.sqrt(sumSquares / Math.max(1, sampleCount));

  const sortedFrameRms = frameRms
    .filter(value => value > 0)
    .sort((a, b) => a - b);

  function percentile(values, p) {

    if (!values.length) return 0;

    const index = Math.min(
      values.length - 1,
      Math.floor((values.length - 1) * p)
    );

    return values[index];

  }

  const lowFrame = percentile(sortedFrameRms, 0.10);
  const highFrame = percentile(sortedFrameRms, 0.95);

  const estimatedLevelSpread = lowFrame > 0
    ? 20 * Math.log10(highFrame / lowFrame)
    : 0;


  /* FFT spectrum */

  const fftSize = 8192;
  const halfSize = fftSize / 2;

  const spectrumPower = new Float64Array(halfSize);

  const usableLength = Math.min(length, fftSize * 12);
  const numberOfWindows = Math.max(
    1,
    Math.min(
      12,
      Math.floor(length / fftSize) || 1
    )
  );

  let windowsUsed = 0;

  for (let windowIndex = 0; windowIndex < numberOfWindows; windowIndex++) {

    const start = numberOfWindows === 1
      ? Math.max(0, Math.floor((length - fftSize) / 2))
      : Math.floor(
          windowIndex * (length - fftSize) /
          (numberOfWindows - 1)
        );

    const real = new Float64Array(fftSize);
    const imag = new Float64Array(fftSize);

    for (let i = 0; i < fftSize; i++) {

      const sampleIndex = start + i;

      let sample = 0;

      if (sampleIndex < length) {

        for (let channel = 0; channel < channelCount; channel++) {
          sample += channels[channel][sampleIndex] / channelCount;
        }

      }

      const hann = 0.5 * (
        1 - Math.cos(2 * Math.PI * i / (fftSize - 1))
      );

      real[i] = sample * hann;

    }

    performFFT(real, imag);

    for (let bin = 1; bin < halfSize; bin++) {

      const power =
        real[bin] * real[bin] +
        imag[bin] * imag[bin];

      spectrumPower[bin] += power;

    }

    windowsUsed++;

  }

  const spectrum = [];

  let totalPower = 0;
  let weightedFrequency = 0;

  let lowPower = 0;
  let midPower = 0;
  let highPower = 0;

  for (let bin = 1; bin < halfSize; bin++) {

    const frequency = bin * sampleRate / fftSize;
    const power = spectrumPower[bin] / windowsUsed;

    totalPower += power;
    weightedFrequency += frequency * power;

    if (frequency >= 20 && frequency < 250) {
      lowPower += power;
    } else if (frequency >= 250 && frequency < 4000) {
      midPower += power;
    } else if (frequency >= 4000 && frequency <= 20000) {
      highPower += power;
    }

    spectrum.push({
      frequency,
      power
    });

  }

  const centroid = totalPower > 0
    ? weightedFrequency / totalPower
    : 0;

  let cumulativePower = 0;
  let rolloff = 0;

  for (const item of spectrum) {

    cumulativePower += item.power;

    if (cumulativePower >= totalPower * 0.85) {
      rolloff = item.frequency;
      break;
    }

  }

  const bandTotal = lowPower + midPower + highPower;

  const bands = {
    low: bandTotal > 0 ? lowPower / bandTotal * 100 : 0,
    mid: bandTotal > 0 ? midPower / bandTotal * 100 : 0,
    high: bandTotal > 0 ? highPower / bandTotal * 100 : 0
  };

  const zeroCrossingRate = sampleCount > 0
    ? zeroCrossings / sampleCount
    : 0;

  const displaySpectrum = [];

  const displayBins = 64;

  for (let i = 0; i < displayBins; i++) {

    const start = Math.floor(
      i * spectrum.length / displayBins
    );

    const end = Math.max(
      start + 1,
      Math.floor((i + 1) * spectrum.length / displayBins)
    );

    let average = 0;
    let count = 0;

    for (let j = start; j < Math.min(end, spectrum.length); j++) {
      average += spectrum[j].power;
      count++;
    }

    displaySpectrum.push(
      count > 0 ? Math.sqrt(average / count) : 0
    );

  }

  const maximumSpectrum = Math.max(...displaySpectrum, 0.000001);

  const normalizedSpectrum = displaySpectrum.map(value =>
    value / maximumSpectrum
  );

  return {

    duration,
    sampleRate,
    channelCount,

    rms,
    peak,

    rmsDb: toDb(rms),
    peakDb: toDb(peak),

    centroid,
    rolloff,

    estimatedLevelSpread,

    zeroCrossingRate,

    bands,

    spectrum: normalizedSpectrum,

    analysisMethod: "Web Audio API + FFT",
    fftSize,
    windowsUsed

  };

}


/* =========================================
   11. DECODE AUDIO
========================================= */

async function decodeAudioFile(file) {

  const AudioContextClass =
    window.AudioContext || window.webkitAudioContext;

  if (!AudioContextClass) {
    throw new Error("이 브라우저는 Web Audio API를 지원하지 않습니다.");
  }

  const audioContext = new AudioContextClass();

  try {

    const arrayBuffer = await file.arrayBuffer();

    const audioBuffer = await audioContext.decodeAudioData(
      arrayBuffer.slice(0)
    );

    return analyzeAudioBuffer(audioBuffer);

  } finally {

    if (audioContext.state !== "closed") {
      await audioContext.close();
    }

  }

}


/* =========================================
   12. IMPORT AND ANALYZE
========================================= */

async function processAudioFile(file) {

  if (!state.databaseReady) {
    throw new Error("로컬 데이터베이스가 준비되지 않았습니다.");
  }

  if (!file || file.size === 0) {
    throw new Error("올바른 음악 파일을 선택하세요.");
  }

  elements.analyzeAudioButton.disabled = true;
  elements.analysisResults.hidden = true;

  elements.analysisStatus.textContent =
    "오디오 파일을 읽고 있습니다...";

  try {

    const analysis = await decodeAudioFile(file);

    const trackId = makeId();
    const now = new Date().toISOString();

    const track = {

      id: trackId,
      name: file.name,
      mimeType: file.type || "application/octet-stream",
      size: file.size,
      duration: analysis.duration,
      addedAt: now,

      audioBlob: file

    };

     
const analysisRecord = {

  id: trackId,
  trackId,
  analyzedAt: now,

  ...analysis

};

const tagRecord = generateAcousticTags({
  ...analysis,
  trackId
});

await saveRecord("tracks", track);
await saveRecord("trackAnalyses", analysisRecord);
await saveRecord("musicTags", tagRecord);

state.lastAnalysis = analysisRecord;

displayAnalysis(track, analysisRecord, tagRecord);

     
    state.lastAnalysis = analysisRecord;

    displayAnalysis(track, analysisRecord);

    elements.analysisStatus.textContent =
      "분석과 로컬 저장이 완료되었습니다.";

    await renderLibrary();

    return track;

  } finally {

    elements.analyzeAudioButton.disabled =
      !state.selectedFile;

  }

}


/* =========================================
   12-1. ACOUSTIC TAG GENERATION
========================================= */

function generateAcousticTags(analysis) {

  const tags = [];

  function add(category, label, evidence) {

    tags.push({
      category,
      label,
      evidence
    });

  }

  const low = analysis.bands.low;
  const mid = analysis.bands.mid;
  const high = analysis.bands.high;

  /* 주파수 대역 */

  if (low >= 70) {
    add("주파수", "저음 에너지 매우 우세",
      `저음 에너지 비율 ${low.toFixed(1)}%`);
  } else if (low >= 55) {
    add("주파수", "저음 중심",
      `저음 에너지 비율 ${low.toFixed(1)}%`);
  } else if (low >= 40) {
    add("주파수", "저음 비중 높음",
      `저음 에너지 비율 ${low.toFixed(1)}%`);
  } else if (low <= 20) {
    add("주파수", "저음 비중 낮음",
      `저음 에너지 비율 ${low.toFixed(1)}%`);
  } else {
    add("주파수", "저음 비중 보통",
      `저음 에너지 비율 ${low.toFixed(1)}%`);
  }

  if (mid >= 30) {
    add("주파수", "중음 에너지 존재감",
      `중음 에너지 비율 ${mid.toFixed(1)}%`);
  } else if (mid <= 12) {
    add("주파수", "중음 비중 낮음",
      `중음 에너지 비율 ${mid.toFixed(1)}%`);
  } else {
    add("주파수", "중음 비중 보통",
      `중음 에너지 비율 ${mid.toFixed(1)}%`);
  }

  if (high >= 18) {
    add("주파수", "고음 에너지 풍부",
      `고음 에너지 비율 ${high.toFixed(1)}%`);
  } else if (high >= 8) {
    add("주파수", "고음 요소 존재",
      `고음 에너지 비율 ${high.toFixed(1)}%`);
  } else if (high <= 3) {
    add("주파수", "고음 에너지 적음",
      `고음 에너지 비율 ${high.toFixed(1)}%`);
  } else {
    add("주파수", "고음 비중 보통",
      `고음 에너지 비율 ${high.toFixed(1)}%`);
  }

  /* 스펙트럼 중심 */

  if (analysis.centroid < 500) {
    add("음색", "저주파 중심 스펙트럼",
      `주파수 중심 ${Math.round(analysis.centroid)}Hz`);
  } else if (analysis.centroid >= 3000) {
    add("음색", "고주파 성분 중심 스펙트럼",
      `주파수 중심 ${Math.round(analysis.centroid)}Hz`);
  } else {
    add("음색", "중저역 중심 스펙트럼",
      `주파수 중심 ${Math.round(analysis.centroid)}Hz`);
  }

  /* 평균 음량 */

  const rmsDb = analysis.rmsDbFS ??
    (analysis.rms > 0
      ? 20 * Math.log10(analysis.rms)
      : -Infinity);

  if (rmsDb >= -9) {
    add("음량", "평균 음량 높음",
      `RMS ${rmsDb.toFixed(1)}dBFS`);
  } else if (rmsDb <= -20) {
    add("음량", "평균 음량 낮음",
      `RMS ${rmsDb.toFixed(1)}dBFS`);
  } else {
    add("음량", "평균 음량 중간",
      `RMS ${rmsDb.toFixed(1)}dBFS`);
  }

  /* 구간별 음량 변화 */

  if (analysis.estimatedLevelSpread >= 15) {
    add("다이내믹", "구간별 음량 편차 큼",
      `측정 구간 RMS 편차 ${analysis.estimatedLevelSpread.toFixed(1)}dB`);
  } else if (analysis.estimatedLevelSpread <= 5) {
    add("다이내믹", "구간별 음량 안정적",
      `측정 구간 RMS 편차 ${analysis.estimatedLevelSpread.toFixed(1)}dB`);
  } else {
    add("다이내믹", "구간별 음량 변화 보통",
      `측정 구간 RMS 편차 ${analysis.estimatedLevelSpread.toFixed(1)}dB`);
  }

  /* 채널 */

  if (analysis.channelCount === 1) {
    add("채널", "모노 오디오",
      "오디오 채널 1개");
  } else {
    add("채널", "다채널 오디오",
      `오디오 채널 ${analysis.channelCount}개`);
  }

  /* 피크 */

  if (analysis.peak > 1) {
    add("피크", "디코딩 피크 오버슈트 관찰",
      `샘플 피크 ${analysis.peakDb}`);
  }

  return {
    id: analysis.trackId,
    trackId: analysis.trackId,
    generatedAt: new Date().toISOString(),
    method: "Rule-based acoustic classification",
    tags
  };

}


/* =========================================
   12-2. DISPLAY ACOUSTIC TAGS
========================================= */

function displayAcousticTags(tagRecord) {

  const tagList = document.getElementById("acousticTagList");
  const evidenceList = document.getElementById("acousticTagEvidence");

  if (!tagList || !evidenceList) return;

  tagList.replaceChildren();
  evidenceList.replaceChildren();

  if (!tagRecord || !tagRecord.tags || !tagRecord.tags.length) {

    const empty = document.createElement("p");

    empty.className = "empty-tags";
    empty.textContent = "생성된 음악 특성 태그가 없습니다.";

    tagList.appendChild(empty);

    return;

  }

  tagRecord.tags.forEach(tag => {

    const badge = document.createElement("span");

    badge.className = "acoustic-tag";
    badge.textContent = tag.label;

    tagList.appendChild(badge);

    const evidence = document.createElement("div");

    evidence.className = "tag-evidence-item";

    const title = document.createElement("strong");
    title.textContent = `[${tag.category}] ${tag.label}`;

    const description = document.createElement("span");
    description.textContent = `판정 근거: ${tag.evidence}`;

    evidence.appendChild(title);
    evidence.appendChild(description);

    evidenceList.appendChild(evidence);

  });

}


/* =========================================
   13. DISPLAY ANALYSIS
========================================= */

function setText(id, value) {

  const element = document.getElementById(id);

  if (element) {
    element.textContent = value;
  }

}


function displayAnalysis(track, result, tagRecord = null) {

  elements.analysisResults.hidden = false;

  setText("resultTrackName", track.name);

  setText(
    "resultTrackInfo",
    `${formatBytes(track.size)} · ${result.channelCount}채널 · ${result.analysisMethod}`
  );

  setText("metricDuration", formatDuration(result.duration));

  setText(
    "metricSampleRate",
    `${(result.sampleRate / 1000).toFixed(1)} kHz`
  );

  setText("metricRms", result.rmsDb);

  setText("metricPeak", result.peakDb);

  setText(
    "metricCentroid",
    `${Math.round(result.centroid).toLocaleString("ko-KR")} Hz`
  );

  setText(
    "metricRolloff",
    `${Math.round(result.rolloff).toLocaleString("ko-KR")} Hz`
  );

  setText(
    "metricDynamics",
    `${result.estimatedLevelSpread.toFixed(1)} dB`
  );

  setText(
    "metricZeroCrossing",
    `${(result.zeroCrossingRate * 100).toFixed(2)}%`
  );

  updateFrequencyBand("low", result.bands.low);
  updateFrequencyBand("mid", result.bands.mid);
  updateFrequencyBand("high", result.bands.high);

  drawSpectrum(result.spectrum);

displayAcousticTags(tagRecord);
   
}


function updateFrequencyBand(name, value) {

  setText(
    `${name}EnergyValue`,
    `${value.toFixed(1)}%`
  );

  const bar = document.getElementById(
    `${name}EnergyBar`
  );

  if (bar) {
    bar.style.width = `${Math.min(100, value)}%`;
  }

}


/* =========================================
   14. DRAW SPECTRUM
========================================= */

function drawSpectrum(values) {

  const canvas = document.getElementById("spectrumCanvas");

  if (!canvas) return;

  const context = canvas.getContext("2d");

  if (!context) return;

  const width = canvas.clientWidth || 300;
  const height = 180;

  const pixelRatio = window.devicePixelRatio || 1;

  canvas.width = width * pixelRatio;
  canvas.height = height * pixelRatio;

  context.setTransform(
    pixelRatio,
    0,
    0,
    pixelRatio,
    0,
    0
  );

  context.clearRect(0, 0, width, height);

  const gap = 3;
  const barWidth = Math.max(
    1,
    (width - gap * values.length) / values.length
  );

  values.forEach((value, index) => {

    const barHeight = Math.max(2, value * 145);

    const x = index * (barWidth + gap);
    const y = height - barHeight - 8;

    context.fillStyle = "#a58cff";

    context.fillRect(
      x,
      y,
      barWidth,
      barHeight
    );

  });

}


/* =========================================
   15. LIBRARY
========================================= */

async function renderLibrary() {

  if (!state.databaseReady) return;

  const tracks = await getAllRecords("tracks");

  tracks.sort((a, b) =>
    String(b.addedAt).localeCompare(String(a.addedAt))
  );

  elements.libraryTrackCount.textContent =
    `${tracks.length}곡`;

  elements.libraryList.replaceChildren();

  if (tracks.length === 0) {

    const empty = document.createElement("div");

    empty.className = "empty-library";

    empty.textContent =
      "아직 저장된 음악이 없습니다. 음악 분석 화면에서 파일을 가져와 보세요.";

    elements.libraryList.appendChild(empty);

    return;

  }

  for (const track of tracks) {

    const card = document.createElement("div");
    card.className = "library-track";

    const name = document.createElement("strong");
    name.textContent = track.name;

    const info = document.createElement("small");

    info.textContent =
      `${formatDuration(track.duration)} · ${formatBytes(track.size)}`;

    const actions = document.createElement("div");
    actions.className = "library-track-actions";

    const viewButton = document.createElement("button");
    viewButton.textContent = "분석 결과 보기";

    viewButton.addEventListener("click", async () => {

      const analysis = await getRecord(
  "trackAnalyses",
  track.id
);

const tagRecord = await getRecord(
  "musicTags",
  track.id
);

      if (!analysis) {

        alert("이 음악의 분석 결과가 없습니다.");

        return;

      }

      displayAnalysis(track, analysis, tagRecord);
      navigateTo("analysis");

      elements.analysisStatus.textContent =
        "저장된 분석 결과를 불러왔습니다.";

    });

    const deleteButton = document.createElement("button");

    deleteButton.textContent = "삭제";
    deleteButton.className = "delete-track-button";

    deleteButton.addEventListener("click", async () => {

      const confirmed = confirm(
        `"${track.name}" 파일과 분석 결과를 삭제할까요?`
      );

      if (!confirmed) return;

      await deleteRecord("tracks", track.id);

      await deleteRecord("trackAnalyses", track.id);

      await renderLibrary();

    });

    actions.appendChild(viewButton);
    actions.appendChild(deleteButton);

    card.appendChild(name);
    card.appendChild(info);
    card.appendChild(actions);

    elements.libraryList.appendChild(card);

  }

}


/* =========================================
   16. EVENT BINDING
========================================= */

function bindAnalysisEvents() {

  bindAudioFileInput();

  elements.analyzeAudioButton.addEventListener(
    "click",
    async () => {

      try {

        if (!state.selectedFile) {
          throw new Error("먼저 음악 파일을 선택하세요.");
        }

        await processAudioFile(state.selectedFile);

      } catch (error) {

        console.error("[Audio Analysis Error]", error);

        elements.analysisStatus.textContent =
          `분석 실패: ${error.message}`;

        alert(
          "음악 분석에 실패했습니다.\n\n" +
          error.message +
          "\n\n브라우저가 해당 오디오 형식을 지원하는지 확인하세요."
        );

      }

    }
  );

}


/* =========================================
   17. APPLICATION INITIALIZATION
========================================= */

async function initializeApplication() {

  console.info(
    `[${APP_CONFIG.name}] Starting...`
  );

  bindNavigationEvents();
  bindAnalysisEvents();
  restoreLastPage();

  try {

    await initializeDatabase();

    updateDatabaseStatus(true);

    await renderLibrary();

    console.info(
      "[Music Analyzer] Application ready."
    );

  } catch (error) {

    console.error(
      "[Music Analyzer] Initialization error:",
      error
    );

    updateDatabaseStatus(
      false,
      "저장소 연결 실패"
    );

  }

}


/* =========================================
   18. START
========================================= */

initializeApplication();


/* =========================================
   19. DEVELOPMENT ACCESS
========================================= */

window.MusicAnalyzer = {

  config: APP_CONFIG,

  state,

  saveRecord,
  getRecord,
  getAllRecords,
  deleteRecord,

  navigateTo,

  analyzeAudioBuffer,
  processAudioFile,
  renderLibrary

};
