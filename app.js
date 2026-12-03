const SUPABASE_URL = "https://dktjynncesewccybefel.supabase.co";
const SUPABASE_KEY = "sb_publishable_agT4GAPO_nFlNWe8YO-VPQ_EkMiswzY";

const HOUSEHOLD_ID = "4a0e22e1-c1e4-4f24-9f67-658e4667f36c";

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const sectionTitle = document.getElementById("sectionTitle");
const itemsList = document.getElementById("itemsList");
const zoneButtons = document.querySelectorAll(".fridge-zone");
const itemForm = document.getElementById("itemForm");

let fridgeSections = [];
let currentSection = null;
let editingItemId = null;

const FRIDGE_IMAGE_BUCKET = "fridge-images";

const fridgeImageInput = document.getElementById("fridgeImage");
const fridgeImagePreviewWrap = document.getElementById("fridgeImagePreviewWrap");
const fridgeImagePreview = document.getElementById("fridgeImagePreview");
const removeFridgeImageBtn = document.getElementById("removeFridgeImageBtn");

let selectedFridgeImageFile = null;
let editingFridgeImagePath = null;
let removeExistingFridgeImage = false;
let fridgeImagePreviewObjectUrl = null;

const submitButton = itemForm.querySelector(
  'button[type="submit"]'
);

// 建立「新增物品」按鈕
const addItemButton = document.createElement("button");
addItemButton.type = "button";
addItemButton.className = "add-item-button";
addItemButton.textContent = "＋ 新增物品";
addItemButton.hidden = true;

itemForm.parentNode.insertBefore(addItemButton, itemForm);

addItemButton.addEventListener("click", () => {
  itemForm.hidden = false;
  resetFormFields();
  itemForm.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
});

// 建立取消編輯按鈕
const cancelButton = document.createElement("button");
cancelButton.type = "button";
cancelButton.textContent = "取消";
cancelButton.className = "cancel-button";
cancelButton.hidden = true;
itemForm.appendChild(cancelButton);

cancelButton.addEventListener("click", () => {
  resetForm();
});

function resetFormFields() {
  editingItemId = null;
  scannedBarcode = "";
  itemForm.reset();
  resetFridgeImageState();

  document.getElementById("itemQuantity").value = 1;
  document.getElementById("itemUnit").value = "個";

  submitButton.textContent = "儲存物品";
  cancelButton.hidden = false;
}

function resetForm() {
  resetFormFields();
  itemForm.hidden = true;
  cancelButton.hidden = true;
}

// ===== 冰箱物品照片 =====
function showFridgeImagePreview(url) {
  if (!fridgeImagePreviewWrap || !fridgeImagePreview) return;
  fridgeImagePreviewWrap.hidden = false;
  fridgeImagePreview.src = url;
}

function clearFridgeImagePreview() {
  if (fridgeImagePreviewWrap) fridgeImagePreviewWrap.hidden = true;
  if (fridgeImagePreview) fridgeImagePreview.removeAttribute("src");

  if (fridgeImagePreviewObjectUrl) {
    URL.revokeObjectURL(fridgeImagePreviewObjectUrl);
    fridgeImagePreviewObjectUrl = null;
  }
}

function resetFridgeImageState() {
  selectedFridgeImageFile = null;
  editingFridgeImagePath = null;
  removeExistingFridgeImage = false;
  if (fridgeImageInput) fridgeImageInput.value = "";
  clearFridgeImagePreview();
}

if (fridgeImageInput) {
  fridgeImageInput.addEventListener("change", () => {
    const file = fridgeImageInput.files && fridgeImageInput.files[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      selectedFridgeImageFile = null;
      fridgeImageInput.value = "";
      clearFridgeImagePreview();
      alert("圖片格式只支援 JPG、PNG、WebP。");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      selectedFridgeImageFile = null;
      fridgeImageInput.value = "";
      clearFridgeImagePreview();
      alert("圖片不可超過 2 MB。");
      return;
    }

    if (fridgeImagePreviewObjectUrl) {
      URL.revokeObjectURL(fridgeImagePreviewObjectUrl);
    }

    selectedFridgeImageFile = file;
    removeExistingFridgeImage = false;
    fridgeImagePreviewObjectUrl = URL.createObjectURL(file);
    showFridgeImagePreview(fridgeImagePreviewObjectUrl);
  });
}

if (removeFridgeImageBtn) {
  removeFridgeImageBtn.addEventListener("click", () => {
    selectedFridgeImageFile = null;
    if (fridgeImageInput) fridgeImageInput.value = "";
    removeExistingFridgeImage = true;
    clearFridgeImagePreview();
  });
}

