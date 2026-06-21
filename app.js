/**
 * Raisins Bakery & Restaurant - Modern Mobile-First Frontend Application Controller
 * Written in Vanilla ES6+ JS. Clean, modular, and robust.
 */

// App Configuration
const SHEET_ID = '1jEFAxvs-K9LMyk9SEhNzE5jO0bQGm_fLHDasbUysQj8';
const MENU_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=Menu`;
const DELIVERY_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=Delivery`;
const FALLBACK_DELIVERY_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&gid=1428483033`;
const TARGET_WHATSAPP_NUMBER = '2348107965414';

// Application State
let menuItems = [];
let deliveryZones = [];
let cart = [];
let activeCategory = 'All';
let searchQuery = '';

// Bottom Sheet / Modal Temporary Choices
let currentModalItem = null;
let modalSelections = {
  size: { name: '', priceAdd: 0 },
  protein: '',
  toppings: {}, // { toppingName: { price: 500, count: 0 } }
  qty: 1
};

// Reusable Mock Fallback Data (Loads if spreadsheet endpoints are blocked or fail)
const MOCK_MENU_ITEMS = [
  {
    id: "1",
    name: "Signature Jollof Platter",
    price: 4500,
    category: "Rice Dishes",
    description: "Our legendary smoky jollof rice served with grilled chicken, plantain, egg, and moimoi.",
    prep_time: 25,
    sizes: "Regular:0, Large:1500, Family:4000",
    proteins: "Grilled Chicken, Fried Fish, Beef",
    toppings: "Extra Plantain:500, Extra Egg:500, Moimoi:500"
  },
  {
    id: "2",
    name: "Small Chops Bundle",
    price: 4200,
    category: "Small Chops",
    description: "A selection of fresh puff-puff, samosas, spring rolls, and peppered gizzard.",
    prep_time: 15,
    sizes: "Regular:0",
    proteins: "None",
    toppings: "None"
  }
];

const MOCK_DELIVERY_ZONES = [
  { name: "Ikeja Central", fee: 2000 },
  { name: "Allen Avenue / Opebi", fee: 2000 },
  { name: "Magodo Phase 2", fee: 3500 },
  { name: "Gbagada", fee: 2500 }
];

// Document Elements
const elements = {
  loadingScreen: document.getElementById('loading-screen'),
  menuGrid: document.getElementById('menu-grid'),
  categoriesContainer: document.getElementById('categories-container'),
  searchInput: document.getElementById('search-input'),
  clearSearchBtn: document.getElementById('clear-search-btn'),
  cartNavBtn: document.getElementById('cart-nav-btn'),
  cartCount: document.getElementById('cart-count'),
  cartEmptyState: document.getElementById('cart-empty-state'),
  cartContentWrapper: document.getElementById('cart-content-wrapper'),
  cartList: document.getElementById('cart-list'),
  customerName: document.getElementById('customer-name'),
  deliveryZone: document.getElementById('delivery-zone'),
  deliveryAddress: document.getElementById('delivery-address'),
  summarySubtotal: document.getElementById('summary-subtotal'),
  summaryDelivery: document.getElementById('summary-delivery'),
  summaryGrandTotal: document.getElementById('summary-grand-total'),
  cartSummaryQty: document.getElementById('cart-summary-qty'),
  whatsappOrderBtn: document.getElementById('whatsapp-order-btn'),
  
  // Customization Modal Elements
  modalOverlay: document.getElementById('modal-overlay'),
  customizationModal: document.getElementById('customization-modal'),
  modalCloseBtn: document.getElementById('modal-close-btn'),
  modalItemCategory: document.getElementById('modal-item-category'),
  modalItemTitle: document.getElementById('modal-item-title'),
  modalItemBasePrice: document.getElementById('modal-item-base-price'),
  modalItemDescription: document.getElementById('modal-item-description'),
  modalSizesList: document.getElementById('modal-sizes-list'),
  modalProteinsList: document.getElementById('modal-proteins-list'),
  modalToppingsList: document.getElementById('modal-toppings-list'),
  modalCalculatedPrice: document.getElementById('modal-calculated-price'),
  modalQtyMinus: document.getElementById('modal-qty-minus'),
  modalQtyPlus: document.getElementById('modal-qty-plus'),
  modalQtyValue: document.getElementById('modal-qty-value'),
  modalAddToCartBtn: document.getElementById('modal-add-to-cart-btn'),
  
  // Container selectors
  sizeGroupContainer: document.getElementById('size-group-container'),
  proteinGroupContainer: document.getElementById('protein-group-container'),
  toppingGroupContainer: document.getElementById('topping-group-container'),
  
  // Toast notifications
  toastContainer: document.getElementById('toast-container')
};

/* ==========================================================================
   Data Integration & Visualization JSON Parsers
   ========================================================================== */

/**
 * Strips the Google Sheets visualization JSON wrapper and returns parsed objects
 */
function parseGvizText(gvizText) {
  const startIdx = gvizText.indexOf('{');
  const endIdx = gvizText.lastIndexOf('}');
  if (startIdx === -1 || endIdx === -1) {
    throw new Error('Invalid Google Visualization wrapper format');
  }
  const jsonString = gvizText.substring(startIdx, endIdx + 1);
  const data = JSON.parse(jsonString);
  
  // Extract rows and columns
  const cols = data.table.cols;
  const rows = data.table.rows;
  
  return { cols, rows };
}

/**
 * Parse menu spreadsheet rows
 */
function parseMenuItems(rows) {
  return rows.map((row, index) => {
    // Each cell in a row contains 'v' (value) and optional 'f' (formatted)
    const cells = row.c.map(cell => cell ? cell.v : null);
    
    // Fallback indexes mapping:
    // 0: ID, 1: Name, 2: Price, 3: Category, 4: Description, 5: Prep time, 6: Sizes, 7: Proteins, 8: Toppings (I), 9: Toppings (J)
    return {
      id: cells[0] !== null ? String(cells[0]) : `item-${index}`,
      name: cells[1] || 'Tasty Dish',
      price: parseFloat(cells[2]) || 0,
      category: cells[3] || 'General',
      description: cells[4] || '',
      prep_time: cells[5] ? parseInt(cells[5]) : 15,
      sizes: cells[6] || 'Regular:0',
      proteins: cells[7] || 'None',
      toppings: cells[9] || cells[8] || 'None'
    };
  });
}

/**
 * Parse delivery spreadsheet rows
 */
function parseDeliveryZones(rows) {
  return rows.map(row => {
    const cells = row.c.map(cell => cell ? cell.v : null);
    return {
      name: cells[0] || 'Unknown Zone',
      fee: parseFloat(cells[1]) || 0
    };
  });
}

/**
 * Asynchronously loads Menu and Delivery data with robust error-handling
 */
async function loadApplicationData() {
  try {
    // Fetch both Menu and initial Delivery endpoints
    const [menuResponse, deliveryResponse] = await Promise.all([
      fetch(MENU_URL).then(res => res.text()),
      fetch(DELIVERY_URL).then(res => res.text())
    ]);

    const parsedMenu = parseGvizText(menuResponse);
    menuItems = parseMenuItems(parsedMenu.rows);

    const parsedDelivery = parseGvizText(deliveryResponse);
    
    // Fallback verification:
    // If the Delivery spreadsheet request returned Menu rows (due to tab sheet defaults on failure),
    // it will have 10 columns instead of 2. We resolve this by querying the specific GID.
    const isActuallyDeliveryData = parsedDelivery.cols.length === 2 && parsedDelivery.cols[0].label.toLowerCase().includes('zone');
    
    if (!isActuallyDeliveryData) {
      console.warn("Delivery tab query defaulted to Menu. Fetching correct GID fallback...");
      const fallbackResponse = await fetch(FALLBACK_DELIVERY_URL).then(res => res.text());
      const parsedFallbackDelivery = parseGvizText(fallbackResponse);
      deliveryZones = parseDeliveryZones(parsedFallbackDelivery.rows);
    } else {
      deliveryZones = parseDeliveryZones(parsedDelivery.rows);
    }

    showToast("Menu loaded successfully!", "success");

  } catch (error) {
    console.error("Failed to fetch Google Sheets. Loading premium local fallback data...", error);
    menuItems = MOCK_MENU_ITEMS;
    deliveryZones = MOCK_DELIVERY_ZONES;
    showToast("Loaded menu in offline fallback mode.", "info");
  } finally {
    // Initialize UI after data is loaded
    initializeUI();
    hideLoadingScreen();
  }
}

function hideLoadingScreen() {
  elements.loadingScreen.classList.add('fade-out');
  setTimeout(() => {
    elements.loadingScreen.style.display = 'none';
  }, 400);
}

/* ==========================================================================
   UI Builder & Layout Rendering
   ========================================================================== */

/**
 * Initial dynamic component setup
 */
function initializeUI() {
  renderCategoryPills();
  renderMenuCatalog();
  populateDeliveryZonesDropdown();
  updateCartUI();
  setupEventListeners();
}

/**
 * Renders the category filter pills list dynamically based on items
 */
function renderCategoryPills() {
  // Extract all categories
  const categories = ['All', ...new Set(menuItems.map(item => item.category))];
  
  elements.categoriesContainer.innerHTML = '';
  categories.forEach((cat, index) => {
    const button = document.createElement('button');
    button.className = `category-pill ${cat === activeCategory ? 'active' : ''}`;
    button.textContent = cat;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-selected', cat === activeCategory ? 'true' : 'false');
    button.addEventListener('click', () => handleCategoryChange(cat, button));
    elements.categoriesContainer.appendChild(button);
  });
}

/**
 * Renders the menu grid filtering by selected category & search input
 */
function renderMenuCatalog() {
  elements.menuGrid.innerHTML = '';
  
  const filtered = menuItems.filter(item => {
    const matchesCategory = (activeCategory === 'All' || item.category === activeCategory);
    const matchesSearch = item.name.toLowerCase().includes(searchQuery) ||
                          item.description.toLowerCase().includes(searchQuery);
    return matchesCategory && matchesSearch;
  });

  if (filtered.length === 0) {
    elements.menuGrid.innerHTML = `
      <div class="empty-search-state" style="text-align: center; padding: 40px 20px; color: var(--text-gray);">
        <i class="ri-search-eye-line" style="font-size: 36px; color: var(--accent); margin-bottom: 8px; display: block;"></i>
        <p style="font-size: 14px; font-weight: 500;">No dishes found matching your query</p>
        <p style="font-size: 12px; font-weight: 300; margin-top: 4px;">Try searching for other keywords.</p>
      </div>
    `;
    return;
  }

  filtered.forEach(item => {
    const card = document.createElement('article');
    card.className = 'menu-card';
    card.setAttribute('data-id', item.id);
    
    card.innerHTML = `
      <div class="card-top">
        <h3 class="card-title">${item.name}</h3>
        <span class="badge-prep">
          <i class="ri-time-line"></i> ${item.prep_time} mins
        </span>
      </div>
      <p class="card-description">${item.description}</p>
      <div class="card-bottom">
        <span class="card-price"><span class="price-currency">₦</span>${item.price.toLocaleString()}</span>
        <button type="button" class="btn-order-trigger">Order Now</button>
      </div>
    `;
    
    // Add Order Trigger Event
    card.querySelector('.btn-order-trigger').addEventListener('click', () => openCustomizerModal(item));
    elements.menuGrid.appendChild(card);
  });
}

/**
 * Populate delivery zone selector option list
 */
function populateDeliveryZonesDropdown() {
  // Clear any existing custom options
  elements.deliveryZone.innerHTML = '<option value="" disabled selected>Select your neighborhood...</option>';
  
  deliveryZones.forEach(zone => {
    const opt = document.createElement('option');
    opt.value = zone.name;
    opt.textContent = `${zone.name} (+₦${zone.fee.toLocaleString()})`;
    elements.deliveryZone.appendChild(opt);
  });
}

/* ==========================================================================
   Search & Filter Event Handlers
   ========================================================================== */

function handleCategoryChange(category, clickedPill) {
  activeCategory = category;
  
  // Toggle active class visually
  document.querySelectorAll('.category-pill').forEach(pill => {
    pill.classList.remove('active');
    pill.setAttribute('aria-selected', 'false');
  });
  
  clickedPill.classList.add('active');
  clickedPill.setAttribute('aria-selected', 'true');
  
  renderMenuCatalog();
}

function handleSearch(e) {
  searchQuery = e.target.value.toLowerCase().trim();
  
  if (searchQuery.length > 0) {
    elements.clearSearchBtn.classList.remove('hidden');
  } else {
    elements.clearSearchBtn.classList.add('hidden');
  }
  
  renderMenuCatalog();
}

function clearSearch() {
  elements.searchInput.value = '';
  searchQuery = '';
  elements.clearSearchBtn.classList.add('hidden');
  renderMenuCatalog();
}

/* ==========================================================================
   Dynamic Bottom Sheet Customizer Logic
   ========================================================================== */

/**
 * Opens customizer bottom sheet with initial inputs and configurations
 */
function openCustomizerModal(item) {
  currentModalItem = item;
  
  // Set modal details
  elements.modalItemCategory.textContent = item.category;
  elements.modalItemTitle.textContent = item.name;
  elements.modalItemBasePrice.textContent = `₦${item.price.toLocaleString()}`;
  elements.modalItemDescription.textContent = item.description;
  
  // Reset Selections State
  modalSelections = {
    size: { name: '', priceAdd: 0 },
    protein: '',
    toppings: {},
    qty: 1
  };
  elements.modalQtyValue.textContent = '1';
  
  // 1. Portion Sizes Setup
  buildSizesRadios(item.sizes);
  
  // 2. Proteins Setup
  buildProteinsChips(item.proteins);
  
  // 3. Toppings Setup
  buildToppingsList(item.toppings);
  
  // Calc Initial Subtotal
  recalculateModalSubtotal();
  
  // Slide up bottom sheet modal
  elements.modalOverlay.classList.add('active');
  elements.customizationModal.classList.add('active');
  elements.customizationModal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden'; // Stop background scrolling
}

function closeCustomizerModal() {
  elements.modalOverlay.classList.remove('active');
  elements.customizationModal.classList.remove('active');
  elements.customizationModal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = ''; // Restore background scrolling
  currentModalItem = null;
}

/**
 * Render portion size radio selectors
 */
function buildSizesRadios(sizesStr) {
  elements.modalSizesList.innerHTML = '';
  if (!sizesStr || sizesStr.toLowerCase() === 'none') {
    elements.sizeGroupContainer.classList.add('hidden');
    // Default size option
    modalSelections.size = { name: 'Regular', priceAdd: 0 };
    return;
  }
  
  elements.sizeGroupContainer.classList.remove('hidden');
  
  // Split: SizeName:PriceAdd, SizeName:PriceAdd
  const sizeOptions = sizesStr.split(',').map(s => {
    const parts = s.trim().split(':');
    return {
      name: parts[0].trim(),
      priceAdd: parseFloat(parts[1]) || 0
    };
  });
  
  sizeOptions.forEach((option, idx) => {
    const isChecked = idx === 0; // Default first option
    if (isChecked) {
      modalSelections.size = option;
    }
    
    const wrapper = document.createElement('div');
    wrapper.style.position = 'relative';
    
    wrapper.innerHTML = `
      <input type="radio" id="size-${idx}" name="modal-size" value="${option.name}" class="radio-native" ${isChecked ? 'checked' : ''}>
      <label for="size-${idx}" class="radio-item-label">
        <div class="radio-left">
          <span class="radio-indicator"></span>
          <span class="radio-name">${option.name}</span>
        </div>
        <span class="radio-add-price">${option.priceAdd > 0 ? `+₦${option.priceAdd.toLocaleString()}` : 'Base Price'}</span>
      </label>
    `;
    
    // Radio select listener
    wrapper.querySelector('input').addEventListener('change', () => {
      modalSelections.size = option;
      recalculateModalSubtotal();
    });
    
    elements.modalSizesList.appendChild(wrapper);
  });
}

/**
 * Render protein horizontal chips list
 */
function buildProteinsChips(proteinsStr) {
  elements.modalProteinsList.innerHTML = '';
  if (!proteinsStr || proteinsStr.toLowerCase() === 'none') {
    elements.proteinGroupContainer.classList.add('hidden');
    modalSelections.protein = '';
    return;
  }
  
  elements.proteinGroupContainer.classList.remove('hidden');
  
  const proteinOptions = proteinsStr.split(',').map(p => p.trim());
  proteinOptions.forEach((protein, idx) => {
    const isChecked = idx === 0; // Select first by default
    if (isChecked) {
      modalSelections.protein = protein;
    }
    
    const chip = document.createElement('label');
    chip.className = 'protein-chip-label';
    chip.innerHTML = `
      <input type="radio" name="modal-protein" value="${protein}" class="protein-native" ${isChecked ? 'checked' : ''}>
      <div class="protein-chip-card">
        <i class="ri-checkbox-circle-fill" style="display: none;"></i>
        <span>${protein}</span>
      </div>
    `;
    
    chip.querySelector('input').addEventListener('change', () => {
      modalSelections.protein = protein;
    });
    
    elements.modalProteinsList.appendChild(chip);
  });
}

/**
 * Render toppings list with functional '+' and '-' quantity steps
 */
function buildToppingsList(toppingsStr) {
  elements.modalToppingsList.innerHTML = '';
  if (!toppingsStr || toppingsStr.toLowerCase() === 'none') {
    elements.toppingGroupContainer.classList.add('hidden');
    modalSelections.toppings = {};
    return;
  }
  
  elements.toppingGroupContainer.classList.remove('hidden');
  
  // Parse: ToppingName:UnitPrice, ToppingName:UnitPrice
  const toppingOptions = toppingsStr.split(',').map(t => {
    const parts = t.trim().split(':');
    return {
      name: parts[0].trim(),
      price: parseFloat(parts[1]) || 0
    };
  });
  
  toppingOptions.forEach((topping, idx) => {
    // Save to state
    modalSelections.toppings[topping.name] = { price: topping.price, count: 0 };
    
    const row = document.createElement('div');
    row.className = 'topping-row';
    row.innerHTML = `
      <div class="topping-info">
        <span class="topping-name">${topping.name}</span>
        <span class="topping-price">+₦${topping.price.toLocaleString()}</span>
      </div>
      <div class="qty-widget">
        <button type="button" class="qty-btn btn-minus" aria-label="Subtract topping">
          <i class="ri-subtract-line"></i>
        </button>
        <span class="qty-value count-value">0</span>
        <button type="button" class="qty-btn btn-plus" aria-label="Add topping">
          <i class="ri-add-line"></i>
        </button>
      </div>
    `;
    
    const minusBtn = row.querySelector('.btn-minus');
    const plusBtn = row.querySelector('.btn-plus');
    const countDisplay = row.querySelector('.count-value');
    
    // Decrement Click
    minusBtn.addEventListener('click', () => {
      let currentVal = modalSelections.toppings[topping.name].count;
      if (currentVal > 0) {
        currentVal--;
        modalSelections.toppings[topping.name].count = currentVal;
        countDisplay.textContent = currentVal;
        recalculateModalSubtotal();
      }
    });
    
    // Increment Click
    plusBtn.addEventListener('click', () => {
      let currentVal = modalSelections.toppings[topping.name].count;
      currentVal++;
      modalSelections.toppings[topping.name].count = currentVal;
      countDisplay.textContent = currentVal;
      recalculateModalSubtotal();
    });
    
    elements.modalToppingsList.appendChild(row);
  });
}

/**
 * Calculates sum of choices dynamically
 */
function recalculateModalSubtotal() {
  if (!currentModalItem) return;
  
  const base = currentModalItem.price;
  const sizeAdd = modalSelections.size.priceAdd;
  
  // Calculate topping additions
  let toppingsTotal = 0;
  Object.keys(modalSelections.toppings).forEach(key => {
    const top = modalSelections.toppings[key];
    toppingsTotal += (top.price * top.count);
  });
  
  const singleItemPrice = base + sizeAdd + toppingsTotal;
  const grandSubtotal = singleItemPrice * modalSelections.qty;
  
  elements.modalCalculatedPrice.textContent = `₦${grandSubtotal.toLocaleString()}`;
}

/* ==========================================================================
   Cart Operations & State Updates
   ========================================================================== */

/**
 * Compiles selection state and pushes into Cart Array
 */
function handleAddToCart() {
  if (!currentModalItem) return;
  
  // Formulate selected toppings summary
  const selectedToppingsList = [];
  let toppingsTotal = 0;
  
  Object.keys(modalSelections.toppings).forEach(name => {
    const item = modalSelections.toppings[name];
    if (item.count > 0) {
      selectedToppingsList.push({
        name: name,
        price: item.price,
        count: item.count
      });
      toppingsTotal += (item.price * item.count);
    }
  });

  const singleItemSubtotal = currentModalItem.price + modalSelections.size.priceAdd + toppingsTotal;
  
  const cartItem = {
    cartId: `cart-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    id: currentModalItem.id,
    name: currentModalItem.name,
    category: currentModalItem.category,
    size: modalSelections.size.name,
    protein: modalSelections.protein,
    toppings: selectedToppingsList,
    singlePrice: singleItemSubtotal,
    qty: modalSelections.qty
  };
  
  // Check if identical item (id, size, protein, toppings) already exists to merge quantities
  const matchedIndex = cart.findIndex(item => 
    item.id === cartItem.id &&
    item.size === cartItem.size &&
    item.protein === cartItem.protein &&
    JSON.stringify(item.toppings) === JSON.stringify(cartItem.toppings)
  );
  
  if (matchedIndex > -1) {
    cart[matchedIndex].qty += cartItem.qty;
    showToast(`Updated quantity for ${cartItem.name}!`, "success");
  } else {
    cart.push(cartItem);
    showToast(`${cartItem.name} added to cart!`, "success");
  }

  closeCustomizerModal();
  updateCartUI();
}

