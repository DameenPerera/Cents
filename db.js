(function () {
const DATABASE_NAME = "cents-ledger";
const DATABASE_VERSION = 1;

const SEED_DATA = {
  accounts: [{ name: "Cash", openingBalance: 0 }],
  incomeTypes: ["Salary", "Passive Income", "Interest", "Other Income"].map((name) => ({ name })),
  expenseTypes: [
    "Home", "Traveling", "Personal", "Welfare", "Medicines", "Internet", "Phone",
    "Eating & Drinking", "Celebrations", "Donations", "Investments", "Savings",
    "Assets", "Others",
  ].map((name) => ({ name })),
};

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("The database request failed."));
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error || new Error("The database transaction was aborted."));
    transaction.onerror = () => reject(transaction.error || new Error("The database transaction failed."));
  });
}

class CentsDatabase {
  constructor() {
    this.databasePromise = this.open();
  }

  open() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        for (const store of ["accounts", "incomeTypes", "expenseTypes", "incomes", "expenses", "settings"]) {
          if (!database.objectStoreNames.contains(store)) database.createObjectStore(store, { keyPath: "id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Unable to open the local database."));
      request.onblocked = () => reject(new Error("The local database is blocked by another open tab."));
    });
  }

  async seedIfNeeded() {
    const database = await this.databasePromise;
    const transaction = database.transaction(["settings", ...Object.keys(SEED_DATA)], "readwrite");
    const settings = transaction.objectStore("settings");
    const existing = await requestResult(settings.get("seeded"));
    if (!existing) {
      for (const [storeName, values] of Object.entries(SEED_DATA)) {
        const store = transaction.objectStore(storeName);
        for (const value of values) store.add({ ...value, id: window.CentsHelpers.createId() });
      }
      settings.add({ id: "seeded", value: true });
    }
    await transactionDone(transaction);
  }

  async all(storeName) {
    const database = await this.databasePromise;
    const transaction = database.transaction(storeName, "readonly");
    const result = await requestResult(transaction.objectStore(storeName).getAll());
    await transactionDone(transaction);
    return result;
  }

  async get(storeName, id) {
    const database = await this.databasePromise;
    const transaction = database.transaction(storeName, "readonly");
    const result = await requestResult(transaction.objectStore(storeName).get(id));
    await transactionDone(transaction);
    return result;
  }

  async put(storeName, value) {
    const database = await this.databasePromise;
    const transaction = database.transaction(storeName, "readwrite");
    const request = transaction.objectStore(storeName).put(value);
    const resultPromise = requestResult(request);
    await transactionDone(transaction);
    return resultPromise;
  }

  async completeInitialBalanceSetup(accountId, openingBalance) {
    const database = await this.databasePromise;
    const transaction = database.transaction(["accounts", "settings"], "readwrite");
    const done = transactionDone(transaction);
    const accounts = transaction.objectStore("accounts");
    const account = await requestResult(accounts.get(accountId));
    if (!account) {
      transaction.abort();
      await done.catch(() => {});
      throw new Error("The starting account could not be found. Please reload and try again.");
    }
    accounts.put({ ...account, openingBalance });
    transaction.objectStore("settings").put({ id: "initialBalanceSetup", value: true });
    await done;
  }

  async delete(storeName, id) {
    const database = await this.databasePromise;
    const transaction = database.transaction(storeName, "readwrite");
    transaction.objectStore(storeName).delete(id);
    await transactionDone(transaction);
  }
}

window.CentsDatabase = CentsDatabase;
})();