async function uploadFridgeImage(file, itemId) {
  const extensions = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
  };
  const extension = extensions[file.type];
  if (!extension) throw new Error("不支援的圖片格式。");
  if (file.size > 2 * 1024 * 1024) throw new Error("圖片不可超過 2 MB。");

  const path = `${HOUSEHOLD_ID}/${itemId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await db.storage
    .from(FRIDGE_IMAGE_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}

async function deleteFridgeImage(path) {
  if (!path) return;
  const { error } = await db.storage.from(FRIDGE_IMAGE_BUCKET).remove([path]);
  if (error) throw error;
}

function getFridgeImageUrl(path) {
  if (!path) return null;
  const { data } = db.storage.from(FRIDGE_IMAGE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

async function loadFridgeSections() {
  sectionTitle.textContent = "正在讀取冰箱資料...";
  itemsList.textContent = "請稍候";

  itemForm.hidden = true;
  addItemButton.hidden = true;

  const { data, error } = await db
    .from("fridge_sections")
    .select("id, name, storage_type, sort_order")
    .eq("household_id", HOUSEHOLD_ID)
    .order("sort_order", { ascending: true });

  if (error) {
    sectionTitle.textContent = "讀取失敗";
    itemsList.textContent = error.message;
    return;
  }

  fridgeSections = data || [];

  if (fridgeSections.length === 0) {
    sectionTitle.textContent = "冰箱區域讀取異常";
    itemsList.textContent = "目前沒有讀取到任何冰箱區域。";
    return;
  }

  sectionTitle.textContent = "我的冰箱";
  itemsList.textContent = "請選擇一個冰箱區域查看物品。";

  zoneButtons.forEach(button => {
    button.addEventListener("click", () => {
      selectSection(button.dataset.section);
    });
  });
}

async function selectSection(sectionName) {
  const section = fridgeSections.find(
    item => item.name === sectionName
  );

  if (!section) {
    sectionTitle.textContent = "找不到冰箱區域";
    itemsList.textContent = "請確認區域名稱是否正確。";
    itemForm.hidden = true;
    addItemButton.hidden = true;
    return;
  }

  currentSection = section;

  resetForm();
  addItemButton.hidden = false;

  sectionTitle.textContent = section.name;

  await loadItems();
}

async function loadItems() {
  if (!currentSection) return;

  const { data, error } = await db
    .from("items")
    .select("*")
    .eq("household_id", HOUSEHOLD_ID)
    .eq("section_id", currentSection.id)
    .order("expires_at", {
      ascending: true,
      nullsFirst: false
    });

  if (error) {
    itemsList.textContent = "物品讀取失敗：" + error.message;
    return;
  }

  renderItems(data || []);
}

function renderItems(items) {
  itemsList.innerHTML = "";

  if (items.length === 0) {
    itemsList.textContent = "這個區域目前沒有登記物品。";
    return;
  }

  const list = document.createElement("ul");
  list.className = "item-list";

  items.forEach(item => {
    const row = document.createElement("li");
row.className = "item-row";

// 根據到期日決定整列底色
if (item.expires_at) {
  const [year, month, day] = item.expires_at
    .split("-")
    .map(Number);

  const expiryDate = new Date(year, month - 1, day);
  const today = new Date();

  today.setHours(0, 0, 0, 0);

  const diffDays = Math.round(
    (expiryDate - today) / (1000 * 60 * 60 * 24)
  );

  if (diffDays < 0) {
    row.classList.add("expired");
  } else if (diffDays <= 3) {
    row.classList.add("expiring-soon");
  } else if (diffDays <= 7) {
    row.classList.add("expiring-warning");
  }
}

    const main = document.createElement("div");
    main.className = "item-main";

    if (item.image_url) {
      const image = document.createElement("img");
      image.className = "fridge-item-image";
      image.src = getFridgeImageUrl(item.image_url);
      image.alt = item.name ? `${item.name}照片` : "冰箱物品照片";
      image.loading = "lazy";
      main.appendChild(image);
    }

    const name = document.createElement("div");
    name.className = "item-name";
    name.textContent = item.name;

    const summary = document.createElement("div");
    summary.className = "item-summary";

    const quantity = document.createElement("span");
    quantity.textContent = `${item.quantity} ${item.unit}`;


const expiry = document.createElement("span");

if (item.expires_at) {
  // 使用本地日期比較，避免時區造成日期偏移
  const [year, month, day] = item.expires_at
    .split("-")
    .map(Number);

  const expiryDate = new Date(year, month - 1, day);
  const today = new Date();

  today.setHours(0, 0, 0, 0);

  const diffDays = Math.round(
    (expiryDate - today) / (1000 * 60 * 60 * 24)
  );

  expiry.classList.add("expiry-status");

  if (diffDays < 0) {
    expiry.classList.add("expired");
    expiry.textContent = `已過期 ${Math.abs(diffDays)} 天`;
  } else if (diffDays <= 3) {
    expiry.classList.add("expiring-soon");

    expiry.textContent = diffDays === 0
      ? "今天到期"
      : `即將到期・剩 ${diffDays} 天`;
  } else if (diffDays <= 7) {
    expiry.classList.add("expiring-warning");
    expiry.textContent = `注意到期・剩 ${diffDays} 天`;
  } else {
    expiry.classList.add("expiry-normal");
    expiry.textContent = `到期：${item.expires_at}`;
  }
} else {
  expiry.classList.add("expiry-normal");
  expiry.textContent = "未設定到期日";
}

summary.append(quantity, expiry);

    main.append(name, summary);

    const actions = document.createElement("div");
    actions.className = "item-actions";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "編輯";
    editButton.addEventListener("click", () => {
      startEdit(item);
    });

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "刪除";
    deleteButton.addEventListener("click", () => {
      deleteItem(item);
    });

    actions.append(editButton, deleteButton);
    row.append(main, actions);
    list.appendChild(row);
  });

  itemsList.appendChild(list);
}

function startEdit(item) {
  editingItemId = item.id;
  scannedBarcode = item.barcode || "";

  selectedFridgeImageFile = null;
  removeExistingFridgeImage = false;
  editingFridgeImagePath = item.image_url || null;
  if (fridgeImageInput) fridgeImageInput.value = "";
  clearFridgeImagePreview();
  if (editingFridgeImagePath) {
    showFridgeImagePreview(getFridgeImageUrl(editingFridgeImagePath));
  }

  document.getElementById("itemName").value = item.name;
  document.getElementById("itemQuantity").value = item.quantity;
  document.getElementById("itemUnit").value = item.unit;
  document.getElementById("itemPurchasedAt").value =
    item.purchased_at || "";
  document.getElementById("itemExpiresAt").value =
    item.expires_at || "";
  document.getElementById("itemOpenedAt").value =
    item.opened_at || "";
  document.getElementById("itemNotes").value =
    item.notes || "";

  submitButton.textContent = "更新物品";
  cancelButton.hidden = false;
  itemForm.hidden = false;

  itemForm.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

async function deleteItem(item) {
  const confirmed = confirm(
    `確定要刪除「${item.name}」嗎？此操作無法復原。`
  );
  if (!confirmed) return;

  try {
    // 先刪除資料列，再清理照片，避免照片刪除失敗時物品資料遺失。
    const { error } = await db
      .from("items")
      .delete()
      .eq("id", item.id)
      .eq("household_id", HOUSEHOLD_ID);
    if (error) throw error;

    if (item.image_url) {
      try {
        await deleteFridgeImage(item.image_url);
      } catch (imageError) {
        console.error("冰箱照片刪除失敗：", imageError);
        alert("物品已刪除，但照片檔案清理失敗，可能留下未使用的圖片。");
      }
    }

    if (editingItemId === item.id) resetForm();
    if (!item.image_url) alert("物品已刪除。");
    await loadItems();
  } catch (error) {
    alert("刪除失敗：" + error.message);
  }
}

itemForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentSection) {
    alert("請先選擇冰箱區域。");
    return;
  }

  submitButton.disabled = true;
  cancelButton.disabled = true;

  const wasEditing = Boolean(editingItemId);
  const oldImagePath = editingFridgeImagePath;
  const newItem = {
    household_id: HOUSEHOLD_ID,
    section_id: currentSection.id,
    name: document.getElementById("itemName").value.trim(),
    barcode: scannedBarcode || null,
    quantity: Number(document.getElementById("itemQuantity").value),
    unit: document.getElementById("itemUnit").value.trim(),
    purchased_at: document.getElementById("itemPurchasedAt").value || null,
    expires_at: document.getElementById("itemExpiresAt").value || null,
    opened_at: document.getElementById("itemOpenedAt").value || null,
    notes: document.getElementById("itemNotes").value.trim() || null,
    updated_at: new Date().toISOString()
  };

  if (!newItem.name || !newItem.unit || !Number.isFinite(newItem.quantity) || newItem.quantity <= 0) {
    alert("請確認物品名稱、數量及單位。");
    submitButton.disabled = false;
    cancelButton.disabled = false;
    return;
  }

  let itemId = editingItemId;
  let newImagePath = null;

  try {

  
**原始碼第 2 段（第 501–950 行）**

```javascript
    // 先新增或更新物品資料
    if (wasEditing) {
      const { error } = await db
        .from("items")
        .update(newItem)
        .eq("id", editingItemId)
        .eq("household_id", HOUSEHOLD_ID);
      if (error) throw error;
    } else {
      const { data, error } = await db
        .from("items")
        .insert(newItem)
        .select("id")
        .single();
      if (error) throw error;
      itemId = data.id;
    }

    // 有選新照片：先上傳新照片，再更新資料列，最後才清除舊照片
    if (selectedFridgeImageFile) {
      newImagePath = await uploadFridgeImage(selectedFridgeImageFile, itemId);

      const { error } = await db
        .from("items")
        .update({ image_url: newImagePath, updated_at: new Date().toISOString() })
        .eq("id", itemId)
        .eq("household_id", HOUSEHOLD_ID);
      if (error) throw error;

      if (oldImagePath) {
        try {
          await deleteFridgeImage(oldImagePath);
        } catch (cleanupError) {
          console.error("舊冰箱照片刪除失敗：", cleanupError);
          alert("新照片已儲存，但舊照片清理失敗，可能留下舊檔案。");
        }
      }
    } else if (removeExistingFridgeImage && oldImagePath) {
      const { error } = await db
        .from("items")
        .update({ image_url: null, updated_at: new Date().toISOString() })
        .eq("id", itemId)
        .eq("household_id", HOUSEHOLD_ID);
      if (error) throw error;

      try {
        await deleteFridgeImage(oldImagePath);
      } catch (cleanupError) {
        console.error("冰箱照片刪除失敗：", cleanupError);
        alert("照片已從物品移除，但 Storage 檔案清理失敗，可能留下未使用的圖片。");
      }
    }

    alert(wasEditing ? "物品更新成功！" : "物品新增成功！");
    resetForm();
    await loadItems();
  } catch (error) {
    // 若新照片已上傳但資料列更新失敗，盡量清理剛上傳的檔案
    if (newImagePath) {
      try { await deleteFridgeImage(newImagePath); }
      catch (cleanupError) { console.error("新照片清理失敗：", cleanupError); }
    }
    console.error("冰箱物品儲存失敗：", error);
    alert("儲存失敗：" + error.message);
  } finally {
    submitButton.disabled = false;
    cancelButton.disabled = false;
  }
});