/**
 * Renders the cart items list and updates subtotal & grand totals
 */
function updateCartUI() {
  elements.cartList.innerHTML = '';
  
  const cartTotalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  elements.cartCount.textContent = cartTotalQty;
  elements.cartSummaryQty.textContent = `${cartTotalQty} item${cartTotalQty === 1 ? '' : 's'}`;
  
  if (cartTotalQty > 0) {
    elements.cartCount.classList.remove('hidden');
    elements.cartEmptyState.classList.add('hidden');
    elements.cartContentWrapper.classList.remove('hidden');
  } else {
    elements.cartCount.classList.add('hidden');
    elements.cartEmptyState.classList.remove('hidden');
    elements.cartContentWrapper.classList.add('hidden');
    
    // Clear delivery selection when cart empties
    elements.deliveryZone.value = '';
    recalculateCartTotals();
    return;
  }
  
  cart.forEach(item => {
    const row = document.createElement('div');
    row.className = 'cart-item';
    
    // Format descriptive toppings line
    let toppingsLine = '';
    if (item.toppings.length > 0) {
      toppingsLine = ' + Toppings: ' + item.toppings.map(t => `${t.name} (x${t.count})`).join(', ');
    }
    
    const details = `Portion: ${item.size}${item.protein ? ` | Protein: ${item.protein}` : ''}${toppingsLine}`;
    
    row.innerHTML = `
      <div class="cart-item-info">
        <span class="cart-item-name">${item.name}</span>
        <span class="cart-item-details">${details}</span>
      </div>
      <div class="cart-item-price-qty">
        <div class="qty-widget">
          <button type="button" class="qty-btn btn-cart-minus" aria-label="Decrease quantity">
            <i class="ri-subtract-line"></i>
          </button>
          <span class="qty-value">${item.qty}</span>
          <button type="button" class="qty-btn btn-cart-plus" aria-label="Increase quantity">
            <i class="ri-add-line"></i>
          </button>
        </div>
        <span class="cart-item-price">₦${(item.singlePrice * item.qty).toLocaleString()}</span>
        <button type="button" class="btn-remove-cart" aria-label="Remove item">
          <i class="ri-delete-bin-line"></i>
        </button>
      </div>
    `;
    
    // Bind buttons
    row.querySelector('.btn-cart-minus').addEventListener('click', () => adjustCartItemQty(item.cartId, -1));
    row.querySelector('.btn-cart-plus').addEventListener('click', () => adjustCartItemQty(item.cartId, 1));
    row.querySelector('.btn-remove-cart').addEventListener('click', () => removeCartItem(item.cartId));
    
    elements.cartList.appendChild(row);
  });
  
  recalculateCartTotals();
}

