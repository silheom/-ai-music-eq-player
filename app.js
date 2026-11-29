"use strict";

/* =========================================
   AI MUSIC ANALYZER & PERSONAL EQ PLAYER
   Version: 0.1.0

   STEP 1
   - Application initialization
   - Page navigation
   - IndexedDB initialization
   - Local settings persistence
========================================= */


/* =========================================
   1. APPLICATION CONFIGURATION
========================================= */

const APP_CONFIG = {
  name: "AI Music Analyzer & Personal EQ Player",
  version: "0.1.0",
  databaseName: "MusicAnalyzerDB",
  databaseVersion: 1
};


/* =========================================
   2. DATABASE STORE STRUCTURE
========================================= */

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
   3. APPLICATION STATE
========================================= */

const state = {
  currentPage: "home",
  database: null,
  databaseReady: false
};


/* =========================================
   4. DOM ELEMENTS
========================================= */

const elements = {
  pages: document.querySelectorAll(".page"),
  navigationButtons: document.querySelectorAll("[data-view]"),
  navigateButtons: document.querySelectorAll("[data-navigate]"),

  databaseStatus: document.getElementById("databaseStatus"),

  settingsDatabaseStatus: document.getElementById(
    "settingsDatabaseStatus"
  )
};


/* =========================================
   5. DATABASE INITIALIZATION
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

    request.onupgradeneeded = function(event) {

      const database = event.target.result;

      DATABASE_STORES.forEach(storeName => {

        if (!database.objectStoreNames.contains(storeName)) {

          database.createObjectStore(storeName, {
            keyPath: "id"
          });

        }

      });

    };


    request.onsuccess = function(event) {

      state.database = event.target.result;
      state.databaseReady = true;

      state.database.onversionchange = function() {

        state.database.close();

        state.databaseReady = false;

        updateDatabaseStatus(
          false,
          "데이터베이스 버전 변경"
        );

      };

      console.info(
        "[Music Analyzer] IndexedDB initialized:",
        APP_CONFIG.databaseName
      );

      resolve(state.database);

    };


    request.onerror = function() {

      reject(
        request.error ||
        new Error("데이터베이스 초기화에 실패했습니다.")
      );

    };

  });

}


/* =========================================
   6. DATABASE TRANSACTION HELPER
========================================= */

function databaseTransaction(storeName, mode = "readonly") {

  if (!state.databaseReady || !state.database) {

    throw new Error("데이터베이스가 준비되지 않았습니다.");

  }

  if (!DATABASE_STORES.includes(storeName)) {

    throw new Error("존재하지 않는 데이터 저장소입니다.");

  }

  return state.database.transaction(
    storeName,
    mode
  ).objectStore(storeName);

}


/* =========================================
   7. DATABASE SAVE
========================================= */

function saveRecord(storeName, record) {

  return new Promise((resolve, reject) => {

    try {

      if (!record || typeof record !== "object") {
        throw new Error("저장할 데이터가 올바르지 않습니다.");
      }

      if (!record.id) {
        throw new Error("데이터에는 고유 ID가 필요합니다.");
      }

      const store = databaseTransaction(
        storeName,
        "readwrite"
      );

      const request = store.put(record);

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(request.error);
      };

    } catch (error) {

      reject(error);

    }

  });

}


/* =========================================
   8. DATABASE READ
========================================= */

function getRecord(storeName, id) {

  return new Promise((resolve, reject) => {

    try {

      const store = databaseTransaction(
        storeName,
        "readonly"
      );

      const request = store.get(id);

      request.onsuccess = () => {
        resolve(request.result || null);
      };

      request.onerror = () => {
        reject(request.error);
      };

    } catch (error) {

      reject(error);

    }

  });

}


/* =========================================
   9. DATABASE READ ALL
========================================= */

function getAllRecords(storeName) {

  return new Promise((resolve, reject) => {

    try {

      const store = databaseTransaction(
        storeName,
        "readonly"
      );

      const request = store.getAll();

      request.onsuccess = () => {
        resolve(request.result || []);
      };

      request.onerror = () => {
        reject(request.error);
      };

    } catch (error) {

      reject(error);

    }

  });

}


/* =========================================
   10. DATABASE DELETE
========================================= */

function deleteRecord(storeName, id) {

  return new Promise((resolve, reject) => {

    try {

      const store = databaseTransaction(
        storeName,
        "readwrite"
      );

      const request = store.delete(id);

      request.onsuccess = () => {
        resolve(true);
      };

      request.onerror = () => {
        reject(request.error);
      };

    } catch (error) {

      reject(error);

    }

  });

}


/* =========================================
   11. DATABASE STATUS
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
   12. PAGE NAVIGATION
========================================= */

function navigateTo(pageName) {

  const targetPage = document.getElementById(
    `page-${pageName}`
  );

  if (!targetPage) {

    console.warn(
      "[Music Analyzer] Unknown page:",
      pageName
    );

    return;

  }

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

    console.warn(
      "마지막 화면을 저장하지 못했습니다.",
      error
    );

  }


  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });

}


/* =========================================
   13. NAVIGATION EVENT BINDING
========================================= */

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


/* =========================================
   14. RESTORE LAST PAGE
========================================= */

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

    console.warn(
      "마지막 화면을 불러오지 못했습니다.",
      error
    );

  }

  navigateTo(lastPage);

}


/* =========================================
   15. APPLICATION START
========================================= */

async function initializeApplication() {

  console.info(
    `[${APP_CONFIG.name}] Starting...`
  );

  bindNavigationEvents();

  restoreLastPage();


  try {

    await initializeDatabase();

    updateDatabaseStatus(true);

    console.info(
      "[Music Analyzer] Application ready."
    );

  } catch (error) {

    console.error(
      "[Music Analyzer] Database error:",
      error
    );

    updateDatabaseStatus(
      false,
      "저장소 연결 실패"
    );

  }

}


/* =========================================
   16. START APPLICATION
========================================= */

initializeApplication();


/* =========================================
   17. DEVELOPMENT ACCESS

   향후 각 기능을 연결할 때 사용할 함수들
========================================= */

window.MusicAnalyzer = {

  config: APP_CONFIG,

  state,

  saveRecord,

  getRecord,

  getAllRecords,

  deleteRecord,

  navigateTo

};