/* Gear button: open a real settings panel */
const settingsBtn = document.getElementById("settingsBtn");
const settingsDialog = document.getElementById("settingsDialog");
const closeSettingsBtn = document.getElementById("closeSettingsBtn");
const refreshDataBtn = document.getElementById("refreshDataBtn");
const settingsStatus = document.getElementById("settingsStatus");

settingsBtn.addEventListener("click", () => settingsDialog.showModal());
closeSettingsBtn.addEventListener("click", () => settingsDialog.close());
settingsDialog.addEventListener("click", event => {
  if (event.target === settingsDialog) settingsDialog.close();
});
refreshDataBtn.addEventListener("click", async () => {
  refreshDataBtn.disabled = true;
  refreshDataBtn.textContent = "正在重新讀取…";
  settingsStatus.textContent = "正在更新資料…";
  const previousSectionName = currentSection?.name || null;
  await loadFridgeSections();
  if (previousSectionName) {
    const freshSection = fridgeSections.find(s => s.name === previousSectionName);
    if (freshSection) {
      currentSection = freshSection;
      addItemButton.hidden = false;
      sectionTitle.textContent = freshSection.name;
      await loadItems();
      settingsStatus.textContent = "資料已重新讀取。";
    } else {
      currentSection = null;
      settingsStatus.textContent = "資料已更新，請重新選擇區域。";
    }
  } else {
    settingsStatus.textContent = "資料已重新讀取，請選擇區域。";
  }
  refreshDataBtn.disabled = false;
  refreshDataBtn.textContent = "重新讀取冰箱資料";
});
// ===== 商品條碼掃描 =====
const openBarcodeScanBtn =
  document.getElementById("openBarcodeScan");