function adjustCartItemQty(cartId, delta) {
  const itemIndex = cart.findIndex(item => item.cartId === cartId);
  if (itemIndex > -1) {
    const newQty = cart[itemIndex].qty + delta;
    if (newQty > 0) {
      cart[itemIndex].qty = newQty;
    } else {
      // Delete if quantity decreases to 0
      cart.splice(itemIndex, 1);
      showToast("Item removed from cart.", "info");
    }
    updateCartUI();
  }
}

function removeCartItem(cartId) {
  cart = cart.filter(item => item.cartId !== cartId);
  showToast("Item removed from cart.", "info");
  updateCartUI();
}

/**
 * Computes subtotal, delivery zone fee, and grand total fields
 */
function recalculateCartTotals() {
  const basketSubtotal = cart.reduce((sum, item) => sum + (item.singlePrice * item.qty), 0);
  elements.summarySubtotal.textContent = `₦${basketSubtotal.toLocaleString()}`;
  
  // Check delivery zone
  let shippingFee = 0;
  const selectedZone = elements.deliveryZone.value;
  
  if (selectedZone) {
    const zoneObject = deliveryZones.find(z => z.name === selectedZone);
    if (zoneObject) {
      shippingFee = zoneObject.fee;
    }
  }
  
  elements.summaryDelivery.textContent = shippingFee > 0 ? `₦${shippingFee.toLocaleString()}` : '₦0.00';
  
  const grandTotal = basketSubtotal + shippingFee;
  elements.summaryGrandTotal.textContent = `₦${grandTotal.toLocaleString()}`;
}