const closeBarcodeScanBtn =
  document.getElementById("closeBarcodeScan");

const barcodeScanPanel =
  document.getElementById("barcodeScanPanel");

const barcodeStatus =
  document.getElementById("barcodeStatus");

let barcodeScanner = null;
let scannedBarcode = "";
let isBarcodeScanning = false;

// 開啟相機
openBarcodeScanBtn.addEventListener("click", async () => {
  barcodeScanPanel.hidden = false;
  barcodeStatus.textContent = "正在啟動相機，請允許使用相機";

  if (!window.Html5Qrcode) {
    barcodeStatus.textContent = "掃描套件載入失敗，請重新整理網頁";
    return;
  }

  try {
    if (!barcodeScanner) {
      barcodeScanner = new Html5Qrcode("barcodeReader");
    }

    await barcodeScanner.start(
      { facingMode: "environment" },
      {
        fps: 10,
        qrbox: { width: 250, height: 150 },
        formatsToSupport: [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.CODE_128
        ]
      },
async (decodedText) => {
  if (!isBarcodeScanning) return;

  scannedBarcode = decodedText;
  isBarcodeScanning = false;

  await barcodeScanner.stop();

  barcodeStatus.textContent = "正在查詢商品資料……";

  try {
    const response = await fetch(
      `https://world.openfoodfacts.org/api/v3/product/${encodeURIComponent(decodedText)}?fields=code,product_name,generic_name,brands,quantity&lc=zh&cc=tw`
    );

    if (!response.ok) {
      throw new Error("商品資料庫連線失敗");
    }

    const data = await response.json();
    const product = data.product;

    if (!product) {
      barcodeStatus.textContent =
        "找不到此商品，請手動輸入名稱。條碼：" + decodedText;
      return;
    }

    const productName =
      product.product_name ||
      product.generic_name ||
      "";

    if (!productName) {
      barcodeStatus.textContent =
        "查到商品，但沒有商品名稱，請手動輸入。";
      return;
    }

    document.getElementById("itemName").value = productName;

    barcodeStatus.textContent =
      "查詢成功！商品：" + productName +
      (product.brands ? "｜品牌：" + product.brands : "") +
      (product.quantity ? "｜包裝：" + product.quantity : "");

  } catch (error) {
    barcodeStatus.textContent =
      "查詢失敗：" + error.message +
      "，請手動輸入商品名稱。";
  }
},
      () => {}
    );

    isBarcodeScanning = true;
    barcodeStatus.textContent = "請將商品條碼對準掃描框";

  } catch (error) {
    isBarcodeScanning = false;
    barcodeStatus.textContent =
      "相機啟動失敗，請確認網站相機權限：" + error;
  }
});

// 關閉掃描
closeBarcodeScanBtn.addEventListener("click", async () => {
  if (isBarcodeScanning && barcodeScanner) {
    isBarcodeScanning = false;
    await barcodeScanner.stop();
  }

  barcodeScanPanel.hidden = true;
  barcodeStatus.textContent = "請將商品條碼對準相機";
});

loadFridgeSections();
// ===== 冰箱 / 廚房分頁切換 =====

const tabButtons = document.querySelectorAll(".tab-button");
const fridgeTab = document.getElementById("fridgeTab");
const kitchenTab = document.getElementById("kitchenTab");

tabButtons.forEach(button => {
  button.addEventListener("click", () => {
    const selectedTab = button.dataset.tab;

    // 切換頁面顯示
    fridgeTab.hidden = selectedTab !== "fridge";
    kitchenTab.hidden = selectedTab !== "kitchen";

    // 切換按鈕樣式
    tabButtons.forEach(tab => {
      tab.classList.toggle(
        "active",
        tab.dataset.tab === selectedTab
      );
    });
  });
});



/* ===== 廚房食材：讀取與新增 ===== */

const kitchenZoneButtons = document.querySelectorAll(".kitchen-zone");
const kitchenItemsPanel = document.getElementById("kitchenItemsPanel");
const kitchenSectionTitle = document.getElementById("kitchenSectionTitle");
const kitchenItemsStatus = document.getElementById("kitchenItemsStatus");
const kitchenItemsList = document.getElementById("kitchenItemsList");

const addKitchenItemBtn = document.getElementById("addKitchenItemBtn");
const kitchenItemForm = document.getElementById("kitchenItemForm");
const kitchenFormTitle = document.getElementById("kitchenFormTitle");
const cancelKitchenItemBtn = document.getElementById("cancelKitchenItemBtn");

const kitchenQuantityMode = document.getElementById("kitchenQuantityMode");
const kitchenExactFields = document.getElementById("kitchenExactFields");
const kitchenPresenceFields = document.getElementById("kitchenPresenceFields");
const kitchenQuantity = document.getElementById("kitchenQuantity");
const kitchenUnit = document.getElementById("kitchenUnit");
const kitchenInStock = document.getElementById("kitchenInStock");

let kitchenSections = [];
let currentKitchenSection = null;
let editingKitchenItemId = null;
const KITCHEN_IMAGE_BUCKET = "kitchen-images";

const kitchenImageInput = document.getElementById("kitchenImage");
const kitchenImagePreviewWrap = document.getElementById("kitchenImagePreviewWrap");
const kitchenImagePreview = document.getElementById("kitchenImagePreview");
const removeKitchenImageBtn = document.getElementById("removeKitchenImageBtn");

let selectedKitchenImageFile = null;
let editingKitchenImagePath = null;
let removeExistingKitchenImage = false;
let kitchenImagePreviewObjectUrl = null;

// 顯示圖片預覽
function showKitchenImagePreview(url) {
  kitchenImagePreviewWrap.hidden = false;
  kitchenImagePreview.src = url;
}

// 清除圖片預覽
function clearKitchenImagePreview() {
  kitchenImagePreviewWrap.hidden = true;
  kitchenImagePreview.removeAttribute("src");

  if (kitchenImagePreviewObjectUrl) {
    URL.revokeObjectURL(kitchenImagePreviewObjectUrl);
    kitchenImagePreviewObjectUrl = null;
  }
}

// 選擇新圖片時，檢查格式及大小
kitchenImageInput.addEventListener("change", () => {
  const file = kitchenImageInput.files[0];

  if (!file) return;

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowedTypes.includes(file.type)) {
    selectedKitchenImageFile = null;
    alert("圖片格式只支援 JPG、PNG、WebP。");
    kitchenImageInput.value = "";
    clearKitchenImagePreview();
    return;
  }

  if (file.size > 2 * 1024 * 1024) {
    selectedKitchenImageFile = null;
    alert("圖片不可超過 2 MB。");
    kitchenImageInput.value = "";
    clearKitchenImagePreview();
    return;
  }

  if (kitchenImagePreviewObjectUrl) {
    URL.revokeObjectURL(kitchenImagePreviewObjectUrl);
  }

  selectedKitchenImageFile = file;
  removeExistingKitchenImage = false;

  kitchenImagePreviewObjectUrl = URL.createObjectURL(file);
  showKitchenImagePreview(kitchenImagePreviewObjectUrl);
});