/* ==========================================================================
   WhatsApp Dispatch Order Compilation Engine
   ========================================================================== */

function handleWhatsAppCheckout() {
  // Input Validation
  const name = elements.customerName.value.trim();
  const zone = elements.deliveryZone.value;
  const address = elements.deliveryAddress.value.trim();
  
  if (!name) {
    showToast("Please enter your name.", "error");
    elements.customerName.focus();
    return;
  }
  if (!zone) {
    showToast("Please select a delivery neighborhood.", "error");
    elements.deliveryZone.focus();
    return;
  }
  if (!address) {
    showToast("Please enter your delivery street address.", "error");
    elements.deliveryAddress.focus();
    return;
  }
  
  // Calculate final numbers
  const basketSubtotal = cart.reduce((sum, item) => sum + (item.singlePrice * item.qty), 0);
  const zoneObject = deliveryZones.find(z => z.name === zone);
  const deliveryFee = zoneObject ? zoneObject.fee : 0;
  const grandTotal = basketSubtotal + deliveryFee;
  
  // Compile structured text
  let orderMsg = `*NEW ORDER - RAISINS BAKERY & RESTAURANT*\n`;
  orderMsg += `-----------------------------------------\n`;
  orderMsg += `👤 *Customer Name:* ${name}\n`;
  orderMsg += `🚗 *Neighborhood:* ${zone}\n`;
  orderMsg += `📍 *Delivery Address:* ${address}\n`;
  orderMsg += `-----------------------------------------\n\n`;
  
  orderMsg += `🛍️ *Order Items:*\n`;
  
  cart.forEach((item, index) => {
    orderMsg += `${index + 1}. *${item.name}* (Qty: ${item.qty})\n`;
    orderMsg += `   • Size: ${item.size}\n`;
    if (item.protein) {
      orderMsg += `   • Protein: ${item.protein}\n`;
    }
    if (item.toppings.length > 0) {
      const topStr = item.toppings.map(t => `${t.name} (x${t.count})`).join(', ');
      orderMsg += `   • Toppings: ${topStr}\n`;
    }
    orderMsg += `   • Subtotal: ₦${(item.singlePrice * item.qty).toLocaleString()}\n\n`;
  });
  
  orderMsg += `-----------------------------------------\n`;
  orderMsg += `💵 *Basket Subtotal:* ₦${basketSubtotal.toLocaleString()}\n`;
  orderMsg += `🚗 *Delivery Fee:* ₦${deliveryFee.toLocaleString()}\n`;
  orderMsg += `💰 *Grand Total: ₦${grandTotal.toLocaleString()}*\n`;
  orderMsg += `-----------------------------------------\n`;
  orderMsg += `Thank you for ordering from Raisins! 🥐🍲`;
  
  // URL Encode
  const encodedText = encodeURIComponent(orderMsg);
  const waUrl = `https://wa.me/${TARGET_WHATSAPP_NUMBER}?text=${encodedText}`;
  
  // Open WhatsApp in new tab
  window.open(waUrl, '_blank');
  
  // Success feedback and optional reset
  showToast("Order compiled! Opening WhatsApp...", "success");
  
  // Clear cart & inputs after delay
  setTimeout(() => {
    cart = [];
    elements.customerName.value = '';
    elements.deliveryZone.value = '';
    elements.deliveryAddress.value = '';
    updateCartUI();
  }, 1000);
}