// 標記移除圖片，實際刪除在儲存時進行
removeKitchenImageBtn.addEventListener("click", () => {
  selectedKitchenImageFile = null;
  kitchenImageInput.value = "";

  removeExistingKitchenImage = true;
  clearKitchenImagePreview();
});

// 上傳圖片，回傳 Storage 路徑
async function uploadKitchenImage(file, itemId) {
  const extensions = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
  };

  const extension = extensions[file.type];

  if (!extension) {
    throw new Error("不支援的圖片格式。");
  }

  const path =
    `${HOUSEHOLD_ID}/${itemId}/${crypto.randomUUID()}.${extension}`;

  const { error } = await db.storage
    .from(KITCHEN_IMAGE_BUCKET)
    .upload(path, file, {
      contentType: file.type,
      upsert: false
    });

  if (error) {
    throw error;
  }

  return path;
}

// 刪除 Storage 圖片
async function deleteKitchenImage(path) {
  if (!path) return;

  const { error } = await db.storage
    .from(KITCHEN_IMAGE_BUCKET)
    .remove([path]);

  if (error) {
    throw error;
  }
}

// 取得圖片公開網址
function getKitchenImageUrl(path) {
  if (!path) return null;

  const { data } = db.storage
    .from(KITCHEN_IMAGE_BUCKET)
    .getPublicUrl(path);

  return data.publicUrl;
}

async function loadKitchenSections() {
  kitchenItemsStatus.textContent = "正在讀取廚房區域……";
  kitchenItemsList.replaceChildren();

  const { data, error } = await db
    .from("kitchen_sections")
    .select("id, name, sort_order")
    .eq("household_id", HOUSEHOLD_ID)
    .order("sort_order", { ascending: true });

  if (error) {
    kitchenItemsStatus.textContent =
      "廚房區域讀取失敗：" + error.message;
    return;
  }

  kitchenSections = data || [];

  if (kitchenSections.length === 0) {
    kitchenItemsStatus.textContent = "目前沒有廚房區域資料。";
    return;
  }

  kitchenItemsStatus.textContent = "先選擇左側廚房區域，就能開始管理食材。";
}

async function selectKitchenSection(sectionName) {
  const section = kitchenSections.find(
    item => item.name === sectionName
  );

  kitchenItemsPanel.hidden = false;
  kitchenSectionTitle.textContent = sectionName;
  kitchenItemsStatus.textContent = "正在讀取食材……";
  kitchenItemsList.replaceChildren();

  if (!section) {
    currentKitchenSection = null;
    kitchenItemsStatus.textContent =
      "找不到此區域，請確認資料庫區域名稱。";
    return;
  }

  currentKitchenSection = section;
  kitchenItemForm.hidden = true;

  await loadKitchenItems();
}

async function loadKitchenItems() {
  if (!currentKitchenSection) return;

  const { data, error } = await db
    .from("kitchen_items")
.select(
  "id, name, quantity_mode, quantity, unit, in_stock, expires_at, notes, image_url"
)
    .eq("household_id", HOUSEHOLD_ID)
    .eq("section_id", currentKitchenSection.id)
    .order("expires_at", {
      ascending: true,
      nullsFirst: false
    });

  if (error) {
    kitchenItemsStatus.textContent =
      "食材讀取失敗：" + error.message;
    return;
  }

  renderKitchenItems(data || []);
}


function renderKitchenItems(items) {
  kitchenItemsList.replaceChildren();

  if (items.length === 0) {
    kitchenItemsStatus.textContent = "這個區域目前還沒有登記食材。";
    return;
  }

  kitchenItemsStatus.textContent = "目前共有 " + items.length + " 項食材。";

  const list = document.createElement("ul");
  list.className = "item-list";

  items.forEach(item => {
    const row = document.createElement("li");
    row.className = "item-row";

    const main = document.createElement("div");
    main.className = "item-main";

if (item.image_url) {
  const image = document.createElement("img");
  image.className = "kitchen-item-image";
  image.src = getKitchenImageUrl(item.image_url);
  image.alt = item.name || "食材圖片";
  image.loading = "lazy";
  main.appendChild(image);
}

    const name = document.createElement("div");
    name.className = "item-name";
    name.textContent = item.name || "未命名食材";

    const summary = document.createElement("div");
    summary.className = "item-summary";

    // 數量：精確數量或有無庫存
    const quantity = document.createElement("span");
    if (item.quantity_mode === "exact") {
      quantity.textContent = item.quantity + " " + (item.unit || "");
    } else {
      quantity.textContent = item.in_stock === false ? "沒有庫存" : "有庫存";
    }

    // 到期狀態：與冰箱相同的顏色規則
    const expiry = document.createElement("span");
    expiry.classList.add("expiry-status");

    if (item.expires_at) {
      const [year, month, day] = item.expires_at.split("-").map(Number);
      const expiryDate = new Date(year, month - 1, day);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const diffDays = Math.round((expiryDate - today) / (1000 * 60 * 60 * 24));

      if (diffDays < 0) {
        row.classList.add("expired");
        expiry.classList.add("expired");
        expiry.textContent = "已過期 " + Math.abs(diffDays) + " 天";
      } else if (diffDays <= 3) {
        row.classList.add("expiring-soon");
        expiry.classList.add("expiring-soon");
        expiry.textContent = diffDays === 0 ? "今天到期" : "即將到期・剩 " + diffDays + " 天";
      } else if (diffDays <= 7) {
        row.classList.add("expiring-warning");
        expiry.classList.add("expiring-warning");
        expiry.textContent = "注意到期・剩 " + diffDays + " 天";
      } else {
        expiry.classList.add("expiry-normal");
        expiry.textContent = "到期：" + item.expires_at;
      }
    } else {
      expiry.classList.add("expiry-normal");
      expiry.textContent = "未設定到期日";
    }

    summary.append(quantity, expiry);
    main.append(name, summary);

    // 有備註才顯示，小字灰色
    if (item.notes) {
      const notes = document.createElement("div");
      notes.className = "item-notes";
      notes.textContent = item.notes;
      main.appendChild(notes);
    }

    const actions = document.createElement("div");
    actions.className = "item-actions";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "編輯";
    editButton.addEventListener("click", () => startEditKitchenItem(item));

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "刪除";
    deleteButton.addEventListener("click", () => deleteKitchenItem(item));

    actions.append(editButton, deleteButton);
    row.append(main, actions);
    list.appendChild(row);
  });

  kitchenItemsList.appendChild(list);
}