/* ==========================================================================
   Event Bindings & Toast Alerts
   ========================================================================== */

function setupEventListeners() {
  // Search
  elements.searchInput.addEventListener('input', handleSearch);
  elements.clearSearchBtn.addEventListener('click', clearSearch);
  
  // Modal Close triggers
  elements.modalCloseBtn.addEventListener('click', closeCustomizerModal);
  elements.modalOverlay.addEventListener('click', closeCustomizerModal);
  
  // Modal Qty increments
  elements.modalQtyMinus.addEventListener('click', () => {
    if (modalSelections.qty > 1) {
      modalSelections.qty--;
      elements.modalQtyValue.textContent = modalSelections.qty;
      recalculateModalSubtotal();
    }
  });
  
  elements.modalQtyPlus.addEventListener('click', () => {
    modalSelections.qty++;
    elements.modalQtyValue.textContent = modalSelections.qty;
    recalculateModalSubtotal();
  });
  
  // Add to cart click
  elements.modalAddToCartBtn.addEventListener('click', handleAddToCart);
  
  // Delivery Zone change recalculation
  elements.deliveryZone.addEventListener('change', recalculateCartTotals);
  
  // Dispatch Order click
  elements.whatsappOrderBtn.addEventListener('click', handleWhatsAppCheckout);
  
  // Mobile Floating Cart navigation anchor click
  elements.cartNavBtn.addEventListener('click', () => {
    const cartSec = document.getElementById('cart-section');
    if (cartSec) {
      cartSec.scrollIntoView({ behavior: 'smooth' });
    }
  });
}

/**
 * Creates a micro-feedback toast overlay
 */
function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let icon = 'ri-check-double-line';
  if (type === 'error') icon = 'ri-alert-line';
  if (type === 'info') icon = 'ri-information-line';
  
  toast.innerHTML = `
    <i class="${icon}"></i>
    <span>${message}</span>
  `;
  
  elements.toastContainer.appendChild(toast);
  
  // Trigger animations
  setTimeout(() => {
    toast.classList.add('fade-out');
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 2800);
}

// On Startup, load all data
document.addEventListener('DOMContentLoaded', loadApplicationData);