/* ===== 編輯食材 ===== */

function startEditKitchenItem(item) {
  editingKitchenItemId = item.id;

selectedKitchenImageFile = null;
removeExistingKitchenImage = false;
editingKitchenImagePath = item.image_url || null;

kitchenImageInput.value = "";

if (kitchenImagePreviewObjectUrl) {
  URL.revokeObjectURL(kitchenImagePreviewObjectUrl);
  kitchenImagePreviewObjectUrl = null;
}

if (editingKitchenImagePath) {
  showKitchenImagePreview(
    getKitchenImageUrl(editingKitchenImagePath)
  );
} else {
  clearKitchenImagePreview();
}

  kitchenFormTitle.textContent = "編輯食材";

  document.getElementById("kitchenItemName").value =
    item.name || "";

  kitchenQuantityMode.value = item.quantity_mode;

  kitchenQuantity.value = item.quantity ?? "";
  kitchenUnit.value = item.unit || "";

  kitchenInStock.value =
    item.in_stock === false ? "false" : "true";

  document.getElementById("kitchenExpiresAt").value =
    item.expires_at || "";

  document.getElementById("kitchenNotes").value =
    item.notes || "";

  updateKitchenQuantityMode();

  kitchenItemForm.hidden = false;

  kitchenItemForm.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

/* ===== 刪除食材 ===== */

async function deleteKitchenItem(item) {
  const confirmed = confirm(
    `確定要刪除「${item.name}」嗎？此操作無法復原。`
  );

  if (!confirmed) return;

  try {
    // 先刪除圖片
    if (item.image_url) {
      await deleteKitchenImage(item.image_url);
    }

    // 再刪除食材資料
    const { error } = await db
      .from("kitchen_items")
      .delete()
      .eq("id", item.id)
      .eq("household_id", HOUSEHOLD_ID);

    if (error) throw error;

    if (editingKitchenItemId === item.id) {
      editingKitchenItemId = null;
      selectedKitchenImageFile = null;
      editingKitchenImagePath = null;
      removeExistingKitchenImage = false;
      kitchenItemForm.reset();
      kitchenItemForm.hidden = true;
      kitchenFormTitle.textContent = "新增食材";
      clearKitchenImagePreview();
      updateKitchenQuantityMode();
    }

    alert("食材及其圖片已刪除。");
    await loadKitchenItems();

  } catch (error) {
    alert("刪除失敗：" + error.message);
  }
}


// 切換庫存紀錄方式
function updateKitchenQuantityMode() {
  const isExact = kitchenQuantityMode.value === "exact";

  kitchenExactFields.hidden = !isExact;
  kitchenPresenceFields.hidden = isExact;

  kitchenQuantity.required = isExact;
  kitchenUnit.required = isExact;
}

kitchenQuantityMode.addEventListener(
  "change",
  updateKitchenQuantityMode
);

// 開啟新增表單
addKitchenItemBtn.addEventListener("click", () => {
  if (!currentKitchenSection) {
    alert("請先選擇廚房收納區域。");
    return;
  }

editingKitchenItemId = null;
selectedKitchenImageFile = null;
editingKitchenImagePath = null;
removeExistingKitchenImage = false;

kitchenItemForm.reset();
kitchenImageInput.value = "";
clearKitchenImagePreview();
  kitchenFormTitle.textContent = "新增食材";
  kitchenItemForm.hidden = false;

  updateKitchenQuantityMode();

  kitchenItemForm.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
});
// 取消新增或編輯
cancelKitchenItemBtn.addEventListener("click", () => {
editingKitchenItemId = null;
selectedKitchenImageFile = null;
editingKitchenImagePath = null;
removeExistingKitchenImage = false;

kitchenItemForm.reset();
kitchenImageInput.value = "";
clearKitchenImagePreview();
  kitchenFormTitle.textContent = "新增食材";
  kitchenItemForm.hidden = true;
  updateKitchenQuantityMode();
});

// 儲存食材


// 新增或更新食材，包含圖片上傳與替換
kitchenItemForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentKitchenSection) {
    alert("請先選擇廚房收納區域。");
    return;
  }

  const submitButton = kitchenItemForm.querySelector(
    'button[type="submit"]'
  );

  submitButton.disabled = true;

  const isEditing = Boolean(editingKitchenItemId);
  const mode = kitchenQuantityMode.value;

  const itemData = {
    household_id: HOUSEHOLD_ID,
    section_id: currentKitchenSection.id,
    name: document.getElementById("kitchenItemName").value.trim(),
    quantity_mode: mode,
    quantity: mode === "exact"
      ? Number(kitchenQuantity.value)
      : null,
    unit: mode === "exact"
      ? kitchenUnit.value.trim()
      : null,
    in_stock: mode === "presence"
      ? kitchenInStock.value === "true"
      : null,
    expires_at:
      document.getElementById("kitchenExpiresAt").value || null,
    notes:
      document.getElementById("kitchenNotes").value.trim() || null,
    updated_at: new Date().toISOString()
  };

  if (!itemData.name) {
    alert("請輸入食材名稱。");
    submitButton.disabled = false;
    return;
  }

  if (
    mode === "exact" &&
    (
      !Number.isFinite(itemData.quantity) ||
      itemData.quantity <= 0 ||
      !itemData.unit
    )
  ) {
    alert("請確認數量大於 0，並填寫單位。");
    submitButton.disabled = false;
    return;
  }

  let itemId = editingKitchenItemId;
  const oldImagePath = editingKitchenImagePath;

  try {
    // 第一階段：先儲存食材資料
    if (isEditing) {
      const { error } = await db
        .from("kitchen_items")
        .update(itemData)
        .eq("id", editingKitchenItemId)
        .eq("household_id", HOUSEHOLD_ID);

      if (error) throw error;

    } else {
      const { data, error } = await db
        .from("kitchen_items")
        .insert(itemData)
        .select("id")
        .single();

      if (error) throw error;

      itemId = data.id;
    }

    // 第二階段：處理圖片
    let newImagePath = oldImagePath;

    if (selectedKitchenImageFile) {
      // 上傳新圖片
      newImagePath = await uploadKitchenImage(
        selectedKitchenImageFile,
        itemId
      );

      // 更新資料庫圖片路徑
      const { error } = await db
        .from("kitchen_items")
        .update({
          image_url: newImagePath,
          updated_at: new Date().toISOString()
        })
        .eq("id", itemId)
        .eq("household_id", HOUSEHOLD_ID);

      if (error) {
        // 更新失敗時，清除剛上傳的新圖片
        await deleteKitchenImage(newImagePath);
        throw error;
      }

      // 新圖已經存好，才刪除舊圖
      if (oldImagePath) {
        try {
          await deleteKitchenImage(oldImagePath);
        } catch (cleanupError) {
          console.error("舊圖片清理失敗：", cleanupError);
          alert("新圖片已儲存，但舊圖片刪除失敗，可能留下舊檔案。");
        }
      }

    } else if (removeExistingKitchenImage && oldImagePath) {
      // 使用者要求移除圖片
      const { error } = await db
        .from("kitchen_items")
        .update({
          image_url: null,
          updated_at: new Date().toISOString()
        })
        .eq("id", itemId)
        .eq("household_id", HOUSEHOLD_ID);

      if (error) throw error;

      await deleteKitchenImage(oldImagePath);
    }

    alert(isEditing ? "食材更新成功！" : "食材新增成功！");

    editingKitchenItemId = null;
    selectedKitchenImageFile = null;
    editingKitchenImagePath = null;
    removeExistingKitchenImage = false;

    if (kitchenImagePreviewObjectUrl) {
      URL.revokeObjectURL(kitchenImagePreviewObjectUrl);
      kitchenImagePreviewObjectUrl = null;
    }

    kitchenItemForm.reset();
    kitchenFormTitle.textContent = "新增食材";
    kitchenItemForm.hidden = true;
    clearKitchenImagePreview();
    updateKitchenQuantityMode();

    await loadKitchenItems();

  } catch (error) {
    console.error("食材儲存錯誤：", error);
    alert("食材儲存失敗：" + error.message);

  } finally {
    submitButton.disabled = false;
  }
});


// 廚房區域按鈕
kitchenZoneButtons.forEach(button => {
  button.addEventListener("click", () => {
    selectKitchenSection(button.dataset.section);
  });
});

// 切換到廚房分頁時讀取區域
tabButtons.forEach(button => {
  button.addEventListener("click", () => {
    if (button.dataset.tab === "kitchen") {
      loadKitchenSections();
    }
  });
});

updateKitchenQuantityMode();
